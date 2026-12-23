import {
  fetchMercadoPagoPayment,
  getMpAccessToken,
  isValidPaymentId,
  normalizeMpStatus,
} from '../_lib/mercadoPago.ts';
import { addDaysIso, getSupabaseAdmin } from '../_lib/supabaseAdmin.ts';
import { PLAN_CATALOG, type ApiPlanId, type ApiRequest, type ApiResponse } from '../_lib/types.ts';

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const rawId = req.query?.orderId;
  const orderId = (Array.isArray(rawId) ? rawId[0] : rawId)?.trim() ?? '';
  if (!orderId || !isValidPaymentId(orderId)) {
    return res.status(400).json({ error: 'INVALID_PAYMENT_ID', message: 'ID de pagamento inválido.' });
  }

  if (orderId.startsWith('demo_')) {
    return res.status(200).json({ orderId, status: 'pending', paid: false, demo: true });
  }

  const admin = getSupabaseAdmin();
  const mpToken = getMpAccessToken();

  try {
    let mpPaymentId: string | null = orderId;
    let currentStatus: 'pending' | 'approved' | 'expired' | 'cancelled' = 'pending';
    let userId: string | null = null;
    let plan: ApiPlanId = 'monthly';
    let dbOrderId: string | null = null;

    if (admin) {
      const { data: order } = await admin
        .from('pix_orders')
        .select('id, user_id, plan, status, mp_payment_id')
        .or(`id.eq.${orderId},mp_payment_id.eq.${orderId}`)
        .maybeSingle();

      if (order) {
        dbOrderId = String(order.id);
        userId = String(order.user_id);
        plan = (order.plan as ApiPlanId) || 'monthly';
        mpPaymentId = order.mp_payment_id ? String(order.mp_payment_id) : null;
        currentStatus = normalizeMpStatus(String(order.status));
      } else if (!mpToken) {
        return res.status(404).json({ error: 'PAYMENT_NOT_FOUND', message: 'Pagamento não encontrado.' });
      }
    }

    // If still pending and MP token is configured, sync live from Mercado Pago (same as Wrapped!)
    if (currentStatus !== 'approved' && mpToken && mpPaymentId) {
      try {
        const payment = await fetchMercadoPagoPayment(mpPaymentId, mpToken);
        const synced = normalizeMpStatus(payment.status);
        currentStatus = synced;

        if (admin && dbOrderId && userId && synced === 'approved') {
          await admin.from('pix_orders').update({ status: 'approved' }).eq('id', dbOrderId);
          const { data: profile } = await admin
            .from('profiles')
            .select('vip_until')
            .eq('id', userId)
            .maybeSingle();
          const nextVipUntil = addDaysIso(profile?.vip_until, PLAN_CATALOG[plan].durationDays);
          await admin.from('profiles').update({ vip_until: nextVipUntil }).eq('id', userId);
        }
      } catch (err) {
        const status = (err as Error & { status?: number }).status;
        if (status === 404 && !dbOrderId) {
          return res.status(404).json({ error: 'PAYMENT_NOT_FOUND', message: 'Pagamento não encontrado.' });
        }
      }
    }

    let vipUntil: string | null = null;
    if (admin && userId && currentStatus === 'approved') {
      const { data: profile } = await admin
        .from('profiles')
        .select('vip_until')
        .eq('id', userId)
        .maybeSingle();
      vipUntil = profile?.vip_until ?? null;
    }

    return res.status(200).json({
      orderId: dbOrderId ?? orderId,
      status: currentStatus,
      paid: currentStatus === 'approved',
      vipUntil,
      demo: !mpToken && !admin,
    });
  } catch (err) {
    console.error('[GET /api/pix/status] Erro:', err instanceof Error ? err.message : err);
    return res.status(502).json({ error: 'STATUS_CHECK_ERROR' });
  }
}
