import championsRaw from './champions.json';
import itemsRaw from './items.json';
import bootsRaw from './boots.json';
import enchantsRaw from './enchants.json';
import runesRaw from './runes.json';
import type { Boot, Champion, Enchant, Item, Rune } from '../engine/types';

export const CHAMPIONS = championsRaw as unknown as Champion[];
export const ITEMS = itemsRaw as unknown as Item[];
export const BOOTS = bootsRaw as unknown as Boot[];
export const ENCHANTS = enchantsRaw as unknown as Enchant[];
export const RUNES = runesRaw as unknown as Rune[];

export const CHAMPION_BY_ID: Record<string, Champion> = Object.fromEntries(
  CHAMPIONS.map((c) => [c.id, c])
);

export const ITEM_BY_ID: Record<string, Item> = Object.fromEntries(
  ITEMS.map((i) => [i.id, i])
);

export const BOOT_BY_ID: Record<string, Boot> = Object.fromEntries(
  BOOTS.map((b) => [b.id, b])
);

export const ENCHANT_BY_ID: Record<string, Enchant> = Object.fromEntries(
  ENCHANTS.map((e) => [e.id, e])
);

export const RUNE_BY_ID: Record<string, Rune> = Object.fromEntries(
  RUNES.map((r) => [r.id, r])
);

export function getChampionName(id: string): string {
  return CHAMPION_BY_ID[id]?.name ?? id;
}
