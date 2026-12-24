import championsRaw from './champions.json';
import itemsRaw from './items.json';
import bootsRaw from './boots.json';
import runesRaw from './runes.json';
import spellsRaw from './spells.json';
import type { Boot, Champion, Item, Rune, SummonerSpell } from '../engine/types';

export const CHAMPIONS = championsRaw as unknown as Champion[];
export const ITEMS = itemsRaw as unknown as Item[];
export const BOOTS = bootsRaw as unknown as Boot[];
export const RUNES = runesRaw as unknown as Rune[];
export const SPELLS = spellsRaw as unknown as SummonerSpell[];

export const CHAMPION_BY_ID: Record<string, Champion> = Object.fromEntries(
  CHAMPIONS.map((c) => [c.id, c])
);

export const ITEM_BY_ID: Record<string, Item> = Object.fromEntries(
  ITEMS.map((i) => [i.id, i])
);

export const BOOT_BY_ID: Record<string, Boot> = Object.fromEntries(
  BOOTS.map((b) => [b.id, b])
);

export const RUNE_BY_ID: Record<string, Rune> = Object.fromEntries(
  RUNES.map((r) => [r.id, r])
);

export const SPELL_BY_ID: Record<string, SummonerSpell> = Object.fromEntries(
  SPELLS.map((s) => [s.id, s])
);

export function getChampionName(id: string): string {
  return CHAMPION_BY_ID[id]?.name ?? id;
}
