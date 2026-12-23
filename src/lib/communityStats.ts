import type { CommunityStatEntry, MatchLog } from '../engine/types';
import { isSupabaseConfigured, supabase } from './supabase';

export function aggregateLocalStats(logs: MatchLog[]): CommunityStatEntry[] {
  const map = new Map<string, { championId: string; enemyChampionId: string | null; wins: number; losses: number }>();

  const bump = (championId: string, enemyChampionId: string | null, result: 'win' | 'loss') => {
    const key = `${championId}::${enemyChampionId ?? '*'}`;
    const existing = map.get(key) ?? { championId, enemyChampionId, wins: 0, losses: 0 };
    if (result === 'win') existing.wins += 1;
    else existing.losses += 1;
    map.set(key, existing);
  };

  for (const log of logs) {
    bump(log.pickedChampionId, null, log.result);
    if (log.enemyLanerId) {
      bump(log.pickedChampionId, log.enemyLanerId, log.result);
    }
  }

  return Array.from(map.values()).map((entry) => {
    const total = entry.wins + entry.losses;
    return {
      ...entry,
      total,
      winRate: total > 0 ? (entry.wins / total) * 100 : 0,
    };
  });
}

export async function fetchRemoteCommunityStats(): Promise<CommunityStatEntry[]> {
  if (!isSupabaseConfigured || !supabase) return [];
  try {
    const { data, error } = await supabase
      .from('community_matchup_stats')
      .select('picked_champion_id, enemy_laner_id, wins, losses, total_games, win_rate');

    if (error || !data) return [];

    return data.map((row) => ({
      championId: String(row.picked_champion_id),
      enemyChampionId: row.enemy_laner_id ? String(row.enemy_laner_id) : null,
      wins: Number(row.wins ?? 0),
      losses: Number(row.losses ?? 0),
      total: Number(row.total_games ?? 0),
      winRate: Number(row.win_rate ?? 0),
    }));
  } catch {
    return [];
  }
}

export function mergeStats(local: CommunityStatEntry[], remote: CommunityStatEntry[]): CommunityStatEntry[] {
  const map = new Map<string, CommunityStatEntry>();
  for (const item of [...remote, ...local]) {
    const key = `${item.championId}::${item.enemyChampionId ?? '*'}`;
    const prev = map.get(key);
    if (!prev) {
      map.set(key, { ...item });
    } else {
      const wins = prev.wins + item.wins;
      const losses = prev.losses + item.losses;
      const total = wins + losses;
      map.set(key, {
        championId: item.championId,
        enemyChampionId: item.enemyChampionId,
        wins,
        losses,
        total,
        winRate: total > 0 ? (wins / total) * 100 : 0,
      });
    }
  }
  return Array.from(map.values());
}
