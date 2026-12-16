import type { CoopHudState } from './coopProtocol';
import type { GuardianEmoteId, GuardianStyleSelection } from './cosmetics';
import type { DailyBountyBoardState } from './dailyBounties';
import type { SideQuestStatus } from './questState';
import type { ShopInventoryState } from './shopCatalog';

export type Rarity = 'common' | 'uncommon' | 'rare' | 'legendary' | 'divine';

export type HidePlacement = 'underneath' | 'behind' | 'on_top';

export type QQArchetype =
  | 'fox_sprig'
  | 'cloud_puff'
  | 'crystal_owl'
  | 'moss_turtle'
  | 'star_fawn'
  | 'celestial_wyrm'
  | 'divine_phoenix'
  | 'hero_otter'
  | 'qq_cat'
  | 'qq_puffer'
  | 'qq_crocodile'
  | 'qq_axolotl'
  | 'qq_red_panda'
  | 'qq_octopus'
  | 'qq_koala'
  | 'qq_polar_bear'
  | 'qq_snake'
  | 'qq_crystal_bat'
  | 'qq_glow_gecko'
  | 'qq_amethyst_pangolin';

export type DivineFinish = 'gold' | 'silver' | 'bronze' | 'fire' | 'rainbow';

export type QQAbilityType =
  | 'seeker_pulse'
  | 'true_sight'
  | 'gale_leap'
  | 'hazard_ward'
  | 'harmony_call'
  | 'swift_paws'
  | 'bandit_stun'
  | 'ribbon_swim'
  | 'somersault_dash';

export type ResourceKind = 'wood' | 'stone';

export type DivinePassiveKind = 'gather_wood' | 'gather_stone';

export interface DivinePassiveAbility {
  kind: DivinePassiveKind;
  name: string;
  description: string;
  cooldownSec: number;
}

export type DivineForagerState = 'resting' | 'foraging' | 'returning' | 'fleeing_home';

export interface DivineForagerStatus {
  qqId: string;
  name: string;
  passiveKind: DivinePassiveKind;
  passiveName: string;
  state: DivineForagerState;
  cooldownRemaining: number;
  cooldownTotal: number;
  carrying: boolean;
}

export interface ResourceNodeDef {
  id: string;
  kind: ResourceKind;
  zone: ZoneId;
  x: number;
  y: number;
  z: number;
  rotationY: number;
}

export interface DroppedQQRecord {
  qqId: string;
  x: number;
  y: number;
  z: number;
}

export type ZoneId =
  | 'sanctuary_meadow'
  | 'mushroom_grove'
  | 'sunken_ruins'
  | 'crystal_creek'
  | 'frostglen_hollow'
  | 'sunspire_dunes'
  | 'prism_grotto';

export type PropKind =
  | 'hollow_log'
  | 'moss_slab'
  | 'giant_mushroom'
  | 'sanctuary_crate'
  | 'berry_bush'
  | 'ruin_pillar'
  | 'spirit_totem'
  | 'stone_arch'
  | 'lantern_post'
  | 'crystal_boulder';

export type HazardKind = 'steam_geyser' | 'spore_bloom' | 'arc_crystal';

export type ResonanceKey = 'harmony' | 'curiosity' | 'valor';

export type TimeOfDay = 'golden_hour' | 'sunlit_noon' | 'starlit_dusk';

export type GameMode = 'classic' | 'cozy';

export type GamePhase = 'title' | 'playing' | 'paused' | 'gameover';

export interface QQVisualDNA {
  archetype: QQArchetype;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  eyeColor: string;
  scale: number;
  hasWings: boolean;
  hasHalo: boolean;
  hasAntlers: boolean;
  tailStyle: 'fluffy' | 'ribbon' | 'leaf' | 'crystal';
  divineFinish?: DivineFinish;
}

export type AbilityCategory = 'movement' | 'environmental';

export interface QQAbilityInfo {
  type: QQAbilityType;
  category: AbilityCategory;
  name: string;
  shortRole: string;
  description: string;
  cooldownSec: number;
  durationSec: number;
  potency: number; // Rarity-scaled multiplier (1.0 Common -> 1.6 Divine)
}

export interface QQCreature {
  id: string;
  name: string;
  title: string;
  rarity: Rarity;
  characteristic: string;
  ability: QQAbilityInfo;
  divinePassive?: DivinePassiveAbility;
  dna: QQVisualDNA;
  zone: ZoneId;
  hidePlacement: HidePlacement;
  propKind: PropKind;
  propPosition: { x: number; y: number; z: number };
  propRotationY: number;
  qqPosition: { x: number; y: number; z: number };
  riddle: string;
  points: number;
  isShy: boolean;
  spawnIndex: number;
  isWildSpawn?: boolean;
  isCavernSecret?: boolean;
}

export interface ProximitySignal {
  intensity: 'faint' | 'warm' | 'close';
  distanceMeters: number;
  hint: string;
  rarity: Rarity;
}

export interface HazardDef {
  id: string;
  kind: HazardKind;
  zone: ZoneId;
  x: number;
  y: number;
  z: number;
  radius: number;
  cycleSec: number;
  phaseOffset: number;
}

export interface WaystoneDef {
  id: string;
  zone: ZoneId;
  name: string;
  x: number;
  y: number;
  z: number;
  eventId: string;
}

export interface WorldLayout {
  seed: string;
  seedNumber: number;
  qqs: QQCreature[];
  cavernQQs: QQCreature[];
  hazards: HazardDef[];
  waystones: WaystoneDef[];
  resources: ResourceNodeDef[];
  banditJail: { x: number; y: number; z: number };
}

export interface ResonanceStats {
  harmony: number;
  curiosity: number;
  valor: number;
}

export interface NarrativeChoice {
  id: string;
  label: string;
  detail: string;
  resonance: ResonanceKey;
  resonanceGain: number;
  effect:
    | 'reveal_rare_clue'
    | 'heal_full'
    | 'boost_ability_range'
    | 'grant_shield'
    | 'speed_blessing'
    | 'coax_legendary'
    | 'divine_blessing';
  requiredResonance?: { key: ResonanceKey; min: number };
}

export interface NarrativeEvent {
  id: string;
  title: string;
  speaker: string;
  body: string;
  choices: NarrativeChoice[];
  triggerSource: 'milestone' | 'waystone';
}

export interface ActivePrompt {
  id: string;
  actionLabel: string;
  subjectLabel: string;
  kind:
    | 'prop_hide'
    | 'qq_collect'
    | 'waystone'
    | 'campfire'
    | 'reclaim_thief'
    | 'resource_node'
    | 'dropped_resource'
    | 'dropped_qq'
    | 'bandit_jail'
    | 'cottage_window'
    | 'wildflower'
    | 'field_shrine'
    | 'silver_salmon'
    | 'penguin_kiosk'
    | 'oasis_bazaar'
    | 'sunfire_date'
    | 'frostberry'
    | 'deliver_polar_scoop'
    | 'waterfall_portal'
    | 'cavern_exit_portal';
  rarity?: Rarity;
  hint?: string;
}

export type FieldShrineKind = 'supply_hearth' | 'chime_arch' | 'healing_spring';

export const FIELD_SHRINE_META: Record<
  FieldShrineKind,
  {
    name: string;
    actionLabel: string;
    readyHint: string;
    cooldownSec: number;
    tone: 'gold' | 'emerald' | 'azure';
  }
> = {
  supply_hearth: {
    name: "Keeper's Supply Shrine",
    actionLabel: 'Gather Blessing',
    readyHint: '+1 Wood/Stone · Full Stamina · 10s Swift Paws',
    cooldownSec: 45,
    tone: 'gold',
  },
  chime_arch: {
    name: 'Whispering Chime Arch',
    actionLabel: 'Ring Chime',
    readyHint: 'Pings nearest unfound QQ · 12s Seeker & True Sight',
    cooldownSec: 35,
    tone: 'gold',
  },
  healing_spring: {
    name: 'Mossy Healing Spring',
    actionLabel: 'Drink Spring',
    readyHint: '+1 Heart · Full Stamina · 12s Aegis Hazard Ward',
    cooldownSec: 45,
    tone: 'azure',
  },
};

export interface CompanionSlotState {
  qqId: string | null;
  cooldownRemaining: number;
  cooldownTotal: number;
  activeRemaining: number;
}

export interface ActiveBuffs {
  trueSightSec: number;
  galeLeapSec: number;
  hazardWardSec: number;
  harmonyCallSec: number;
  swiftPawsSec: number;
  seekerPulseSec: number;
  banditStunSec: number;
  ribbonSwimSec: number;
  somersaultDashSec: number;
}

export interface MinimapBlip {
  x: number;
  z: number;
  kind:
    | 'waystone'
    | 'seeker_target'
    | 'revealed_qq'
    | 'campfire'
    | 'hazard'
    | 'thief'
    | 'bandit_jail'
    | 'dropped_qq'
    | 'divine_forager'
    | 'dropped_resource'
    | 'otter_cottage'
    | 'riverside_cottage'
    | 'wildflower'
    | 'coop_partner'
    | 'waterfall_cove'
    | 'mushroom_landmark'
    | 'silver_salmon'
    | 'frostglen_kiosk'
    | 'oasis_bazaar'
    | 'sunfire_date'
    | 'frostberry'
    | 'waterfall_portal'
    | 'cavern_exit_portal';
  rarity?: Rarity;
  completed?: boolean;
  colorHex?: string;
}

export interface ActivePeekCottageHud {
  cottageId: string;
  cottageName: string;
  residentName: string;
  residentSubtitle: string;
  requestPrompt: string | null;
  requestReady: boolean;
  requestCompleted: boolean;
  readyActionLabel: string | null;
  rewardName: string | null;
}

export interface ThiefStatus {
  state:
    | 'prowling'
    | 'hiding'
    | 'burying'
    | 'hunting_divine'
    | 'stalking'
    | 'fleeing'
    | 'stunned'
    | 'raiding_sanctuary'
    | 'retrieving_drop';
  distanceMeters: number;
  stolenQQId: string | null;
  stolenQQName: string | null;
  stolenQQRarity: Rarity | null;
  stunRemainingSec: number;
}

export interface EndRunSnapshot {
  outcome: 'victory' | 'defeat';
  collectedCount: number;
  totalQQs: number;
  score: number;
  elapsedSec: number;
  highestRarity: Rarity | 'none';
  dominantResonance: ResonanceKey;
  seed: string;
}

export interface HudSnapshot {
  phase: GamePhase;
  seed: string;
  gameMode: GameMode;
  timeOfDay: TimeOfDay;
  hearts: number;
  maxHearts: number;
  stamina: number;
  score: number;
  elapsedSec: number;
  zone: ZoneId;
  zoneLabel: string;
  playerX: number;
  playerZ: number;
  playerYaw: number;
  collectedIds: string[];
  carryingIds: string[];
  securedIds: string[];
  jailedIds: string[];
  droppedQQs: DroppedQQRecord[];
  woodCount: number;
  stoneCount: number;
  fireFuel: number;
  maxFireFuel: number;
  sanctuaryLevel: number;
  sanctuaryCapacity: number;
  nextUpgradeStoneCost: number | null;
  inSafeHaven: boolean;
  fireLit: boolean;
  thiefStatus: ThiefStatus | null;
  buriedResourceCount: number;
  divineForagers: DivineForagerStatus[];
  revealedIds: string[];
  totalQQs: number;
  inCavern: boolean;
  cavernVisited: boolean;
  secretFoundCount: number;
  secretTotalCount: number;
  equippedSlots: [string | null, string | null, string | null];
  slotCooldowns: [number, number, number];
  slotDurations: [number, number, number];
  activeBuffs: ActiveBuffs;
  resonance: ResonanceStats;
  proximitySignal: ProximitySignal | null;
  prompt: ActivePrompt | null;
  recentCapture: { qq: QQCreature; timestamp: number } | null;
  statusBanner: { text: string; tone: 'gold' | 'emerald' | 'crimson' | 'azure'; timestamp: number } | null;
  minimapBlips: MinimapBlip[];
  muted: boolean;
  musicEnabled: boolean;
  weatherAccentsEnabled: boolean;
  activeNarrative: NarrativeEvent | null;
  unlockedRiddleIds: string[];
  collectedWildflowers: string[];
  hasSilverSalmon: boolean;
  otterFeastCompleted: boolean;
  paradeWhistleUnlocked: boolean;
  paradeActive: boolean;
  paradeCount: number;
  completedCottageQuests: string[];
  installedArtDecoIds: string[];
  shopInventory: ShopInventoryState;
  oasisQuestStatus: SideQuestStatus;
  sunfireDatesCollected: number;
  sunfireDatesTarget: number;
  oasisLanternInstalled: boolean;
  guardianStyle: GuardianStyleSelection;
  p2GuardianStyle: GuardianStyleSelection;
  equippedQQAccessories: Record<string, string>;
  dailyBounties: DailyBountyBoardState;
  activeEmote: GuardianEmoteId | null;
  styleModalOpen: boolean;
  bountiesModalOpen: boolean;
  oasisShopOpen: boolean;
  pippinShopOpen: boolean;
  pippinQuestStatus: SideQuestStatus;
  frostberriesCollected: number;
  frostberriesTarget: number;
  hasPolarBearScoop: boolean;
  iceFountainInstalled: boolean;
  penguinDailyTreatCooldown: number;
  activePeekCottage: ActivePeekCottageHud | null;
  partyActive: boolean;
  partySpotlight: { qqName: string; danceLabel: string } | null;
  miniCelebration: { qqName: string; danceLabel: string; remainingSec: number } | null;
  coop: CoopHudState;
  endRun: EndRunSnapshot | null;
}

export const RARITY_ORDER: Rarity[] = [
  'common',
  'uncommon',
  'rare',
  'legendary',
  'divine',
];

export const RARITY_META: Record<
  Rarity,
  { label: string; color: string; bgTint: string; borderTint: string; points: number }
> = {
  common: {
    label: 'Common',
    color: '#6ee7b7',
    bgTint: 'rgba(16, 68, 54, 0.72)',
    borderTint: 'rgba(110, 231, 183, 0.45)',
    points: 100,
  },
  uncommon: {
    label: 'Uncommon',
    color: '#7dd3fc',
    bgTint: 'rgba(16, 52, 78, 0.72)',
    borderTint: 'rgba(125, 211, 252, 0.45)',
    points: 200,
  },
  rare: {
    label: 'Rare',
    color: '#d8b4fe',
    bgTint: 'rgba(54, 28, 82, 0.74)',
    borderTint: 'rgba(216, 180, 254, 0.5)',
    points: 400,
  },
  legendary: {
    label: 'Legendary',
    color: '#fbbf24',
    bgTint: 'rgba(82, 46, 14, 0.78)',
    borderTint: 'rgba(251, 191, 36, 0.58)',
    points: 800,
  },
  divine: {
    label: 'Divine',
    color: '#fef08a',
    bgTint: 'rgba(72, 62, 24, 0.84)',
    borderTint: 'rgba(254, 240, 138, 0.78)',
    points: 1600,
  },
};

export const DIVINE_FINISH_META: Record<
  DivineFinish,
  { label: string; color: string }
> = {
  gold: { label: 'Solar Gold', color: '#facc15' },
  silver: { label: 'Lunar Silver', color: '#e2e8f0' },
  bronze: { label: 'Royal Bronze', color: '#d98a4a' },
  fire: { label: 'Ember Fire', color: '#ff6b2b' },
  rainbow: { label: 'Prismatic Rainbow', color: '#e879f9' },
};

export const ZONE_LABELS: Record<ZoneId, string> = {
  sanctuary_meadow: 'Sunlit Sanctuary Meadow',
  mushroom_grove: 'Whispering Mushroom Grove',
  sunken_ruins: 'Sunken Ruin Steps',
  crystal_creek: 'Crystal Creek & Moonlit Shrine',
  frostglen_hollow: 'Frostglen Snowfields',
  sunspire_dunes: 'Sunspire Dunes & Oasis',
  prism_grotto: 'Prism Grotto (Secret Cavern)',
};
