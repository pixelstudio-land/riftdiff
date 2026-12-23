export interface ApiRequest {
  method?: string;
  headers: Record<string, string | string[] | undefined>;
  query?: Record<string, string | string[] | undefined>;
  body?: unknown;
}

export interface ApiResponse {
  status: (code: number) => ApiResponse;
  json: (payload: unknown) => void;
  setHeader: (name: string, value: string) => void;
}

export const PLAN_CATALOG = {
  monthly: { amountCents: 1290, durationDays: 30, title: 'RiftDiff VIP — Mensal (30 dias)' },
  season: { amountCents: 1990, durationDays: 90, title: 'RiftDiff VIP — Passe da Temporada (90 dias)' },
} as const;

export type ApiPlanId = keyof typeof PLAN_CATALOG;
