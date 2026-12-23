import fs from 'node:fs';
import path from 'node:path';
import type { Champion, Lane, Tier } from '../src/engine/types.ts';

const HERO_LIST_URL = 'https://game.gtimg.cn/images/lgamem/act/lrlib/js/heroList/hero_list.js';
const HERO_RANK_URL = 'https://mlol.qt.qq.com/go/lgame_battle_info/hero_rank_list_v2';

// Tencent hero_rank_list_v2 position codes -> Wild Rift official lanes
const POS_TO_LANE: Record<string, Lane> = {
  '1': 'mid',
  '2': 'baron',
  '3': 'dragon',
  '4': 'support',
  '5': 'jungle',
};

interface CnHeroEntry {
  heroId: string;
  name: string;
  poster: string;
  avatar: string;
  lane: string;
}

interface CnRankEntry {
  hero_id: string;
  position: string;
  win_rate_percent: string;
  appear_rate_percent: string;
  forbid_rate_percent: string;
  strength_level: string;
  dtstatdate: string;
}

function normalizeKey(key: string): string {
  return key.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function strengthAndWrToTier(winRate: number, strengthLevel: number, pickRate: number): Tier {
  const score = (winRate - 50) * 4.5 + (6 - strengthLevel) * 2.4 + Math.min(pickRate, 15) * 0.35;
  if (score >= 12 || (winRate >= 52.8 && strengthLevel <= 2)) return 'S+';
  if (score >= 5 || winRate >= 51.2) return 'S';
  if (score >= -4 || winRate >= 49.0) return 'A';
  return 'B';
}

function computeBaseMetaScore(winRate: number, pickRate: number, banRate: number, strengthLevel: number): number {
  const raw =
    76 +
    (winRate - 50) * 3.1 +
    Math.min(pickRate, 20) * 0.25 +
    Math.min(banRate, 25) * 0.14 +
    (3 - Math.min(Math.max(strengthLevel, 1), 5)) * 1.4;
  return Math.round(Math.max(66, Math.min(94, raw)));
}

async function main() {
  const championsPath = path.resolve(process.cwd(), 'src', 'data', 'champions.json');
  const champions = JSON.parse(fs.readFileSync(championsPath, 'utf8')) as Champion[];

  console.log('=== RiftDiff CN Meta Sync ===');
  console.log('Buscando lista oficial CN e ranking v2...');

  const [heroRes, rankRes] = await Promise.all([
    fetch(HERO_LIST_URL, { headers: { 'User-Agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(12000) }),
    fetch(HERO_RANK_URL, { headers: { 'User-Agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(12000) }),
  ]);

  if (!heroRes.ok || !rankRes.ok) {
    throw new Error(`Falha ao consultar API CN (hero=${heroRes.status}, rank=${rankRes.status})`);
  }

  const heroJson = (await heroRes.json()) as { heroList: Record<string, CnHeroEntry> };
  const rankJson = (await rankRes.json()) as {
    data: Record<string, Record<string, CnRankEntry[]>>;
  };

  // Map normalized poster key -> heroId
  const keyToHeroId = new Map<string, string>();
  const cnTotal = Object.keys(heroJson.heroList).length;
  for (const h of Object.values(heroJson.heroList)) {
    const match = h.poster.match(/\/Posters\/([^/_]+)/);
    if (match?.[1]) {
      keyToHeroId.set(normalizeKey(match[1]), h.heroId);
    }
  }

  // Prefer Tier '1' (Diamond+) and blend with Tier '2' (Master+) when present; fallback to '0'
  const pickRankEntries = (heroId: string, preferredLane: Lane): CnRankEntry[] => {
    const lanePos = Object.entries(POS_TO_LANE).find(([, l]) => l === preferredLane)?.[0];
    const collect = (tierKey: string): CnRankEntry[] => {
      const tier = rankJson.data?.[tierKey];
      if (!tier) return [];
      const primary = lanePos ? (tier[lanePos] ?? []).filter((e) => e.hero_id === heroId) : [];
      if (primary.length > 0) return primary;
      const allPos: CnRankEntry[] = [];
      for (const arr of Object.values(tier)) {
        for (const entry of arr) {
          if (entry.hero_id === heroId) allPos.push(entry);
        }
      }
      return allPos.sort((a, b) => Number(b.appear_rate_percent) - Number(a.appear_rate_percent)).slice(0, 1);
    };

    const t1 = collect('1');
    const t2 = collect('2');
    const t0 = collect('0');
    return [...t1, ...t2].length > 0 ? [...t1, ...t2] : t0;
  };

  let updatedCount = 0;
  let statDate = '';

  for (const champ of champions) {
    const heroId = keyToHeroId.get(normalizeKey(champ.ddragonKey));
    if (!heroId) {
      console.warn(`  ⚠ Sem heroId CN para ${champ.name} (${champ.ddragonKey})`);
      continue;
    }

    const entries = pickRankEntries(heroId, champ.primaryLane);
    if (entries.length === 0) continue;

    const avg = (fn: (e: CnRankEntry) => number) =>
      entries.reduce((acc, e) => acc + fn(e), 0) / entries.length;

    const winRate = Number(avg((e) => Number(e.win_rate_percent)).toFixed(2));
    const pickRate = Number(avg((e) => Number(e.appear_rate_percent)).toFixed(2));
    const banRate = Number(avg((e) => Number(e.forbid_rate_percent)).toFixed(2));
    const strength = Math.round(avg((e) => Number(e.strength_level || 3)));
    statDate = entries[0].dtstatdate || statDate;

    champ.winRateBase = winRate;
    champ.pickRateCN = pickRate;
    champ.banRateCN = banRate;
    champ.tier = strengthAndWrToTier(winRate, strength, pickRate);
    champ.baseMetaScore = computeBaseMetaScore(winRate, pickRate, banRate, strength);
    updatedCount += 1;
  }

  fs.writeFileSync(championsPath, JSON.stringify(champions, null, 2) + '\n', 'utf8');
  console.log(`✓ Elenco oficial CN: ${cnTotal} campeões | Data dos stats: ${statDate}`);
  console.log(`✓ Atualizados winRateBase, pickRateCN, banRateCN, tier e baseMetaScore em ${updatedCount}/${champions.length} campeões (buildTrees preservadas).`);
}

main().catch((err) => {
  console.error('✗ Erro ao sincronizar meta CN:', err);
  process.exit(1);
});
