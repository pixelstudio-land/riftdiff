import fs from 'node:fs';
import path from 'node:path';
import type { Boot, Champion, Item, Rune, SummonerSpell } from '../src/engine/types.ts';

const dataDir = path.resolve(process.cwd(), 'src', 'data');

function loadJson<T>(filename: string): T {
  return JSON.parse(fs.readFileSync(path.join(dataDir, filename), 'utf8')) as T;
}

const champions = loadJson<Champion[]>('champions.json');
const items = loadJson<Item[]>('items.json');
const boots = loadJson<Boot[]>('boots.json');
const runes = loadJson<Rune[]>('runes.json');
const spells = loadJson<SummonerSpell[]>('spells.json');

const errors: string[] = [];
const warnings: string[] = [];

const champIds = new Set(champions.map((c) => c.id));
const itemMap = new Map(items.map((i) => [i.id, i]));
const bootIds = new Set(boots.map((b) => b.id));
const runeMap = new Map(runes.map((r) => [r.id, r]));
const spellIds = new Set(spells.map((s) => s.id));

function checkDuplicates(label: string, list: { id: string }[]) {
  const seen = new Set<string>();
  for (const row of list) {
    if (seen.has(row.id)) errors.push(`[${label}] ID duplicado: "${row.id}"`);
    seen.add(row.id);
  }
}

checkDuplicates('champions', champions);
checkDuplicates('items', items);
checkDuplicates('boots', boots);
checkDuplicates('runes', runes);
checkDuplicates('spells', spells);

// Forbidden PC LoL errors
const rawChampText = JSON.stringify(champions).toLowerCase();
if (
  rawChampText.includes('nível 6') ||
  rawChampText.includes('nivel 6') ||
  rawChampText.includes('lv 6') ||
  rawChampText.includes('lvl 6')
) {
  errors.push('[domínio] Encontrado "nível 6" em champions.json — ultimate no Wild Rift é Nível 5!');
}

// Validate icon URLs present
for (const i of items) {
  if (!i.iconUrl?.startsWith('https://')) errors.push(`[items] iconUrl inválido em "${i.id}"`);
}
for (const b of boots) {
  if (!b.iconUrl?.startsWith('https://')) errors.push(`[boots] iconUrl inválido em "${b.id}"`);
  if (!b.tier3IconUrl?.startsWith('https://')) errors.push(`[boots] tier3IconUrl inválido em "${b.id}"`);
}
for (const r of runes) {
  if (!r.iconUrl?.startsWith('https://')) errors.push(`[runes] iconUrl inválido em "${r.id}"`);
}
for (const s of spells) {
  if (!s.iconUrl?.startsWith('https://')) errors.push(`[spells] iconUrl inválido em "${s.id}"`);
}

// Validate every champion
for (const c of champions) {
  if (!c.lanes.includes(c.primaryLane)) {
    errors.push(`[${c.id}] primaryLane "${c.primaryLane}" não está em lanes.`);
  }
  const bt = c.buildTree;
  if (!bt || bt.starterChoices.length === 0) {
    errors.push(`[${c.id}] buildTree.starterChoices vazio.`);
  }
  if (!bt || bt.branches.length < 2) {
    errors.push(`[${c.id}] buildTree.branches deve ter pelo menos 2 ramos.`);
  }
  for (const sc of bt.starterChoices) {
    if (!itemMap.has(sc.itemId)) errors.push(`[${c.id}] starterChoice itemId inválido: "${sc.itemId}"`);
  }
  for (const aid of bt.anchorItems) {
    if (!itemMap.has(aid)) errors.push(`[${c.id}] anchorItem inválido: "${aid}"`);
  }
  for (const br of bt.branches) {
    for (const iid of br.items) {
      if (!itemMap.has(iid)) errors.push(`[${c.id}] branch "${br.id}" item inválido: "${iid}"`);
    }
    // Check passiveGroup conflicts inside starter[0] + anchor + branch combos
    const usedGroups = new Map<string, string>();
    const starterItemId = bt.starterChoices[0]?.itemId;
    const sequence = [...(starterItemId ? [starterItemId] : []), ...bt.anchorItems, ...br.items];
    for (const checkId of sequence) {
      const it = itemMap.get(checkId);
      if (it?.passiveGroup) {
        const prev = usedGroups.get(it.passiveGroup);
        if (prev && prev !== it.id) {
          errors.push(
            `[${c.id}] conflito de passiveGroup "${it.passiveGroup}" entre "${prev}" e "${it.id}" no ramo "${br.id}".`
          );
        }
        usedGroups.set(it.passiveGroup, it.id);
      }
    }
  }
  for (const alert of bt.earlyAlerts) {
    if (!itemMap.has(alert.itemId)) errors.push(`[${c.id}] earlyAlert item inválido: "${alert.itemId}"`);
  }
  for (const sev of bt.seventhSlotCandidates) {
    if (!itemMap.has(sev)) errors.push(`[${c.id}] seventhSlotCandidate inválido: "${sev}"`);
  }

  // Yasuo sanity rule
  if (c.id === 'yasuo') {
    if (c.buildTree.starterChoices.some((s) => s.itemId === 'gume_do_infinito')) {
      errors.push('[yasuo] Gume do Infinito não pode ser 1º item!');
    }
    if (c.combatRole !== 'skirmisher') {
      errors.push('[yasuo] combatRole deve ser "skirmisher".');
    }
  }

  if (!bootIds.has(c.defaultBoot)) errors.push(`[${c.id}] defaultBoot inválido: "${c.defaultBoot}"`);

  if (!Array.isArray(c.skillOrder) || c.skillOrder.length !== 3) {
    errors.push(`[${c.id}] skillOrder deve ter 3 habilidades.`);
  }
  if (!Array.isArray(c.defaultSpells) || c.defaultSpells.length !== 2) {
    errors.push(`[${c.id}] defaultSpells deve ter 2 feitiços.`);
  } else {
    for (const sp of c.defaultSpells) {
      if (!spellIds.has(sp)) errors.push(`[${c.id}] defaultSpell inválido: "${sp}"`);
    }
  }

  // Runes integrity
  const ks = runeMap.get(c.defaultRunes.keystone);
  if (!ks || ks.tree !== 'keystone') errors.push(`[${c.id}] keystone inválida: "${c.defaultRunes.keystone}"`);
  for (const rId of c.defaultRunes.primary) {
    const r = runeMap.get(rId);
    if (!r || r.tree !== c.defaultRunes.primaryTree) {
      errors.push(`[${c.id}] runa primária inválida "${rId}" para árvore "${c.defaultRunes.primaryTree}".`);
    }
  }
  const sec = runeMap.get(c.defaultRunes.secondary);
  if (!sec || sec.tree === 'keystone' || sec.tree === c.defaultRunes.primaryTree) {
    errors.push(`[${c.id}] runa secundária inválida "${c.defaultRunes.secondary}".`);
  }

  // Counters & synergies
  for (const target of Object.keys(c.counters)) {
    if (!champIds.has(target)) errors.push(`[${c.id}] counter aponta para campeão inexistente: "${target}"`);
  }
  for (const target of Object.keys(c.synergies)) {
    if (!champIds.has(target)) errors.push(`[${c.id}] synergy aponta para campeão inexistente: "${target}"`);
  }
  for (const target of Object.keys(c.counterReasons)) {
    if (!champIds.has(target)) warnings.push(`[${c.id}] counterReason aponta para campeão inexistente: "${target}"`);
  }
  for (const target of Object.keys(c.synergyReasons)) {
    if (!champIds.has(target)) warnings.push(`[${c.id}] synergyReason aponta para campeão inexistente: "${target}"`);
  }
}

const laneCounts: Record<string, number> = { baron: 0, jungle: 0, mid: 0, dragon: 0, support: 0 };
for (const c of champions) laneCounts[c.primaryLane] = (laneCounts[c.primaryLane] ?? 0) + 1;

console.log('=== RiftDiff Data Validator (Patch 7.3) ===');
console.log(`Campeões: ${champions.length} | Itens: ${items.length} | Botas: ${boots.length} | Runas: ${runes.length} | Feitiços: ${spells.length}`);
console.log('Distribuição:', laneCounts);

if (warnings.length > 0) {
  console.warn('\nAvisos:');
  for (const w of warnings) console.warn('  ⚠', w);
}

if (errors.length > 0) {
  console.error('\nErros:');
  for (const e of errors) console.error('  ✗', e);
  process.exit(1);
}
console.log('\n✓ Integridade referencial, árvores Patch 7.3 e passivas únicas 100% válidas!');
