import { Plus, RotateCcw, X } from 'lucide-react';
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

export interface ActiveSlot {
  side: 'allies' | 'enemies';
  lane: Lane;
}

interface DraftBoardProps {
  draft: DraftState;
  analysis: CompAnalysis;
  activeSlot: ActiveSlot | null;
  onSlotClick: (side: 'allies' | 'enemies', lane: Lane) => void;
  onClearSlot: (side: 'allies' | 'enemies', lane: Lane) => void;
  onReset: () => void;
}

export function DraftBoard({
  draft,
  analysis,
  activeSlot,
  onSlotClick,
  onClearSlot,
  onReset,
}: DraftBoardProps) {
  const hasAny = analysis.allyCount > 0 || analysis.enemyCount > 0;

  const renderSlot = (side: 'allies' | 'enemies', lane: Lane) => {
    const champId = side === 'allies' ? draft.allies[lane] : draft.enemies[lane];
    const champ = champId ? CHAMPION_BY_ID[champId] : null;
    const isFocused = activeSlot?.side === side && activeSlot?.lane === lane;
    const isMySlot = side === 'allies' && lane === draft.myLane;
    const isEnemyLane = side === 'enemies' && lane === draft.myLane;
    const isDuo = side === 'allies' && draft.duoMode && lane === draft.duoLane;

    return (
      <div key={`${side}-${lane}`} className="relative group">
        <button
          type="button"
          onClick={() => onSlotClick(side, lane)}
          className={`w-full flex flex-col items-center gap-1 p-1.5 rounded-lg transition relative ${
            isFocused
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

        {champ && (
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
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-3 text-[11px] font-bold uppercase tracking-wider tabular">
          <span className="text-[#10B981] flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-[#10B981]" />
            Aliados {analysis.allyCount}/5
          </span>
          <span className="text-[#F43F5E] flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-[#F43F5E]" />
            Inimigos {analysis.enemyCount}/5
          </span>
        </div>

        <button
          type="button"
          onClick={onReset}
          disabled={!hasAny}
          className="text-[11px] font-semibold px-2 py-1 rounded text-slate-400 hover:text-white disabled:opacity-30 flex items-center gap-1 transition"
        >
          <RotateCcw className="w-3 h-3" />
          Limpar
        </button>
      </div>

      <div className="space-y-2">
        <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
          {LANES_ORDER.map((lane) => renderSlot('allies', lane))}
        </div>

        <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
          {LANES_ORDER.map((lane) => renderSlot('enemies', lane))}
        </div>
      </div>

      <CompXRay analysis={analysis} />
    </section>
  );
}
