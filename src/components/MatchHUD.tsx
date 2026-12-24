import { motion } from 'framer-motion';
import {
  AlertOctagon,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Crown,
  Flame,
  Gift,
  LayoutGrid,
  Link2,
  List,
  Lock,
  Plus,
  Shield,
  ShieldCheck,
  Swords,
  ThumbsDown,
  ThumbsUp,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { BRAND, getChampionSplashUrl } from '../config/brand';
import { CHAMPION_BY_ID } from '../data';
import {
  COMBAT_ROLE_LABELS,
  LANES_ORDER,
  type BuildBranchId,
  type DraftState,
  type ReactiveBuild,
} from '../engine/types';
import { ChampionAvatar } from './ChampionAvatar';
import { MediaIcon } from './MediaIcon';

interface MatchHUDProps {
  build: ReactiveBuild;
  draft: DraftState;
  isPaywalled: boolean;
  onBack: () => void;
  onSelectBranch: (branchId: BuildBranchId) => void;
  onSelectStarter: (itemId: string) => void;
  onToggleRoleQuest: () => void;
  onSharePlan: () => void;
  onOpenPaywall: () => void;
  onOpenReferral: () => void;
  onRecordResult: (championId: string, result: 'win' | 'loss') => void;
}

interface InspectedSlot {
  id: string;
  name: string;
  goldCost?: number;
  tag: string;
  reason: string;
  triggeredBy: string[];
  iconUrl: string;
}

function shortKeystoneLabel(name: string): string {
  const map: Record<string, string> = {
    'Aperto dos Mortos-Vivos': 'Aperto',
    'Cometa Arcano': 'Cometa',
    'Agilidade nos Pés': 'Agilidade',
    'Primeiro Ataque': '1º Ataque',
    'Invocar Aery': 'Aery',
    'Soberano Glacial': 'Soberano',
    'Ímpeto Gradual': 'Ímpeto',
    'Colheita Sombria': 'Colheita',
  };
  return map[name] ?? name;
}

function displayRoleLabel(roleLabel: ReactiveBuild['items'][number]['roleLabel']): string {
  if (roleLabel === '1º Item') return 'Core 1';
  if (roleLabel === 'Âncora' || roleLabel === 'Ramo') return 'Core';
  if (roleLabel === 'Reativo') return 'Situacional';
  return roleLabel;
}

export function MatchHUD({
  build,
  draft,
  isPaywalled,
  onBack,
  onSelectBranch,
  onSelectStarter,
  onToggleRoleQuest,
  onSharePlan,
  onOpenPaywall,
  onOpenReferral,
  onRecordResult,
}: MatchHUDProps) {
  const [loggedResult, setLoggedResult] = useState<'win' | 'loss' | null>(null);
  const [inspected, setInspected] = useState<InspectedSlot | null>(null);
  const [viewMode, setViewMode] = useState<'icons' | 'list'>('icons');

  const {
    champion,
    items,
    boot,
    spells,
    runes,
    availableBranches,
    starterChoices,
    earlyAlerts,
    reactiveTimeline,
    reactiveLoseCondition,
    loseConditionTriggeredBy,
  } = build;

  const enemyLanerId = draft.enemies[draft.myLane];
  const enemyLaner = enemyLanerId ? CHAMPION_BY_ID[enemyLanerId] : null;
  const enemyCount = LANES_ORDER.filter((l) => Boolean(draft.enemies[l])).length;

  // Botlane 2v2 awareness
  const isBotLane = draft.myLane === 'dragon' || draft.myLane === 'support';
  const partnerLane = draft.myLane === 'dragon' ? 'support' : 'dragon';
  const allyPartner =
    isBotLane && draft.allies[partnerLane] && draft.allies[partnerLane] !== champion.id
      ? CHAMPION_BY_ID[draft.allies[partnerLane]!] ?? null
      : null;
  const enemyPartner =
    isBotLane && draft.enemies[partnerLane]
      ? CHAMPION_BY_ID[draft.enemies[partnerLane]!] ?? null
      : null;

  // Reset inspected tooltip when switching champion or branch
  useEffect(() => {
    const firstReactive = items.find((s) => s.triggeredBy.length > 0) ?? items[0];
    if (firstReactive) {
      setInspected({
        id: firstReactive.item.id,
        name: firstReactive.item.name,
        goldCost: firstReactive.item.goldCost,
        tag: firstReactive.priorityTag ?? displayRoleLabel(firstReactive.roleLabel),
        reason: firstReactive.reason,
        triggeredBy: firstReactive.triggeredBy,
        iconUrl: firstReactive.item.iconUrl,
      });
    }
  }, [champion.id, build.selectedBranchId, build.roleQuestActive, items]);

  const handleLog = (result: 'win' | 'loss') => {
    setLoggedResult(result);
    onRecordResult(champion.id, result);
  };

  // Deduplicated 1-line tactical triggers under the build strip (always show actual item name!)
  const criticalLines: { id: string; text: string; tag: string; triggeredBy: string[]; iconUrl: string }[] = [];
  for (const s of items) {
    if (s.triggeredBy.length > 0 && s.item.id !== inspected?.id && criticalLines.length < 3) {
      criticalLines.push({
        id: `item-${s.item.id}`,
        tag: s.item.name,
        text: s.reason,
        triggeredBy: s.triggeredBy,
        iconUrl: s.item.iconUrl,
      });
    }
  }
  if (boot.boot.id !== inspected?.id && (boot.isAdapted || boot.triggeredBy.length > 0)) {
    criticalLines.push({
      id: 'boot-line',
      tag: boot.boot.name,
      text: boot.reason,
      triggeredBy: boot.triggeredBy,
      iconUrl: boot.boot.iconUrl,
    });
  }

  return (
    <motion.section
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.16 }}
      className="space-y-3"
    >
      {/* HERO BANNER WITH REAL SPLASH ART */}
      <div className="relative rounded-2xl overflow-hidden bg-[#111318] border border-white/[0.08]">
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-cover bg-[center_20%] opacity-45"
          style={{
            backgroundImage: `url(${champion.splashUrl || getChampionSplashUrl(champion.ddragonKey)})`,
          }}
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#08090C] via-[#08090C]/65 to-[#08090C]/35"
        />

        <div className="relative z-10 p-3.5 sm:p-4 space-y-3">
          {/* Top row: Back + Share + 7th Slot Toggle */}
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <button
              type="button"
              onClick={onBack}
              className="px-2.5 py-1.5 rounded-md bg-[#08090C]/80 border border-white/15 hover:border-white/30 text-xs font-semibold text-[#F8FAFC] flex items-center gap-1.5 transition touch-manipulation"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Picks
            </button>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onSharePlan}
                title="Copiar link desta partida para o Duo"
                className="px-2.5 py-1.5 rounded-md bg-[#08090C]/80 border border-white/15 hover:border-[#10B981]/60 text-[11px] font-semibold text-slate-200 hover:text-[#34D399] flex items-center gap-1.5 transition touch-manipulation"
              >
                <Link2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Compartilhar</span>
              </button>

              <button
                type="button"
                onClick={onToggleRoleQuest}
                className={`px-2.5 py-1.5 rounded-md text-[11px] font-bold border flex items-center gap-1.5 transition touch-manipulation ${
                  build.roleQuestActive
                    ? 'bg-[#D4A94E] border-[#D4A94E] text-[#08090C]'
                    : 'bg-[#08090C]/80 border-white/15 text-slate-200 hover:border-[#D4A94E]/60'
                }`}
                title="Missão de Rota — libera 6º item completo + bota"
              >
                <Plus className="w-3 h-3" />
                7º Slot (Missão)
              </button>
            </div>
          </div>

          {/* Matchup Headline (Supports 2v2 Botlane + 1v1!) */}
          <div className="flex items-end justify-between gap-3 pt-4 sm:pt-7 flex-wrap">
            <div className="flex items-center gap-3 min-w-0">
              <ChampionAvatar champion={champion} size="xl" ring="gold" className="w-14 h-14 sm:w-16 sm:h-16" />
              <div className="min-w-0">
                <h2 className="font-telemetry font-extrabold text-3xl sm:text-4xl text-[#F8FAFC] leading-none uppercase truncate">
                  {champion.name}
                </h2>
                <div className="flex items-center gap-2 mt-1 text-xs font-semibold text-slate-300 flex-wrap">
                  <span>
                    {COMBAT_ROLE_LABELS[champion.combatRole]} ·{' '}
                    {champion.range === 'melee' ? 'Melee' : 'Ranged'}
                  </span>
                  <span className="text-slate-600">•</span>
                  <span className="text-[#D4A94E]">Ult Nível 5</span>
                </div>
              </div>
            </div>

            {enemyLaner || enemyPartner ? (
              <div className="flex items-center gap-2 bg-[#08090C]/85 border border-[#F43F5E]/40 px-2.5 py-1.5 rounded-lg shrink-0">
                {allyPartner && (
                  <>
                    <div className="flex items-center -space-x-1.5">
                      <ChampionAvatar champion={champion} size="sm" ring="edge" rounded="circle" />
                      <ChampionAvatar champion={allyPartner} size="sm" ring="edge" rounded="circle" />
                    </div>
                    <span className="text-[11px] font-bold text-[#34D399] hidden md:inline">
                      {champion.name} + {allyPartner.name}
                    </span>
                  </>
                )}

                <span className="font-telemetry font-bold text-xs uppercase text-[#FB7185]">VS</span>

                <div className="flex items-center -space-x-1.5">
                  {enemyLaner && (
                    <ChampionAvatar champion={enemyLaner} size="sm" ring="danger" rounded="circle" />
                  )}
                  {enemyPartner && (
                    <ChampionAvatar champion={enemyPartner} size="sm" ring="danger" rounded="circle" />
                  )}
                </div>

                <span className="text-xs font-bold text-[#F8FAFC] hidden sm:inline">
                  {enemyLaner && enemyPartner
                    ? `${enemyLaner.name} + ${enemyPartner.name}`
                    : (enemyLaner ?? enemyPartner)!.name}
                </span>
              </div>
            ) : (
              enemyCount === 0 && (
                <div className="flex items-center gap-1.5 bg-[#08090C]/80 border border-[#10B981]/40 px-2.5 py-1.5 rounded-lg shrink-0 text-[11px] font-bold text-[#34D399]">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  First Pick
                </div>
              )
            )}
          </div>

          {/* Build Branch Selector Tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-1">
            {availableBranches.map((br) => {
              const active = br.id === build.selectedBranchId;
              return (
                <button
                  key={br.id}
                  type="button"
                  onClick={() => onSelectBranch(br.id)}
                  className={`px-3 py-1.5 rounded-md text-xs font-bold border whitespace-nowrap shrink-0 transition touch-manipulation ${
                    active
                      ? 'bg-[#F8FAFC] border-[#F8FAFC] text-[#08090C]'
                      : 'bg-[#08090C]/75 border-white/15 text-slate-300 hover:border-white/30 hover:text-white'
                  }`}
                >
                  {br.label}
                  {br.isRecommended && (
                    <span
                      className={`ml-1.5 text-[10px] font-extrabold uppercase ${
                        active ? 'text-[#8C6E2E]' : 'text-[#D4A94E]'
                      }`}
                    >
                      • Rec.
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Main Content Wrapper */}
      <div className="relative">
        <div
          className={`space-y-3 transition ${
            isPaywalled ? 'blur-md select-none pointer-events-none opacity-70' : ''
          }`}
        >
          {enemyCount === 0 && (
            <div className="rounded-xl border border-[#10B981]/30 bg-[#10B981]/10 px-3 py-2 text-xs text-slate-200 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#34D399] shrink-0" />
              <span>
                <strong>Build base de First Pick (Patch 7.3):</strong> preencha os inimigos no
                draft ao lado quando pickarem pra adaptar itens, feitiços e runa secundária.
              </span>
            </div>
          )}

          {/* EARLY / MID ANTI-HEAL COMPONENT ALERTS */}
          {earlyAlerts.length > 0 && (
            <div className="flex flex-col gap-1.5">
              {earlyAlerts.map((alert) => {
                const isEarly = alert.severity === 'early';
                return (
                  <div
                    key={alert.id}
                    className={`rounded-xl border px-3 py-2 flex items-center justify-between gap-2.5 ${
                      isEarly
                        ? 'bg-[#F43F5E]/10 border-[#F43F5E]/40'
                        : 'bg-[#D4A94E]/10 border-[#D4A94E]/35'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <MediaIcon
                        src={alert.item.iconUrl}
                        alt={alert.item.name}
                        className={`w-8 h-8 border ${
                          isEarly ? 'border-[#F43F5E]/50' : 'border-[#D4A94E]/50'
                        }`}
                      />
                      <div className="min-w-0 flex items-center gap-1.5 text-xs font-semibold text-[#F8FAFC] leading-snug">
                        <AlertTriangle
                          className={`w-3.5 h-3.5 shrink-0 ${
                            isEarly ? 'text-[#FB7185]' : 'text-[#D4A94E]'
                          }`}
                        />
                        <span>{alert.label}</span>
                      </div>
                    </div>
                    <div className="flex items-center -space-x-1.5 shrink-0">
                      {alert.triggeredBy.map((eid) => (
                        <ChampionAvatar
                          key={eid}
                          championId={eid}
                          size="sm"
                          ring={isEarly ? 'danger' : 'gold'}
                          rounded="circle"
                        />
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* SPELLS + SKILL PRIORITY STRIP */}
          <div className="pro-surface rounded-xl px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
            {/* Summoner Spells */}
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex items-center gap-1.5 shrink-0">
                {spells.map((sp) => (
                  <div
                    key={sp.spell.id}
                    className="relative"
                    title={`${sp.spell.name} (${sp.spell.cooldown}) — ${sp.reason}`}
                  >
                    <MediaIcon
                      src={sp.spell.iconUrl}
                      alt={sp.spell.name}
                      className={`w-8 h-8 rounded-md border ${
                        sp.isAdapted ? 'border-[#10B981]' : 'border-white/15'
                      }`}
                    />
                    {sp.triggeredBy.length > 0 && (
                      <div className="absolute -top-1.5 -right-1.5">
                        <ChampionAvatar
                          championId={sp.triggeredBy[0]}
                          size="xs"
                          ring="danger"
                          rounded="circle"
                        />
                      </div>
                    )}
                  </div>
                ))}
              </div>
              <div className="min-w-0 leading-tight">
                <div className="text-xs font-bold text-[#F8FAFC] flex items-center gap-1.5 flex-wrap">
                  <span>{spells.map((s) => s.spell.name).join(' + ')}</span>
                  {spells[1]?.isAdapted && (
                    <span className="text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded bg-[#10B981]/15 text-[#34D399] border border-[#10B981]/35">
                      Adaptado
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-slate-400 leading-snug">
                  {spells[1]?.reason ?? spells[0]?.reason}
                </p>
              </div>
            </div>

            {/* Skill Order Telemetry */}
            <div className="flex items-center justify-between sm:justify-end gap-2 pt-2 sm:pt-0 border-t sm:border-t-0 border-white/[0.06] shrink-0">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Nv.1 <strong className="text-[#D4A94E]">{champion.lvl1Skill}</strong>
              </span>
              <div className="w-px h-4 bg-white/10" />
              <div className="flex items-center gap-1" title="Ordem de maximização">
                {champion.skillOrder.map((key, i) => (
                  <div key={`${key}-${i}`} className="flex items-center gap-1">
                    <span
                      className={`w-6 h-6 rounded flex items-center justify-center font-telemetry font-extrabold text-xs border ${
                        i === 0
                          ? 'bg-[#D4A94E]/20 border-[#D4A94E] text-[#E5C170]'
                          : i === 1
                            ? 'bg-[#181B22] border-white/25 text-[#F8FAFC]'
                            : 'bg-[#08090C] border-white/10 text-slate-400'
                      }`}
                    >
                      {key}
                    </span>
                    {i < champion.skillOrder.length - 1 && (
                      <ArrowRight className="w-2.5 h-2.5 text-slate-600" />
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* BUILD STRIP (Icons <-> List Toggle!) */}
          <div className="pro-surface rounded-xl p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              {starterChoices.length > 1 ? (
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mr-1">
                    1º Item
                  </span>
                  {starterChoices.map((sc) => (
                    <button
                      key={sc.item.id}
                      type="button"
                      onClick={() => onSelectStarter(sc.item.id)}
                      className={`flex items-center gap-1.5 px-2 py-1 rounded-md text-[11px] font-semibold border transition touch-manipulation ${
                        sc.isSelected
                          ? 'bg-[#181B22] border-[#D4A94E]/70 text-[#F8FAFC]'
                          : 'bg-transparent border-white/[0.08] text-slate-400 hover:text-white'
                      }`}
                    >
                      <MediaIcon src={sc.item.iconUrl} alt={sc.item.name} className="w-4 h-4 rounded-sm" />
                      <span>{sc.label}</span>
                    </button>
                  ))}
                </div>
              ) : (
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Ordem de Compra · Patch 7.3
                </span>
              )}

              {/* Ícones <-> Lista View Mode Toggle */}
              <div className="flex items-center bg-[#08090C] p-0.5 rounded-lg border border-white/[0.07] ml-auto">
                <button
                  type="button"
                  onClick={() => setViewMode('icons')}
                  className={`px-2 py-1 rounded text-[11px] font-semibold flex items-center gap-1 transition touch-manipulation ${
                    viewMode === 'icons'
                      ? 'bg-[#181B22] text-[#F8FAFC]'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <LayoutGrid className="w-3 h-3" />
                  Ícones
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('list')}
                  className={`px-2 py-1 rounded text-[11px] font-semibold flex items-center gap-1 transition touch-manipulation ${
                    viewMode === 'list'
                      ? 'bg-[#181B22] text-[#D4A94E]'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <List className="w-3 h-3" />
                  Lista
                </button>
              </div>
            </div>

            {viewMode === 'icons' ? (
              <>
                {/* Real Icon Chain (5 items + coupled Boot T2->T3) */}
                <div className="flex flex-wrap sm:flex-nowrap items-center gap-y-3.5 gap-x-1 sm:gap-1.5 pb-1 pt-2.5 sm:overflow-x-auto no-scrollbar">
                  <div className="flex items-center gap-1 sm:gap-1.5 flex-wrap sm:flex-nowrap">
                    {items.map((slot, idx) => {
                      const isSelected = inspected?.id === slot.item.id;
                      const hasThreat = slot.triggeredBy.length > 0;
                      const isSeventh = slot.roleLabel === '7º Slot';
                      const selectSlot = () =>
                        setInspected({
                          id: slot.item.id,
                          name: slot.item.name,
                          goldCost: slot.item.goldCost,
                          tag: slot.item.isActive
                            ? slot.priorityTag ?? 'Ativo (Máx. 1)'
                            : slot.priorityTag ?? displayRoleLabel(slot.roleLabel),
                          reason: slot.reason,
                          triggeredBy: slot.triggeredBy,
                          iconUrl: slot.item.iconUrl,
                        });
                      return (
                        <div key={slot.item.id} className="flex items-center gap-1 sm:gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={selectSlot}
                            onPointerEnter={(e) => {
                              if (e.pointerType === 'mouse') selectSlot();
                            }}
                            className={`relative rounded-lg p-[2px] transition touch-manipulation ${
                              isSelected
                                ? 'ring-2 ring-[#D4A94E] scale-[1.04]'
                                : slot.item.isActive
                                  ? 'ring-1 ring-[#10B981]/70'
                                  : isSeventh
                                    ? 'ring-1 ring-[#D4A94E]/60'
                                    : hasThreat
                                      ? 'ring-1 ring-[#F43F5E]/65'
                                      : 'ring-1 ring-white/10 hover:ring-white/30'
                            }`}
                          >
                            <MediaIcon
                              src={slot.item.iconUrl}
                              alt={slot.item.name}
                              className="w-11 h-11 sm:w-[50px] sm:h-[50px]"
                            />
                            <span className="absolute bottom-0.5 left-0.5 px-1 rounded bg-[#08090C]/90 font-telemetry font-bold text-[10px] text-slate-200 leading-tight">
                              {isSeventh ? '7º' : `${idx + 1}º`}
                            </span>
                            {hasThreat && (
                              <div className="absolute -top-1.5 -right-1.5">
                                <ChampionAvatar
                                  championId={slot.triggeredBy[0]}
                                  size="xs"
                                  ring="danger"
                                  rounded="circle"
                                />
                              </div>
                            )}
                          </button>
                          {idx < items.length - 1 && (
                            <ArrowRight className="w-3 h-3 text-slate-600 shrink-0" />
                          )}
                        </div>
                      );
                    })}
                  </div>

                  <div className="hidden md:block px-0.5 text-slate-600 font-bold text-sm shrink-0">+</div>

                  {/* Coupled Boot T2 -> Tier 3 Noxian Upgrade */}
                  <div className="relative rounded-xl bg-[#181B22] border border-[#D4A94E]/40 px-2 pt-2.5 pb-1.5 flex items-center gap-1.5 shrink-0">
                    <span className="absolute -top-2 left-1/2 -translate-x-1/2 px-1.5 py-px rounded bg-[#08090C] border border-white/10 text-[8px] font-bold uppercase tracking-wider text-slate-300 whitespace-nowrap leading-none">
                      Bota · T3 10m
                    </span>

                    <button
                      type="button"
                      onClick={() =>
                        setInspected({
                          id: boot.boot.id,
                          name: boot.boot.name,
                          goldCost: boot.boot.goldCost,
                          tag: boot.isAdapted ? 'Bota Adaptada' : 'Bota T2',
                          reason: boot.reason,
                          triggeredBy: boot.triggeredBy,
                          iconUrl: boot.boot.iconUrl,
                        })
                      }
                      className={`relative rounded-md p-[1.5px] transition touch-manipulation ${
                        inspected?.id === boot.boot.id
                          ? 'ring-2 ring-[#D4A94E]'
                          : boot.isAdapted
                            ? 'ring-1 ring-[#10B981]/60'
                            : 'ring-1 ring-white/10'
                      }`}
                    >
                      <MediaIcon
                        src={boot.boot.iconUrl}
                        alt={boot.boot.name}
                        category="boot"
                        className="w-9 h-9 sm:w-10 sm:h-10 rounded-md"
                      />
                      {boot.triggeredBy.length > 0 && (
                        <div className="absolute -top-1.5 -right-1.5">
                          <ChampionAvatar
                            championId={boot.triggeredBy[0]}
                            size="xs"
                            ring="danger"
                            rounded="circle"
                          />
                        </div>
                      )}
                    </button>

                    <span className="text-[#D4A94E] font-bold text-xs leading-none">›</span>

                    <button
                      type="button"
                      onClick={() =>
                        setInspected({
                          id: `${boot.boot.id}_t3`,
                          name: boot.boot.tier3Name,
                          goldCost: boot.boot.tier3GoldCost,
                          tag: 'Evolução T3 (10m)',
                          reason: boot.boot.tier3Summary,
                          triggeredBy: [],
                          iconUrl: boot.boot.tier3IconUrl,
                        })
                      }
                      className={`relative rounded-md p-[1.5px] transition touch-manipulation ${
                        inspected?.id === `${boot.boot.id}_t3`
                          ? 'ring-2 ring-[#D4A94E]'
                          : 'ring-1 ring-[#D4A94E]/50'
                      }`}
                    >
                      <MediaIcon
                        src={boot.boot.tier3IconUrl}
                        alt={boot.boot.tier3Name}
                        category="boot"
                        className="w-9 h-9 sm:w-10 sm:h-10 rounded-md"
                      />
                    </button>
                  </div>
                </div>

                {/* Active Inspected Item Bar */}
                {inspected && (
                  <div className="rounded-lg bg-[#181B22] border border-white/[0.07] px-3 py-2 flex items-center justify-between gap-2.5">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <MediaIcon src={inspected.iconUrl} alt={inspected.name} className="w-9 h-9" />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-bold text-[#F8FAFC] leading-none">
                            {inspected.name}
                          </span>
                          {inspected.goldCost && (
                            <span className="font-telemetry font-bold text-xs text-[#D4A94E]">
                              {inspected.goldCost}g
                            </span>
                          )}
                          <span className="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-white/[0.06] text-slate-300">
                            {inspected.tag}
                          </span>
                        </div>
                        <p className="text-xs text-slate-300 mt-1 line-clamp-2 leading-snug">
                          {inspected.reason}
                        </p>
                      </div>
                    </div>
                    {inspected.triggeredBy.length > 0 && (
                      <div className="flex items-center -space-x-1.5 shrink-0">
                        {inspected.triggeredBy.map((eid) => (
                          <ChampionAvatar
                            key={eid}
                            championId={eid}
                            size="sm"
                            ring="danger"
                            rounded="circle"
                          />
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Compact 1-Line Critical Triggers */}
                {criticalLines.length > 0 && (
                  <div className="space-y-1 pt-0.5">
                    {criticalLines.map((line) => (
                      <div
                        key={line.id}
                        className="flex items-center justify-between gap-2 text-xs text-slate-300 py-1 border-t border-white/[0.05] first:border-t-0"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <MediaIcon src={line.iconUrl} alt={line.tag} className="w-5 h-5 rounded-sm" />
                          <span className="font-semibold text-[#F8FAFC] shrink-0">{line.tag}</span>
                          <span className="text-slate-400 truncate">— {line.text}</span>
                        </div>
                        {line.triggeredBy.length > 0 && (
                          <div className="flex -space-x-1 shrink-0">
                            {line.triggeredBy.slice(0, 2).map((eid) => (
                              <ChampionAvatar
                                key={eid}
                                championId={eid}
                                size="xs"
                                ring="danger"
                                rounded="circle"
                              />
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </>
            ) : (
              /* Dense Tactical List Mode (All details readable at a glance) */
              <div className="space-y-1.5">
                {items.map((slot, idx) => (
                  <div
                    key={slot.item.id}
                    className={`rounded-lg px-2.5 py-2 border flex items-center justify-between gap-2.5 ${
                      slot.triggeredBy.length > 0
                        ? 'bg-[#181B22] border-[#F43F5E]/35'
                        : 'bg-[#181B22]/75 border-white/[0.06]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="font-telemetry font-extrabold text-xs text-slate-400 w-4 shrink-0">
                        {slot.roleLabel === '7º Slot' ? '7º' : `${idx + 1}º`}
                      </span>
                      <MediaIcon src={slot.item.iconUrl} alt={slot.item.name} className="w-9 h-9" />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-xs font-bold text-[#F8FAFC]">{slot.item.name}</span>
                          <span className="font-telemetry font-bold text-[11px] text-[#D4A94E]">
                            {slot.item.goldCost}g
                          </span>
                          {slot.item.isActive && (
                            <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-[#10B981]/15 text-[#34D399]">
                              Ativo
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-300 truncate">{slot.reason}</p>
                      </div>
                    </div>
                    {slot.triggeredBy.length > 0 && (
                      <div className="flex -space-x-1 shrink-0">
                        {slot.triggeredBy.slice(0, 2).map((eid) => (
                          <ChampionAvatar
                            key={eid}
                            championId={eid}
                            size="xs"
                            ring="danger"
                            rounded="circle"
                          />
                        ))}
                      </div>
                    )}
                  </div>
                ))}

                {/* Boot T2 -> T3 Row in List Mode */}
                <div className="rounded-lg px-2.5 py-2 border border-[#D4A94E]/35 bg-[#181B22] flex items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="font-telemetry font-extrabold text-[10px] text-[#D4A94E] w-4 shrink-0">
                      T3
                    </span>
                    <div className="flex items-center gap-1 shrink-0">
                      <MediaIcon
                        src={boot.boot.iconUrl}
                        alt={boot.boot.name}
                        category="boot"
                        className="w-8 h-8 rounded-md"
                      />
                      <span className="text-[#D4A94E] text-xs font-bold">›</span>
                      <MediaIcon
                        src={boot.boot.tier3IconUrl}
                        alt={boot.boot.tier3Name}
                        category="boot"
                        className="w-8 h-8 rounded-md"
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[#F8FAFC] truncate">
                        {boot.boot.name} › {boot.boot.tier3Name}
                      </div>
                      <p className="text-[11px] text-slate-300 line-clamp-2 leading-snug">
                        {boot.reason} · {boot.boot.tier3Summary}
                      </p>
                    </div>
                  </div>
                  {boot.triggeredBy.length > 0 && (
                    <div className="flex -space-x-1 shrink-0">
                      {boot.triggeredBy.slice(0, 2).map((eid) => (
                        <ChampionAvatar
                          key={eid}
                          championId={eid}
                          size="xs"
                          ring="danger"
                          rounded="circle"
                        />
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* VISUAL RUNES ROW */}
          <div className="pro-surface rounded-xl px-3.5 py-3 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 sm:gap-3">
              {/* Keystone Larger — with short name below */}
              <div className="flex flex-col items-center gap-0.5 shrink-0" title={runes.keystone.name}>
                <div className="p-0.5 rounded-full ring-2 ring-[#D4A94E] bg-[#08090C]">
                  <MediaIcon
                    src={runes.keystone.iconUrl}
                    alt={runes.keystone.name}
                    category="rune"
                    rounded="circle"
                    className="w-11 h-11"
                  />
                </div>
                <span className="text-[10px] font-bold text-[#F8FAFC] max-w-[78px] truncate text-center leading-tight">
                  {shortKeystoneLabel(runes.keystone.name)}
                </span>
              </div>

              <div className="w-px h-8 bg-white/10" />

              {/* 3 Primary Icons */}
              <div className="flex items-center gap-2">
                {runes.primary.map((r) => (
                  <div
                    key={r.id}
                    className="flex flex-col items-center gap-0.5"
                    title={`${r.name} — ${r.tacticalReason}`}
                  >
                    <div className="p-0.5 rounded-full ring-1 ring-white/15 bg-[#08090C]">
                      <MediaIcon
                        src={r.iconUrl}
                        alt={r.name}
                        category="rune"
                        rounded="circle"
                        className="w-8 h-8"
                      />
                    </div>
                    <span className="text-[10px] font-medium text-slate-300 max-w-[78px] truncate text-center">
                      {r.name.replace('Lenda: ', '').replace('Golpe de ', '')}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="hidden sm:block w-px h-8 bg-white/10 shrink-0" />

            {/* Secondary Rune */}
            <div className="flex items-center gap-2.5 w-full sm:w-auto pt-2 sm:pt-0 border-t sm:border-t-0 border-white/[0.06]">
              <div className="relative shrink-0">
                <div
                  className={`p-0.5 rounded-full bg-[#08090C] ${
                    runes.secondaryAdaptedReason
                      ? 'ring-2 ring-[#10B981]'
                      : 'ring-1 ring-white/20'
                  }`}
                >
                  <MediaIcon
                    src={runes.secondary.iconUrl}
                    alt={runes.secondary.name}
                    category="rune"
                    rounded="circle"
                    className="w-9 h-9"
                  />
                </div>
                {runes.secondaryTriggeredBy.length > 0 && (
                  <div className="absolute -top-1 -right-1">
                    <ChampionAvatar
                      championId={runes.secondaryTriggeredBy[0]}
                      size="xs"
                      ring="danger"
                      rounded="circle"
                    />
                  </div>
                )}
              </div>
              <div className="leading-tight min-w-0">
                <div className="text-xs font-bold text-[#F8FAFC]">{runes.secondary.name}</div>
                <div
                  className={`text-[10px] font-semibold ${
                    runes.secondaryAdaptedReason ? 'text-[#34D399]' : 'text-slate-400'
                  }`}
                >
                  {runes.secondaryAdaptedReason ?? runes.secondary.tacticalReason}
                </div>
              </div>
            </div>
          </div>

          {/* 15-SECOND REACTIVE TIMELINE + Reactive Lose Condition */}
          <div className="pro-surface rounded-xl overflow-hidden">
            <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-white/[0.06]">
              {[
                {
                  label: 'Nível 1–5',
                  text: reactiveTimeline.lane,
                  accent: 'text-[#D4A94E]',
                  Icon: Swords,
                },
                {
                  label: '1º Objetivo',
                  text: reactiveTimeline.objective,
                  accent: 'text-[#10B981]',
                  Icon: Flame,
                },
                {
                  label: 'Teamfight',
                  text: reactiveTimeline.teamfight,
                  accent: 'text-[#F8FAFC]',
                  Icon: Shield,
                },
              ].map((col) => {
                const ColIcon = col.Icon;
                return (
                  <div key={col.label} className="p-3.5 space-y-1.5">
                    <div
                      className={`font-telemetry font-extrabold text-sm uppercase tracking-wider flex items-center gap-1.5 ${col.accent}`}
                    >
                      <ColIcon className="w-3.5 h-3.5 shrink-0" />
                      {col.label}
                    </div>
                    <p className="text-xs text-slate-300 leading-relaxed">{col.text}</p>
                  </div>
                );
              })}
            </div>

            <div className="bg-[#F43F5E]/12 border-t border-[#F43F5E]/30 px-3.5 py-2.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <AlertOctagon className="w-4 h-4 text-[#FB7185] shrink-0" />
                <div className="text-xs leading-snug">
                  <strong className="text-[#FB7185] uppercase font-telemetry tracking-wide mr-1.5 text-[13px]">
                    {enemyCount > 0 ? 'Condição de Derrota:' : 'Como você perde essa lane:'}
                  </strong>
                  <span className="text-[#F8FAFC]">{reactiveLoseCondition}</span>
                </div>
              </div>
              {loseConditionTriggeredBy.length > 0 && (
                <div className="flex items-center -space-x-1.5 shrink-0">
                  {loseConditionTriggeredBy.map((eid) => (
                    <ChampionAvatar
                      key={eid}
                      championId={eid}
                      size="sm"
                      ring="danger"
                      rounded="circle"
                    />
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* STICKY 1-TAP FOOTER */}
          <div className="pro-surface rounded-xl p-2.5 flex items-center gap-2">
            {loggedResult ? (
              <div className="flex-1 py-2 text-center text-xs font-bold text-[#34D399] flex items-center justify-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" />
                Partida registrada ({loggedResult === 'win' ? 'Vitória' : 'Derrota'})
              </div>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => handleLog('win')}
                  className="flex-1 py-2.5 rounded-lg bg-[#10B981] text-[#08090C] font-bold text-sm flex items-center justify-center gap-2 hover:brightness-110 active:scale-[0.99] transition touch-manipulation"
                >
                  <ThumbsUp className="w-4 h-4" />
                  Vitória
                </button>
                <button
                  type="button"
                  onClick={() => handleLog('loss')}
                  className="flex-1 py-2.5 rounded-lg bg-[#F43F5E]/15 border border-[#F43F5E]/50 text-[#FB7185] font-bold text-sm flex items-center justify-center gap-2 hover:bg-[#F43F5E]/25 active:scale-[0.99] transition touch-manipulation"
                >
                  <ThumbsDown className="w-4 h-4" />
                  Derrota
                </button>
              </>
            )}
          </div>
        </div>

        {/* Clean Paywall Blur Overlay */}
        {isPaywalled && (
          <div className="absolute inset-0 flex items-start justify-center pt-10 px-4 z-10">
            <div className="w-full max-w-sm rounded-2xl p-5 bg-[#111318]/95 border border-[#D4A94E]/60 shadow-2xl text-center space-y-3">
              <div className="w-10 h-10 rounded-full bg-[#D4A94E]/15 border border-[#D4A94E]/50 flex items-center justify-center mx-auto">
                <Lock className="w-5 h-5 text-[#D4A94E]" />
              </div>
              <div>
                <h4 className="font-telemetry font-extrabold text-2xl text-[#F8FAFC] uppercase">
                  Limite diário atingido ({BRAND.freeDailyAnalyses}/{BRAND.freeDailyAnalyses})
                </h4>
                <p className="text-xs text-slate-300 mt-1">
                  Top Picks continuam livres. Destrave Build, Runas e Plano ilimitados.
                </p>
              </div>
              <div className="space-y-2 pt-1">
                <button
                  type="button"
                  onClick={onOpenPaywall}
                  className="w-full py-2.5 rounded-lg bg-[#D4A94E] text-[#08090C] font-bold text-sm flex items-center justify-center gap-2 hover:brightness-110 transition"
                >
                  <Crown className="w-4 h-4" />
                  Liberar no Pix ({BRAND.plans.season.priceLabel})
                </button>
                <button
                  type="button"
                  onClick={onOpenReferral}
                  className="w-full py-2 rounded-lg bg-[#181B22] border border-white/15 text-[#34D399] font-semibold text-xs flex items-center justify-center gap-1.5 hover:border-[#10B981]/50 transition"
                >
                  <Gift className="w-3.5 h-3.5" />
                  Chama o Duo ({BRAND.referralBonusDays}d VIP grátis)
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </motion.section>
  );
}
