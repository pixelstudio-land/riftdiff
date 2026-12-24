import { describe, expect, it } from 'vitest';
import { CHAMPIONS } from '../../data';
import { analyzeComp } from '../compAnalyzer';
import { buildReactivePlan } from '../buildEngine';
import { rankRecommendations } from '../draftScorer';
import type { DraftState } from '../types';

const makeDraft = (overrides: Partial<DraftState> = {}): DraftState => ({
  myLane: 'dragon',
  allies: { baron: null, jungle: null, mid: null, dragon: null, support: null },
  enemies: { baron: null, jungle: null, mid: null, dragon: null, support: null },
  bans: [],
  duoMode: false,
  duoLane: 'support',
  fiveStack: false,
  ...overrides,
});

describe('compAnalyzer', () => {
  it('does NOT fire false Papel vs assassino or red Anti-cura 800g on Sett/Nunu/Veigar/Smolder/Senna when allies have Garen+Braum', () => {
    const draft = makeDraft({
      myLane: 'dragon',
      allies: { baron: 'garen', jungle: 'evelynn', mid: 'morgana', dragon: 'varus', support: 'braum' },
      enemies: { baron: 'sett', jungle: 'nunu', mid: 'veigar', dragon: 'smolder', support: 'senna' },
    });
    const res = analyzeComp(draft);
    expect(res.alerts.some((a) => a.id === 'fragile_vs_assassin')).toBe(false);
    const healAlert = res.alerts.find((a) => a.id === 'enemy_healing');
    expect(healAlert?.severity).toBe('info');
    expect(healAlert?.label).toBe('Cura inimiga');
  });

  it('does NOT trigger false Excesso de cura for Varus + Nami', () => {
    const draft = makeDraft({
      myLane: 'dragon',
      allies: { baron: 'teemo', jungle: 'nunu', mid: 'orianna', dragon: 'varus', support: 'nami' },
      enemies: { baron: 'garen', jungle: 'kayn', mid: 'mel', dragon: 'miss_fortune', support: 'seraphine' },
    });
    const res = analyzeComp(draft);
    expect(res.healDependent).toBe(false);
    expect(res.alerts.some((a) => a.id === 'heal_dependent')).toBe(false);
  });

  it('detects Full AD vs Tank when enemies stack armor and allies lack AP', () => {
    const draft = makeDraft({
      myLane: 'mid',
      allies: { baron: 'darius', jungle: 'lee_sin', mid: null, dragon: 'jinx', support: 'nautilus' },
      enemies: { baron: 'malphite', jungle: 'rammus', mid: 'ahri', dragon: 'caitlyn', support: 'thresh' },
    });
    const res = analyzeComp(draft);
    expect(res.missingAp).toBe(true);
    expect(res.alerts.some((a) => a.id === 'missing_ap' && a.severity === 'critical')).toBe(true);
  });
});

describe('draftScorer', () => {
  it('supports First Pick Blind mode across all 5 lanes with safe anchors', () => {
    for (const lane of ['baron', 'jungle', 'mid', 'dragon', 'support'] as const) {
      const empty = makeDraft({ myLane: lane });
      const recs = rankRecommendations(empty, { pool: [], tab: 'global', mode: 'first_pick', limit: 3 });
      expect(recs).toHaveLength(3);
      expect(recs.every((r) => r.isBlindPick)).toBe(true);
      expect(recs.some((r) => ['rammus', 'teemo', 'katarina'].includes(r.champion.id))).toBe(false);
    }
  });

  it('never recommends picked or banned champions', () => {
    const draft = makeDraft({
      myLane: 'dragon',
      allies: { baron: 'ornn', jungle: 'lee_sin', mid: 'orianna', dragon: null, support: 'thresh' },
      enemies: { baron: 'garen', jungle: 'vi', mid: 'ahri', dragon: 'caitlyn', support: 'lulu' },
      bans: ['sivir', 'xayah', 'corki', 'ezreal'],
    });
    const recs = rankRecommendations(draft, { pool: [], tab: 'global', limit: 5 });
    const recIds = recs.map((r) => r.champion.id);
    for (const banned of draft.bans) expect(recIds).not.toContain(banned);
    expect(recIds).not.toContain('caitlyn');
  });
});

describe('buildEngine (Patch 7.3)', () => {
  it('keeps Ezreal on Patch 7.3 Conqueror + Gluttonous + Manamune + Trinity', () => {
    const draft = makeDraft({
      myLane: 'dragon',
      allies: { baron: 'ornn', jungle: 'lee_sin', mid: 'orianna', dragon: 'ezreal', support: 'thresh' },
      enemies: { baron: 'garen', jungle: 'vi', mid: 'ahri', dragon: 'caitlyn', support: 'lulu' },
    });
    const plan = buildReactivePlan('ezreal', draft)!;
    expect(plan.runes.keystone.id).toBe('conquistador');
    expect(plan.boot.boot.id).toBe('botas_de_glutonaria');
    expect(plan.items[0].item.id).toBe('manamune');
    expect(plan.items.some((s) => s.item.id === 'forca_da_trindade')).toBe(true);
  });

  it('switches Kai\'Sa automatically to AP Flex when ally team lacks AP', () => {
    const draft = makeDraft({
      myLane: 'dragon',
      allies: { baron: 'darius', jungle: 'lee_sin', mid: 'zed', dragon: 'kaisa', support: 'thresh' },
      enemies: { baron: 'garen', jungle: 'jarvan_iv', mid: 'lux', dragon: 'jinx', support: 'lulu' },
    });
    const plan = buildReactivePlan('kaisa', draft)!;
    expect(plan.autoBranchId).toBe('ap_flex');
    expect(plan.items.some((s) => s.item.id === 'dente_de_nashor')).toBe(true);
  });

  it('enforces Yasuo skirmisher rules, non-IE 1st, and max 1 lifeline/active', () => {
    const draft = makeDraft({
      myLane: 'mid',
      allies: { baron: 'malphite', jungle: 'lee_sin', mid: 'yasuo', dragon: 'kaisa', support: 'nautilus' },
      enemies: { baron: 'aatrox', jungle: 'evelynn', mid: 'zed', dragon: 'jinx', support: 'soraka' },
    });
    const plan = buildReactivePlan('yasuo', draft, { branchOverrideId: 'anti_burst' })!;
    expect(plan.champion.combatRole).toBe('skirmisher');
    expect(plan.items[0].item.id).not.toBe('gume_do_infinito');
    const lifelines = plan.items.filter((s) => s.item.passiveGroup === 'lifeline');
    const actives = plan.items.filter((s) => s.item.passiveGroup === 'active');
    expect(lifelines.length).toBeLessThanOrEqual(1);
    expect(actives.length).toBeLessThanOrEqual(1);
  });

  it('generates grounded 2v2 gameplan & Cleanse vs Sett/Nunu/Veigar/Smolder/Senna without hallucinating stealth assassins or repeating Nunu', () => {
    const draft = makeDraft({
      myLane: 'dragon',
      allies: { baron: 'garen', jungle: 'evelynn', mid: 'morgana', dragon: 'varus', support: 'braum' },
      enemies: { baron: 'sett', jungle: 'nunu', mid: 'veigar', dragon: 'smolder', support: 'senna' },
    });
    const plan = buildReactivePlan('varus', draft)!;
    expect(plan.reactiveLoseCondition.toLowerCase()).not.toContain('invisível');
    expect(plan.loseConditionTriggeredBy).not.toContain('evelynn');
    expect(plan.spells.some((sp) => sp.spell.id === 'purificar')).toBe(true);
    expect(plan.items[0].item.id).toBe('espada_do_rei_destruido');
    expect(plan.reactiveTimeline.objective.match(/Nunu/g)?.length ?? 0).toBeLessThanOrEqual(1);
  });

  it('never emits duplicate reason tags on recommendations', () => {
    const draft = makeDraft({
      myLane: 'dragon',
      enemies: { baron: 'sett', jungle: null, mid: null, dragon: null, support: null },
    });
    const recs = rankRecommendations(draft, { pool: [], tab: 'global', limit: 10 });
    for (const r of recs) {
      expect(new Set(r.reasons).size).toBe(r.reasons.length);
    }
  });

  it('never duplicates primary rune tree in secondary slot and produces <= 6 items with Role Quest', () => {
    for (const champ of CHAMPIONS.slice(0, 40)) {
      const draft = makeDraft({
        myLane: champ.primaryLane,
        allies: { ...makeDraft().allies, [champ.primaryLane]: champ.id },
        enemies: { baron: 'aatrox', jungle: 'zed', mid: 'syndra', dragon: 'jinx', support: 'soraka' },
      });
      const plan = buildReactivePlan(champ.id, draft, { roleQuestActive: true })!;
      expect(plan.runes.secondary.tree).not.toBe(plan.runes.primaryTree);
      expect(plan.items.length).toBeLessThanOrEqual(6);
      const actives = plan.items.filter((s) => s.item.passiveGroup === 'active');
      expect(actives.length).toBeLessThanOrEqual(1);
    }
  });
});
