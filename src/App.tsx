import { AnimatePresence, motion } from 'framer-motion';
import { useState } from 'react';
import { AuthModal } from './components/AuthModal';
import { ChampionPicker } from './components/ChampionPicker';
import { DraftBoard, type ActiveSlot } from './components/DraftBoard';
import { Header } from './components/Header';
import { HistoryModal } from './components/HistoryModal';
import { MatchHUD } from './components/MatchHUD';
import { PaywallModal } from './components/PaywallModal';
import { PoolDrawer } from './components/PoolDrawer';
import { RecommendationsPanel } from './components/RecommendationsPanel';
import { ReferralModal } from './components/ReferralModal';
import { WebViewBanner } from './components/WebViewBanner';
import { CHAMPIONS } from './data';
import { LANES_ORDER, type Lane } from './engine/types';
import { useAppState } from './hooks/useAppState';

export function App() {
  const state = useAppState();
  const [activeSlot, setActiveSlot] = useState<ActiveSlot | null>(null);
  const [poolOpen, setPoolOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [paywallOpen, setPaywallOpen] = useState(false);
  const [referralOpen, setReferralOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);

  const poolCountInLane = CHAMPIONS.filter(
    (c) => c.lanes.includes(state.draft.myLane) && state.profile.championPool.includes(c.id)
  ).length;

  const handlePickFromSheet = (championId: string) => {
    if (!activeSlot) return;
    const { side, lane } = activeSlot;
    state.setDraftSlot(side, lane, championId);

    const nextEnemies = { ...state.draft.enemies };
    if (side === 'enemies') {
      nextEnemies[lane] = championId;
    } else {
      for (const l of LANES_ORDER) {
        if (nextEnemies[l] === championId) nextEnemies[l] = null;
      }
    }
    const nextEmptyEnemyLane = LANES_ORDER.find((l) => nextEnemies[l] === null);
    if (nextEmptyEnemyLane) setActiveSlot({ side: 'enemies', lane: nextEmptyEnemyLane });
    else setActiveSlot(null);
  };

  const handleClearActiveSlot = () => {
    if (!activeSlot) return;
    state.setDraftSlot(activeSlot.side, activeSlot.lane, null);
  };

  const handleQuickPickEnemy = () => {
    const preferredLane: Lane = !state.draft.enemies[state.draft.myLane]
      ? state.draft.myLane
      : LANES_ORDER.find((l) => !state.draft.enemies[l]) ?? state.draft.myLane;
    setActiveSlot({ side: 'enemies', lane: preferredLane });
  };

  return (
    <div className="min-h-dvh flex flex-col bg-[#08090C]">
      <WebViewBanner />

      <Header
        draft={state.draft}
        profile={state.profile}
        isVip={state.isVip}
        remainingFreeUses={state.remainingFreeUses}
        onSelectLane={state.setMyLane}
        onToggleDuo={state.toggleDuoMode}
        onSelectDuoLane={state.setDuoLane}
        onToggleFiveStack={state.toggleFiveStack}
        onOpenPool={() => setPoolOpen(true)}
        onOpenAuth={() => setAuthOpen(true)}
        onOpenReferral={() => setReferralOpen(true)}
        onOpenHistory={() => setHistoryOpen(true)}
        onOpenPaywall={() => setPaywallOpen(true)}
      />

      <main className="flex-1 w-full max-w-[1360px] mx-auto px-3 sm:px-5 py-3 sm:py-5">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <div className="lg:col-span-5 lg:sticky lg:top-[76px]">
            <DraftBoard
              draft={state.draft}
              analysis={state.compAnalysis}
              activeSlot={activeSlot}
              onSlotClick={(side, lane) => setActiveSlot({ side, lane })}
              onClearSlot={(side, lane) => state.setDraftSlot(side, lane, null)}
              onReset={state.resetDraft}
            />
          </div>

          <div className="lg:col-span-7 min-w-0">
            {state.reactiveBuild ? (
              <MatchHUD
                build={state.reactiveBuild}
                draft={state.draft}
                isPaywalled={state.isHudPaywalled}
                onBack={state.closeMatchHUD}
                onSelectBranch={state.setBranchOverrideId}
                onSelectStarter={state.setStarterOverrideId}
                onToggleRoleQuest={() => state.setRoleQuestActive((v) => !v)}
                onOpenPaywall={() => setPaywallOpen(true)}
                onOpenReferral={() => setReferralOpen(true)}
                onRecordResult={state.recordMatchResult}
              />
            ) : (
              <RecommendationsPanel
                draft={state.draft}
                enemyCount={state.compAnalysis.enemyCount}
                tab={state.recTab}
                onTabChange={state.setRecTab}
                scoreMode={state.scoreMode}
                onToggleFirstPick={state.toggleFirstPickMode}
                recommendations={state.activeRecommendations}
                poolCountInLane={poolCountInLane}
                selectedHudChampionId={state.selectedHudChampionId}
                onSelectChampion={state.openMatchHUD}
                onOpenPool={() => setPoolOpen(true)}
                onQuickPickEnemy={handleQuickPickEnemy}
              />
            )}
          </div>
        </div>
      </main>

      <ChampionPicker
        activeSlot={activeSlot}
        draft={state.draft}
        pool={state.profile.championPool}
        onPick={handlePickFromSheet}
        onOpenHud={(championId) => {
          setActiveSlot(null);
          state.openMatchHUD(championId);
        }}
        onClearSlot={handleClearActiveSlot}
        onClose={() => setActiveSlot(null)}
      />

      <PoolDrawer
        open={poolOpen}
        pool={state.profile.championPool}
        initialLane={state.draft.myLane}
        onToggleChampion={state.togglePoolChampion}
        onClose={() => setPoolOpen(false)}
      />

      <AuthModal
        open={authOpen}
        profile={state.profile}
        onClose={() => setAuthOpen(false)}
        onDemoSignIn={state.signInDemo}
        onSignOut={state.signOut}
      />

      <PaywallModal
        open={paywallOpen}
        profile={state.profile}
        isVip={state.isVip}
        onClose={() => setPaywallOpen(false)}
        onPaymentApproved={state.grantVipForPlan}
      />

      <ReferralModal
        open={referralOpen}
        profile={state.profile}
        onClose={() => setReferralOpen(false)}
      />

      <HistoryModal
        open={historyOpen}
        logs={state.matchLogs}
        onClose={() => setHistoryOpen(false)}
      />

      <AnimatePresence>
        {state.toast && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[60] max-w-[92vw] px-4 py-2.5 rounded-lg bg-[#181B22] border border-[#D4A94E]/50 text-xs font-semibold text-[#F8FAFC] shadow-2xl text-center"
          >
            {state.toast}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default App;
