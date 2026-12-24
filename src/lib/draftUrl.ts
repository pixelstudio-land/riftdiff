import { CHAMPION_BY_ID } from '../data';
import { LANES_ORDER, type DraftState, type Lane } from '../engine/types';

export interface SharedDraftPayload {
  draft: DraftState;
  hudChampionId: string | null;
}

const SHORT_LANES: Record<Lane, string> = {
  baron: 'b',
  jungle: 'j',
  mid: 'm',
  dragon: 'd',
  support: 's',
};

const REV_LANES: Record<string, Lane> = {
  b: 'baron',
  j: 'jungle',
  m: 'mid',
  d: 'dragon',
  s: 'support',
};

function sanitizeChamp(id: unknown): string | null {
  return typeof id === 'string' && CHAMPION_BY_ID[id] ? id : null;
}

/** Encodes a DraftState (+ optional active HUD pick) into a compact query string value. */
export function encodeDraftParam(draft: DraftState, hudChampionId: string | null = null): string {
  const compact = {
    l: SHORT_LANES[draft.myLane],
    a: LANES_ORDER.map((lane) => draft.allies[lane] ?? ''),
    e: LANES_ORDER.map((lane) => draft.enemies[lane] ?? ''),
    x: (draft.bans ?? []).slice(0, 10),
    dm: draft.duoMode ? 1 : 0,
    dl: draft.duoLane ? SHORT_LANES[draft.duoLane] : '',
    f5: draft.fiveStack ? 1 : 0,
    h: hudChampionId ?? '',
  };
  const json = JSON.stringify(compact);
  const bytes = new TextEncoder().encode(json);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** Decodes a `?d=` parameter back into DraftState safely, returning null on invalid input. */
export function decodeDraftParam(param: string): SharedDraftPayload | null {
  try {
    if (!param || param.length > 2048) return null;
    const pad = param.replace(/-/g, '+').replace(/_/g, '/');
    const padded = pad + '='.repeat((4 - (pad.length % 4)) % 4);
    const bin = atob(padded);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const parsed = JSON.parse(new TextDecoder().decode(bytes)) as {
      l?: string;
      a?: string[];
      e?: string[];
      x?: string[];
      dm?: number;
      dl?: string;
      f5?: number;
      h?: string;
    };

    const myLane = REV_LANES[parsed.l ?? 'm'] ?? 'mid';
    const allies = { baron: null, jungle: null, mid: null, dragon: null, support: null } as Record<
      Lane,
      string | null
    >;
    const enemies = { baron: null, jungle: null, mid: null, dragon: null, support: null } as Record<
      Lane,
      string | null
    >;

    LANES_ORDER.forEach((lane, idx) => {
      allies[lane] = sanitizeChamp(parsed.a?.[idx]);
      enemies[lane] = sanitizeChamp(parsed.e?.[idx]);
    });

    const bans = Array.isArray(parsed.x)
      ? parsed.x.map((id) => sanitizeChamp(id)).filter((id): id is string => Boolean(id)).slice(0, 10)
      : [];

    const duoLane = parsed.dl && REV_LANES[parsed.dl] ? REV_LANES[parsed.dl] : 'support';
    const hudChampionId = sanitizeChamp(parsed.h);

    return {
      draft: {
        myLane,
        allies,
        enemies,
        bans,
        duoMode: parsed.dm === 1,
        duoLane,
        fiveStack: parsed.f5 === 1,
      },
      hudChampionId,
    };
  } catch {
    return null;
  }
}

export function buildShareableDraftUrl(
  draft: DraftState,
  hudChampionId: string | null = null
): string {
  const base = `${window.location.origin}${window.location.pathname}`;
  const encoded = encodeDraftParam(draft, hudChampionId);
  return `${base}?d=${encoded}`;
}
