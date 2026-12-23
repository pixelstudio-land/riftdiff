import { CHAMPIONS, CHAMPION_BY_ID } from '../data';
import { analyzeComp } from './compAnalyzer';
import {
  LANES_ORDER,
  type Champion,
  type CommunityStatEntry,
  type DraftState,
  type Recommendation,
  type Tier,
} from './types';

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function scoreToGrade(score: number): Tier {
  if (score >= 76) return 'S+';
  if (score >= 65) return 'S';
  if (score >= 54) return 'A';
  return 'B';
}

export interface RankOptions {
  pool: string[];
  communityStats?: CommunityStatEntry[];
  tab: 'pool' | 'global';
  limit?: number;
}

export function rankRecommendations(draft: DraftState, options: RankOptions): Recommendation[] {
  const analysis = analyzeComp(draft);
  const { pool, communityStats = [], tab, limit = 3 } = options;

  // STRICT RULE: Never recommend any champion already picked in ANY slot (ally OR enemy).
  const pickedIds = new Set<string>();
  for (const lane of LANES_ORDER) {
    const enemy = draft.enemies[lane];
    if (enemy) pickedIds.add(enemy);
    const ally = draft.allies[lane];
    if (ally) pickedIds.add(ally);
  }

  const enemyLanerId = draft.enemies[draft.myLane];
  const enemyLaner = enemyLanerId ? CHAMPION_BY_ID[enemyLanerId] : null;
  const enemyIds = LANES_ORDER.map((l) => draft.enemies[l]).filter(Boolean) as string[];
  const allyIds = LANES_ORDER.filter((l) => l !== draft.myLane)
    .map((l) => draft.allies[l])
    .filter(Boolean) as string[];

  const duoAllyId =
    draft.duoMode && draft.duoLane && draft.duoLane !== draft.myLane
      ? draft.allies[draft.duoLane]
      : null;

  let candidates: Champion[] = CHAMPIONS.filter(
    (c) => c.lanes.includes(draft.myLane) && !pickedIds.has(c.id)
  );

  if (tab === 'pool') {
    const poolSet = new Set(pool);
    const poolCandidates = candidates.filter((c) => poolSet.has(c.id));
    if (poolCandidates.length > 0) {
      candidates = poolCandidates;
    }
  }

  const poolSet = new Set(pool);

  const scored: Recommendation[] = candidates.map((champ) => {
    const reasons: string[] = [];

    // 1. Direct matchup (35%) — prioritize same lane (or duo bot counterpart for ADC/Sup)
    let matchupRaw = 55;
    let laneCounterTag: { name: string; value: number } | null = null;
    let diveResponseTag: { name: string; value: number } | null = null;

    if (enemyLaner) {
      const directVal = champ.counters[enemyLaner.id] ?? 0;
      const reverseVal = -(enemyLaner.counters[champ.id] ?? 0);
      const laneEdge =
        directVal !== 0 ? directVal * 0.75 + reverseVal * 0.25 : reverseVal * 0.8;
      matchupRaw = clamp(55 + laneEdge * 2.6, 15, 98);
      if (laneEdge >= 4) {
        laneCounterTag = { name: enemyLaner.name, value: laneEdge };
      }
    } else if (draft.myLane === 'dragon' || draft.myLane === 'support') {
      const altLane = draft.myLane === 'dragon' ? 'support' : 'dragon';
      const oppDuo = draft.enemies[altLane] ? CHAMPION_BY_ID[draft.enemies[altLane]!] : null;
      if (oppDuo) {
        const edge = champ.counters[oppDuo.id] ?? -(oppDuo.counters[champ.id] ?? 0);
        matchupRaw = clamp(55 + edge * 1.9, 25, 92);
        if (edge >= 5) {
          laneCounterTag = { name: oppDuo.name, value: edge };
        }
      }
    }

    // Check opposing duo laner counter tag too for botlane when primary laner isn't countered strongly
    if (!laneCounterTag && (draft.myLane === 'dragon' || draft.myLane === 'support')) {
      const altLane = draft.myLane === 'dragon' ? 'support' : 'dragon';
      const oppDuo = draft.enemies[altLane] ? CHAMPION_BY_ID[draft.enemies[altLane]!] : null;
      if (oppDuo) {
        const edge = champ.counters[oppDuo.id] ?? -(oppDuo.counters[champ.id] ?? 0);
        if (edge >= 6) {
          laneCounterTag = { name: oppDuo.name, value: edge };
        }
      }
    }

    // 2. Enemy threat response (25%) — score all enemies, but only surface tag for assassin/dive/stealth threats
    let threatScore = 52;
    for (const eId of enemyIds) {
      const enemy = CHAMPION_BY_ID[eId];
      if (!enemy) continue;
      if (eId !== enemyLanerId) {
        const edge = champ.counters[eId] ?? -(enemy.counters[champ.id] ?? 0) * 0.6;
        threatScore += edge * 1.05;
        const isAssassinOrDiveThreat =
          enemy.combatRole === 'assassin' ||
          enemy.threats.includes('stealth') ||
          (enemy.threats.includes('dive') && enemy.primaryLane === 'jungle');
        if (isAssassinOrDiveThreat && edge >= 7 && (!diveResponseTag || edge > diveResponseTag.value)) {
          diveResponseTag = { name: enemy.name, value: edge };
        }
      }
    }

    if (analysis.enemyThreats.dive.intensity > 0 || analysis.enemyThreats.stealth.intensity > 0) {
      if (champ.provides.includes('anti_dive')) threatScore += 10;
      if (champ.provides.includes('peel')) threatScore += 8;
      if (champ.isFrontline) threatScore += 5;
      if (
        champ.isSquishy &&
        !champ.provides.includes('anti_dive') &&
        !champ.provides.includes('peel')
      ) {
        threatScore -= 6;
      }
    }
    if (analysis.enemyThreats.tanks.intensity >= 2) {
      if (['fiora', 'viego', 'kaisa', 'aatrox', 'sett', 'varus'].includes(champ.id)) {
        threatScore += 9;
      }
    }
    if (analysis.enemyThreats.poke.intensity >= 2) {
      if (champ.provides.includes('healing') || champ.provides.includes('engage')) threatScore += 7;
    }
    if (analysis.enemyThreats.healing.intensity >= 1 && champ.id === 'varus') {
      threatScore += 11;
    }
    threatScore = clamp(threatScore, 15, 98);

    // 3. Meta base + Community WR blend (20%)
    const champMatches = communityStats.filter((s) => s.championId === champ.id);
    const totalGames = champMatches.reduce((acc, s) => acc + s.total, 0);
    const totalWins = champMatches.reduce((acc, s) => acc + s.wins, 0);
    const matchupEntry = enemyLanerId
      ? champMatches.find((s) => s.enemyChampionId === enemyLanerId)
      : undefined;

    let communityWR: number | null = null;
    let communityMatches = 0;
    if (matchupEntry && matchupEntry.total >= 1) {
      communityWR = matchupEntry.winRate;
      communityMatches = matchupEntry.total;
    } else if (totalGames >= 1) {
      communityWR = (totalWins / totalGames) * 100;
      communityMatches = totalGames;
    }

    let metaAndWR = champ.baseMetaScore;
    if (communityWR !== null && communityMatches > 0) {
      // Anchor at CN winRateBase (when available) or derived meta anchor
      const anchorWR =
        champ.winRateBase ?? 45 + (champ.baseMetaScore - 70) * 0.45;
      const weight = communityMatches / (communityMatches + 8);
      const blendedWR = anchorWR * (1 - weight) + communityWR * weight;
      metaAndWR = clamp(50 + (blendedWR - 50) * 3.1 + (champ.baseMetaScore - 75) * 0.5, 25, 99);
    }

    // 4. Ally comp hole coverage (10%)
    let coverageScore = 50;
    const coverageReasons: string[] = [];

    if (analysis.missingAp && (champ.damageType === 'ap' || champ.damageType === 'hybrid')) {
      coverageScore += champ.damageType === 'ap' ? 32 : 22;
      coverageReasons.push('Fecha dano AP');
    }
    if (analysis.missingAd && (champ.damageType === 'ad' || champ.damageType === 'hybrid')) {
      coverageScore += champ.damageType === 'ad' ? 28 : 16;
      coverageReasons.push('Fecha dano AD');
    }
    if (analysis.missingFrontline && champ.isFrontline) {
      coverageScore += 32;
      coverageReasons.push('Traz frontline');
    }
    if (analysis.missingEngage && champ.provides.includes('engage')) {
      coverageScore += 24;
      coverageReasons.push('Garante engage');
    }
    if (
      analysis.fragileVsAssassin &&
      (champ.provides.includes('anti_dive') || champ.provides.includes('peel'))
    ) {
      coverageScore += 18;
      coverageReasons.push('Segura assassino');
    }
    if (draft.fiveStack && champ.provides.includes('engage') && champ.provides.includes('cc')) {
      coverageScore += 10;
    }
    coverageScore = clamp(coverageScore, 20, 100);

    // 5. Synergy with Duo / allies (10%)
    let synergyScore = 50;
    let bestSynergy: { name: string; value: number } | null = null;

    for (const aId of allyIds) {
      const ally = CHAMPION_BY_ID[aId];
      if (!ally) continue;
      const synVal = Math.max(champ.synergies[aId] ?? 0, ally.synergies[champ.id] ?? 0);
      if (synVal > 0) {
        const multiplier = aId === duoAllyId ? 2.4 : 1.15;
        synergyScore += synVal * multiplier;
        if (!bestSynergy || synVal * multiplier > bestSynergy.value) {
          bestSynergy = { name: ally.name, value: synVal * multiplier };
        }
      }
    }
    synergyScore = clamp(synergyScore, 30, 100);

    const primaryBonus = champ.primaryLane === draft.myLane ? 2.5 : 0;

    const totalScore = clamp(
      matchupRaw * 0.35 +
        threatScore * 0.25 +
        metaAndWR * 0.2 +
        coverageScore * 0.1 +
        synergyScore * 0.1 +
        primaryBonus,
      0,
      99
    );

    // Tag priority: (1) own-lane matchup OR assassin/dive response, (2) team/Duo synergy, (3) comp hole
    if (laneCounterTag) {
      reasons.push(`Anula ${laneCounterTag.name}`);
    } else if (diveResponseTag) {
      reasons.push(`Segura ${diveResponseTag.name}`);
    } else if (
      (analysis.enemyThreats.dive.intensity > 0 || analysis.enemyThreats.stealth.intensity > 0) &&
      (champ.provides.includes('anti_dive') || champ.provides.includes('peel'))
    ) {
      reasons.push('Anti-dive seguro');
    }

    if (bestSynergy && reasons.length < 2) {
      reasons.push(`Sinergia c/ ${bestSynergy.name}`);
    }
    if (coverageReasons.length > 0 && reasons.length < 2) {
      reasons.push(coverageReasons[0]);
    }
    if (reasons.length < 2) {
      if (analysis.enemyThreats.healing.intensity >= 1 && champ.id === 'varus') {
        reasons.push('Corta cura nativo');
      } else if (champ.combatRole === 'skirmisher') {
        reasons.push('Duelista melee forte');
      } else if (champ.provides.includes('engage')) {
        reasons.push('Engage no nível 5');
      } else if (champ.provides.includes('anti_dive')) {
        reasons.push('Anti-dive seguro');
      } else if (champ.tier === 'S+') {
        reasons.push('Tier S+ no meta');
      }
    }
    if (reasons.length < 2) {
      if (champ.provides.includes('shields')) reasons.push('Escudo e peel');
      else if (champ.provides.includes('cc')) reasons.push('Controle de grupo');
      else if (champ.provides.includes('hypercarry')) reasons.push('Escala no late');
      else if (champ.provides.includes('burst')) reasons.push('Burst alto');
      else if (champ.provides.includes('poke')) reasons.push('Pressão de poke');
      else reasons.push(`Tier ${champ.tier} sólido`);
    }

    const advantageIndex = Math.round(clamp(44 + (totalScore - 42) * 0.56, 44, 72));

    return {
      champion: champ,
      score: Math.round(totalScore),
      advantageIndex,
      grade: scoreToGrade(totalScore),
      inPool: poolSet.has(champ.id),
      reasons: reasons.slice(0, 2),
      communityWR: communityWR !== null ? Math.round(communityWR) : null,
      communityMatches,
      breakdown: {
        matchup: Math.round(matchupRaw),
        threatResponse: Math.round(threatScore),
        metaAndWR: Math.round(metaAndWR),
        compCoverage: Math.round(coverageScore),
        synergy: Math.round(synergyScore),
      },
    };
  });

  return scored
    .sort((a, b) => b.score - a.score || b.champion.baseMetaScore - a.champion.baseMetaScore)
    .slice(0, limit);
}
