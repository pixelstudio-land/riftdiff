import { ArrowLeftRight, Ban, Link2, Plus, RotateCcw, X } from 'lucide-react';
import { useState } from 'react';
import { CHAMPION_BY_ID } from '../data';
import {
  LANE_META,
  LANES_ORDER,
  type CompAnalysis,
  type DraftState,
  type Lane,
} from '../engine/types';
import { ChampionAvatar } from './ChampionAvatar';
import { CompXRay } from './CompXRay';
import { LaneIcon } from './LaneIcon';

export type ActiveSlot =
  | { side: 'allies' | 'enemies'; lane: Lane }
  | { side: 'bans' };

interface DraftBoardProps {
  draft: DraftState;
  analysis: CompAnalysis;
  activeSlot: ActiveSlot | null;
  onSlotClick: (slot: ActiveSlot) => void;
  onClearSlot: (side: 'allies' | 'enemies', lane: Lane) => void;
  onSwapLanes: (side: 'allies' | 'enemies', laneA: Lane, laneB: Lane) => void;
  onToggleBan: (championId: string) => void;
  onClearBans: () => void;
  onCopyShareLink: () => void;
  onReset: () => void;
}

export function DraftBoard({
  draft,
  analysis,
  activeSlot,
  onSlotClick,
  onClearSlot,
  onSwapLanes,
  onToggleBan,
  onClearBans,
  onCopyShareLink,
  onReset,
}: DraftBoardProps) {
  const [swapMode, setSwapMode] = useState(false);
  const [swapSource, setSwapSource] = useState<{ side: 'allies' | 'enemies'; lane: Lane } | null>(null);

  const bans = draft.bans ?? [];
  const hasAny = analysis.allyCount > 0 || analysis.enemyCount > 0 || bans.length > 0;

  const handleSlotTap = (side: 'allies' | 'enemies', lane: Lane) => {
    if (!swapMode) {
      onSlotClick({ side, lane });
      return;
    }
    if (!swapSource) {
      setSwapSource({ side, lane });
      return;
    }
    if (swapSource.side === side && swapSource.lane === lane) {
      setSwapSource(null);
      return;
    }
    if (swapSource.side === side) {
      onSwapLanes(side, swapSource.lane, lane);
      setSwapSource(null);
      setSwapMode(false);
    } else {
      setSwapSource({ side, lane });
    }
  };

  const renderSlot = (side: 'allies' | 'enemies', lane: Lane) => {
    const champId = side === 'allies' ? draft.allies[lane] : draft.enemies[lane];
    const champ = champId ? CHAMPION_BY_ID[champId] : null;
    const isFocused =
      activeSlot &&
      activeSlot.side !== 'bans' &&
      activeSlot.side === side &&
      activeSlot.lane === lane;
    const isSwapOrigin = swapSource?.side === side && swapSource?.lane === lane;
    const isSwapTarget = swapMode && swapSource && swapSource.side === side && swapSource.lane !== lane;
    const isMySlot = side === 'allies' && lane === draft.myLane;
    const isEnemyLane = side === 'enemies' && lane === draft.myLane;
    const isDuo = side === 'allies' && draft.duoMode && lane === draft.duoLane;

    return (
      <div key={`${side}-${lane}`} className="relative group">
        <button
          type="button"
          onClick={() => handleSlotTap(side, lane)}
          className={`w-full flex flex-col items-center gap-1 p-1.5 rounded-lg transition relative touch-manipulation ${
            isSwapOrigin
              ? 'bg-[#D4A94E]/20 ring-2 ring-[#D4A94E]'
              : isSwapTarget
                ? 'bg-[#10B981]/10 ring-1 ring-dashed ring-[#10B981]/70 hover:bg-[#10B981]/20'
                : isFocused
                  ? side === 'allies'
                    ? 'bg-[#10B981]/15 ring-2 ring-[#10B981]'
                    : 'bg-[#F43F5E]/15 ring-2 ring-[#F43F5E]'
                  : isMySlot
                    ? 'bg-[#D4A94E]/10 ring-1 ring-[#D4A94E]/60 hover:bg-[#D4A94E]/15'
                    : isEnemyLane
                      ? 'bg-[#F43F5E]/[0.07] ring-1 ring-[#F43F5E]/35 hover:ring-[#F43F5E]/70'
                      : 'bg-[#181B22] ring-1 ring-white/[0.06] hover:ring-white/20'
          }`}
        >
          <div className="flex items-center gap-1 text-[9px] font-bold uppercase tracking-wider text-slate-400">
            <LaneIcon
              lane={lane}
              className={`w-2.5 h-2.5 ${
                side === 'allies' ? 'text-[#10B981]' : 'text-[#F43F5E]'
              }`}
            />
            <span className={isMySlot ? 'text-[#D4A94E]' : isEnemyLane ? 'text-[#FB7185]' : undefined}>
              {LANE_META[lane].short}
            </span>
          </div>

          {champ ? (
            <div className="relative">
              <ChampionAvatar
                champion={champ}
                size="lg"
                ring={side === 'allies' ? (isMySlot ? 'gold' : 'edge') : 'danger'}
                className="w-10 h-10 sm:w-12 sm:h-12"
              />
              {(isMySlot || isEnemyLane || isDuo) && (
                <span
                  className={`absolute -bottom-1 left-1/2 -translate-x-1/2 px-1 rounded text-[7px] font-extrabold uppercase tracking-wider leading-tight border ${
                    isMySlot
                      ? 'bg-[#D4A94E] text-[#08090C] border-[#08090C]'
                      : isEnemyLane
                        ? 'bg-[#F43F5E] text-white border-[#08090C]'
                        : 'bg-[#10B981] text-[#08090C] border-[#08090C]'
                  }`}
                >
                  {isMySlot ? 'Você' : isEnemyLane ? 'Rival' : 'Duo'}
                </span>
              )}
            </div>
          ) : (
            <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-md border border-dashed border-white/15 bg-[#08090C]/60 flex items-center justify-center text-slate-500">
              <Plus className="w-4 h-4" />
            </div>
          )}

          <span
            className={`text-[10px] font-semibold truncate w-full text-center leading-tight ${
              champ ? 'text-[#F8FAFC]' : isMySlot ? 'text-[#D4A94E]' : isDuo ? 'text-[#10B981]' : 'text-slate-500'
            }`}
          >
            {champ ? champ.name : isMySlot ? 'Você' : isDuo ? 'Duo' : '—'}
          </span>
        </button>

        {champ && !swapMode && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onClearSlot(side, lane);
            }}
            aria-label={`Remover ${champ.name}`}
            className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-[#08090C] border border-white/25 text-slate-300 hover:bg-[#F43F5E] hover:border-[#F43F5E] hover:text-white flex items-center justify-center transition z-10 touch-manipulation"
          >
            <X className="w-2.5 h-2.5" />
          </button>
        )}
      </div>
    );
  };

  return (
    <section className="pro-surface rounded-xl p-3 space-y-2.5">
      <div className="flex items-center justify-between gap-1.5 flex-wrap">
        <div className="flex items-center gap-2.5 text-[11px] font-bold uppercase tracking-wider tabular">
          <span className="text-[#10B981] flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-[#10B981]" />
            Aliados {analysis.allyCount}/5
          </span>
          <span className="text-[#F43F5E] flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-[#F43F5E]" />
            Inimigos {analysis.enemyCount}/5
          </span>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => {
              setSwapMode((v) => !v);
              setSwapSource(null);
            }}
            disabled={analysis.allyCount === 0 && analysis.enemyCount === 0}
            title="Trocar campeões de rota (Flex Swap)"
            className={`text-[11px] font-semibold px-2 py-1 rounded flex items-center gap-1 transition touch-manipulation disabled:opacity-30 ${
              swapMode
                ? 'bg-[#D4A94E]/20 text-[#E5C170] border border-[#D4A94E]/50'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <ArrowLeftRight className="w-3 h-3" />
            <span>{swapMode ? (swapSource ? 'Destino' : 'Origem') : 'Mover'}</span>
          </button>

          <button
            type="button"
            onClick={onCopyShareLink}
            disabled={!hasAny}
            title="Copiar link do draft pro Duo"
            className="text-[11px] font-semibold px-2 py-1 rounded text-slate-400 hover:text-[#34D399] disabled:opacity-30 flex items-center gap-1 transition touch-manipulation"
          >
            <Link2 className="w-3 h-3" />
            <span className="hidden sm:inline">Link</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setSwapMode(false);
              setSwapSource(null);
              onReset();
            }}
            disabled={!hasAny}
            className="text-[11px] font-semibold px-2 py-1 rounded text-slate-400 hover:text-white disabled:opacity-30 flex items-center gap-1 transition touch-manipulation"
          >
            <RotateCcw className="w-3 h-3" />
            <span className="hidden sm:inline">Limpar</span>
          </button>
        </div>
      </div>

      {swapMode && (
        <div className="text-[11px] px-2.5 py-1.5 rounded-lg bg-[#D4A94E]/10 border border-[#D4A94E]/35 text-[#E5C170] flex items-center justify-between">
          <span>
            {swapSource
              ? `Toque na rota de destino (${swapSource.side === 'allies' ? 'Aliados' : 'Inimigos'}).`
              : 'Toque em 2 slots do mesmo time para trocar as rotas (Flex).'}
          </span>
          <button
            type="button"
            onClick={() => {
              setSwapMode(false);
              setSwapSource(null);
            }}
            className="font-bold underline ml-2 shrink-0"
          >
            Cancelar
          </button>
        </div>
      )}

      <div className="space-y-2">
        <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
          {LANES_ORDER.map((lane) => renderSlot('allies', lane))}
        </div>

        <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
          {LANES_ORDER.map((lane) => renderSlot('enemies', lane))}
        </div>
      </div>

      {/* Compact Lobby Bans Strip */}
      <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/[0.06] flex-wrap">
        <div className="flex items-center gap-1.5 flex-wrap min-w-0">
          <button
            type="button"
            onClick={() => onSlotClick({ side: 'bans' })}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider border transition touch-manipulation ${
              activeSlot?.side === 'bans'
                ? 'bg-[#F43F5E]/20 border-[#F43F5E] text-[#FB7185]'
                : 'bg-[#181B22] border-white/[0.08] text-slate-300 hover:border-[#F43F5E]/50 hover:text-white'
            }`}
          >
            <Ban className="w-3 h-3 text-[#FB7185]" />
            Bans {bans.length > 0 ? `(${bans.length})` : '+'}
          </button>

          {bans.map((bid) => {
            const bChamp = CHAMPION_BY_ID[bid];
            if (!bChamp) return null;
            return (
              <button
                key={bid}
                type="button"
                onClick={() => onToggleBan(bid)}
                title={`Remover ban: ${bChamp.name}`}
                className="relative group/ban flex items-center gap-1 pr-1.5 pl-0.5 py-0.5 rounded-full bg-[#181B22] border border-[#F43F5E]/35 hover:border-[#F43F5E] text-[10px] font-semibold text-slate-300 touch-manipulation"
              >
                <ChampionAvatar champion={bChamp} size="xs" rounded="circle" className="opacity-75" />
                <span className="max-w-[54px] truncate line-through decoration-[#F43F5E]/70">
                  {bChamp.name}
                </span>
                <X className="w-2.5 h-2.5 text-[#FB7185]" />
              </button>
            );
          })}
        </div>

        {bans.length > 0 && (
          <button
            type="button"
            onClick={onClearBans}
            className="text-[10px] font-semibold text-slate-500 hover:text-slate-300 shrink-0"
          >
            Limpar bans
          </button>
        )}
      </div>

      <CompXRay analysis={analysis} />
    </section>
  );
}
