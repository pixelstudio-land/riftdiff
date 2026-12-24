import {
  BOOT_BY_ID,
  CHAMPION_BY_ID,
  ITEM_BY_ID,
  RUNE_BY_ID,
  SPELL_BY_ID,
} from '../data';
import { analyzeComp, HEAVY_HEALERS } from './compAnalyzer';
import {
  LANES_ORDER,
  type BuildBranch,
  type BuildBranchId,
  type Champion,
  type CompAnalysis,
  type DraftState,
  type Item,
  type PassiveGroup,
  type ReactiveBootChoice,
  type ReactiveBuild,
  type ReactiveItemSlot,
  type ReactiveRuneChoice,
  type ReactiveSpellChoice,
  type ResolvedEarlyAlert,
  type StarterChoice,
  type ThreatTag,
} from './types';

function pickThreatIds(
  threatMap: CompAnalysis['enemyThreats'],
  tags: ThreatTag[]
): string[] {
  const ids = new Set<string>();
  for (const tag of tags) {
    for (const cid of threatMap[tag]?.championIds ?? []) {
      ids.add(cid);
    }
  }
  return Array.from(ids);
}

function shortNames(ids: string[]): string {
  const names = ids.slice(0, 2).map((id) => CHAMPION_BY_ID[id]?.name ?? id);
  return names.length > 0 ? names.join('/') : 'inimigos';
}

function pickStarter(
  choices: StarterChoice[],
  analysis: CompAnalysis,
  enemyLaner: Champion | null,
  activeBranch: BuildBranch,
  overrideId?: string | null
): StarterChoice {
  if (overrideId) {
    const found = choices.find((c) => c.itemId === overrideId);
    if (found) return found;
  }

  // Keep lethality starter synced to lethality branch, and on-hit/anti-tank branches synced to default/tanks starter
  if (activeBranch.id === 'lethality') {
    const lethStarter = choices.find((c) => c.triggerWhen === 'poke' || c.itemId === 'manamune');
    if (lethStarter) return lethStarter;
  }
  if (activeBranch.id === 'on_hit_anti_tank') {
    return choices.find((c) => c.triggerWhen === 'default') ?? choices[0];
  }

  for (const c of choices) {
    if (
      c.triggerWhen === 'poke' &&
      activeBranch.id !== 'ap_flex' &&
      (enemyLaner?.threats.includes('poke') || analysis.enemyThreats.poke.intensity >= 2)
    ) {
      return c;
    }
    if (c.triggerWhen === 'shields' && analysis.enemyThreats.shields.intensity >= 1) {
      return c;
    }
    if (c.triggerWhen === 'tanks' && analysis.enemyThreats.tanks.intensity >= 2) {
      return c;
    }
    if (
      c.triggerWhen === 'burst' &&
      analysis.enemyThreats.burst_ad.intensity + analysis.enemyThreats.burst_ap.intensity >= 2
    ) {
      return c;
    }
    if (
      c.triggerWhen === 'all_in' &&
      (enemyLaner?.threats.includes('dive') || enemyLaner?.isFrontline)
    ) {
      return c;
    }
  }

  return choices.find((c) => c.triggerWhen === 'default') ?? choices[0];
}

function pickAutoBranch(champ: Champion, analysis: CompAnalysis): BuildBranch {
  const branches = champ.buildTree.branches;
  const burstOrStealth =
    analysis.enemyThreats.burst_ad.intensity +
    analysis.enemyThreats.burst_ap.intensity +
    analysis.enemyThreats.stealth.intensity;

  for (const br of branches) {
    if (br.activateWhen?.missingAp && analysis.missingAp) {
      return br;
    }
  }

  let best: BuildBranch | null = null;
  let bestScore = 0;

  for (const br of branches) {
    const cond = br.activateWhen;
    if (!cond) continue;
    let score = 0;
    if (cond.minTanks && analysis.enemyThreats.tanks.intensity >= cond.minTanks) {
      score += 20 + analysis.enemyThreats.tanks.intensity * 6;
    }
    if (cond.minHealing && analysis.enemyThreats.healing.intensity >= cond.minHealing) {
      score += 22 + analysis.enemyThreats.healing.intensity * 8;
    }
    if (cond.minShields && analysis.enemyThreats.shields.intensity >= cond.minShields) {
      score += 22 + analysis.enemyThreats.shields.intensity * 8;
    }
    if (cond.minBurstOrStealth && burstOrStealth >= cond.minBurstOrStealth) {
      score += 18 + burstOrStealth * 4;
    }
    if (cond.minPoke && analysis.enemyThreats.poke.intensity >= cond.minPoke) {
      score += 16 + analysis.enemyThreats.poke.intensity * 5;
    }
    if (cond.minCc && analysis.enemyThreats.hard_cc.intensity >= cond.minCc) {
      score += 18 + analysis.enemyThreats.hard_cc.intensity * 5;
    }

    if (score > bestScore) {
      bestScore = score;
      best = br;
    }
  }

  return best ?? branches[0];
}

function getReactiveMetaForItem(
  item: Item,
  analysis: CompAnalysis
): { triggeredBy: string[]; reason: string; priorityTag?: string } {
  const threatIds = pickThreatIds(analysis.enemyThreats, item.countersThreats);
  if (threatIds.length === 0) {
    return { triggeredBy: [], reason: item.tacticalReason };
  }

  const names = shortNames(threatIds);
  if (item.antiHeal) {
    return {
      triggeredBy: threatIds.slice(0, 3),
      reason: `Corta cura de ${names}`,
      priorityTag: 'Anti-Cura',
    };
  }
  if (item.antiShield) {
    return {
      triggeredBy: threatIds.slice(0, 3),
      reason: `Quebra escudos de ${names}`,
      priorityTag: 'Anti-Escudo',
    };
  }
  if (item.id === 'ampulheta_de_zhonya') {
    return {
      triggeredBy: threatIds.slice(0, 3),
      reason: `Estase 2.5s vs burst de ${names}`,
      priorityTag: 'Ativo · Estase',
    };
  }
  if (item.id === 'cimitarra_mercurial') {
    return {
      triggeredBy: threatIds.slice(0, 3),
      reason: `Limpa CC de ${names}`,
      priorityTag: 'Ativo · Cleanse',
    };
  }
  if (item.id === 'placa_gargolitica') {
    return {
      triggeredBy: threatIds.slice(0, 3),
      reason: `Escudo massivo vs ${names}`,
      priorityTag: 'Ativo · Frontline',
    };
  }
  if (item.id === 'terminus' || item.id === 'cajado_do_vazio' || item.id === 'florescer_sombrio' || item.armorPen || item.magicPen) {
    return {
      triggeredBy: threatIds.slice(0, 3),
      reason: `Perfura defesa de ${names}`,
      priorityTag: 'Pen.',
    };
  }
  if (item.passiveGroup === 'lifeline') {
    return {
      triggeredBy: threatIds.slice(0, 3),
      reason: `Salva-Vidas vs burst de ${names}`,
      priorityTag: 'Anti-Burst',
    };
  }
  if (item.id === 'refletor_cristalino' || item.id === 'danca_da_morte' || item.id === 'anjo_guardiao') {
    return {
      triggeredBy: threatIds.slice(0, 3),
      reason: `Segura dive/burst de ${names}`,
      priorityTag: 'Defesa',
    };
  }
  if (item.id === 'pressagio_de_randuin' || item.id === 'coracao_congelado') {
    return {
      triggeredBy: threatIds.slice(0, 3),
      reason: `Corta crítico/AA de ${names}`,
      priorityTag: 'Anti-Crit',
    };
  }
  if (item.id === 'forca_da_natureza' || item.id === 'baimo_rookern' || item.id === 'limite_da_razao') {
    return {
      triggeredBy: threatIds.slice(0, 3),
      reason: `Segura dano AP de ${names}`,
      priorityTag: 'Anti-AP',
    };
  }
  if (item.id === 'veu_da_banshee' || item.id === 'limiar_da_noite') {
    return {
      triggeredBy: threatIds.slice(0, 3),
      reason: `Bloqueia 1º CC de ${names}`,
      priorityTag: 'Anti-CC',
    };
  }

  return {
    triggeredBy: threatIds.slice(0, 3),
    reason: item.tacticalReason,
  };
}

function chooseBoot(
  champ: Champion,
  enemyLaner: Champion | null,
  analysis: CompAnalysis
): ReactiveBootChoice {
  const defaultBoot = BOOT_BY_ID[champ.defaultBoot] ?? BOOT_BY_ID['botas_blindadas']!;
  const adIds = pickThreatIds(analysis.enemyThreats, ['burst_ad', 'crit_aa']);
  const apIds = pickThreatIds(analysis.enemyThreats, ['burst_ap', 'hard_cc']);

  if (champ.isFrontline || champ.combatRole === 'engage' || champ.combatRole === 'frontline') {
    if (apIds.length >= 2 && apIds.length >= adIds.length) {
      const boot = BOOT_BY_ID['passos_de_mercurio']!;
      return {
        boot,
        reason: `MR e tenacidade vs ${shortNames(apIds)}`,
        triggeredBy: apIds.slice(0, 3),
        isAdapted: boot.id !== defaultBoot.id,
      };
    }
    if (adIds.length >= 2 || enemyLaner?.threats.includes('crit_aa')) {
      const boot = BOOT_BY_ID['botas_blindadas']!;
      return {
        boot,
        reason: `Armadura vs AA de ${shortNames(adIds)}`,
        triggeredBy: adIds.slice(0, 3),
        isAdapted: boot.id !== defaultBoot.id,
      };
    }
  }

  if (
    enemyLaner?.threats.includes('burst_ad') &&
    (champ.combatRole === 'control_mage' ||
      champ.combatRole === 'marksman' ||
      champ.combatRole === 'assassin') &&
    champ.id !== 'yasuo'
  ) {
    const boot = BOOT_BY_ID['botas_blindadas']!;
    return {
      boot,
      reason: `Armadura cedo vs ${enemyLaner.name}`,
      triggeredBy: [enemyLaner.id],
      isAdapted: boot.id !== defaultBoot.id,
    };
  }

  if (enemyLaner?.threats.includes('burst_ap') && apIds.length >= 2 && champ.combatRole !== 'enchanter') {
    const boot = BOOT_BY_ID['passos_de_mercurio']!;
    return {
      boot,
      reason: `Segura burst AP de ${shortNames(apIds)}`,
      triggeredBy: apIds.slice(0, 3),
      isAdapted: boot.id !== defaultBoot.id,
    };
  }

  return {
    boot: defaultBoot,
    reason: defaultBoot.tacticalReason,
    triggeredBy: [],
    isAdapted: false,
  };
}

function chooseRunes(
  champ: Champion,
  enemyLaner: Champion | null,
  analysis: CompAnalysis
): ReactiveRuneChoice {
  const keystone = RUNE_BY_ID[champ.defaultRunes.keystone]!;
  const primary = champ.defaultRunes.primary.map((id) => RUNE_BY_ID[id]!);
  let secondary = RUNE_BY_ID[champ.defaultRunes.secondary]!;
  let secondaryAdaptedReason: string | null = null;
  let secondaryTriggeredBy: string[] = [];

  const canUseResolveSecondary = champ.defaultRunes.primaryTree !== 'resolve';
  const canUsePrecisionSecondary = champ.defaultRunes.primaryTree !== 'precision';

  const burstIds = pickThreatIds(analysis.enemyThreats, ['burst_ad', 'burst_ap', 'dive']);
  const pokeIds = analysis.enemyThreats.poke.championIds;
  const ccIds = analysis.enemyThreats.hard_cc.championIds;

  if (
    canUseResolveSecondary &&
    (enemyLaner?.threats.includes('burst_ad') ||
      enemyLaner?.threats.includes('burst_ap') ||
      enemyLaner?.threats.includes('dive') ||
      (champ.isSquishy && burstIds.length >= 2))
  ) {
    secondary = RUNE_BY_ID['osso_revestido']!;
    secondaryTriggeredBy = enemyLaner && burstIds.includes(enemyLaner.id)
      ? [enemyLaner.id]
      : burstIds.slice(0, 2);
    secondaryAdaptedReason = `Vs burst de ${shortNames(secondaryTriggeredBy)}`;
  } else if (
    canUseResolveSecondary &&
    (enemyLaner?.threats.includes('poke') || pokeIds.length >= 2)
  ) {
    secondary = RUNE_BY_ID['ventos_revigorantes']!;
    secondaryTriggeredBy = enemyLaner && pokeIds.includes(enemyLaner.id)
      ? [enemyLaner.id]
      : pokeIds.slice(0, 2);
    secondaryAdaptedReason = `Sustain vs poke de ${shortNames(secondaryTriggeredBy)}`;
  } else if (
    canUseResolveSecondary &&
    ccIds.length >= 2 &&
    (champ.isFrontline || champ.combatRole === 'skirmisher')
  ) {
    secondary = RUNE_BY_ID['perseveranca']!;
    secondaryTriggeredBy = ccIds.slice(0, 2);
    secondaryAdaptedReason = `Defesa extra sob CC (${shortNames(ccIds)})`;
  } else if (
    canUsePrecisionSecondary &&
    analysis.enemyThreats.tanks.intensity >= 2 &&
    champ.combatRole === 'frontline'
  ) {
    secondary = RUNE_BY_ID['dilacerar']!;
    secondaryAdaptedReason = `Vs tanks (${shortNames(analysis.enemyThreats.tanks.championIds)})`;
    secondaryTriggeredBy = analysis.enemyThreats.tanks.championIds.slice(0, 3);
  }

  return {
    keystone,
    primaryTree: champ.defaultRunes.primaryTree,
    primary,
    secondary,
    secondaryAdaptedReason,
    secondaryTriggeredBy,
  };
}

function chooseSpells(
  champ: Champion,
  draft: DraftState,
  enemyLaner: Champion | null,
  analysis: CompAnalysis
): ReactiveSpellChoice[] {
  const [def1Id, def2Id] = champ.defaultSpells ?? ['flash', 'incendiar'];
  const spell1 = SPELL_BY_ID[def1Id] ?? SPELL_BY_ID['flash']!;
  const def2 = SPELL_BY_ID[def2Id] ?? SPELL_BY_ID['barreira']!;

  const primaryChoice: ReactiveSpellChoice = {
    spell: spell1,
    reason: spell1.tacticalReason,
    triggeredBy: [],
    isAdapted: false,
  };

  if (draft.myLane === 'jungle') {
    const smite = SPELL_BY_ID['golpear']!;
    return [
      primaryChoice,
      {
        spell: smite,
        reason: smite.tacticalReason,
        triggeredBy: [],
        isAdapted: def2.id !== 'golpear',
      },
    ];
  }

  const ccIds = analysis.enemyThreats.hard_cc.championIds;
  const burstIds = pickThreatIds(analysis.enemyThreats, ['burst_ad', 'burst_ap', 'stealth']);
  const diveIds = analysis.enemyThreats.dive.championIds;
  const heavyHeals = analysis.enemyThreats.healing.championIds.filter((id) =>
    HEAVY_HEALERS.has(id)
  );

  // Cleanse vs heavy hard CC for carries/control mages
  if (
    ccIds.length >= 2 &&
    (champ.combatRole === 'marksman' || champ.combatRole === 'control_mage') &&
    SPELL_BY_ID['purificar']
  ) {
    const cleanse = SPELL_BY_ID['purificar']!;
    return [
      primaryChoice,
      {
        spell: cleanse,
        reason: `Limpa CC de ${shortNames(ccIds)}`,
        triggeredBy: ccIds.slice(0, 3),
        isAdapted: def2.id !== cleanse.id,
      },
    ];
  }

  // Exhaust vs hard assassin/dive when squishy or Enchanter
  const hasAssassin = burstIds.some((id) => CHAMPION_BY_ID[id]?.combatRole === 'assassin');
  if (
    (hasAssassin || diveIds.length >= 2) &&
    (champ.combatRole === 'enchanter' ||
      champ.combatRole === 'marksman' ||
      champ.combatRole === 'engage') &&
    SPELL_BY_ID['exaustao']
  ) {
    const exhaust = SPELL_BY_ID['exaustao']!;
    const threatList = hasAssassin ? burstIds : diveIds;
    return [
      primaryChoice,
      {
        spell: exhaust,
        reason: `Corta burst de ${shortNames(threatList)}`,
        triggeredBy: threatList.slice(0, 3),
        isAdapted: def2.id !== exhaust.id,
      },
    ];
  }

  // Ignite vs heavy healer in same lane
  const sameLaneHeal =
    enemyLaner && HEAVY_HEALERS.has(enemyLaner.id)
      ? [enemyLaner.id]
      : draft.myLane === 'dragon' &&
          draft.enemies.support &&
          HEAVY_HEALERS.has(draft.enemies.support)
        ? [draft.enemies.support]
        : draft.myLane === 'support' &&
            draft.enemies.dragon &&
            HEAVY_HEALERS.has(draft.enemies.dragon)
          ? [draft.enemies.dragon]
          : [];

  if (
    sameLaneHeal.length > 0 &&
    champ.combatRole !== 'marksman' &&
    SPELL_BY_ID['incendiar']
  ) {
    const ignite = SPELL_BY_ID['incendiar']!;
    return [
      primaryChoice,
      {
        spell: ignite,
        reason: `Corta cura de ${shortNames(sameLaneHeal)} na troca`,
        triggeredBy: sameLaneHeal,
        isAdapted: def2.id !== ignite.id,
      },
    ];
  }

  // Teleport option in Baron vs heavy splitpushers when champion uses Teleport/Ignite
  if (
    draft.myLane === 'baron' &&
    heavyHeals.length === 0 &&
    analysis.enemyThreats.splitpush.intensity >= 1 &&
    def2.id === 'teleporte'
  ) {
    const tp = SPELL_BY_ID['teleporte']!;
    return [
      primaryChoice,
      {
        spell: tp,
        reason: `Responde split de ${shortNames(analysis.enemyThreats.splitpush.championIds)}`,
        triggeredBy: analysis.enemyThreats.splitpush.championIds.slice(0, 2),
        isAdapted: false,
      },
    ];
  }

  return [
    primaryChoice,
    {
      spell: def2,
      reason: def2.tacticalReason,
      triggeredBy: [],
      isAdapted: false,
    },
  ];
}

function buildReactiveGameplan(
  champ: Champion,
  draft: DraftState,
  enemyLaner: Champion | null,
  analysis: CompAnalysis
): {
  reactiveTimeline: Champion['timeline'];
  reactiveLoseCondition: string;
  loseConditionTriggeredBy: string[];
} {
  if (analysis.enemyCount === 0) {
    return {
      reactiveTimeline: champ.timeline,
      reactiveLoseCondition: champ.loseCondition,
      loseConditionTriggeredBy: [],
    };
  }

  const enemies = LANES_ORDER.map((l) => draft.enemies[l])
    .filter(Boolean)
    .map((id) => CHAMPION_BY_ID[id!]!)
    .filter(Boolean);

  const enemyJgl = draft.enemies.jungle ? CHAMPION_BY_ID[draft.enemies.jungle] ?? null : null;
  const enemySup = draft.enemies.support ? CHAMPION_BY_ID[draft.enemies.support] ?? null : null;
  const enemyAdc = draft.enemies.dragon ? CHAMPION_BY_ID[draft.enemies.dragon] ?? null : null;
  const allySup = draft.allies.support ? CHAMPION_BY_ID[draft.allies.support] ?? null : null;
  const allyAdc = draft.allies.dragon ? CHAMPION_BY_ID[draft.allies.dragon] ?? null : null;

  const stealthIds = analysis.enemyThreats.stealth.championIds;
  const assassinIds = enemies.filter((e) => e.combatRole === 'assassin').map((e) => e.id);
  const ccIds = analysis.enemyThreats.hard_cc.championIds;
  const diveIds = analysis.enemyThreats.dive.championIds;
  const burstIds = pickThreatIds(analysis.enemyThreats, ['burst_ad', 'burst_ap']);
  const healIds = analysis.enemyThreats.healing.championIds;
  const hypercarryIds = enemies
    .filter((e) => e.provides.includes('hypercarry'))
    .map((e) => e.id);

  // 1. Nível 1–5 (2v2 Bot Duo aware + Lane specific!)
  let laneLine = champ.timeline.lane;
  if (enemyLaner) {
    const specificReason = champ.counterReasons[enemyLaner.id];
    const allyBotPartner =
      draft.myLane === 'dragon' && allySup && allySup.id !== champ.id
        ? allySup
        : draft.myLane === 'support' && allyAdc && allyAdc.id !== champ.id
          ? allyAdc
          : null;
    const duoSynergyNote = allyBotPartner
      ? champ.synergyReasons[allyBotPartner.id] ?? allyBotPartner.synergyReasons[champ.id]
      : undefined;

    const duoLabel =
      draft.myLane === 'dragon' && enemySup
        ? `${enemyLaner.name}/${enemySup.name}`
        : draft.myLane === 'support' && enemyAdc
          ? `${enemyLaner.name}/${enemyAdc.name}`
          : enemyLaner.name;

    if (allyBotPartner && duoSynergyNote) {
      laneLine = `${champ.name}+${allyBotPartner.name} vs ${duoLabel}: ${duoSynergyNote.charAt(0).toLowerCase() + duoSynergyNote.slice(1)}; busque pico nível 5.`;
    } else if (specificReason) {
      laneLine = `Vs ${duoLabel}: ${specificReason.charAt(0).toLowerCase() + specificReason.slice(1)}; use pico do nível 5 pra forçar vantagem.`;
    } else if (enemyLaner.provides.includes('hypercarry')) {
      laneLine = `Pressione ${duoLabel} antes de escalar stacks/itens; corte wave ou puna no nível 5 pra não deixar farm livre.`;
    } else if (enemyLaner.threats.includes('poke')) {
      laneLine = `Gerencie wave vs poke de ${duoLabel} e guarde troca pro nível 5 sem gastar Flash à toa.`;
    } else if (enemyLaner.threats.includes('dive') || enemyLaner.threats.includes('hard_cc')) {
      laneLine = `Respeite distância e CC de ${duoLabel} até o nível 5; só compre all-in após gastar habilidades-chave deles.`;
    } else if (enemyLaner.threats.includes('healing')) {
      laneLine = `Troca curta vs ${duoLabel} até cortar a cura no 1º recall; busque pickoff a partir do nível 5.`;
    }
  }

  // 2. 1º Objetivo (Jungle + non-duplicate heavy team threats!)
  let objectiveLine = champ.timeline.objective;
  const objThreats: string[] = [];
  if (enemyJgl) objThreats.push(`gank/smite de ${enemyJgl.name}`);
  if (ccIds.length > 0 && objThreats.length === 0) objThreats.push(`pickoff de ${shortNames(ccIds)}`);
  const otherHeavyHeals = healIds.filter((id) => id !== enemyJgl?.id && HEAVY_HEALERS.has(id));
  if (otherHeavyHeals.length >= 1) objThreats.push(`corta-cura pra ${shortNames(otherHeavyHeals)}`);

  if (objThreats.length > 0) {
    objectiveLine =
      champ.combatRole === 'marksman' || champ.combatRole === 'control_mage'
        ? `Garanta visão de rio contra ${objThreats.join(' e ')} antes de contestar Dragão/Arauto.`
        : champ.isFrontline || champ.combatRole === 'engage'
          ? `Controle entrada do rio e trave ${shortNames(hypercarryIds.length ? hypercarryIds : enemies.slice(0, 2).map((e) => e.id))} no 1º objetivo.`
          : `Jogue pelo tempo do objetivo cobrindo ${objThreats.join(' e ')}.`;
  }

  // 3. Teamfight (Real enemy targets/threats)
  let teamfightLine = champ.timeline.teamfight;
  const dangerFront = diveIds.length > 0 ? diveIds : ccIds.length > 0 ? ccIds : burstIds;
  if (champ.isSquishy && dangerFront.length > 0) {
    teamfightLine =
      champ.combatRole === 'marksman'
        ? `Posicione atrás da frontline e espere ${shortNames(dangerFront)} gastar combo/CC antes de avançar DPS.`
        : `Controle distância de ${shortNames(dangerFront)} e foque alvo isolado ou quem tentar entrar.`;
  } else if ((champ.isFrontline || champ.combatRole === 'engage') && hypercarryIds.length > 0) {
    teamfightLine = `Negue espaço para ${shortNames(hypercarryIds)} bater livre e proteja os carries na transição.`;
  }

  // 4. Condição de Derrota (100% grounded on actual enemy draft — NEVER invent invisible assassins!)
  let reactiveLoseCondition = champ.loseCondition;
  let loseConditionTriggeredBy: string[] = [];

  if (stealthIds.length > 0 && champ.isSquishy) {
    loseConditionTriggeredBy = stealthIds.slice(0, 3);
    reactiveLoseCondition = `Avançar sem Sentinela de Controle ou Flash exposto ao stealth de ${shortNames(stealthIds)}.`;
  } else if ((assassinIds.length > 0 || diveIds.length > 0) && champ.isSquishy) {
    const diverPool = assassinIds.length > 0 ? assassinIds : diveIds;
    loseConditionTriggeredBy = diverPool.slice(0, 3);
    reactiveLoseCondition = `Ficar isolado fora do peel e tomar dive direto de ${shortNames(diverPool)}.`;
  } else if (hypercarryIds.length > 0 && ccIds.length > 0) {
    const combined = Array.from(new Set([...hypercarryIds.slice(0, 2), ...ccIds.slice(0, 2)])).slice(0, 3);
    loseConditionTriggeredBy = combined;
    reactiveLoseCondition = `Deixar ${shortNames(hypercarryIds)} escalar grátis e cair no controle de ${shortNames(ccIds)} sem posição.`;
  } else if (ccIds.length > 0 && burstIds.length > 0) {
    const combined = Array.from(new Set([...ccIds.slice(0, 2), ...burstIds.slice(0, 2)])).slice(0, 3);
    loseConditionTriggeredBy = combined;
    reactiveLoseCondition = `Ser pego no controle de ${shortNames(ccIds)} e explodido pelo burst de ${shortNames(burstIds)}.`;
  } else if (healIds.length >= 2) {
    loseConditionTriggeredBy = healIds.slice(0, 3);
    reactiveLoseCondition = `Forçar lutas longas sem Corta-Cura e deixar ${shortNames(healIds)} sustentarem a fight.`;
  } else if (enemyLaner) {
    loseConditionTriggeredBy = [enemyLaner.id];
    reactiveLoseCondition = `Perder controle de wave cedo e entregar pressão grátis para ${enemyLaner.name}.`;
  }

  return {
    reactiveTimeline: {
      lane: laneLine,
      objective: objectiveLine,
      teamfight: teamfightLine,
    },
    reactiveLoseCondition,
    loseConditionTriggeredBy,
  };
}

export interface BuildPlanOptions {
  branchOverrideId?: BuildBranchId | null;
  starterOverrideId?: string | null;
  roleQuestActive?: boolean;
}

export function buildReactivePlan(
  championId: string,
  draft: DraftState,
  options: BuildPlanOptions = {}
): ReactiveBuild | null {
  const champ = CHAMPION_BY_ID[championId];
  if (!champ) return null;

  const { branchOverrideId = null, starterOverrideId = null, roleQuestActive = false } = options;
  const analysis = analyzeComp(draft);

  const directEnemyLaner = draft.enemies[draft.myLane];
  const fallbackEnemyLane = LANES_ORDER.find(
    (l) => draft.enemies[l] && champ.counters[draft.enemies[l]!] !== undefined
  );
  const enemyLanerId =
    directEnemyLaner ?? (fallbackEnemyLane ? draft.enemies[fallbackEnemyLane] : null);
  const enemyLaner = enemyLanerId ? CHAMPION_BY_ID[enemyLanerId] : null;

  const autoBranch = pickAutoBranch(champ, analysis);
  const activeBranch =
    (branchOverrideId && champ.buildTree.branches.find((b) => b.id === branchOverrideId)) ||
    autoBranch;

  const selectedStarter = pickStarter(
    champ.buildTree.starterChoices,
    analysis,
    enemyLaner,
    activeBranch,
    starterOverrideId
  );

  // Strict Mathematical Passive Group Lock (Lifeline, Spellblade, Last Whisper, Active Item limit = 1, Tear, Support Quest)!
  const targetMaxFinishedItems = roleQuestActive ? 6 : 5;
  const chosenIds = new Set<string>();
  const usedPassiveGroups = new Map<PassiveGroup, string>();
  const blockedPassiveConflicts: string[] = [];
  const items: ReactiveItemSlot[] = [];

  const makeSlot = (
    slotIndex: number,
    item: Item,
    roleLabel: ReactiveItemSlot['roleLabel'],
    customReason?: string
  ): ReactiveItemSlot => {
    const meta = getReactiveMetaForItem(item, analysis);
    return {
      slotIndex,
      item,
      roleLabel,
      reason: customReason ?? meta.reason,
      triggeredBy: meta.triggeredBy,
      priorityTag: meta.priorityTag,
    };
  };

  const tryAddItem = (
    itemId: string,
    roleLabel: ReactiveItemSlot['roleLabel'],
    customReason?: string
  ): boolean => {
    if (items.length >= targetMaxFinishedItems) return false;
    if (chosenIds.has(itemId)) return false;
    const item = ITEM_BY_ID[itemId];
    if (!item || item.isComponent) return false;

    if (item.passiveGroup) {
      const existing = usedPassiveGroups.get(item.passiveGroup);
      if (existing) {
        blockedPassiveConflicts.push(
          `${item.name} bloqueado (conflita com ${ITEM_BY_ID[existing]?.name ?? existing} [${item.passiveGroup}])`
        );
        return false;
      }
      usedPassiveGroups.set(item.passiveGroup, item.id);
    }

    chosenIds.add(item.id);
    items.push(makeSlot(items.length + 1, item, roleLabel, customReason));
    return true;
  };

  // 1. Starter item
  tryAddItem(selectedStarter.itemId, '1º Item', selectedStarter.tacticalReason);

  // 2. Non-negotiable Anchor items
  for (const aid of champ.buildTree.anchorItems) {
    tryAddItem(aid, 'Âncora');
  }

  // 3. Branch items
  for (const bid of activeBranch.items) {
    tryAddItem(bid, 'Ramo');
  }

  // 4. Patch 7.3 reactive fill candidates + 7th slot (Role Quest)
  const isApMode = champ.damageType === 'ap' || activeBranch.id === 'ap_flex';
  const burstIds = pickThreatIds(analysis.enemyThreats, ['burst_ad', 'burst_ap', 'stealth']);
  const hasHardAssassin = burstIds.some((id) => {
    const e = CHAMPION_BY_ID[id];
    return e && (e.combatRole === 'assassin' || ['zed', 'evelynn', 'khazix', 'syndra', 'fizz', 'akali', 'talon', 'rengar', 'katarina'].includes(e.id));
  });

  const fillCandidates = [
    ...champ.buildTree.seventhSlotCandidates,
    ...(isApMode
      ? ['ampulheta_de_zhonya', 'cajado_do_vazio', 'veu_da_banshee', 'refletor_cristalino', 'morellonomicon', 'tridente_oceanico']
      : champ.combatRole === 'frontline' || champ.combatRole === 'engage'
        ? ['placa_gargolitica', 'armadura_de_warmog', 'pressagio_de_randuin', 'forca_da_natureza', 'coracao_congelado', 'semblante_espiritual']
        : champ.combatRole === 'enchanter'
          ? ['morellonomicon', 'redencao', 'voto_do_protetor', 'mandato_imperial', 'armadura_de_warmog']
          : ['anjo_guardiao', 'cimitarra_mercurial', 'danca_da_morte', 'limite_da_razao', 'lembrete_mortal', 'sedenta_por_sangue', 'presa_da_serpente']),
  ];

  // Prioritize active defensive item or anti-heal / anti-shield if draft demands it
  if (hasHardAssassin && isApMode && !usedPassiveGroups.has('active')) {
    fillCandidates.unshift('ampulheta_de_zhonya');
  } else if (
    analysis.enemyThreats.hard_cc.intensity >= 2 &&
    (champ.combatRole === 'marksman' || champ.combatRole === 'skirmisher') &&
    !usedPassiveGroups.has('active')
  ) {
    fillCandidates.unshift('cimitarra_mercurial');
  }

  if (analysis.enemyThreats.healing.intensity >= 1 && !items.some((s) => s.item.antiHeal)) {
    const gwId =
      champ.combatRole === 'engage' || champ.combatRole === 'frontline'
        ? 'armadura_de_espinhos'
        : isApMode || champ.combatRole === 'enchanter'
          ? 'morellonomicon'
          : 'lembrete_mortal';
    fillCandidates.unshift(gwId);
  }
  if (analysis.enemyThreats.shields.intensity >= 2 && !items.some((s) => s.item.antiShield)) {
    fillCandidates.unshift(isApMode ? 'tridente_oceanico' : 'presa_da_serpente');
  }

  for (const cid of fillCandidates) {
    if (items.length >= targetMaxFinishedItems) break;
    const label: ReactiveItemSlot['roleLabel'] =
      roleQuestActive && items.length === 5 ? '7º Slot' : 'Reativo';
    tryAddItem(cid, label);
  }

  // If 5 slots are full on a squishy AP mage vs a hard assassin and no Zhonya/Crown was built yet, swap 5th slot to Zhonya!
  if (
    !roleQuestActive &&
    items.length === 5 &&
    hasHardAssassin &&
    isApMode &&
    champ.isSquishy &&
    !usedPassiveGroups.has('active') &&
    !chosenIds.has('coroa_da_rainha') &&
    ITEM_BY_ID['ampulheta_de_zhonya']
  ) {
    const zhonya = ITEM_BY_ID['ampulheta_de_zhonya']!;
    const last = items[4];
    if (last && !last.item.antiHeal && !last.item.antiShield) {
      if (last.item.passiveGroup) usedPassiveGroups.delete(last.item.passiveGroup);
      chosenIds.delete(last.item.id);
      chosenIds.add(zhonya.id);
      usedPassiveGroups.set('active', zhonya.id);
      items[4] = makeSlot(5, zhonya, 'Reativo');
    }
  }

  // Early/mid anti-heal component alerts — lane-sensitive and branch-sensitive!
  const earlyAlerts: ResolvedEarlyAlert[] = [];
  const laneThreatSet = new Set<string>();
  const sameLaneEnemy = draft.enemies[draft.myLane];
  if (sameLaneEnemy) laneThreatSet.add(sameLaneEnemy);
  if (draft.myLane === 'dragon' && draft.enemies.support) laneThreatSet.add(draft.enemies.support);
  if (draft.myLane === 'support' && draft.enemies.dragon) laneThreatSet.add(draft.enemies.dragon);

  for (const al of champ.buildTree.earlyAlerts) {
    const triggeredBy = pickThreatIds(analysis.enemyThreats, al.triggerThreats);
    if (triggeredBy.length === 0) continue;

    let resolvedItemId = al.itemId;
    if (ITEM_BY_ID[al.itemId]?.antiHeal) {
      if (isApMode || champ.combatRole === 'enchanter') {
        resolvedItemId = 'orbe_do_oblivio';
      } else if (champ.combatRole === 'frontline' || champ.combatRole === 'engage') {
        resolvedItemId = 'colete_espinhoso';
      } else {
        resolvedItemId = 'chamado_do_carrasco';
      }
    }

    const item = ITEM_BY_ID[resolvedItemId];
    if (!item) continue;

    const inUserLaneIds = triggeredBy.filter((id) => laneThreatSet.has(id));
    const heavyInLane = inUserLaneIds.some((id) => HEAVY_HEALERS.has(id));
    const hasAnyHeavy = triggeredBy.some((id) => HEAVY_HEALERS.has(id));
    if (item.antiHeal && !hasAnyHeavy && triggeredBy.length < 2) continue;

    const isSameLaneThreat = inUserLaneIds.length > 0 && (item.antiHeal ? heavyInLane : true);
    const focusIds = inUserLaneIds.length > 0 ? inUserLaneIds : triggeredBy;

    const dynamicLabel = item.antiHeal
      ? isSameLaneThreat
        ? `${item.name} (${item.goldCost}g) no 1º recall vs ${shortNames(focusIds)}`
        : `Corta-cura antes do 2º objetivo vs ${shortNames(focusIds)} (${item.name})`
      : isSameLaneThreat
        ? `${al.label} vs ${shortNames(focusIds)}`
        : `Atenção no mid-game vs ${shortNames(focusIds)}`;

    earlyAlerts.push({
      id: al.id,
      item,
      label: dynamicLabel,
      severity: isSameLaneThreat ? 'early' : 'mid',
      triggeredBy: focusIds.slice(0, 3),
    });
  }

  const boot = chooseBoot(champ, enemyLaner, analysis);
  const spells = chooseSpells(champ, draft, enemyLaner, analysis);
  const runes = chooseRunes(champ, enemyLaner, analysis);
  const gameplan = buildReactiveGameplan(champ, draft, enemyLaner, analysis);

  return {
    champion: champ,
    items,
    boot,
    spells,
    runes,
    selectedBranchId: activeBranch.id,
    autoBranchId: autoBranch.id,
    availableBranches: champ.buildTree.branches.map((b) => ({
      id: b.id,
      label: b.label,
      isRecommended: b.id === autoBranch.id,
    })),
    starterChoices: champ.buildTree.starterChoices.map((s) => ({
      item: ITEM_BY_ID[s.itemId]!,
      label: s.label,
      isSelected: s.itemId === selectedStarter.itemId,
      tacticalReason: s.tacticalReason,
    })),
    earlyAlerts,
    roleQuestActive,
    blockedPassiveConflicts,
    threatHighlights: analysis.topThreats,
    reactiveTimeline: gameplan.reactiveTimeline,
    reactiveLoseCondition: gameplan.reactiveLoseCondition,
    loseConditionTriggeredBy: gameplan.loseConditionTriggeredBy,
  };
}
