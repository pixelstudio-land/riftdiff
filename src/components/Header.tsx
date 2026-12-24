import { Crown, Gift, History, Layers, LogIn, MoreVertical, ShieldCheck, Users } from 'lucide-react';
import { useState } from 'react';
import { BRAND } from '../config/brand';
import { LANE_META, LANES_ORDER, type DraftState, type Lane, type UserProfile } from '../engine/types';
import { LaneIcon } from './LaneIcon';

interface HeaderProps {
  draft: DraftState;
  profile: UserProfile;
  isVip: boolean;
  remainingFreeUses: number;
  onSelectLane: (lane: Lane) => void;
  onToggleDuo: () => void;
  onSelectDuoLane: (lane: Lane) => void;
  onToggleFiveStack: () => void;
  onOpenPool: () => void;
  onOpenAuth: () => void;
  onOpenReferral: () => void;
  onOpenHistory: () => void;
  onOpenPaywall: () => void;
}

export function Header({
  draft,
  profile,
  isVip,
  remainingFreeUses,
  onSelectLane,
  onToggleDuo,
  onSelectDuoLane,
  onToggleFiveStack,
  onOpenPool,
  onOpenAuth,
  onOpenReferral,
  onOpenHistory,
  onOpenPaywall,
}: HeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-30 bg-[#08090C]/95 backdrop-blur-sm border-b border-white/[0.07]">
      <div className="max-w-[1360px] mx-auto px-2.5 sm:px-5 h-14 flex items-center justify-between gap-2">
        {/* Left: Brand Emblem + Always-Visible Watermark Name */}
        <div className="flex items-center gap-2 shrink-0">
          <div className="w-7 h-7 rounded bg-[#181B22] border border-[#D4A94E]/60 flex items-center justify-center shrink-0">
            <span className="font-telemetry font-extrabold text-[15px] text-[#D4A94E] leading-none">
              {BRAND.name.slice(0, 1)}
            </span>
          </div>
          <span className="font-telemetry font-extrabold text-[17px] sm:text-[21px] tracking-wide text-[#F8FAFC] leading-none whitespace-nowrap">
            {BRAND.name}
          </span>
        </div>

        {/* Center: 5 Clean Lane Tabs — never clips at any viewport width */}
        <nav
          aria-label="Minha Rota"
          className="flex items-center gap-0.5 bg-[#111318] p-0.5 sm:p-1 rounded-lg border border-white/[0.06] shrink-0"
        >
          {LANES_ORDER.map((lane) => {
            const active = draft.myLane === lane;
            return (
              <button
                key={lane}
                type="button"
                onClick={() => onSelectLane(lane)}
                title={LANE_META[lane].description}
                className={`flex items-center gap-1.5 px-1.5 sm:px-2 xl:px-2.5 py-1.5 rounded-md text-xs font-semibold transition touch-manipulation ${
                  active
                    ? 'bg-[#F8FAFC] text-[#08090C]'
                    : 'text-slate-400 hover:text-[#F8FAFC] hover:bg-white/[0.05]'
                }`}
              >
                <LaneIcon lane={lane} className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden md:inline xl:hidden font-telemetry tracking-wide">
                  {LANE_META[lane].short}
                </span>
                <span className="hidden xl:inline">{LANE_META[lane].label}</span>
              </button>
            );
          })}
        </nav>

        {/* Right: Minimal High-Signal Controls */}
        <div className="flex items-center gap-1.5 shrink-0 relative">
          <button
            type="button"
            onClick={onOpenPool}
            className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-[#111318] border border-white/[0.08] hover:border-white/20 text-xs font-semibold text-[#F8FAFC] transition"
          >
            <Layers className="w-3.5 h-3.5 text-[#D4A94E]" />
            <span>Pool</span>
            <span className="tabular text-[#D4A94E]">{profile.championPool.length}</span>
          </button>

          <button
            type="button"
            onClick={onToggleDuo}
            title="Modo Duo"
            className={`hidden sm:flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-semibold border transition ${
              draft.duoMode
                ? 'bg-[#10B981]/15 border-[#10B981]/60 text-[#34D399]'
                : 'bg-[#111318] border-white/[0.08] text-slate-300 hover:text-white'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>Duo</span>
          </button>

          <button
            type="button"
            onClick={onOpenPaywall}
            aria-label={
              isVip
                ? 'VIP ativo'
                : `${remainingFreeUses} ${remainingFreeUses === 1 ? 'análise grátis restante' : 'análises grátis restantes'}`
            }
            className={`px-2.5 py-1.5 rounded-md text-xs font-bold tabular flex items-center gap-1 border transition ${
              isVip
                ? 'bg-[#D4A94E]/15 border-[#D4A94E]/60 text-[#E5C170]'
                : remainingFreeUses === 0
                  ? 'bg-[#F43F5E]/15 border-[#F43F5E]/60 text-[#FB7185]'
                  : 'bg-[#111318] border-white/[0.1] text-[#F8FAFC] hover:border-[#D4A94E]/50'
            }`}
          >
            <Crown className="w-3.5 h-3.5" />
            <span>{isVip ? 'VIP' : `${remainingFreeUses}/${BRAND.freeDailyAnalyses}`}</span>
          </button>

          <button
            type="button"
            onClick={() => setMenuOpen((o) => !o)}
            aria-label="Abrir menu"
            className="p-2 rounded-md bg-[#111318] border border-white/[0.08] text-slate-300 hover:text-white hover:border-white/20 transition"
          >
            <MoreVertical className="w-4 h-4" />
          </button>

          {menuOpen && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setMenuOpen(false)} />
              <div className="absolute right-0 top-12 w-56 z-50 rounded-xl bg-[#181B22] border border-white/10 shadow-2xl p-1.5 space-y-0.5 text-xs font-medium">
                <button
                  type="button"
                  onClick={() => {
                    onOpenPool();
                    setMenuOpen(false);
                  }}
                  className="w-full sm:hidden px-3 py-2 rounded-lg flex items-center justify-between text-[#F8FAFC] hover:bg-white/[0.06]"
                >
                  <span className="flex items-center gap-2">
                    <Layers className="w-3.5 h-3.5 text-[#D4A94E]" />
                    Minha Pool
                  </span>
                  <span className="tabular text-[#D4A94E]">{profile.championPool.length}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onToggleDuo();
                    setMenuOpen(false);
                  }}
                  className="w-full sm:hidden px-3 py-2 rounded-lg flex items-center justify-between text-[#F8FAFC] hover:bg-white/[0.06]"
                >
                  <span className="flex items-center gap-2">
                    <Users className="w-3.5 h-3.5 text-[#10B981]" />
                    Modo Duo
                  </span>
                  <span className={draft.duoMode ? 'text-[#10B981]' : 'text-slate-500'}>
                    {draft.duoMode ? 'ON' : 'OFF'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onToggleFiveStack();
                    setMenuOpen(false);
                  }}
                  className="w-full px-3 py-2 rounded-lg flex items-center justify-between text-[#F8FAFC] hover:bg-white/[0.06]"
                >
                  <span>Comp Fechada 5x5</span>
                  <span className={draft.fiveStack ? 'text-[#D4A94E] font-bold' : 'text-slate-500'}>
                    {draft.fiveStack ? 'ON' : 'OFF'}
                  </span>
                </button>

                <div className="h-px bg-white/[0.06] my-1" />

                <button
                  type="button"
                  onClick={() => {
                    onOpenReferral();
                    setMenuOpen(false);
                  }}
                  className="w-full px-3 py-2 rounded-lg flex items-center gap-2 text-[#34D399] hover:bg-white/[0.06]"
                >
                  <Gift className="w-3.5 h-3.5" />
                  Chama o Duo (+3d VIP)
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onOpenHistory();
                    setMenuOpen(false);
                  }}
                  className="w-full px-3 py-2 rounded-lg flex items-center gap-2 text-[#F8FAFC] hover:bg-white/[0.06]"
                >
                  <History className="w-3.5 h-3.5 text-slate-400" />
                  Histórico de Partidas
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onOpenAuth();
                    setMenuOpen(false);
                  }}
                  className="w-full px-3 py-2 rounded-lg flex items-center gap-2 text-[#F8FAFC] hover:bg-white/[0.06]"
                >
                  {profile.isLoggedIn ? (
                    <>
                      <ShieldCheck className="w-3.5 h-3.5 text-[#10B981]" />
                      <span className="truncate">{profile.email || 'Minha Conta'}</span>
                    </>
                  ) : (
                    <>
                      <LogIn className="w-3.5 h-3.5 text-slate-400" />
                      Entrar / Sincronizar
                    </>
                  )}
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Inline Duo Lane Strip when Duo Mode active */}
      {draft.duoMode && (
        <div className="border-t border-white/[0.06] bg-[#111318]/90">
          <div className="max-w-[1360px] mx-auto px-3 sm:px-5 py-1.5 flex items-center gap-2 overflow-x-auto no-scrollbar">
            <span className="text-[11px] font-semibold text-[#10B981] shrink-0">Rota do Duo:</span>
            {LANES_ORDER.filter((l) => l !== draft.myLane).map((lane) => {
              const selected = draft.duoLane === lane;
              return (
                <button
                  key={lane}
                  type="button"
                  onClick={() => onSelectDuoLane(lane)}
                  className={`px-2 py-0.5 rounded text-[11px] font-semibold flex items-center gap-1 border shrink-0 transition ${
                    selected
                      ? 'bg-[#10B981]/20 border-[#10B981]/60 text-[#F8FAFC]'
                      : 'border-white/[0.08] text-slate-400 hover:text-white'
                  }`}
                >
                  <LaneIcon lane={lane} className="w-3 h-3" />
                  {LANE_META[lane].label}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </header>
  );
}
