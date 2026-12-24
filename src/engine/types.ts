export type Lane = 'baron' | 'jungle' | 'mid' | 'dragon' | 'support';

export type DamageType = 'ad' | 'ap' | 'hybrid' | 'tank' | 'utility';

export type CombatRole =
  | 'frontline'
  | 'skirmisher'
  | 'assassin'
  | 'control_mage'
  | 'marksman'
  | 'enchanter'
  | 'engage';

export type PassiveGroup =
  | 'active'
  | 'lifeline'
  | 'spellblade'
  | 'last_whisper'
  | 'grievous'
  | 'hydra'
  | 'tear'
  | 'support_quest';

export type Tier = 'S+' | 'S' | 'A' | 'B';

export type ThreatTag =
  | 'healing'
  | 'shields'
  | 'tanks'
  | 'burst_ad'
  | 'burst_ap'
  | 'hard_cc'
  | 'poke'
  | 'crit_aa'
  | 'dive'
  | 'stealth'
  | 'splitpush'
  | 'armor_stack'
  | 'mr_stack';

export type CompTrait =
  | 'frontline'
  | 'engage'
  | 'peel'
  | 'dps_ad'
  | 'dps_ap'
  | 'burst'
  | 'cc'
  | 'healing'
  | 'shields'
  | 'poke'
  | 'waveclear'
  | 'anti_dive'
  | 'hypercarry';

export type ItemCategory =
  | 'ad_bruiser'
  | 'ad_crit'
  | 'ad_onhit'
  | 'ad_lethality'
  | 'ap_mage'
  | 'ap_bruiser'
  | 'tank'
  | 'support'
  | 'component';

export type RuneTree = 'domination' | 'precision' | 'resolve' | 'sorcery';

export type BuildBranchId =
  | 'standard'
  | 'on_hit_anti_tank'
  | 'ap_flex'
  | 'anti_burst'
  | 'anti_tank'
  | 'splitpush'
  | 'lethality'
  | 'peel'
  | 'engage';

export interface Item {
  id: string;
  name: string;
  iconUrl: string;
  category: ItemCategory;
  goldCost: number;
  passiveGroup?: PassiveGroup;
  countersThreats: ThreatTag[];
  tacticalReason: string;
  isActive?: boolean;
  antiHeal?: boolean;
  antiShield?: boolean;
  armorPen?: boolean;
  magicPen?: boolean;
  isComponent?: boolean;
}

export interface Boot {
  id: string;
  name: string;
  iconUrl: string;
  statTag: string;
  goldCost: number;
  countersThreats: ThreatTag[];
  tacticalReason: string;
  tier3Name: string;
  tier3IconUrl: string;
  tier3GoldCost: number;
  tier3Summary: string;
}

export type SkillKey = 'Q' | 'W' | 'E';

export interface SummonerSpell {
  id: string;
  name: string;
  iconUrl: string;
  cooldown: string;
  countersThreats: ThreatTag[];
  tacticalReason: string;
}

export interface ReactiveSpellChoice {
  spell: SummonerSpell;
  reason: string;
  triggeredBy: string[];
  isAdapted: boolean;
}

export interface Rune {
  id: string;
  name: string;
  iconUrl: string;
  tree: 'keystone' | RuneTree;
  slot: 0 | 1 | 2 | 3;
  tacticalReason: string;
  countersThreats?: ThreatTag[];
}

export interface RuneLoadout {
  keystone: string;
  primaryTree: RuneTree;
  primary: [string, string, string];
  secondary: string;
}

export interface StarterChoice {
  itemId: string;
  label: string;
  tacticalReason: string;
  triggerWhen?: 'poke' | 'all_in' | 'tanks' | 'burst' | 'shields' | 'default';
}

export interface BuildBranch {
  id: BuildBranchId;
  label: string;
  items: string[];
  activateWhen?: {
    missingAp?: boolean;
    minTanks?: number;
    minBurstOrStealth?: number;
    minPoke?: number;
    minShields?: number;
    minHealing?: number;
    minCc?: number;
  };
}

export interface EarlyAlert {
  id: string;
  itemId: string;
  label: string;
  triggerThreats: ThreatTag[];
}

export interface BuildTree {
  starterChoices: StarterChoice[];
  anchorItems: string[];
  branches: BuildBranch[];
  earlyAlerts: EarlyAlert[];
  seventhSlotCandidates: string[];
}

export interface MatchTimeline {
  lane: string;
  objective: string;
  teamfight: string;
}

export interface Champion {
  id: string;
  name: string;
  ddragonKey: string;
  avatarUrl?: string;
  splashUrl?: string;
  winRateBase?: number;
  pickRateCN?: number;
  banRateCN?: number;
  title: string;
  lanes: Lane[];
  primaryLane: Lane;
  damageType: DamageType;
  combatRole: CombatRole;
  tier: Tier;
  baseMetaScore: number;
  difficulty: 1 | 2 | 3;
  isFrontline: boolean;
  isSquishy: boolean;
  range: 'melee' | 'ranged';
  provides: CompTrait[];
  threats: ThreatTag[];
  counters: Record<string, number>;
  synergies: Record<string, number>;
  counterReasons: Record<string, string>;
  synergyReasons: Record<string, string>;
  buildTree: BuildTree;
  defaultBoot: string;
  defaultRunes: RuneLoadout;
  defaultSpells: [string, string];
  skillOrder: [SkillKey, SkillKey, SkillKey];
  lvl1Skill: SkillKey;
  timeline: MatchTimeline;
  loseCondition: string;
}

export type DraftSlots = Record<Lane, string | null>;

export interface DraftState {
  myLane: Lane;
  allies: DraftSlots;
  enemies: DraftSlots;
  bans: string[];
  duoMode: boolean;
  duoLane: Lane | null;
  fiveStack: boolean;
}

export interface CompAlert {
  id: string;
  severity: 'critical' | 'warning' | 'info' | 'good';
  label: string;
}

export interface ThreatSource {
  tag: ThreatTag;
  label: string;
  championIds: string[];
  intensity: number;
}

export interface CompAnalysis {
  allyCount: number;
  enemyCount: number;
  adCount: number;
  apCount: number;
  frontlineCount: number;
  engageCount: number;
  squishyCount: number;
  ccCount: number;
  healingCount: number;
  missingAp: boolean;
  missingAd: boolean;
  missingFrontline: boolean;
  missingEngage: boolean;
  fragileVsAssassin: boolean;
  healDependent: boolean;
  alerts: CompAlert[];
  enemyThreats: Record<ThreatTag, ThreatSource>;
  topThreats: ThreatSource[];
  allyProvided: Record<CompTrait, number>;
}

export interface CommunityStatEntry {
  championId: string;
  enemyChampionId: string | null;
  wins: number;
  losses: number;
  total: number;
  winRate: number;
}

export interface ScoreBreakdown {
  matchup: number;
  threatResponse: number;
  metaAndWR: number;
  compCoverage: number;
  synergy: number;
}

export interface Recommendation {
  champion: Champion;
  score: number;
  advantageIndex: number;
  grade: Tier;
  inPool: boolean;
  isBlindPick: boolean;
  blindSafety: number;
  reasons: string[];
  communityWR: number | null;
  communityMatches: number;
  breakdown: ScoreBreakdown;
}

export interface ReactiveItemSlot {
  slotIndex: number;
  item: Item;
  roleLabel: '1º Item' | 'Âncora' | 'Ramo' | 'Reativo' | '7º Slot';
  reason: string;
  triggeredBy: string[];
  priorityTag?: string;
}

export interface ResolvedEarlyAlert {
  id: string;
  item: Item;
  label: string;
  severity: 'early' | 'mid';
  triggeredBy: string[];
}

export interface ReactiveBootChoice {
  boot: Boot;
  reason: string;
  triggeredBy: string[];
  isAdapted: boolean;
}

export interface ReactiveRuneChoice {
  keystone: Rune;
  primaryTree: RuneTree;
  primary: Rune[];
  secondary: Rune;
  secondaryAdaptedReason: string | null;
  secondaryTriggeredBy: string[];
}

export interface BranchSummary {
  id: BuildBranchId;
  label: string;
  isRecommended: boolean;
}

export interface ReactiveBuild {
  champion: Champion;
  items: ReactiveItemSlot[];
  boot: ReactiveBootChoice;
  spells: ReactiveSpellChoice[];
  runes: ReactiveRuneChoice;
  selectedBranchId: BuildBranchId;
  autoBranchId: BuildBranchId;
  availableBranches: BranchSummary[];
  starterChoices: { item: Item; label: string; isSelected: boolean; tacticalReason: string }[];
  earlyAlerts: ResolvedEarlyAlert[];
  roleQuestActive: boolean;
  blockedPassiveConflicts: string[];
  threatHighlights: ThreatSource[];
  reactiveTimeline: MatchTimeline;
  reactiveLoseCondition: string;
  loseConditionTriggeredBy: string[];
}

export interface MatchLog {
  id: string;
  userId: string;
  lane: Lane;
  pickedChampionId: string;
  enemyLanerId: string | null;
  allyTeam: DraftSlots;
  enemyTeam: DraftSlots;
  result: 'win' | 'loss';
  createdAt: string;
}

export interface UserProfile {
  id: string;
  email: string | null;
  isLoggedIn: boolean;
  referralCode: string;
  referredBy: string | null;
  vipUntil: string | null;
  dailyUsesCount: number;
  lastUseDate: string;
  championPool: string[];
  demoMode: boolean;
}

export const LANE_META: Record<
  Lane,
  { id: Lane; label: string; short: string; description: string }
> = {
  baron: { id: 'baron', label: 'Barão', short: 'BAR', description: 'Rota do Barão' },
  jungle: { id: 'jungle', label: 'Selva', short: 'JGL', description: 'Selva' },
  mid: { id: 'mid', label: 'Meio', short: 'MID', description: 'Rota do Meio' },
  dragon: { id: 'dragon', label: 'Dragão', short: 'ADC', description: 'Rota do Dragão' },
  support: { id: 'support', label: 'Suporte', short: 'SUP', description: 'Suporte' },
};

export const LANES_ORDER: Lane[] = ['baron', 'jungle', 'mid', 'dragon', 'support'];

export const COMBAT_ROLE_LABELS: Record<CombatRole, string> = {
  frontline: 'Frontline',
  skirmisher: 'Skirmisher',
  assassin: 'Assassino',
  control_mage: 'Mago Controle',
  marksman: 'Atirador',
  enchanter: 'Enchanter',
  engage: 'Engage',
};

export const THREAT_LABELS: Record<ThreatTag, string> = {
  healing: 'Cura Pesada',
  shields: 'Escudos',
  tanks: 'Tanques',
  burst_ad: 'Burst AD',
  burst_ap: 'Burst AP',
  hard_cc: 'CC Pesado',
  poke: 'Poke',
  crit_aa: 'Crítico / AA',
  dive: 'Dive',
  stealth: 'Furtividade',
  splitpush: 'Split Push',
  armor_stack: 'Armadura',
  mr_stack: 'MR',
};

export const RUNE_TREE_LABELS: Record<RuneTree, string> = {
  domination: 'Dominação',
  precision: 'Precisão',
  resolve: 'Determinação',
  sorcery: 'Feitiçaria',
};
