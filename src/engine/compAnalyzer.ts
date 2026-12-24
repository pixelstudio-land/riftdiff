import { CHAMPION_BY_ID } from '../data';
import {
  LANES_ORDER,
  THREAT_LABELS,
  type Champion,
  type CompAlert,
  type CompAnalysis,
  type CompTrait,
  type DraftState,
  type ThreatSource,
  type ThreatTag,
} from './types';

const ALL_TRAITS: CompTrait[] = [
  'frontline',
  'engage',
  'peel',
  'dps_ad',
  'dps_ap',
  'burst',
  'cc',
  'healing',
  'shields',
  'poke',
  'waveclear',
  'anti_dive',
  'hypercarry',
];

const ALL_THREATS: ThreatTag[] = [
  'healing',
  'shields',
  'tanks',
  'burst_ad',
  'burst_ap',
  'hard_cc',
  'poke',
  'crit_aa',
  'dive',
  'stealth',
  'splitpush',
  'armor_stack',
  'mr_stack',
];

export const HEAVY_HEALERS = new Set([
  'soraka',
  'yuumi',
  'aatrox',
  'dr_mundo',
  'vladimir',
  'warwick',
  'swain',
  'sona',
  'nami',
  'milio',
  'sylas',
  'briar',
  'fiora',
  'irelia',
  'olaf',
  'zac',
  'kayn',
]);

export function getSelectedChampions(slots: DraftState['allies']): Champion[] {
  const result: Champion[] = [];
  for (const lane of LANES_ORDER) {
    const id = slots[lane];
    if (id && CHAMPION_BY_ID[id]) {
      result.push(CHAMPION_BY_ID[id]);
    }
  }
  return result;
}

export function analyzeComp(draft: DraftState): CompAnalysis {
  const allies = getSelectedChampions(draft.allies);
  const enemies = getSelectedChampions(draft.enemies);

  let adCount = 0;
  let apCount = 0;
  let frontlineCount = 0;
  let engageCount = 0;
  let squishyCount = 0;
  let ccCount = 0;
  let healingCount = 0;
  let teamHealingCount = 0;

  const allyProvided = {} as Record<CompTrait, number>;
  for (const t of ALL_TRAITS) {
    allyProvided[t] = 0;
  }

  for (const c of allies) {
    if (c.damageType === 'ad') adCount += 1;
    else if (c.damageType === 'ap') apCount += 1;
    else if (c.damageType === 'hybrid') {
      adCount += 0.6;
      apCount += 0.6;
    }

    if (c.isFrontline) frontlineCount += 1;
    if (c.isSquishy) squishyCount += 1;
    if (c.provides.includes('engage')) engageCount += 1;
    if (c.provides.includes('cc')) ccCount += 1;
    if (c.provides.includes('healing')) teamHealingCount += 1;
    if (c.provides.includes('healing') || c.threats.includes('healing')) healingCount += 1;

    for (const tr of c.provides) {
      allyProvided[tr] = (allyProvided[tr] ?? 0) + 1;
    }
  }

  const enemyThreats = {} as Record<ThreatTag, ThreatSource>;
  for (const tag of ALL_THREATS) {
    enemyThreats[tag] = {
      tag,
      label: THREAT_LABELS[tag],
      championIds: [],
      intensity: 0,
    };
  }

  let enemyArmorStackers = 0;
  let enemyAssassinsOrDivers = 0;
  let enemyHeavyHealers = 0;

  for (const e of enemies) {
    for (const tag of e.threats) {
      const entry = enemyThreats[tag];
      if (!entry.championIds.includes(e.id)) {
        entry.championIds.push(e.id);
        entry.intensity += 1;
      }
    }
    if (e.threats.includes('armor_stack') || e.threats.includes('tanks')) {
      enemyArmorStackers += 1;
    }
    if (
      e.combatRole === 'assassin' ||
      e.threats.includes('stealth') ||
      (e.threats.includes('dive') && (e.threats.includes('burst_ad') || e.threats.includes('burst_ap')))
    ) {
      enemyAssassinsOrDivers += 1;
    }
    if (HEAVY_HEALERS.has(e.id)) {
      enemyHeavyHealers += 1;
    }
  }

  // Flag checks
  const missingAp = allies.length >= 2 && adCount >= 2 && apCount < 0.8;
  const missingAd = allies.length >= 2 && apCount >= 2 && adCount < 0.8;
  const missingFrontline = allies.length >= 2 && frontlineCount === 0;
  const missingEngage = allies.length >= 3 && engageCount === 0;
  const fragileVsAssassin =
    enemyAssassinsOrDivers >= 1 &&
    ((squishyCount >= 2 && frontlineCount < 2) || (squishyCount >= 3 && frontlineCount <= 1));
  const healDependent = teamHealingCount >= 2 || healingCount >= 3;

  const alerts: CompAlert[] = [];

  if (missingAp) {
    alerts.push({
      id: 'missing_ap',
      severity: enemyArmorStackers > 0 ? 'critical' : 'warning',
      label: enemyArmorStackers > 0 ? 'Full AD vs Tank' : 'Falta AP',
    });
  }

  if (missingAd) {
    alerts.push({
      id: 'missing_ad',
      severity: 'warning',
      label: 'Falta AD',
    });
  }

  if (missingFrontline) {
    alerts.push({
      id: 'missing_frontline',
      severity: 'critical',
      label: 'Sem frontline',
    });
  }

  if (missingEngage) {
    alerts.push({
      id: 'missing_engage',
      severity: 'warning',
      label: frontlineCount >= 1 ? 'Sem hard engage' : 'Sem engage',
    });
  }

  if (fragileVsAssassin) {
    alerts.push({
      id: 'fragile_vs_assassin',
      severity: 'critical',
      label: 'Papel vs assassino',
    });
  }

  if (healDependent) {
    alerts.push({
      id: 'heal_dependent',
      severity: 'warning',
      label: 'Excesso de cura',
    });
  }

  if (enemyThreats.healing.intensity >= 1) {
    const needsRush = enemyHeavyHealers >= 2 || (enemyHeavyHealers >= 1 && enemyThreats.healing.intensity >= 2);
    alerts.push({
      id: 'enemy_healing',
      severity: needsRush ? 'critical' : 'info',
      label: needsRush ? 'Anti-cura 800g' : 'Cura inimiga',
    });
  }

  if (enemyThreats.shields.intensity >= 2) {
    alerts.push({
      id: 'enemy_shields',
      severity: 'warning',
      label: 'Quebra-escudo',
    });
  }

  if (alerts.length === 0 && allies.length >= 2) {
    alerts.push({
      id: 'balanced',
      severity: 'good',
      label: 'Comp equilibrada',
    });
  }

  const topThreats = Object.values(enemyThreats)
    .filter((t) => t.intensity > 0)
    .sort((a, b) => b.intensity - a.intensity)
    .slice(0, 5);

  return {
    allyCount: allies.length,
    enemyCount: enemies.length,
    adCount,
    apCount,
    frontlineCount,
    engageCount,
    squishyCount,
    ccCount,
    healingCount,
    missingAp,
    missingAd,
    missingFrontline,
    missingEngage,
    fragileVsAssassin,
    healDependent,
    alerts,
    enemyThreats,
    topThreats,
    allyProvided,
  };
}
