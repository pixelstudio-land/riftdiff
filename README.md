# RiftDiff — Draft & Build Tática para Wild Rift

PWA mobile-first e ultra-rápido feito para vencer o draft de **League of Legends: Wild Rift** em menos de 15 segundos. Motor 100% determinístico em TypeScript no client-side (< 20ms), zero API de IA em runtime.

## Rodando localmente (Modo Demo / Offline-First)

Funciona imediatamente **sem configurar nenhuma chave**: se o `.env` estiver vazio, o app roda 100% em `localStorage`.

```bash
npm install
npm run dev
```

Outros comandos úteis:

```bash
npm run validate    # Valida integridade referencial de todos os IDs em src/data/
npm run typecheck   # Checagem TypeScript strict
npm run build       # Build de produção + Service Worker PWA
npm run icons       # Regenera ícones PNG do PWA em public/icons/
```

## Setup de Produção (Supabase + Mercado Pago Pix)

1. Copie `.env.example` para `.env`:
   - `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` (frontend)
   - `SUPABASE_URL` e `SUPABASE_SERVICE_ROLE_KEY` (serverless `/api`)
   - `MERCADOPAGO_ACCESS_TOKEN` e `APP_BASE_URL` (checkout Pix real)
2. No **Supabase**, rode `supabase/schema.sql` no SQL Editor:
   - Cria `profiles`, `match_logs`, `referrals`, `pix_orders`, trigger de signup, view `community_matchup_stats` e políticas RLS.
   - Em *Authentication → Providers*, ative **Email (OTP)** e, se desejar, **Google OAuth**.
3. Deploy na **Vercel**: a pasta `/api` (`/api/pix/create`, `/api/pix/webhook`, `/api/pix/status`, `/api/referral/claim`) sobe automaticamente como Serverless Functions.
4. No **Mercado Pago**, aponte o Webhook de pagamentos para `https://seu-dominio/api/pix/webhook`.

## Regras de Domínio (Wild Rift)

- Rotas oficiais: Barão, Selva, Meio, Dragão e Suporte.
- Ultimate libera no **Nível 5**.
- Botas evoluem para **Encantamentos** (Estase, Bandana de Mercúrio, Gargolítica, Repulsor, Medalhão, Protocinturão, Glorioso, Teleporte).
- Runas: 1 Essencial (Keystone) + 3 Primárias + 1 Secundária.
