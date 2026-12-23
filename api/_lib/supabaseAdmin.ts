import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export function getSupabaseAdmin(): SupabaseClient | null {
  const url = process.env.SUPABASE_URL?.trim() || process.env.VITE_SUPABASE_URL?.trim();
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !serviceKey) return null;

  return createClient(url, serviceKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

export function addDaysIso(currentVipUntil: string | null | undefined, days: number): string {
  const now = Date.now();
  const current = currentVipUntil ? new Date(currentVipUntil).getTime() : 0;
  const base = current > now ? current : now;
  return new Date(base + days * 24 * 60 * 60 * 1000).toISOString();
}
