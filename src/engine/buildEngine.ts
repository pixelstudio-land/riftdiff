import {
  BOOT_BY_ID,
  CHAMPION_BY_ID,
  ENCHANT_BY_ID,
  ITEM_BY_ID,
  RUNE_BY_ID,
} from '../data';
import { analyzeComp } from './compAnalyzer';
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
  type ReactiveEnchantChoice,
  type ReactiveItemSlot,
  type ReactiveRuneChoice,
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
  overrideId?: string | null
): StarterChoice {
  if (overrideId) {
    const found = choices.find((c) => c.itemId === overrideId);
    if (found) return found;
  }

  for (const c of choices) {
    if (
      c.triggerWhen === 'poke' &&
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
      (analysis.enemyThreats.burst_ad.intensity + analysis.enemyThreats.burst_ap.intensity >= 2)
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

  // Check AP flex first if ally comp lacks AP (e.g. Kai'Sa / Amumu / Karma)
  for (const br of branches) {
    if (br.activateWhen?.missingAp && analysis.missingAp) {
      return br;
    }
  }

  // Score conditional branches deterministically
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
  if (item.id === 'terminus' || item.id === 'cajado_do_vazio' || item.armorPen || item.magicPen) {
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
  if (item.id === 'forca_da_natureza' || item.id === 'limite_da_razao') {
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
  const defaultBoot = BOOT_BY_ID[champ.defaultBoot]!;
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
    (champ.combatRole === 'control_mage' || champ.combatRole === 'marksman' || champ.combatRole === 'assassin') &&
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

function chooseEnchant(champ: Champion, analysis: CompAnalysis): ReactiveEnchantChoice {
  const defaultEnchant = ENCHANT_BY_ID[champ.defaultEnchant]!;
  const burstIds = pickThreatIds(analysis.enemyThreats, ['burst_ad', 'burst_ap', 'stealth']);
  const ccIds = analysis.enemyThreats.hard_cc.championIds;
  const diveIds = analysis.enemyThreats.dive.championIds;

  const hasHardAssassin = burstIds.some((id) => {
    const e = CHAMPION_BY_ID[id];
    return e && (e.combatRole === 'assassin' || e.id === 'zed' || e.id === 'evelynn' || e.id === 'khazix' || e.id === 'syndra');
  });

  if (
    (champ.isSquishy || champ.id === 'yasuo') &&
    hasHardAssassin &&
    champ.combatRole !== 'enchanter'
  ) {
    const enchant = ENCHANT_BY_ID['estase']!;
    return {
      enchant,
      reason: `Estase vs burst de ${shortNames(burstIds)}`,
      triggeredBy: burstIds.slice(0, 3),
      isAdapted: enchant.id !== defaultEnchant.id,
    };
  }

  if (
    ccIds.length >= 2 &&
    (champ.combatRole === 'marksman' || champ.combatRole === 'skirmisher' || champ.combatRole === 'assassin')
  ) {
    const enchant = ENCHANT_BY_ID['bandana_de_mercurio']!;
    return {
      enchant,
      reason: `Limpa CC de ${shortNames(ccIds)}`,
      triggeredBy: ccIds.slice(0, 3),
      isAdapted: enchant.id !== defaultEnchant.id,
    };
  }

  if (champ.combatRole === 'enchanter' && diveIds.length >= 1) {
    const enchant = ENCHANT_BY_ID['repulsor']!;
    return {
      enchant,
      reason: `Empurra dive de ${shortNames(diveIds)}`,
      triggeredBy: diveIds.slice(0, 3),
      isAdapted: enchant.id !== defaultEnchant.id,
    };
  }

  if (champ.isFrontline && (burstIds.length >= 2 || diveIds.length >= 2)) {
    const enchant = ENCHANT_BY_ID['gargolitica']!;
    const ids = pickThreatIds(analysis.enemyThreats, ['burst_ad', 'burst_ap', 'dive']);
    return {
      enchant,
      reason: `Escudo alto vs ${shortNames(ids)}`,
      triggeredBy: ids.slice(0, 3),
      isAdapted: enchant.id !== defaultEnchant.id,
    };
  }

  return {
    enchant: defaultEnchant,
    reason: defaultEnchant.tacticalReason,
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

  const burstIds = pickThreatIds(analysis.enemyThreats, ['burst_ad', 'burst_ap', 'dive']);
  const pokeIds = analysis.enemyThreats.poke.championIds;
  const ccIds = analysis.enemyThreats.hard_cc.championIds;

  if (champ.defaultRunes.primaryTree !== 'resolve') {
    if (
      enemyLaner &&
      (enemyLaner.threats.includes('burst_ad') ||
        enemyLaner.threats.includes('burst_ap') ||
        enemyLaner.threats.includes('dive'))
    ) {
      secondary = RUNE_BY_ID['osso_revestido']!;
      secondaryAdaptedReason = `Vs burst de ${enemyLaner.name}`;
      secondaryTriggeredBy = [enemyLaner.id];
    } else if (enemyLaner && enemyLaner.threats.includes('poke')) {
      secondary = RUNE_BY_ID['ventos_revigorantes']!;
      secondaryAdaptedReason = `Vs poke de ${enemyLaner.name}`;
      secondaryTriggeredBy = [enemyLaner.id];
    } else if (ccIds.length >= 2 && (champ.combatRole === 'skirmisher' || champ.combatRole === 'engage')) {
      secondary = RUNE_BY_ID['perseveranca']!;
      secondaryAdaptedReason = `Vs CC de ${shortNames(ccIds)}`;
      secondaryTriggeredBy = ccIds.slice(0, 3);
    } else if (burstIds.length >= 2 && champ.isSquishy) {
      secondary = RUNE_BY_ID['osso_revestido']!;
      secondaryAdaptedReason = `Vs burst de ${shortNames(burstIds)}`;
      secondaryTriggeredBy = burstIds.slice(0, 3);
    } else if (pokeIds.length >= 2) {
      secondary = RUNE_BY_ID['ventos_revigorantes']!;
      secondaryAdaptedReason = `Vs poke de ${shortNames(pokeIds)}`;
      secondaryTriggeredBy = pokeIds.slice(0, 3);
    }
  } else if (analysis.enemyThreats.tanks.intensity >= 2 && champ.combatRole === 'frontline') {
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

  // Determine starter & build branch
  const selectedStarter = pickStarter(
    champ.buildTree.starterChoices,
    analysis,
    enemyLaner,
    starterOverrideId
  );

  const autoBranch = pickAutoBranch(champ, analysis);
  const activeBranch =
    (branchOverrideId && champ.buildTree.branches.find((b) => b.id === branchOverrideId)) ||
    autoBranch;

  // Strict Mathematical Passive Group Lock!
  const targetMaxFinishedItems = roleQuestActive ? 6 : 5;
  const chosenIds = new Set<string>();
  const usedPassiveGroups = new Map<PassiveGroup, string>();
  const blockedPassiveConflicts: string[] = [];
  const items: ReactiveItemSlot[] = [];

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
        blockedPassiveConflicts.push(`${item.name} bloqueado (conflita com ${ITEM_BY_ID[existing]?.name ?? existing} [${item.passiveGroup}])`);
        return false;
      }
      usedPassiveGroups.set(item.passiveGroup, item.id);
    }

    chosenIds.add(item.id);
    const meta = getReactiveMetaForItem(item, analysis);
    items.push({
      slotIndex: items.length + 1,
      item,
      roleLabel,
      reason: customReason ?? meta.reason,
      triggeredBy: meta.triggeredBy,
      priorityTag: meta.priorityTag,
    });
    return true;
  };

  // 1. Starter item
  tryAddItem(selectedStarter.itemId, '1º Item', selectedStarter.tacticalReason);

  // 2. Non-negotiable Anchor items (e.g., Guinsoo on Kai'Sa, Shieldbow on Yasuo)
  for (const aid of champ.buildTree.anchorItems) {
    tryAddItem(aid, 'Âncora');
  }

  // 3. Branch items (skipping any passiveGroup conflict!)
  for (const bid of activeBranch.items) {
    tryAddItem(bid, 'Ramo');
  }

  // 4. Fill remaining slots up to 5 (or 6 if Role Quest 7th Slot is ON) from reactive / seventh candidates
  const isApMode = champ.damageType === 'ap' || activeBranch.id === 'ap_flex';
  const fillCandidates = [
    ...champ.buildTree.seventhSlotCandidates,
    ...(isApMode
      ? ['cajado_do_vazio', 'veu_da_banshee', 'refletor_cristalino', 'morellonomicon', 'tridente_oceanico']
      : champ.combatRole === 'frontline' || champ.combatRole === 'engage'
        ? ['armadura_de_warmog', 'pressagio_de_randuin', 'forca_da_natureza', 'coracao_congelado', 'semblante_espiritual']
        : champ.combatRole === 'enchanter'
          ? ['morellonomicon', 'voto_do_protetor', 'mandato_imperial', 'armadura_de_warmog']
          : ['anjo_guardiao', 'danca_da_morte', 'limite_da_razao', 'lembrete_mortal', 'sedenta_por_sangue', 'presa_da_serpente']),
  ];

  // Prioritize anti-heal/anti-shield if draft requires it and not yet in build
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

    // Resolve branch-appropriate component (AP branch / mage / enchanter -> Orbe do Oblívio 800g)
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
    const isSameLaneThreat = inUserLaneIds.length > 0;
    const focusIds = isSameLaneThreat ? inUserLaneIds : triggeredBy;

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
  const enchant = chooseEnchant(champ, analysis);
  const runes = chooseRunes(champ, enemyLaner, analysis);

  return {
    champion: champ,
    items,
    boot,
    enchant,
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
  };
}
