import { AlertTriangle, Check, ShieldAlert } from 'lucide-react';
import type { CompAnalysis } from '../engine/types';

interface CompXRayProps {
  analysis: CompAnalysis;
}

export function CompXRay({ analysis }: CompXRayProps) {
  if (analysis.allyCount === 0 && analysis.enemyCount === 0) return null;

  const totalDmg = analysis.adCount + analysis.apCount;
  const adPct = totalDmg > 0 ? Math.round((analysis.adCount / totalDmg) * 100) : 0;
  const apPct = totalDmg > 0 ? 100 - adPct : 0;

  return (
    <div className="flex flex-col gap-2 pt-2.5 border-t border-white/[0.06]">
      {analysis.alerts.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          {analysis.alerts.map((alert) => {
            const cls =
              alert.severity === 'critical'
                ? 'bg-[#F43F5E]/15 text-[#FB7185] border-[#F43F5E]/40'
                : alert.severity === 'warning'
                  ? 'bg-[#D4A94E]/15 text-[#E5C170] border-[#D4A94E]/40'
                  : alert.severity === 'good'
                    ? 'bg-[#10B981]/15 text-[#34D399] border-[#10B981]/40'
                    : 'bg-white/[0.06] text-slate-200 border-white/10';
            const Icon =
              alert.severity === 'critical'
                ? ShieldAlert
                : alert.severity === 'good'
                  ? Check
                  : AlertTriangle;
            return (
              <span
                key={alert.id}
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold border whitespace-nowrap ${cls}`}
              >
                <Icon className="w-3 h-3 shrink-0" />
                {alert.label}
              </span>
            );
          })}
        </div>
      )}

      {/* Damage Split Bar + Frontline/CC Telemetry */}
      <div className="space-y-1">
        {totalDmg > 0 && (
          <div
            className="h-1.5 w-full rounded-full overflow-hidden flex bg-[#08090C] ring-1 ring-white/[0.06]"
            title={`Proporção de dano aliado: ${adPct}% AD · ${apPct}% AP`}
          >
            <div
              className="h-full bg-[#F59E0B] transition-all duration-300"
              style={{ width: `${adPct}%` }}
            />
            <div
              className="h-full bg-[#38BDF8] transition-all duration-300"
              style={{ width: `${apPct}%` }}
            />
          </div>
        )}

        <div className="flex items-center justify-between text-[11px] font-semibold tabular text-slate-400">
          {totalDmg > 0 ? (
            <span className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 text-slate-300">
                <span className="w-1.5 h-1.5 rounded-full bg-[#F59E0B]" />
                <strong className="text-[#F8FAFC]">{adPct}%</strong> AD
              </span>
              <span className="text-slate-600">·</span>
              <span className="inline-flex items-center gap-1 text-slate-300">
                <span className="w-1.5 h-1.5 rounded-full bg-[#38BDF8]" />
                <strong className="text-[#F8FAFC]">{apPct}%</strong> AP
              </span>
            </span>
          ) : (
            <span className="text-slate-500">Sem dano definido</span>
          )}
          <span className="flex items-center gap-1.5">
            <span className="px-1.5 py-0.5 rounded bg-white/[0.04] border border-white/[0.06]">
              TK <strong className="text-[#F8FAFC]">{analysis.frontlineCount}</strong>
            </span>
            <span className="px-1.5 py-0.5 rounded bg-white/[0.04] border border-white/[0.06]">
              CC <strong className="text-[#F8FAFC]">{analysis.ccCount}</strong>
            </span>
          </span>
        </div>
      </div>
    </div>
  );
}
