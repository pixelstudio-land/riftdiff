import { addDaysIso, getSupabaseAdmin } from '../_lib/supabaseAdmin.ts';
import type { ApiRequest, ApiResponse } from '../_lib/types.ts';

const BONUS_DAYS = 3;

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const body = (typeof req.body === 'string' ? JSON.parse(req.body) : req.body) as {
    referralCode?: string;
    referredUserId?: string;
  };

  const referralCode = body?.referralCode?.trim().toUpperCase();
  const referredUserId = body?.referredUserId?.trim();

  if (!referralCode || !referredUserId) {
    return res.status(400).json({ error: 'referralCode e referredUserId são obrigatórios.' });
  }

  const admin = getSupabaseAdmin();
  if (!admin) {
    // Graceful demo response when backend Supabase env vars aren't configured
    return res.status(200).json({
      credited: true,
      vipUntil: addDaysIso(null, BONUS_DAYS),
      demo: true,
    });
  }

  try {
    // 1. Find referrer profile
    const { data: referrer } = await admin
      .from('profiles')
      .select('id, vip_until, referral_code')
      .eq('referral_code', referralCode)
      .maybeSingle();

    if (!referrer) {
      return res.status(404).json({ credited: false, reason: 'Código de convite inválido.', demo: false });
    }

    // 2. Anti-fraud: prevent self-referral
    if (referrer.id === referredUserId) {
      return res.status(400).json({ credited: false, reason: 'Auto-convite não permitido.', demo: false });
    }

    // 3. Anti-fraud: ensure referred user exists and already completed 1 draft analysis
    const { data: referred } = await admin
      .from('profiles')
      .select('id, vip_until, daily_uses_count, referred_by')
      .eq('id', referredUserId)
      .maybeSingle();

    if (!referred) {
      return res.status(404).json({ credited: false, reason: 'Usuário convidado não encontrado.', demo: false });
    }

    if (Number(referred.daily_uses_count ?? 0) < 1) {
      return res.status(400).json({
        credited: false,
        reason: 'Conclua pelo menos 1 análise de draft para liberar os 3 dias VIP.',
        demo: false,
      });
    }

    // 4. Anti-fraud: ensure bonus wasn't already claimed for this referred user
    const { data: existing } = await admin
      .from('referrals')
      .select('id, status')
      .eq('referred_id', referredUserId)
      .maybeSingle();

    if (existing?.status === 'completed') {
      return res.status(200).json({
        credited: false,
        reason: 'Bônus já creditado anteriormente.',
        vipUntil: referred.vip_until,
        demo: false,
      });
    }

    if (existing) {
      await admin
        .from('referrals')
        .update({ status: 'completed' })
        .eq('id', existing.id);
    } else {
      await admin.from('referrals').insert({
        referrer_id: referrer.id,
        referred_id: referredUserId,
        status: 'completed',
      });
    }

    // 5. Credit +3 days VIP for BOTH referrer and referred
    const newReferrerVip = addDaysIso(referrer.vip_until, BONUS_DAYS);
    const newReferredVip = addDaysIso(referred.vip_until, BONUS_DAYS);

    await Promise.all([
      admin.from('profiles').update({ vip_until: newReferrerVip }).eq('id', referrer.id),
      admin
        .from('profiles')
        .update({ vip_until: newReferredVip, referred_by: referralCode })
        .eq('id', referredUserId),
    ]);

    return res.status(200).json({
      credited: true,
      vipUntil: newReferredVip,
      demo: false,
    });
  } catch (err) {
    return res.status(500).json({
      error: err instanceof Error ? err.message : 'Erro ao validar convite.',
    });
  }
}
