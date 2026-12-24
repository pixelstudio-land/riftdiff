import { AnimatePresence, motion } from 'framer-motion';
import { Ban, Search, Star, Swords, Trash2, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { CHAMPION_BY_ID, CHAMPIONS } from '../data';
import { COMBAT_ROLE_LABELS, LANE_META, LANES_ORDER, type DraftState, type Lane } from '../engine/types';
import { ChampionAvatar } from './ChampionAvatar';
import type { ActiveSlot } from './DraftBoard';
import { LaneIcon } from './LaneIcon';

interface ChampionPickerProps {
  activeSlot: ActiveSlot | null;
  draft: DraftState;
  pool: string[];
  onPick: (championId: string) => void;
  onToggleBan: (championId: string) => void;
  onOpenHud?: (championId: string) => void;
  onClearSlot: () => void;
  onClose: () => void;
}

function normalizeSearch(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

export function ChampionPicker({
  activeSlot,
  draft,
  pool,
  onPick,
  onToggleBan,
  onOpenHud,
  onClearSlot,
  onClose,
}: ChampionPickerProps) {
  const [search, setSearch] = useState('');
  const [laneFilter, setLaneFilter] = useState<Lane | 'all'>('all');
  const inputRef = useRef<HTMLInputElement>(null);

  const isBanMode = activeSlot?.side === 'bans';

  useEffect(() => {
    if (activeSlot) {
      setLaneFilter(activeSlot.side === 'bans' ? 'all' : activeSlot.lane);
      setSearch('');
      setTimeout(() => {
        if (window.innerWidth >= 1024) inputRef.current?.focus();
      }, 120);
    }
  }, [activeSlot]);

  const pickedSet = useMemo(() => {
    const set = new Set<string>();
    for (const l of LANES_ORDER) {
      if (draft.allies[l]) set.add(draft.allies[l]!);
      if (draft.enemies[l]) set.add(draft.enemies[l]!);
    }
    return set;
  }, [draft]);

  const bannedSet = useMemo(() => new Set(draft.bans ?? []), [draft.bans]);
  const poolSet = useMemo(() => new Set(pool), [pool]);

  const filtered = useMemo(() => {
    const q = normalizeSearch(search.trim());
    return CHAMPIONS.filter((c) => {
      if (laneFilter !== 'all' && !c.lanes.includes(laneFilter)) return false;
      if (!q) return true;
      const nName = normalizeSearch(c.name);
      const nId = normalizeSearch(c.id);
      const nKey = normalizeSearch(c.ddragonKey);
      return nName.includes(q) || nId.includes(q) || nKey.includes(q);
    }).sort((a, b) => {
      const aPrimary = laneFilter !== 'all' && a.primaryLane === laneFilter ? 1 : 0;
      const bPrimary = laneFilter !== 'all' && b.primaryLane === laneFilter ? 1 : 0;
      if (aPrimary !== bPrimary) return bPrimary - aPrimary;
      return b.baseMetaScore - a.baseMetaScore;
    });
  }, [search, laneFilter]);

  const currentChampId =
    activeSlot && activeSlot.side !== 'bans'
      ? activeSlot.side === 'allies'
        ? draft.allies[activeSlot.lane]
        : draft.enemies[activeSlot.lane]
      : null;

  return (
    <AnimatePresence>
      {activeSlot && (
        <>
          <motion.div
            key="picker-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            onClick={onClose}
            className="fixed inset-0 z-40 bg-black/70"
          />

          <motion.div
            key="picker-sheet"
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 32, stiffness: 380 }}
            className="fixed inset-x-0 bottom-0 lg:inset-x-auto lg:left-5 lg:bottom-5 lg:top-20 lg:w-[410px] z-50 bg-[#111318] border border-white/10 rounded-t-2xl lg:rounded-2xl flex flex-col max-h-[78dvh] lg:max-h-none shadow-2xl overflow-hidden"
          >
            <div className="px-4 py-3 border-b border-white/[0.07] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider">
                {isBanMode ? (
                  <>
                    <Ban className="w-3.5 h-3.5 text-[#FB7185]" />
                    <span className="text-[#FB7185]">Banir no Lobby ({bannedSet.size}/10)</span>
                  </>
                ) : (
                  <>
                    <span
                      className={`w-2 h-2 rounded-full ${
                        activeSlot.side === 'allies' ? 'bg-[#10B981]' : 'bg-[#F43F5E]'
                      }`}
                    />
                    <span
                      className={activeSlot.side === 'allies' ? 'text-[#34D399]' : 'text-[#FB7185]'}
                    >
                      {activeSlot.side === 'allies' ? 'Aliado' : 'Inimigo'}
                    </span>
                    <span className="text-slate-600">·</span>
                    <span className="text-[#F8FAFC] flex items-center gap-1">
                      <LaneIcon lane={activeSlot.lane} className="w-3.5 h-3.5 text-[#D4A94E]" />
                      {LANE_META[activeSlot.lane].label}
                    </span>
                  </>
                )}
              </div>

              <div className="flex items-center gap-1">
                {currentChampId && (
                  <button
                    type="button"
                    onClick={onClearSlot}
                    aria-label="Limpar slot"
                    className="p-1.5 rounded-md bg-[#F43F5E]/15 text-[#FB7185] hover:bg-[#F43F5E]/25"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
                {isBanMode && (
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-2.5 py-1 rounded-md bg-[#F8FAFC] text-[#08090C] text-[11px] font-bold"
                  >
                    Concluir
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Fechar seletor"
                  className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-white/[0.06]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {activeSlot.side === 'allies' &&
              activeSlot.lane === draft.myLane &&
              currentChampId &&
              CHAMPION_BY_ID[currentChampId] &&
              onOpenHud && (
                <button
                  type="button"
                  onClick={() => onOpenHud(currentChampId)}
                  className="mx-4 mt-2.5 px-3 py-2 rounded-lg bg-[#D4A94E] hover:bg-[#E5C170] text-[#08090C] text-xs font-bold flex items-center justify-center gap-1.5 transition touch-manipulation"
                >
                  <Swords className="w-3.5 h-3.5" />
                  Ver Build &amp; Plano de {CHAMPION_BY_ID[currentChampId].name} →
                </button>
              )}

            <div className="px-4 py-2.5 space-y-2 border-b border-white/[0.06] bg-[#08090C]/40">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  ref={inputRef}
                  id="champion-search"
                  name="champion-search"
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={isBanMode ? 'Buscar campeão pra banir...' : 'Buscar campeão...'}
                  className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#181B22] border border-white/[0.08] focus:border-[#D4A94E] focus:outline-none text-sm text-[#F8FAFC] placeholder:text-slate-500"
                />
              </div>

              <div className="grid grid-cols-3 sm:grid-cols-6 gap-1">
                <button
                  type="button"
                  onClick={() => setLaneFilter('all')}
                  className={`px-2 py-1 rounded text-[11px] font-semibold border transition justify-center flex items-center ${
                    laneFilter === 'all'
                      ? 'bg-[#F8FAFC] border-[#F8FAFC] text-[#08090C]'
                      : 'border-white/[0.08] text-slate-400 hover:text-white'
                  }`}
                >
                  Todas
                </button>
                {LANES_ORDER.map((lane) => (
                  <button
                    key={lane}
                    type="button"
                    onClick={() => setLaneFilter(lane)}
                    className={`px-1.5 py-1 rounded text-[11px] font-semibold border flex items-center justify-center gap-1 transition ${
                      laneFilter === lane
                        ? 'bg-[#F8FAFC] border-[#F8FAFC] text-[#08090C]'
                        : 'border-white/[0.08] text-slate-400 hover:text-white'
                    }`}
                  >
                    <LaneIcon lane={lane} className="w-3 h-3 shrink-0" />
                    <span className="truncate">{LANE_META[lane].short}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-3.5 safe-bottom overscroll-contain">
              {filtered.length === 0 ? (
                <p className="text-center text-sm text-slate-500 py-8">
                  Nenhum campeão para "{search}".
                </p>
              ) : (
                <div className="grid grid-cols-4 gap-2">
                  {filtered.map((champ) => {
                    const isPicked = pickedSet.has(champ.id) && champ.id !== currentChampId;
                    const isBanned = bannedSet.has(champ.id);
                    const isCurrent = champ.id === currentChampId;
                    const inPool = poolSet.has(champ.id);

                    return (
                      <button
                        key={champ.id}
                        type="button"
                        onClick={() => (isBanMode ? onToggleBan(champ.id) : onPick(champ.id))}
                        style={{ contentVisibility: 'auto', containIntrinsicSize: '78px 98px' }}
                        className={`relative flex flex-col items-center gap-1 p-1.5 rounded-lg border transition active:scale-95 touch-manipulation ${
                          isBanMode && isBanned
                            ? 'border-[#F43F5E] bg-[#F43F5E]/20'
                            : isCurrent
                              ? 'border-[#D4A94E] bg-[#D4A94E]/15'
                              : isBanned
                                ? 'border-[#F43F5E]/25 bg-[#08090C]/40 opacity-35 hover:opacity-65'
                                : isPicked
                                  ? 'border-white/[0.04] bg-[#08090C]/40 opacity-35 hover:opacity-75'
                                  : 'border-white/[0.06] bg-[#181B22] hover:border-white/25'
                        }`}
                      >
                        <ChampionAvatar
                          champion={champ}
                          size="lg"
                          ring={isCurrent ? 'gold' : isBanned ? 'danger' : inPool ? 'edge' : 'none'}
                        />
                        <span className="text-[11px] font-semibold text-[#F8FAFC] truncate w-full text-center">
                          {champ.name}
                        </span>
                        <span className="text-[9px] text-slate-400 truncate w-full text-center">
                          {isBanned ? 'Banido' : COMBAT_ROLE_LABELS[champ.combatRole]}
                        </span>
                        {inPool && !isBanned && (
                          <Star className="w-3 h-3 text-[#D4A94E] fill-[#D4A94E] absolute top-1 right-1" />
                        )}
                        {isBanned && (
                          <Ban className="w-3 h-3 text-[#FB7185] absolute top-1 right-1" />
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
