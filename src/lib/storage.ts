import type { DraftState, MatchLog, UserProfile } from '../engine/types';

const KEYS = {
  profile: 'riftdiff_profile_v1',
  matchLogs: 'riftdiff_match_logs_v1',
  draft: 'riftdiff_draft_v1',
  pendingRef: 'riftdiff_pending_ref_v1',
  claimedRefs: 'riftdiff_claimed_refs_v1',
  unlockedToday: 'riftdiff_unlocked_today_v1',
  sessionHudChamp: 'riftdiff_hud_champ_v1',
} as const;

export function loadTodayUnlockedSignatures(): string[] {
  try {
    const raw = localStorage.getItem(KEYS.unlockedToday);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as { date?: string; signatures?: string[] };
    if (parsed.date !== getTodayKey() || !Array.isArray(parsed.signatures)) return [];
    return parsed.signatures;
  } catch {
    return [];
  }
}

export function saveTodayUnlockedSignatures(signatures: string[]): void {
  try {
    localStorage.setItem(
      KEYS.unlockedToday,
      JSON.stringify({ date: getTodayKey(), signatures: signatures.slice(0, 40) })
    );
  } catch {
    // ignore
  }
}

export function loadSessionHudChampion(): string | null {
  try {
    return sessionStorage.getItem(KEYS.sessionHudChamp);
  } catch {
    return null;
  }
}

export function saveSessionHudChampion(championId: string | null): void {
  try {
    if (!championId) sessionStorage.removeItem(KEYS.sessionHudChamp);
    else sessionStorage.setItem(KEYS.sessionHudChamp, championId);
  } catch {
    // ignore
  }
}

export function getTodayKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function generateReferralCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = 'RD';
  for (let i = 0; i < 6; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export function createDefaultProfile(): UserProfile {
  return {
    id: `local-${Math.random().toString(36).slice(2, 10)}`,
    email: null,
    isLoggedIn: false,
    referralCode: generateReferralCode(),
    referredBy: null,
    vipUntil: null,
    dailyUsesCount: 0,
    lastUseDate: getTodayKey(),
    championPool: ['darius', 'aatrox', 'lee_sin', 'amumu', 'ahri', 'lux', 'kaisa', 'caitlyn', 'nautilus', 'lulu'],
    demoMode: true,
  };
}

export function loadProfile(): UserProfile {
  try {
    const raw = localStorage.getItem(KEYS.profile);
    if (!raw) {
      const def = createDefaultProfile();
      saveProfile(def);
      return def;
    }
    const parsed = JSON.parse(raw) as Partial<UserProfile>;
    const today = getTodayKey();
    const sameDay = parsed.lastUseDate === today;
    return {
      ...createDefaultProfile(),
      ...parsed,
      dailyUsesCount: sameDay ? Number(parsed.dailyUsesCount ?? 0) : 0,
      lastUseDate: today,
    };
  } catch {
    return createDefaultProfile();
  }
}

export function saveProfile(profile: UserProfile): void {
  try {
    localStorage.setItem(KEYS.profile, JSON.stringify(profile));
  } catch {
    // ignore storage quota errors
  }
}

export function loadMatchLogs(): MatchLog[] {
  try {
    const raw = localStorage.getItem(KEYS.matchLogs);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as MatchLog[]) : [];
  } catch {
    return [];
  }
}

export function saveMatchLogs(logs: MatchLog[]): void {
  try {
    localStorage.setItem(KEYS.matchLogs, JSON.stringify(logs.slice(0, 300)));
  } catch {
    // ignore storage quota errors
  }
}

export const DEFAULT_DRAFT: DraftState = {
  myLane: 'mid',
  allies: {
    baron: null,
    jungle: null,
    mid: null,
    dragon: null,
    support: null,
  },
  enemies: {
    baron: null,
    jungle: null,
    mid: null,
    dragon: null,
    support: null,
  },
  bans: [],
  duoMode: false,
  duoLane: 'support',
  fiveStack: false,
};

export function loadDraft(): DraftState {
  try {
    const raw = localStorage.getItem(KEYS.draft);
    if (!raw) return DEFAULT_DRAFT;
    const parsed = JSON.parse(raw) as Partial<DraftState>;
    return {
      ...DEFAULT_DRAFT,
      ...parsed,
      allies: { ...DEFAULT_DRAFT.allies, ...(parsed.allies ?? {}) },
      enemies: { ...DEFAULT_DRAFT.enemies, ...(parsed.enemies ?? {}) },
      bans: Array.isArray(parsed.bans) ? parsed.bans : [],
    };
  } catch {
    return DEFAULT_DRAFT;
  }
}

export function saveDraft(draft: DraftState): void {
  try {
    localStorage.setItem(KEYS.draft, JSON.stringify(draft));
  } catch {
    // ignore
  }
}

export function getPendingReferral(): string | null {
  try {
    return localStorage.getItem(KEYS.pendingRef);
  } catch {
    return null;
  }
}

export function setPendingReferral(code: string | null): void {
  try {
    if (!code) localStorage.removeItem(KEYS.pendingRef);
    else localStorage.setItem(KEYS.pendingRef, code.trim().toUpperCase());
  } catch {
    // ignore
  }
}

export function markReferralClaimedLocally(code: string): boolean {
  try {
    const raw = localStorage.getItem(KEYS.claimedRefs);
    const list: string[] = raw ? (JSON.parse(raw) as string[]) : [];
    if (list.includes(code)) return false;
    list.push(code);
    localStorage.setItem(KEYS.claimedRefs, JSON.stringify(list));
    return true;
  } catch {
    return true;
  }
}

export function isVipActive(vipUntil: string | null): boolean {
  if (!vipUntil) return false;
  return new Date(vipUntil).getTime() > Date.now();
}

export function addVipDays(currentVipUntil: string | null, days: number): string {
  const base =
    currentVipUntil && new Date(currentVipUntil).getTime() > Date.now()
      ? new Date(currentVipUntil).getTime()
      : Date.now();
  return new Date(base + days * 24 * 60 * 60 * 1000).toISOString();
}
