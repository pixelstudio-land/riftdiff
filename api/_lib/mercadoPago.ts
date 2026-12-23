import crypto from 'node:crypto';
import type { ApiPlanId } from './types.ts';

export interface MpPaymentResponse {
  id: number | string;
  status: string;
  transaction_amount?: number;
  external_reference?: string;
  metadata?: { user_id?: string; plan?: ApiPlanId; session_id?: string };
  point_of_interaction?: {
    transaction_data?: {
      qr_code?: string;
      qr_code_base64?: string;
      ticket_url?: string;
    };
  };
}

export function getMpAccessToken(): string {
  return (
    process.env.MERCADOPAGO_ACCESS_TOKEN?.trim() ||
    process.env.MP_ACCESS_TOKEN?.trim() ||
    ''
  );
}

export function getMpWebhookSecret(): string {
  return (
    process.env.MERCADOPAGO_WEBHOOK_SECRET?.trim() ||
    process.env.MP_WEBHOOK_SECRET?.trim() ||
    ''
  );
}

export function getPublicBaseUrl(): string {
  return (
    process.env.APP_BASE_URL?.trim() ||
    process.env.PUBLIC_BASE_URL?.trim() ||
    (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : '')
  ).replace(/\/+$/, '');
}

/** Mercado Pago rejeita notification_url com localhost/http (mesma trava do Wrapped). */
export function isHttpsPublicUrl(url: string): boolean {
  if (!url || typeof url !== 'string') return false;
  return /^https:\/\/.+/i.test(url.trim());
}

export function isValidPaymentId(id: string): boolean {
  return /^[a-zA-Z0-9_-]{1,64}$/.test(id.trim());
}

export function validateMercadoPagoSignature({
  xSignature,
  xRequestId,
  dataId,
  secret,
}: {
  xSignature?: string;
  xRequestId?: string;
  dataId: string;
  secret: string;
}): boolean {
  if (!secret) return true;
  if (!xSignature || !xRequestId || !dataId) return false;

  const parts = new Map<string, string>();
  for (const segment of xSignature.split(',')) {
    const [k, v] = segment.split('=');
    if (k && v) parts.set(k.trim(), v.trim());
  }

  const ts = parts.get('ts');
  const v1 = parts.get('v1');
  if (!ts || !v1) return false;

  const manifest = `id:${dataId};request-id:${xRequestId};ts:${ts};`;
  const computed = crypto.createHmac('sha256', secret).update(manifest).digest('hex');

  const computedBuf = Buffer.from(computed, 'hex');
  const providedBuf = Buffer.from(v1, 'hex');
  if (computedBuf.length !== providedBuf.length) return false;

  return crypto.timingSafeEqual(computedBuf, providedBuf);
}

export async function createMercadoPagoPix({
  accessToken,
  amountCents,
  description,
  payerEmail,
  userId,
  plan,
  publicBaseUrl,
  expiresAt,
}: {
  accessToken: string;
  amountCents: number;
  description: string;
  payerEmail: string | null | undefined;
  userId: string;
  plan: ApiPlanId;
  publicBaseUrl: string;
  expiresAt: string;
}): Promise<{
  id: string;
  sessionId: string;
  status: string;
  qrCode: string;
  qrCodeBase64: string;
  ticketUrl: string;
}> {
  const sessionId = crypto.randomUUID();
  const safeEmail =
    typeof payerEmail === 'string' && payerEmail.includes('@')
      ? payerEmail.trim()
      : 'pagador@riftdiff.app';

  const body: Record<string, unknown> = {
    transaction_amount: Number((amountCents / 100).toFixed(2)),
    description,
    payment_method_id: 'pix',
    external_reference: sessionId,
    date_of_expiration: expiresAt,
    payer: { email: safeEmail },
    metadata: {
      session_id: sessionId,
      user_id: userId,
      plan,
    },
  };

  if (isHttpsPublicUrl(publicBaseUrl)) {
    body.notification_url = `${publicBaseUrl}/api/pix/webhook`;
  }

  const mpRes = await fetch('https://api.mercadopago.com/v1/payments', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      'X-Idempotency-Key': crypto.randomUUID(),
    },
    body: JSON.stringify(body),
  });

  if (!mpRes.ok) {
    const errText = await mpRes.text();
    throw new Error(`Mercado Pago create error (${mpRes.status}): ${errText}`);
  }

  const payment = (await mpRes.json()) as MpPaymentResponse;
  const tx = payment.point_of_interaction?.transaction_data ?? {};

  return {
    id: String(payment.id),
    sessionId,
    status: payment.status || 'pending',
    qrCode: tx.qr_code || '',
    qrCodeBase64: tx.qr_code_base64 || '',
    ticketUrl: tx.ticket_url || '',
  };
}

export async function fetchMercadoPagoPayment(
  paymentId: string,
  accessToken: string
): Promise<MpPaymentResponse> {
  const mpRes = await fetch(
    `https://api.mercadopago.com/v1/payments/${encodeURIComponent(paymentId)}`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  if (!mpRes.ok) {
    const err = new Error(`Mercado Pago get error (${mpRes.status})`);
    (err as Error & { status?: number }).status = mpRes.status;
    throw err;
  }
  return (await mpRes.json()) as MpPaymentResponse;
}

export function normalizeMpStatus(
  mpStatus: string
): 'pending' | 'approved' | 'expired' | 'cancelled' {
  if (mpStatus === 'approved') return 'approved';
  if (mpStatus === 'cancelled') return 'cancelled';
  if (mpStatus === 'expired') return 'expired';
  return 'pending';
}
