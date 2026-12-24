import { useCallback, useEffect, useMemo, useState } from 'react';
import { BRAND, type PlanId } from '../config/brand';
import {
  analyzeComp,
  buildReactivePlan,
  rankRecommendations,
  type BuildBranchId,
  type CommunityStatEntry,
  type DraftScoreMode,
  type DraftState,
  type Lane,
  type MatchLog,
  type ReactiveBuild,
  type UserProfile,
} from '../engine';
import {
  claimReferralBonus,
} from '../lib/apiClient';
import { buildShareableDraftUrl, decodeDraftParam } from '../lib/draftUrl';
import {
  aggregateLocalStats,
  fetchRemoteCommunityStats,
  mergeStats,
} from '../lib/communityStats';
import {
  addVipDays,
  DEFAULT_DRAFT,
  getPendingReferral,
  getTodayKey,
  isVipActive,
  loadDraft,
  loadMatchLogs,
  loadProfile,
  loadSessionHudChampion,
  loadTodayUnlockedSignatures,
  markReferralClaimedLocally,
  saveDraft,
  saveMatchLogs,
  saveProfile,
  saveSessionHudChampion,
  saveTodayUnlockedSignatures,
  setPendingReferral,
} from '../lib/storage';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

export type RecTab = 'pool' | 'global';

export function useAppState() {
  const [profile, setProfile] = useState<UserProfile>(() => loadProfile());
  const [draft, setDraft] = useState<DraftState>(() => loadDraft());
  const [matchLogs, setMatchLogs] = useState<MatchLog[]>(() => loadMatchLogs());
  const [remoteStats, setRemoteStats] = useState<CommunityStatEntry[]>([]);
  const [recTab, setRecTab] = useState<RecTab>('global');
  const [scoreMode, setScoreMode] = useState<DraftScoreMode>('auto');
  const [selectedHudChampionId, setSelectedHudChampionId] = useState<string | null>(() =>
    loadSessionHudChampion()
  );
  const [branchOverrideId, setBranchOverrideId] = useState<BuildBranchId | null>(null);
  const [starterOverrideId, setStarterOverrideId] = useState<string | null>(null);
  const [roleQuestActive, setRoleQuestActive] = useState<boolean>(false);
  const [unlockedSignatures, setUnlockedSignatures] = useState<string[]>(() =>
    loadTodayUnlockedSignatures()
  );
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  // Capture ?ref=CODE and optional ?d=DRAFT on mount
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const shared = params.get('d');
    if (shared) {
      const decoded = decodeDraftParam(shared);
      if (decoded) {
        setDraft(decoded.draft);
        if (decoded.hudChampionId) {
          setSelectedHudChampionId(decoded.hudChampionId);
        }
        showToast('Draft compartilhado carregado!');
      }
    }

    const ref = params.get('ref');
    if (ref && ref.trim().length >= 4) {
      const code = ref.trim().toUpperCase();
      setPendingReferral(code);
      setProfile((prev) => {
        if (prev.referredBy || prev.referralCode === code) return prev;
        const next = { ...prev, referredBy: code };
        saveProfile(next);
        return next;
      });
      showToast(`Convite ${code} aplicado! Entre e conclua 1 análise pra 3 dias VIP.`);
    }
  }, [showToast]);

  useEffect(() => saveDraft(draft), [draft]);
  useEffect(() => saveProfile(profile), [profile]);
  useEffect(() => saveMatchLogs(matchLogs), [matchLogs]);
  useEffect(() => saveSessionHudChampion(selectedHudChampionId), [selectedHudChampionId]);
  useEffect(() => saveTodayUnlockedSignatures(unlockedSignatures), [unlockedSignatures]);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return;
    fetchRemoteCommunityStats().then(setRemoteStats);

    const syncSession = async (userId: string, email: string | null) => {
      try {
        const { data } = await supabase!
          .from('profiles')
          .select('*')
          .eq('id', userId)
          .maybeSingle();

        if (data) {
          setProfile((prev) => ({
            ...prev,
            id: userId,
            email: data.email ?? email,
            isLoggedIn: true,
            referralCode: data.referral_code ?? prev.referralCode,
            referredBy: data.referred_by ?? prev.referredBy,
            vipUntil: data.vip_until ?? prev.vipUntil,
            dailyUsesCount:
              data.last_use_date === getTodayKey() ? Number(data.daily_uses_count ?? 0) : 0,
            lastUseDate: getTodayKey(),
            championPool:
              Array.isArray(data.champion_pool) && data.champion_pool.length > 0
                ? data.champion_pool
                : prev.championPool,
            demoMode: false,
          }));
        } else {
          setProfile((prev) => ({ ...prev, id: userId, email, isLoggedIn: true, demoMode: false }));
        }
      } catch {
        setProfile((prev) => ({ ...prev, id: userId, email, isLoggedIn: true, demoMode: false }));
      }
    };

    supabase.auth.getSession().then(({ data }) => {
      if (data.session?.user) syncSession(data.session.user.id, data.session.user.email ?? null);
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) syncSession(session.user.id, session.user.email ?? null);
      else setProfile((prev) => ({ ...prev, isLoggedIn: false, email: null }));
    });

    return () => sub.subscription.unsubscribe();
  }, []);

  const localStats = useMemo(() => aggregateLocalStats(matchLogs), [matchLogs]);
  const communityStats = useMemo(
    () => mergeStats(localStats, remoteStats),
    [localStats, remoteStats]
  );

  const compAnalysis = useMemo(() => analyzeComp(draft), [draft]);

  const recommendationsPool = useMemo(
    () =>
      rankRecommendations(draft, {
        pool: profile.championPool,
        communityStats,
        tab: 'pool',
        mode: scoreMode,
        limit: 3,
      }),
    [draft, profile.championPool, communityStats, scoreMode]
  );

  const recommendationsGlobal = useMemo(
    () =>
      rankRecommendations(draft, {
        pool: profile.championPool,
        communityStats,
        tab: 'global',
        mode: scoreMode,
        limit: 3,
      }),
    [draft, profile.championPool, communityStats, scoreMode]
  );

  const activeRecommendations = recTab === 'pool' ? recommendationsPool : recommendationsGlobal;

  const isVip = isVipActive(profile.vipUntil);
  const remainingFreeUses = Math.max(0, BRAND.freeDailyAnalyses - profile.dailyUsesCount);

  const reactiveBuild: ReactiveBuild | null = useMemo(() => {
    if (!selectedHudChampionId) return null;
    return buildReactivePlan(selectedHudChampionId, draft, {
      branchOverrideId,
      starterOverrideId,
      roleQuestActive,
    });
  }, [selectedHudChampionId, draft, branchOverrideId, starterOverrideId, roleQuestActive]);

  const buildDraftSignature = useCallback(
    (champId: string, d: DraftState = draft) => {
      const enemyKey = [
        d.enemies.baron ?? '',
        d.enemies.jungle ?? '',
        d.enemies.mid ?? '',
        d.enemies.dragon ?? '',
        d.enemies.support ?? '',
      ].join(',');
      return `${champId}@${d.myLane}:${enemyKey}`;
    },
    [draft]
  );

  const isCurrentHudUnlocked = Boolean(
    selectedHudChampionId && unlockedSignatures.includes(buildDraftSignature(selectedHudChampionId))
  );

  const isHudPaywalled = Boolean(
    selectedHudChampionId &&
      !isVip &&
      !isCurrentHudUnlocked &&
      profile.dailyUsesCount >= BRAND.freeDailyAnalyses
  );

  const tryClaimPendingReferral = useCallback(
    async (currentProfile: UserProfile) => {
      const pending = getPendingReferral() ?? currentProfile.referredBy;
      if (!pending || pending === currentProfile.referralCode || !currentProfile.isLoggedIn) return;
      const res = await claimReferralBonus(pending, currentProfile.id);
      if (res.credited && markReferralClaimedLocally(pending)) {
        setPendingReferral(null);
        setProfile((prev) => ({
          ...prev,
          referredBy: pending,
          vipUntil: res.vipUntil ?? addVipDays(prev.vipUntil, BRAND.referralBonusDays),
        }));
        showToast(`Chama o Duo ativado! +${BRAND.referralBonusDays} dias VIP liberados.`);
      }
    },
    [showToast]
  );

  const openMatchHUD = useCallback(
    (championId: string) => {
      setSelectedHudChampionId(championId);
      setBranchOverrideId(null);
      setStarterOverrideId(null);

      setDraft((prev) => ({
        ...prev,
        allies: { ...prev.allies, [prev.myLane]: championId },
      }));

      const sig = buildDraftSignature(championId);
      if (isVip || unlockedSignatures.includes(sig)) {
        if (profile.isLoggedIn) void tryClaimPendingReferral(profile);
        return;
      }

      if (profile.dailyUsesCount >= BRAND.freeDailyAnalyses) return;

      const today = getTodayKey();
      const nextCount = (profile.lastUseDate === today ? profile.dailyUsesCount : 0) + 1;
      const updatedProfile: UserProfile = {
        ...profile,
        dailyUsesCount: nextCount,
        lastUseDate: today,
      };
      setProfile(updatedProfile);
      setUnlockedSignatures((prev) => (prev.includes(sig) ? prev : [...prev, sig]));

      if (isSupabaseConfigured && supabase && profile.isLoggedIn) {
        void supabase
          .from('profiles')
          .update({ daily_uses_count: nextCount, last_use_date: today })
          .eq('id', profile.id);
      }

      if (updatedProfile.isLoggedIn) void tryClaimPendingReferral(updatedProfile);
    },
    [buildDraftSignature, isVip, profile, tryClaimPendingReferral, unlockedSignatures]
  );

  const closeMatchHUD = useCallback(() => {
    setSelectedHudChampionId(null);
    setBranchOverrideId(null);
    setStarterOverrideId(null);
  }, []);

  const setMyLane = useCallback((lane: Lane) => {
    setDraft((prev) => ({
      ...prev,
      myLane: lane,
      duoLane:
        prev.duoLane === lane ? (lane === 'support' ? 'dragon' : 'support') : prev.duoLane,
    }));
    // Reset branch overrides when lane changes
    setBranchOverrideId(null);
    setStarterOverrideId(null);
    // Default 7th slot toggle ON preview hint only if user flips it explicitly
  }, []);

  const toggleDuoMode = useCallback(() => {
    setDraft((prev) => {
      const nextDuo = !prev.duoMode;
      const defaultDuoLane: Lane =
        prev.myLane === 'support' ? 'dragon' : prev.myLane === 'dragon' ? 'support' : 'jungle';
      return {
        ...prev,
        duoMode: nextDuo,
        duoLane: nextDuo
          ? prev.duoLane && prev.duoLane !== prev.myLane
            ? prev.duoLane
            : defaultDuoLane
          : prev.duoLane,
      };
    });
  }, []);

  const setDuoLane = useCallback((lane: Lane) => {
    setDraft((prev) => ({ ...prev, duoLane: lane, duoMode: true }));
  }, []);

  const toggleFiveStack = useCallback(() => {
    setDraft((prev) => ({ ...prev, fiveStack: !prev.fiveStack }));
  }, []);

  const setDraftSlot = useCallback(
    (side: 'allies' | 'enemies', lane: Lane, championId: string | null) => {
      setDraft((prev) => {
        const nextAllies = { ...prev.allies };
        const nextEnemies = { ...prev.enemies };
        let nextBans = prev.bans ?? [];
        if (championId) {
          for (const k of Object.keys(nextAllies) as Lane[]) {
            if (nextAllies[k] === championId) nextAllies[k] = null;
          }
          for (const k of Object.keys(nextEnemies) as Lane[]) {
            if (nextEnemies[k] === championId) nextEnemies[k] = null;
          }
          nextBans = nextBans.filter((b) => b !== championId);
        }
        if (side === 'allies') nextAllies[lane] = championId;
        else nextEnemies[lane] = championId;
        return { ...prev, allies: nextAllies, enemies: nextEnemies, bans: nextBans };
      });
    },
    []
  );

  const toggleBanChampion = useCallback((championId: string) => {
    setDraft((prev) => {
      const exists = (prev.bans ?? []).includes(championId);
      if (exists) {
        return { ...prev, bans: prev.bans.filter((id) => id !== championId) };
      }
      if ((prev.bans ?? []).length >= 10) return prev;
      const nextAllies = { ...prev.allies };
      const nextEnemies = { ...prev.enemies };
      for (const k of Object.keys(nextAllies) as Lane[]) {
        if (nextAllies[k] === championId) nextAllies[k] = null;
      }
      for (const k of Object.keys(nextEnemies) as Lane[]) {
        if (nextEnemies[k] === championId) nextEnemies[k] = null;
      }
      return {
        ...prev,
        allies: nextAllies,
        enemies: nextEnemies,
        bans: [...(prev.bans ?? []), championId],
      };
    });
  }, []);

  const clearBans = useCallback(() => {
    setDraft((prev) => ({ ...prev, bans: [] }));
  }, []);

  const swapLanes = useCallback((side: 'allies' | 'enemies', laneA: Lane, laneB: Lane) => {
    if (laneA === laneB) return;
    setDraft((prev) => {
      const slots = { ...prev[side] };
      const tmp = slots[laneA];
      slots[laneA] = slots[laneB];
      slots[laneB] = tmp;
      return { ...prev, [side]: slots };
    });
    showToast('Rotas trocadas!');
  }, [showToast]);

  const copyShareDraftLink = useCallback(
    async (hudChampionId: string | null = selectedHudChampionId) => {
      const url = buildShareableDraftUrl(draft, hudChampionId);
      try {
        await navigator.clipboard.writeText(url);
        showToast('Link do draft copiado pro Duo!');
      } catch {
        showToast('Link pronto na barra de endereço.');
      }
    },
    [draft, selectedHudChampionId, showToast]
  );

  const resetDraft = useCallback(() => {
    setDraft((prev) => ({
      ...DEFAULT_DRAFT,
      myLane: prev.myLane,
      duoMode: prev.duoMode,
      duoLane: prev.duoLane,
      fiveStack: prev.fiveStack,
    }));
    setSelectedHudChampionId(null);
    setBranchOverrideId(null);
    setStarterOverrideId(null);
    setRoleQuestActive(false);
    setScoreMode('auto');
  }, []);

  const togglePoolChampion = useCallback((championId: string) => {
    setProfile((prev) => {
      const exists = prev.championPool.includes(championId);
      const nextPool = exists
        ? prev.championPool.filter((id) => id !== championId)
        : [...prev.championPool, championId];

      if (isSupabaseConfigured && supabase && prev.isLoggedIn) {
        void supabase.from('profiles').update({ champion_pool: nextPool }).eq('id', prev.id);
      }
      return { ...prev, championPool: nextPool };
    });
  }, []);

  const recordMatchResult = useCallback(
    async (championId: string, result: 'win' | 'loss') => {
      const entry: MatchLog = {
        id: `m_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        userId: profile.id,
        lane: draft.myLane,
        pickedChampionId: championId,
        enemyLanerId: draft.enemies[draft.myLane],
        allyTeam: { ...draft.allies },
        enemyTeam: { ...draft.enemies },
        result,
        createdAt: new Date().toISOString(),
      };
      setMatchLogs((prev) => [entry, ...prev]);

      if (isSupabaseConfigured && supabase && profile.isLoggedIn) {
        await supabase.from('match_logs').insert({
          user_id: profile.id,
          lane: entry.lane,
          picked_champion_id: entry.pickedChampionId,
          enemy_laner_id: entry.enemyLanerId,
          ally_team: entry.allyTeam,
          enemy_team: entry.enemyTeam,
          result: entry.result,
        });
        fetchRemoteCommunityStats().then(setRemoteStats);
      }

      showToast(result === 'win' ? 'Vitória salva no Win Rate.' : 'Derrota salva no histórico.');
    },
    [draft, profile.id, profile.isLoggedIn, showToast]
  );

  const grantVipForPlan = useCallback(
    (plan: PlanId, serverVipUntil?: string | null) => {
      const durationDays = BRAND.plans[plan].durationDays;
      setProfile((prev) => ({
        ...prev,
        vipUntil: serverVipUntil ?? addVipDays(prev.vipUntil, durationDays),
      }));
      if (selectedHudChampionId) {
        const sig = buildDraftSignature(selectedHudChampionId);
        setUnlockedSignatures((prev) => (prev.includes(sig) ? prev : [...prev, sig]));
      }
      showToast(`${BRAND.plans[plan].name} ativo! VIP ilimitado liberado.`);
    },
    [buildDraftSignature, selectedHudChampionId, showToast]
  );

  const signInDemo = useCallback(
    (email: string) => {
      const updated: UserProfile = {
        ...profile,
        email: email.trim().toLowerCase(),
        isLoggedIn: true,
        demoMode: !isSupabaseConfigured,
      };
      setProfile(updated);
      showToast(`Conectado: ${updated.email} (Demo local).`);
      void tryClaimPendingReferral(updated);
    },
    [profile, showToast, tryClaimPendingReferral]
  );

  const signOut = useCallback(async () => {
    if (isSupabaseConfigured && supabase) await supabase.auth.signOut();
    setProfile((prev) => ({ ...prev, isLoggedIn: false, email: null }));
    showToast('Você saiu da conta.');
  }, [showToast]);

  return {
    profile,
    draft,
    matchLogs,
    communityStats,
    compAnalysis,
    recTab,
    setRecTab,
    scoreMode,
    setScoreMode,
    toggleFirstPickMode: () =>
      setScoreMode((m) => (m === 'first_pick' ? 'auto' : 'first_pick')),
    recommendationsPool,
    recommendationsGlobal,
    activeRecommendations,
    selectedHudChampionId,
    reactiveBuild,
    roleQuestActive,
    setRoleQuestActive,
    setBranchOverrideId,
    setStarterOverrideId,
    isHudPaywalled,
    isVip,
    remainingFreeUses,
    toast,
    showToast,
    setMyLane,
    toggleDuoMode,
    setDuoLane,
    toggleFiveStack,
    setDraftSlot,
    toggleBanChampion,
    clearBans,
    swapLanes,
    copyShareDraftLink,
    resetDraft,
    togglePoolChampion,
    openMatchHUD,
    closeMatchHUD,
    recordMatchResult,
    grantVipForPlan,
    signInDemo,
    signOut,
  };
}
