import { motion } from 'framer-motion';
import { ChevronRight, Globe2, Star, Trophy } from 'lucide-react';
import { getChampionSplashUrl } from '../config/brand';
import { COMBAT_ROLE_LABELS, LANE_META, type DraftState, type Recommendation } from '../engine/types';
import type { RecTab } from '../hooks/useAppState';
import { ChampionAvatar } from './ChampionAvatar';

interface RecommendationsPanelProps {
  draft: DraftState;
  enemyCount: number;
  tab: RecTab;
  onTabChange: (tab: RecTab) => void;
  recommendations: Recommendation[];
  poolCountInLane: number;
  selectedHudChampionId: string | null;
  onSelectChampion: (championId: string) => void;
  onOpenPool: () => void;
  onQuickPickEnemy: () => void;
}

const GRADE_COLOR: Record<Recommendation['grade'], string> = {
  'S+': 'text-[#D4A94E]',
  S: 'text-[#10B981]',
  A: 'text-[#F8FAFC]',
  B: 'text-slate-400',
};

export function RecommendationsPanel({
  draft,
  enemyCount,
  tab,
  onTabChange,
  recommendations,
  poolCountInLane,
  selectedHudChampionId,
  onSelectChampion,
  onOpenPool,
  onQuickPickEnemy,
}: RecommendationsPanelProps) {
  return (
    <section className="space-y-3">
      {/* Compact Header + Tabs */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-baseline gap-2">
          <h2 className="font-telemetry font-extrabold text-[26px] text-[#F8FAFC] leading-none uppercase">
            {enemyCount > 0 ? 'Melhores Picks' : 'Blind Picks'}
          </h2>
          <span className="text-xs font-semibold text-slate-400">
            {LANE_META[draft.myLane].label}
          </span>
        </div>

        <div className="flex items-center bg-[#111318] p-1 rounded-lg border border-white/[0.06] gap-0.5">
          <button
            type="button"
            onClick={() => onTabChange('pool')}
            className={`px-2.5 py-1 rounded text-xs font-semibold flex items-center gap-1.5 transition ${
              tab === 'pool'
                ? 'bg-[#181B22] text-[#D4A94E] border border-[#D4A94E]/40'
                : 'text-slate-400 hover:text-white border border-transparent'
            }`}
          >
            <Star className="w-3 h-3" />
            Minha Pool
          </button>
          <button
            type="button"
            onClick={() => onTabChange('global')}
            className={`px-2.5 py-1 rounded text-xs font-semibold flex items-center gap-1.5 transition ${
              tab === 'global'
                ? 'bg-[#181B22] text-[#F8FAFC] border border-white/15'
                : 'text-slate-400 hover:text-white border border-transparent'
            }`}
          >
            <Globe2 className="w-3 h-3" />
            Meta Global
          </button>
        </div>
      </div>

      {enemyCount === 0 && (
        <button
          type="button"
          onClick={onQuickPickEnemy}
          className="w-full px-3.5 py-2.5 rounded-lg bg-[#F43F5E]/10 border border-[#F43F5E]/35 hover:bg-[#F43F5E]/15 text-xs text-slate-200 flex items-center justify-between transition"
        >
          <span>
            Marque <strong className="text-[#FB7185]">1+ inimigo</strong> no draft pra liberar
            counter direto e build reativa.
          </span>
          <span className="font-bold text-[#FB7185] shrink-0 ml-2">Escolher →</span>
        </button>
      )}

      {tab === 'pool' && poolCountInLane === 0 && (
        <div className="px-3 py-2 rounded-lg bg-[#D4A94E]/10 border border-[#D4A94E]/35 text-xs text-[#E5C170] flex items-center justify-between gap-2">
          <span>Nenhum campeão de {LANE_META[draft.myLane].label} na sua Pool. Exibindo global.</span>
          <button type="button" onClick={onOpenPool} className="font-bold underline shrink-0">
            Editar
          </button>
        </div>
      )}

      {/* Top 3 Esports Broadcast Cards with Splash Art Fade */}
      <div className="space-y-2.5">
        {recommendations.map((rec, idx) => {
          const isSelected = selectedHudChampionId === rec.champion.id;
          const isTop = idx === 0;
          return (
            <motion.button
              key={rec.champion.id}
              type="button"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.14, delay: idx * 0.03 }}
              onClick={() => onSelectChampion(rec.champion.id)}
              className={`w-full text-left rounded-xl overflow-hidden relative group transition active:scale-[0.995] bg-[#111318] border touch-manipulation ${
                isSelected
                  ? 'border-[#10B981]'
                  : isTop
                    ? 'border-[#D4A94E]/55 hover:border-[#D4A94E]'
                    : 'border-white/[0.07] hover:border-white/20'
              }`}
            >
              {/* Subtle Splash Art Background Fade */}
              <div
                aria-hidden="true"
                className="absolute inset-y-0 right-0 w-[62%] bg-cover bg-top opacity-[0.22] group-hover:opacity-[0.32] transition-opacity pointer-events-none"
                style={{
                  backgroundImage: `url(${rec.champion.splashUrl || getChampionSplashUrl(rec.champion.ddragonKey)})`,
                }}
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-r from-[#111318] via-[#111318]/92 to-[#111318]/35 pointer-events-none"
              />

              {/* Content */}
              <div className="relative z-10 p-3 sm:p-3.5 flex items-center gap-3.5">
                {/* Rank + Giant Grade */}
                <div className="relative shrink-0">
                  <ChampionAvatar
                    champion={rec.champion}
                    size="xl"
                    ring={isTop ? 'gold' : 'none'}
                    className="w-14 h-14 sm:w-[68px] sm:h-[68px]"
                  />
                  <span className="absolute -top-1.5 -left-1.5 w-5 h-5 rounded bg-[#08090C] border border-white/15 font-telemetry font-extrabold text-xs text-[#F8FAFC] flex items-center justify-center">
                    {idx + 1}
                  </span>
                </div>

                {/* Name, Role & 2 Crisp Tags */}
                <div className="flex-1 min-w-0 space-y-1.5">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-telemetry font-extrabold text-2xl text-[#F8FAFC] leading-none truncate uppercase">
                        {rec.champion.name}
                      </span>
                      {rec.inPool && (
                        <Star className="w-3.5 h-3.5 text-[#D4A94E] fill-[#D4A94E] shrink-0" />
                      )}
                      {isTop && (
                        <span className="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-[#D4A94E] text-[#08090C] shrink-0">
                          Melhor
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] font-medium text-slate-400 mt-0.5 flex items-center gap-2 flex-wrap">
                      <span>
                        {COMBAT_ROLE_LABELS[rec.champion.combatRole]} ·{' '}
                        {rec.champion.range === 'melee' ? 'Melee' : 'Ranged'} ·{' '}
                        {rec.champion.damageType.toUpperCase()}
                      </span>
                      {rec.communityWR !== null && rec.communityMatches > 0 && (
                        <span className="text-[#34D399] font-semibold inline-flex items-center gap-0.5 tabular">
                          <Trophy className="w-3 h-3" />
                          {rec.communityWR}% ({rec.communityMatches})
                        </span>
                      )}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 flex-wrap">
                    {rec.reasons.map((reason, rIdx) => (
                      <span
                        key={reason}
                        className={`px-2 py-0.5 rounded text-[11px] font-semibold ${
                          rIdx === 0
                            ? 'bg-[#10B981]/15 text-[#34D399] border border-[#10B981]/35'
                            : 'bg-white/[0.06] text-slate-200 border border-white/10'
                        }`}
                      >
                        {reason}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Right Telemetry: Giant Grade + Advantage % */}
                <div className="text-right shrink-0 flex items-center gap-2.5">
                  <div>
                    <div
                      className={`font-telemetry font-extrabold text-[34px] leading-none ${
                        GRADE_COLOR[rec.grade]
                      }`}
                    >
                      {rec.grade}
                    </div>
                    <div className="font-telemetry font-bold text-base text-[#10B981] leading-tight mt-0.5">
                      {rec.advantageIndex}%
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-500 group-hover:text-white group-hover:translate-x-0.5 transition" />
                </div>
              </div>
            </motion.button>
          );
        })}
      </div>
    </section>
  );
}
