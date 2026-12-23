import { BRAND, type PlanId } from '../config/brand';
import { isSupabaseConfigured } from './supabase';

const isBackendApiEnabled =
  isSupabaseConfigured || String(import.meta.env.VITE_API_ENABLED ?? '').toLowerCase() === 'true';

export interface PixCreateResponse {
  orderId: string;
  plan: PlanId;
  amountCents: number;
  qrCode: string;
  qrCodeBase64?: string | null;
  ticketUrl?: string | null;
  expiresAt: string;
  demo: boolean;
}

export interface PixStatusResponse {
  orderId: string;
  status: 'pending' | 'approved' | 'expired' | 'cancelled';
  paid?: boolean;
  vipUntil?: string | null;
  demo: boolean;
}

export interface ReferralClaimResponse {
  credited: boolean;
  reason?: string;
  vipUntil?: string | null;
  demo: boolean;
}

function makeDemoPixPayload(orderId: string, amountCents: number): string {
  const amount = (amountCents / 100).toFixed(2);
  return `00020126580014BR.GOV.BCB.PIX0136riftdiff-demo-${orderId.slice(0, 12)}520400005303986540${amount.length.toString().padStart(2, '0')}${amount}5802BR5913RIFTDIFF DEMO6009SAO PAULO62140510${orderId.slice(0, 10)}6304ABCD`;
}

export async function createPixOrder(
  plan: PlanId,
  userId: string,
  email: string | null
): Promise<PixCreateResponse> {
  const planMeta = BRAND.plans[plan];
  if (isBackendApiEnabled) {
    try {
      const res = await fetch('/api/pix/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ plan, userId, email }),
      });
      const contentType = res.headers.get('content-type') ?? '';
      if (res.ok && contentType.includes('application/json')) {
        const data = (await res.json()) as PixCreateResponse;
        if (data.qrCode) return data;
      }
    } catch {
      // Fallback to local demo mode when serverless backend isn't running
    }
  }

  const orderId = `demo_${Date.now().toString(36)}`;
  return {
    orderId,
    plan,
    amountCents: planMeta.priceCents,
    qrCode: makeDemoPixPayload(orderId, planMeta.priceCents),
    qrCodeBase64: null,
    expiresAt: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
    demo: true,
  };
}

export async function checkPixStatus(orderId: string, demo: boolean): Promise<PixStatusResponse> {
  if (demo || orderId.startsWith('demo_')) {
    return { orderId, status: 'pending', demo: true };
  }
  try {
    const res = await fetch(`/api/pix/status?orderId=${encodeURIComponent(orderId)}`);
    const contentType = res.headers.get('content-type') ?? '';
    if (res.ok && contentType.includes('application/json')) {
      return (await res.json()) as PixStatusResponse;
    }
  } catch {
    // keep polling quietly
  }
  return { orderId, status: 'pending', demo: false };
}

export async function claimReferralBonus(
  referralCode: string,
  referredUserId: string
): Promise<ReferralClaimResponse> {
  if (isBackendApiEnabled) {
    try {
      const res = await fetch('/api/referral/claim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ referralCode, referredUserId }),
      });
      const contentType = res.headers.get('content-type') ?? '';
      if (res.ok && contentType.includes('application/json')) {
        return (await res.json()) as ReferralClaimResponse;
      }
    } catch {
      // Demo fallback below
    }
  }
  return {
    credited: true,
    vipUntil: null,
    demo: true,
  };
}
