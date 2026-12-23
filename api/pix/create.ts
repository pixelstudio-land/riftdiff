import {
  createMercadoPagoPix,
  getMpAccessToken,
  getPublicBaseUrl,
} from '../_lib/mercadoPago.ts';
import { getSupabaseAdmin } from '../_lib/supabaseAdmin.ts';
import { PLAN_CATALOG, type ApiPlanId, type ApiRequest, type ApiResponse } from '../_lib/types.ts';

function buildDemoPixCode(orderId: string, amountCents: number): string {
  const value = (amountCents / 100).toFixed(2);
  return `00020126580014BR.GOV.BCB.PIX0136riftdiff-demo-${orderId.slice(0, 12)}520400005303986540${value.length
    .toString()
    .padStart(2, '0')}${value}5802BR5913RIFTDIFF DEMO6009SAO PAULO62140510${orderId.slice(0, 10)}6304ABCD`;
}

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const body = (typeof req.body === 'string' ? JSON.parse(req.body) : req.body) as {
    plan?: ApiPlanId;
    userId?: string;
    email?: string | null;
  };

  const plan = body?.plan;
  const userId = body?.userId;
  if (!plan || !(plan in PLAN_CATALOG) || !userId) {
    return res.status(400).json({ error: 'Parâmetros plan e userId são obrigatórios.' });
  }

  const planInfo = PLAN_CATALOG[plan];
  const mpToken = getMpAccessToken();
  const publicBaseUrl = getPublicBaseUrl();
  const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();

  // Graceful demo mode if Mercado Pago token is not configured
  if (!mpToken) {
    const orderId = `demo_${Date.now().toString(36)}`;
    return res.status(200).json({
      orderId,
      plan,
      amountCents: planInfo.amountCents,
      qrCode: buildDemoPixCode(orderId, planInfo.amountCents),
      qrCodeBase64: null,
      ticketUrl: null,
      expiresAt,
      demo: true,
    });
  }

  try {
    const pix = await createMercadoPagoPix({
      accessToken: mpToken,
      amountCents: planInfo.amountCents,
      description: planInfo.title,
      payerEmail: body.email,
      userId,
      plan,
      publicBaseUrl,
      expiresAt,
    });

    const admin = getSupabaseAdmin();
    let orderId = pix.id;
    if (admin) {
      const { data: inserted } = await admin
        .from('pix_orders')
        .insert({
          user_id: userId,
          plan,
          amount_cents: planInfo.amountCents,
          mp_payment_id: pix.id,
          status: pix.status === 'approved' ? 'approved' : 'pending',
        })
        .select('id')
        .single();
      if (inserted?.id) orderId = String(inserted.id);
    }

    return res.status(201).json({
      orderId,
      paymentId: pix.id,
      sessionId: pix.sessionId,
      plan,
      amountCents: planInfo.amountCents,
      qrCode: pix.qrCode,
      qrCodeBase64: pix.qrCodeBase64 || null,
      ticketUrl: pix.ticketUrl || null,
      expiresAt,
      demo: false,
    });
  } catch (err) {
    console.error('[POST /api/pix/create] Erro ao criar Pix:', err instanceof Error ? err.message : err);
    return res.status(502).json({
      error: 'MERCADOPAGO_CREATE_ERROR',
      message: 'Não foi possível gerar o Pix agora. Tente novamente em instantes.',
    });
  }
}
