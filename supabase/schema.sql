-- ============================================================
-- RiftDiff (Wild Rift) — Schema Supabase Postgres
-- Rode este arquivo no SQL Editor do seu projeto Supabase.
-- ============================================================

create extension if not exists "pgcrypto";

-- 1. PROFILES
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  referral_code text unique not null,
  referred_by text,
  vip_until timestamptz,
  daily_uses_count integer not null default 0,
  last_use_date date not null default current_date,
  champion_pool jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. MATCH LOGS (feedback loop real de Win Rate)
create table if not exists public.match_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  lane text not null check (lane in ('baron', 'jungle', 'mid', 'dragon', 'support')),
  picked_champion_id text not null,
  enemy_laner_id text,
  ally_team jsonb not null default '{}'::jsonb,
  enemy_team jsonb not null default '{}'::jsonb,
  result text not null check (result in ('win', 'loss')),
  created_at timestamptz not null default now()
);

create index if not exists idx_match_logs_champion on public.match_logs (picked_champion_id, enemy_laner_id);
create index if not exists idx_match_logs_user on public.match_logs (user_id, created_at desc);

-- 3. REFERRALS (loop viral anti-fraude "Chama o Duo")
create table if not exists public.referrals (
  id uuid primary key default gen_random_uuid(),
  referrer_id uuid not null references public.profiles (id) on delete cascade,
  referred_id uuid unique not null references public.profiles (id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'completed')),
  created_at timestamptz not null default now(),
  constraint referrals_no_self check (referrer_id <> referred_id)
);

-- 4. PIX ORDERS (Mercado Pago)
create table if not exists public.pix_orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  plan text not null check (plan in ('monthly', 'season')),
  amount_cents integer not null,
  mp_payment_id text unique,
  status text not null default 'pending' check (status in ('pending', 'approved', 'expired', 'cancelled')),
  created_at timestamptz not null default now()
);

create index if not exists idx_pix_orders_user on public.pix_orders (user_id, created_at desc);

-- 5. VIEW AGREGADA: Win Rate real da comunidade por campeão e matchup
create or replace view public.community_matchup_stats as
select
  picked_champion_id,
  enemy_laner_id,
  count(*) filter (where result = 'win')::integer as wins,
  count(*) filter (where result = 'loss')::integer as losses,
  count(*)::integer as total_games,
  round((count(*) filter (where result = 'win')::numeric / nullif(count(*), 0)) * 100, 1) as win_rate
from public.match_logs
group by picked_champion_id, enemy_laner_id;

grant select on public.community_matchup_stats to anon, authenticated;

-- 6. TRIGGER: cria profile automático ao cadastrar usuário no Auth
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
as $$
declare
  v_code text;
begin
  v_code := 'RD' || upper(substring(replace(gen_random_uuid()::text, '-', ''), 1, 6));
  insert into public.profiles (id, email, referral_code)
  values (new.id, new.email, v_code)
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- 7. ROW LEVEL SECURITY (RLS)
alter table public.profiles enable row level security;
alter table public.match_logs enable row level security;
alter table public.referrals enable row level security;
alter table public.pix_orders enable row level security;

-- Profiles: usuário lê e edita apenas o próprio perfil
create policy "profiles_select_own" on public.profiles
  for select using (auth.uid() = id);

create policy "profiles_update_own" on public.profiles
  for update using (auth.uid() = id)
  with check (auth.uid() = id);

-- Match logs: usuário cria e lê os próprios logs (stats agregadas vêm pela view pública)
create policy "match_logs_select_own" on public.match_logs
  for select using (auth.uid() = user_id);

create policy "match_logs_insert_own" on public.match_logs
  for insert with check (auth.uid() = user_id);

-- Referrals: leitura pelo indicador ou indicado (escrita feita via service_role em /api/referral/claim)
create policy "referrals_select_involved" on public.referrals
  for select using (auth.uid() = referrer_id or auth.uid() = referred_id);

-- Pix orders: usuário vê apenas os próprios pedidos (criação/aprovação via service_role em /api/pix/*)
create policy "pix_orders_select_own" on public.pix_orders
  for select using (auth.uid() = user_id);
