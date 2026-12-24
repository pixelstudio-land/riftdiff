import { AnimatePresence, motion } from 'framer-motion';
import { Check, Layers, X } from 'lucide-react';
import { useState } from 'react';
import { CHAMPIONS } from '../data';
import { COMBAT_ROLE_LABELS, LANE_META, LANES_ORDER, type Lane } from '../engine/types';
import { ChampionAvatar } from './ChampionAvatar';
import { LaneIcon } from './LaneIcon';

interface PoolDrawerProps {
  open: boolean;
  pool: string[];
  initialLane: Lane;
  onToggleChampion: (championId: string) => void;
  onClose: () => void;
}

export function PoolDrawer({
  open,
  pool,
  initialLane,
  onToggleChampion,
  onClose,
}: PoolDrawerProps) {
  const [laneFilter, setLaneFilter] = useState<Lane | 'all'>(initialLane);
  const poolSet = new Set(pool);
  const visible = CHAMPIONS.filter((c) => laneFilter === 'all' || c.lanes.includes(laneFilter));

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 z-40 bg-black/70"
          />
          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 32, stiffness: 360 }}
            className="fixed right-0 inset-y-0 w-full max-w-md z-50 bg-[#111318] border-l border-white/10 flex flex-col"
          >
            <div className="p-4 border-b border-white/[0.07] flex items-center justify-between gap-2">
              <div>
                <h2 className="font-telemetry font-extrabold text-2xl text-[#F8FAFC] uppercase flex items-center gap-2">
                  <Layers className="w-5 h-5 text-[#D4A94E]" />
                  Minha Pool
                </h2>
                <p className="text-xs text-slate-400">
                  {pool.length} campeões marcados. Sincroniza automático.
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Fechar Pool"
                className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-white/[0.06]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="px-4 py-2.5 grid grid-cols-3 sm:grid-cols-6 gap-1 border-b border-white/[0.06]">
              <button
                type="button"
                onClick={() => setLaneFilter('all')}
                className={`px-2 py-1 rounded text-[11px] font-semibold border flex items-center justify-center ${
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
                  className={`px-1.5 py-1 rounded text-[11px] font-semibold border flex items-center justify-center gap-1 ${
                    laneFilter === lane
                      ? 'bg-[#F8FAFC] border-[#F8FAFC] text-[#08090C]'
                      : 'border-white/[0.08] text-slate-400 hover:text-white'
                  }`}
                >
                  <LaneIcon lane={lane} className="w-3 h-3 shrink-0" />
                  <span>{LANE_META[lane].short}</span>
                </button>
              ))}
            </div>

            <div className="flex-1 overflow-y-auto p-4 grid grid-cols-3 gap-2 content-start safe-bottom">
              {visible.map((champ) => {
                const selected = poolSet.has(champ.id);
                return (
                  <button
                    key={champ.id}
                    type="button"
                    onClick={() => onToggleChampion(champ.id)}
                    className={`relative flex flex-col items-center gap-1.5 p-2.5 rounded-xl border transition active:scale-95 ${
                      selected
                        ? 'border-[#10B981] bg-[#10B981]/10'
                        : 'border-white/[0.06] bg-[#181B22] opacity-70 hover:opacity-100'
                    }`}
                  >
                    <ChampionAvatar champion={champ} size="lg" ring={selected ? 'edge' : 'none'} />
                    <span className="text-xs font-semibold text-[#F8FAFC] truncate w-full text-center">
                      {champ.name}
                    </span>
                    <span className="text-[10px] text-slate-400 truncate w-full text-center">
                      {COMBAT_ROLE_LABELS[champ.combatRole]}
                    </span>
                    {selected && (
                      <span className="w-4 h-4 rounded-full bg-[#10B981] text-[#08090C] flex items-center justify-center absolute top-1.5 right-1.5">
                        <Check className="w-3 h-3 stroke-[3]" />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
