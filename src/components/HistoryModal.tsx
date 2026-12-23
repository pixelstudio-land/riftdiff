import { AnimatePresence, motion } from 'framer-motion';
import { History, Trophy, X } from 'lucide-react';
import { CHAMPION_BY_ID } from '../data';
import { LANE_META, type MatchLog } from '../engine/types';
import { ChampionAvatar } from './ChampionAvatar';

interface HistoryModalProps {
  open: boolean;
  logs: MatchLog[];
  onClose: () => void;
}

export function HistoryModal({ open, logs, onClose }: HistoryModalProps) {
  const wins = logs.filter((l) => l.result === 'win').length;
  const total = logs.length;
  const wr = total > 0 ? Math.round((wins / total) * 100) : 0;

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 z-50 bg-black/75"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 pointer-events-none"
          >
            <div className="pointer-events-auto w-full max-w-md max-h-[82dvh] flex flex-col bg-[#111318] border border-white/10 rounded-2xl shadow-2xl overflow-hidden">
              <div className="p-4 border-b border-white/[0.07] flex items-center justify-between gap-2">
                <div>
                  <h2 className="font-telemetry font-extrabold text-2xl text-[#F8FAFC] uppercase flex items-center gap-2">
                    <History className="w-5 h-5 text-[#D4A94E]" />
                    Histórico
                  </h2>
                  <p className="text-xs text-slate-400 tabular">
                    {total > 0 ? `${wins}V / ${total - wins}D — ${wr}% WR` : 'Sem partidas ainda.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Fechar histórico"
                  className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-white/[0.06]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-2">
                {logs.length === 0 ? (
                  <div className="text-center py-10 text-slate-500 space-y-2">
                    <Trophy className="w-8 h-8 mx-auto opacity-40" />
                    <p className="text-xs">Registre Vitória/Derrota no HUD pra alimentar o WR.</p>
                  </div>
                ) : (
                  logs.map((log) => {
                    const champ = CHAMPION_BY_ID[log.pickedChampionId];
                    const enemy = log.enemyLanerId ? CHAMPION_BY_ID[log.enemyLanerId] : null;
                    const isWin = log.result === 'win';
                    return (
                      <div
                        key={log.id}
                        className={`rounded-xl p-2.5 border flex items-center justify-between gap-2 ${
                          isWin
                            ? 'bg-[#10B981]/10 border-[#10B981]/30'
                            : 'bg-[#F43F5E]/10 border-[#F43F5E]/30'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <ChampionAvatar
                            championId={log.pickedChampionId}
                            size="md"
                            ring={isWin ? 'edge' : 'danger'}
                          />
                          <div className="min-w-0">
                            <div className="text-sm font-bold text-[#F8FAFC] flex items-center gap-1.5">
                              <span className="truncate">{champ?.name ?? log.pickedChampionId}</span>
                              {enemy && (
                                <span className="text-xs font-normal text-slate-400">
                                  vs {enemy.name}
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-400">
                              {LANE_META[log.lane].label} ·{' '}
                              {new Date(log.createdAt).toLocaleDateString('pt-BR')}
                            </div>
                          </div>
                        </div>

                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase ${
                            isWin ? 'bg-[#10B981] text-[#08090C]' : 'bg-[#F43F5E] text-white'
                          }`}
                        >
                          {isWin ? 'Vitória' : 'Derrota'}
                        </span>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
