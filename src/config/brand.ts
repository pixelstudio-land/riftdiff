export const BRAND = {
  name: import.meta.env.VITE_APP_NAME || 'RiftDiff',
  shortTagline: import.meta.env.VITE_APP_TAGLINE || 'Draft em 15s',
  fullTitle: `${import.meta.env.VITE_APP_NAME || 'RiftDiff'} — Wild Rift Draft`,
  patchLabel: 'Wild Rift · Motor Determinístico',
  freeDailyAnalyses: 3,
  referralBonusDays: 3,
  ddragonVersion: '16.24.1',
  plans: {
    monthly: {
      id: 'monthly' as const,
      name: 'Mensal',
      priceLabel: 'R$ 12,90',
      priceCents: 1290,
      durationDays: 30,
      badge: 'Acesso Total',
      subtitle: 'Drafts, builds reativas e HUD ilimitados por 30 dias.',
    },
    season: {
      id: 'season' as const,
      name: 'Passe da Temporada',
      priceLabel: 'R$ 19,90',
      priceCents: 1990,
      durationDays: 90,
      badge: 'Mais Popular',
      subtitle: '90 dias · custa menos que 1 skin.',
    },
  },
} as const;

export type PlanId = keyof typeof BRAND.plans;

export function getChampionAvatarUrl(ddragonKey: string): string {
  return `https://ddragon.leagueoflegends.com/cdn/${BRAND.ddragonVersion}/img/champion/${ddragonKey}.png`;
}

export function getChampionSplashUrl(ddragonKey: string): string {
  return `https://ddragon.leagueoflegends.com/cdn/img/champion/splash/${ddragonKey}_0.jpg`;
}
