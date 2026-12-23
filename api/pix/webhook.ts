import {
  fetchMercadoPagoPayment,
  getMpAccessToken,
  getMpWebhookSecret,
  normalizeMpStatus,
  validateMercadoPagoSignature,
} from '../_lib/mercadoPago.ts';
import { addDaysIso, getSupabaseAdmin } from '../_lib/supabaseAdmin.ts';
import { PLAN_CATALOG, type ApiPlanId, type ApiRequest, type ApiResponse } from '../_lib/types.ts';

function readHeader(headers: ApiRequest['headers'], key: string): string | undefined {
  const val = headers[key] ?? headers[key.toLowerCase()];
  return Array.isArray(val) ? val[0] : val;
}

function readQuery(query: ApiRequest['query'], key: string): string | undefined {
  const val = query?.[key];
  return Array.isArray(val) ? val[0] : val;
}

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const body = (typeof req.body === 'string' ? JSON.parse(req.body) : req.body ?? {}) as {
    type?: string;
    topic?: string;
    action?: string;
    data?: { id?: string | number };
  };

  // Same extraction logic as Wrapped pixService.handleWebhook
  const topic = body.type || body.topic || readQuery(req.query, 'type') || readQuery(req.query, 'topic') || '';
  const action = body.action || '';
  const rawDataId =
    body.data?.id ?? readQuery(req.query, 'data.id') ?? readQuery(req.query, 'id') ?? null;
  const dataId = rawDataId !== null ? String(rawDataId) : null;

  const webhookSecret = getMpWebhookSecret();
  if (webhookSecret && dataId) {
    const valid = validateMercadoPagoSignature({
      xSignature: readHeader(req.headers, 'x-signature'),
      xRequestId: readHeader(req.headers, 'x-request-id'),
      dataId,
      secret: webhookSecret,
    });
    if (!valid) {
      return res.status(401).json({ error: 'INVALID_WEBHOOK_SIGNATURE' });
    }
  }

  const isPaymentEvent =
    topic === 'payment' || (typeof action === 'string' && action.startsWith('payment.'));

  if (!isPaymentEvent || !dataId) {
    return res.status(200).json({ received: true, ignored: true });
  }

  const mpToken = getMpAccessToken();
  if (!mpToken) {
    return res.status(200).json({ received: true, paymentId: dataId, status: 'unconfigured' });
  }

  try {
    // Always re-fetch payment from Mercado Pago API (never trust webhook payload alone)
    const payment = await fetchMercadoPagoPayment(dataId, mpToken);
    const normalizedStatus = normalizeMpStatus(payment.status);

    const admin = getSupabaseAdmin();
    if (!admin) {
      return res.status(200).json({
        received: true,
        paymentId: String(payment.id),
        status: normalizedStatus,
        dbConfigured: false,
      });
    }

    const { data: order } = await admin
      .from('pix_orders')
      .select('id, user_id, plan, status')
      .eq('mp_payment_id', String(payment.id))
      .maybeSingle();

    if (order && order.status !== 'approved' && normalizedStatus === 'approved') {
      await admin.from('pix_orders').update({ status: 'approved' }).eq('id', order.id);

      const planInfo = PLAN_CATALOG[(order.plan as ApiPlanId) || 'monthly'];
      const { data: profile } = await admin
        .from('profiles')
        .select('vip_until')
        .eq('id', order.user_id)
        .maybeSingle();

      const nextVipUntil = addDaysIso(profile?.vip_until, planInfo.durationDays);
      await admin.from('profiles').update({ vip_until: nextVipUntil }).eq('id', order.user_id);
    }

    return res.status(200).json({
      received: true,
      paymentId: String(payment.id),
      status: normalizedStatus,
    });
  } catch (err) {
    console.error('[POST /api/pix/webhook] Erro:', err instanceof Error ? err.message : err);
    return res.status(500).json({ error: 'WEBHOOK_ERROR' });
  }
}
