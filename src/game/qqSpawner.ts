import { SeededRNG } from './rng';
import { getZoneAt, isOnCreekBridge, PLAYABLE_RADIUS, walkableHeightAt } from './terrain';
import {
  RARITY_META,
  type AbilityCategory,
  type DivineFinish,
  type DivinePassiveAbility,
  type DivinePassiveKind,
  type HidePlacement,
  type PropKind,
  type QQAbilityInfo,
  type QQAbilityType,
  type QQArchetype,
  type QQCreature,
  type QQVisualDNA,
  type Rarity,
  type ZoneId,
} from './types';

/**
 * Procedural QQ Spawn & Synthesis Script.
 * Deterministically rolls a QQ's rarity tier, synthesizes its visual DNA
 * (archetype, HSL-harmonized colors, scale, wings/antlers/halo/tail),
 * assigns a movement or environmental-interaction ability scaled by rarity potency,
 * and computes its hiding prop placement & exploration riddle.
 */

export const RARITY_WEIGHTS: Record<Rarity, number> = {
  common: 44,
  uncommon: 27,
  rare: 16,
  legendary: 9,
  divine: 4,
};

export const RARITY_POTENCY: Record<Rarity, number> = {
  common: 1.0,
  uncommon: 1.15,
  rare: 1.3,
  legendary: 1.45,
  divine: 1.65,
};

export const ABILITY_BASE_CATALOG: Record<
  QQAbilityType,
  Omit<QQAbilityInfo, 'potency'>
> = {
  gale_leap: {
    type: 'gale_leap',
    category: 'movement',
    name: 'Updraft Leap',
    shortRole: 'Super high jump + mid-air double jump',
    description: 'Jump super high and do a second jump right in mid-air!',
    cooldownSec: 8,
    durationSec: 8.5,
  },
  swift_paws: {
    type: 'swift_paws',
    category: 'movement',
    name: 'Creek-Skim Sprint',
    shortRole: 'Run super fast & skate over water',
    description: 'Run super fast, refill your energy, and glide right across water!',
    cooldownSec: 8,
    durationSec: 8,
  },
  seeker_pulse: {
    type: 'seeker_pulse',
    category: 'environmental',
    name: 'Compass Chime',
    shortRole: 'Fireflies guide you to a hidden QQ',
    description: 'Sends glowing fireflies to lead you to the closest hidden QQ!',
    cooldownSec: 7,
    durationSec: 6.5,
  },
  true_sight: {
    type: 'true_sight',
    category: 'environmental',
    name: 'Lantern Sight',
    shortRole: 'Makes hidden QQs glow bright',
    description: 'Lights up tall beams over hidden QQs and pops open nearby hiding spots!',
    cooldownSec: 10,
    durationSec: 9.5,
  },
  hazard_ward: {
    type: 'hazard_ward',
    category: 'environmental',
    name: 'Aegis Dew',
    shortRole: 'Magic shield against traps & Bandit',
    description: 'Makes a glowing shield that blocks traps and stops the Bandit from stealing!',
    cooldownSec: 10.5,
    durationSec: 8.5,
  },
  harmony_call: {
    type: 'harmony_call',
    category: 'environmental',
    name: 'Harmony Call',
    shortRole: 'Calls shy & high-up QQs right to you',
    description: 'Sings a gentle song that brings shy and perched QQs down to you!',
    cooldownSec: 9,
    durationSec: 7.5,
  },
  bandit_stun: {
    type: 'bandit_stun',
    category: 'environmental',
    name: 'Tidebreaker Stun',
    shortRole: 'Freezes the Bandit for 3 seconds',
    description: 'Freezes the Bandit QQ for 3 seconds so you can catch it!',
    cooldownSec: 9.5,
    durationSec: 3.0,
  },
  ribbon_swim: {
    type: 'ribbon_swim',
    category: 'movement',
    name: 'Ribbon-Swim',
    shortRole: 'Zoom smoothly over water',
    description: 'Lets you zoom fast across Crystal Creek and refills your energy!',
    cooldownSec: 8,
    durationSec: 9.0,
  },
  somersault_dash: {
    type: 'somersault_dash',
    category: 'movement',
    name: 'Somersault Dash',
    shortRole: 'Fast flip dash + bouncy jump',
    description: 'Zoom forward with a playful flip dash and an extra-bouncy jump!',
    cooldownSec: 7.5,
    durationSec: 7.5,
  },
};

export const DIVINE_PASSIVE_CATALOG: Record<DivinePassiveKind, DivinePassiveAbility> = {
  gather_wood: {
    kind: 'gather_wood',
    name: 'Wood Helper',
    description: 'Flies out on its own to bring Wood back to your Campfire!',
    cooldownSec: 26,
  },
  gather_stone: {
    kind: 'gather_stone',
    name: 'Stone Helper',
    description: 'Flies out on its own to bring Stone back to grow your Camp!',
    cooldownSec: 30,
  },
};

export function assignDivinePassive(
  rng: SeededRNG,
  forcedKind?: DivinePassiveKind,
): DivinePassiveAbility {
  const kind: DivinePassiveKind =
    forcedKind ?? rng.pick(['gather_wood', 'gather_stone'] as const);
  return { ...DIVINE_PASSIVE_CATALOG[kind] };
}

const NAME_PREFIXES = [
  'Pebble', 'Lumi', 'Moss', 'Dew', 'Glimmer', 'Fern', 'Clover', 'Pip',
  'Bramble', 'Aureli', 'Vesper', 'Tumble', 'Cinder', 'Willow', 'Star', 'Misty',
  'Saffron', 'Nimbus', 'Thistle', 'Nectar', 'Orchid', 'Zephyr', 'Sol', 'Kestrel',
];

const NAME_SUFFIXES = [
  'fin', 'kin', 'fox', 'puff', 'owl', 'kit', 'pip', 'moth',
  'sprig', 'bell', 'fawn', 'wisp', 'tail', 'drop', 'wing', 'shell', 'wyrm', 'bloom',
  'purr', 'paw', 'chomp', 'snap', 'bubble',
];

const CHARACTERISTICS: Record<Rarity, readonly string[]> = {
  common: ['Playfully Curious', 'Sun-Warm Napper', 'Dewdrop Hopper', 'Clover Nibbler', 'Gentle Hummer'],
  uncommon: ['Twig Architect', 'Puddle Dancer', 'Breeze Listener', 'Lantern Watcher', 'Moss Collector'],
  rare: ['Twilight Trickster', 'Echo Weaver', 'Crystal Chimer', 'Starlight Seeker'],
  legendary: ['Ancient Grove Keeper', 'Tempest Whisperer', 'Solar Sovereign'],
  divine: ['Celestial Heart of QQ Land', 'Astral Sanctuary Weaver'],
};

const TITLES: Record<Rarity, readonly string[]> = {
  common: ['Meadow Sprite', 'Woodland Critter', 'Sunbeam Friend'],
  uncommon: ['Grove Wanderer', 'Creek Spirit', 'Canopy Scout'],
  rare: ['Ruin Mystic', 'Moonlit Phantom', 'Prism Guardian'],
  legendary: ['Elder Mythic', 'Sanctuary Sovereign'],
  divine: ['The Luminous One', 'Crown of the Meadow'],
};

export const DIVINE_FINISHES: readonly DivineFinish[] = [
  'gold',
  'silver',
  'bronze',
  'fire',
  'rainbow',
];

export const DIVINE_ARCHETYPES: readonly QQArchetype[] = [
  'divine_phoenix',
  'celestial_wyrm',
  'star_fawn',
  'crystal_owl',
  'qq_cat',
];

export const DIVINE_FINISH_PALETTES: Record<
  DivineFinish,
  { primaryColor: string; secondaryColor: string; accentColor: string; eyeColor: string }
> = {
  gold: {
    primaryColor: '#f4c430',
    secondaryColor: '#fff5c4',
    accentColor: '#ffdc5c',
    eyeColor: '#5c3808',
  },
  silver: {
    primaryColor: '#d7e3f0',
    secondaryColor: '#f8fbff',
    accentColor: '#7dd3fc',
    eyeColor: '#1d3b5c',
  },
  bronze: {
    primaryColor: '#c97834',
    secondaryColor: '#f2caa2',
    accentColor: '#f4a356',
    eyeColor: '#421e0a',
  },
  fire: {
    primaryColor: '#ff4e14',
    secondaryColor: '#ffd166',
    accentColor: '#ff9500',
    eyeColor: '#420a00',
  },
  rainbow: {
    primaryColor: '#c76bff',
    secondaryColor: '#a5f3fc',
    accentColor: '#fde047',
    eyeColor: '#2e1065',
  },
};

const ARCHETYPES_BY_RARITY: Record<Rarity, readonly QQArchetype[]> = {
  common: ['fox_sprig', 'cloud_puff', 'moss_turtle', 'qq_cat', 'qq_puffer', 'qq_koala'],
  uncommon: ['fox_sprig', 'cloud_puff', 'crystal_owl', 'moss_turtle', 'qq_cat', 'qq_puffer', 'qq_crocodile', 'qq_koala', 'qq_polar_bear', 'qq_snake'],
  rare: ['crystal_owl', 'star_fawn', 'fox_sprig', 'qq_cat', 'qq_puffer', 'qq_crocodile', 'qq_axolotl', 'qq_red_panda', 'qq_octopus', 'qq_koala', 'qq_polar_bear', 'qq_snake'],
  legendary: ['star_fawn', 'crystal_owl', 'celestial_wyrm', 'qq_crocodile', 'qq_cat', 'qq_red_panda', 'qq_octopus', 'qq_polar_bear', 'qq_snake'],
  divine: DIVINE_ARCHETYPES,
};

const PROP_BY_PLACEMENT: Record<HidePlacement, readonly PropKind[]> = {
  underneath: ['hollow_log', 'moss_slab', 'giant_mushroom', 'sanctuary_crate'],
  behind: ['berry_bush', 'ruin_pillar', 'spirit_totem'],
  on_top: ['stone_arch', 'lantern_post', 'crystal_boulder'],
};

const PROP_LABELS: Record<PropKind, string> = {
  hollow_log: 'hollow log',
  moss_slab: 'flat stone',
  giant_mushroom: 'big mushroom',
  sanctuary_crate: 'wooden crate',
  berry_bush: 'berry bush',
  ruin_pillar: 'tall stone pillar',
  spirit_totem: 'wooden totem',
  stone_arch: 'stone arch',
  lantern_post: 'lantern post',
  crystal_boulder: 'glowing crystal rock',
};

const ZONE_HINTS: Record<ZoneId, string> = {
  sanctuary_meadow: 'near the Campfire meadow',
  mushroom_grove: 'in Mushroom Grove (west)',
  sunken_ruins: 'in Sunken Ruins (east)',
  crystal_creek: 'by Crystal Creek (south)',
  frostglen_hollow: 'in snowy Frostglen (northwest)',
  sunspire_dunes: 'in sunny Sunspire Dunes (east)',
  prism_grotto: 'deep inside Prism Grotto behind the Rainbow Waterfall',
};

function hslToHex(hDeg: number, sPct: number, lPct: number): string {
  const h = ((hDeg % 360) + 360) % 360;
  const s = Math.max(0, Math.min(100, sPct)) / 100;
  const l = Math.max(0, Math.min(100, lPct)) / 100;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;

  let r = 0;
  let g = 0;
  let b = 0;
  if (h < 60) [r, g, b] = [c, x, 0];
  else if (h < 120) [r, g, b] = [x, c, 0];
  else if (h < 180) [r, g, b] = [0, c, x];
  else if (h < 240) [r, g, b] = [0, x, c];
  else if (h < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];

  const toHex = (n: number) =>
    Math.round((n + m) * 255)
      .toString(16)
      .padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

/**
 * Rolls a QQ's rarity tier using weighted odds + biome affinity + resonance luck bonus.
 */
export function rollProceduralRarity(
  rng: SeededRNG,
  zone: ZoneId,
  luckBonus = 0,
): Rarity {
  const weights: Record<Rarity, number> = { ...RARITY_WEIGHTS };

  // Biome rarity affinity
  if (zone === 'crystal_creek') {
    weights.rare += 6;
    weights.legendary += 4;
    weights.divine += 3;
  } else if (zone === 'sunken_ruins') {
    weights.rare += 5;
    weights.legendary += 3;
  } else if (zone === 'mushroom_grove') {
    weights.uncommon += 5;
    weights.rare += 4;
  } else if (zone === 'frostglen_hollow') {
    weights.rare += 6;
    weights.legendary += 2;
  } else if (zone === 'sunspire_dunes') {
    weights.rare += 6;
    weights.legendary += 3;
  }

  // Player resonance/exploration luck gently shifts weight toward higher rarities
  const shift = Math.min(12, Math.max(0, luckBonus));
  weights.common = Math.max(18, weights.common - shift);
  weights.rare += shift * 0.5;
  weights.legendary += shift * 0.35;
  weights.divine += shift * 0.15;

  const total =
    weights.common + weights.uncommon + weights.rare + weights.legendary + weights.divine;
  let roll = rng.range(0, total);

  for (const r of ['common', 'uncommon', 'rare', 'legendary', 'divine'] as const) {
    roll -= weights[r];
    if (roll <= 0) return r;
  }
  return 'common';
}

/**
 * Procedurally synthesizes a QQ's appearance DNA (archetype, harmonious HSL palette,
 * scale, wings, antlers, halo, tail) from rarity tier and biome hue affinity.
 */
export function synthesizeQQAppearance(
  rng: SeededRNG,
  rarity: Rarity,
  zone: ZoneId,
  forcedArchetype?: QQArchetype,
  forcedDivineFinish?: DivineFinish,
  excludeArchetypes?: ReadonlySet<QQArchetype>,
): QQVisualDNA {
  let archetype: QQArchetype;
  if (forcedArchetype) {
    archetype = forcedArchetype;
  } else {
    const pool = ARCHETYPES_BY_RARITY[rarity];
    const uniquePool = excludeArchetypes
      ? pool.filter((a) => !excludeArchetypes.has(a))
      : pool;
    archetype = rng.pick(uniquePool.length > 0 ? uniquePool : pool);
  }

  // Distinct signature finishes (Gold, Silver, Bronze, Fire, Rainbow) for Divine QQs
  if (rarity === 'divine') {
    const divineFinish: DivineFinish = forcedDivineFinish ?? rng.pick(DIVINE_FINISHES);
    const pal = DIVINE_FINISH_PALETTES[divineFinish];
    return {
      archetype,
      primaryColor: pal.primaryColor,
      secondaryColor: pal.secondaryColor,
      accentColor: pal.accentColor,
      eyeColor: pal.eyeColor,
      scale: 1.28,
      hasWings: true,
      hasHalo: true,
      hasAntlers: archetype === 'star_fawn',
      tailStyle: archetype === 'divine_phoenix' ? 'ribbon' : 'crystal',
      divineFinish,
    };
  }

  // Biome-informed hue base with rarity luminescence shifts
  const zoneBaseHue: Record<ZoneId, number> = {
    sanctuary_meadow: 95,
    mushroom_grove: 168,
    sunken_ruins: 36,
    crystal_creek: 202,
    frostglen_hollow: 206,
    sunspire_dunes: 42,
    prism_grotto: 278,
  };

  let primaryHue = zoneBaseHue[zone] + rng.range(-38, 38);
  let primarySat = rng.range(42, 62);
  let primaryLight = rng.range(64, 76);

  // Species-authentic mystical natural palette biases for recognizable silhouettes
  if (archetype === 'qq_cat') {
    // Mystical lavender-speckled coat with luminous golden star-and-crescent accents
    primaryHue = rng.pick([266, 272, 260, 278]) + rng.range(-6, 6);
    primarySat = rng.range(48, 66);
    primaryLight = rng.range(68, 76);
  } else if (archetype === 'qq_puffer') {
    // Glassy bioluminescent seafoam/azure orb tones
    primaryHue = rng.pick([184, 192, 176, 198]) + rng.range(-8, 8);
    primarySat = rng.range(68, 86);
    primaryLight = rng.range(62, 74);
  } else if (archetype === 'qq_crocodile') {
    // Rich emerald-jade scales paired with glinting antique gold accents
    primaryHue = rng.pick([142, 150, 136, 156]) + rng.range(-8, 8);
    primarySat = rng.range(52, 68);
    primaryLight = rng.range(38, 48);
  } else if (archetype === 'qq_axolotl') {
    // Pastel rose-blossom body with radiant gold-coral feathery gills
    primaryHue = rng.pick([342, 348, 336, 352]) + rng.range(-4, 4);
    primarySat = rng.range(72, 84);
    primaryLight = rng.range(80, 86);
  } else if (archetype === 'qq_red_panda') {
    // Warm russet-cinnamon fur with snowy cream brow markings & emerald leaf crown
    primaryHue = rng.pick([16, 20, 13, 23]) + rng.range(-3, 3);
    primarySat = rng.range(68, 78);
    primaryLight = rng.range(46, 54);
  } else if (archetype === 'qq_octopus') {
    // Lush coral-magenta to royal reef-violet chromatophore skin with glowing turquoise rings
    primaryHue = rng.pick([296, 312, 282, 326]) + rng.range(-6, 6);
    primarySat = rng.range(60, 74);
    primaryLight = rng.range(48, 58);
  } else if (archetype === 'qq_koala') {
    // Plush Australian silver-ash & warm dove-grey woolly coat with eucalyptus sage accents
    primaryHue = rng.pick([212, 204, 218, 198]) + rng.range(-4, 4);
    primarySat = rng.range(10, 18);
    primaryLight = rng.range(58, 66);
  } else if (archetype === 'qq_polar_bear') {
    // Pristine snow-cream & arctic frost-white plush polar bear coat with aurora-cyan accents
    primaryHue = rng.pick([204, 210, 198, 214]) + rng.range(-4, 4);
    primarySat = rng.range(16, 26);
    primaryLight = rng.range(91, 96);
  } else if (archetype === 'qq_snake') {
    // Sunlit desert-jade & emerald-teal iridescent serpent scales paired with golden sun markings
    primaryHue = rng.pick([158, 166, 150, 172]) + rng.range(-5, 5);
    primarySat = rng.range(58, 74);
    primaryLight = rng.range(42, 52);
  } else if (archetype === 'qq_crystal_bat') {
    // Deep twilight-indigo velvet bat coat with iridescent prism-violet crystal wings
    primaryHue = rng.pick([262, 268, 254, 274]) + rng.range(-5, 5);
    primarySat = rng.range(56, 72);
    primaryLight = rng.range(38, 46);
  } else if (archetype === 'qq_glow_gecko') {
    // Bioluminescent aquamarine-cyan cave gecko with electric mint-lime tail glow
    primaryHue = rng.pick([176, 184, 168, 190]) + rng.range(-5, 5);
    primarySat = rng.range(72, 86);
    primaryLight = rng.range(48, 56);
  } else if (archetype === 'qq_amethyst_pangolin') {
    // Royal crystalline amethyst-plum faceted armor scales with rose-quartz shimmer
    primaryHue = rng.pick([286, 294, 278, 300]) + rng.range(-5, 5);
    primarySat = rng.range(58, 74);
    primaryLight = rng.range(46, 54);
  } else if (rarity === 'rare') {
    primaryHue = rng.pick([266, 318, 188]) + rng.range(-18, 18);
    primarySat = rng.range(54, 72);
    primaryLight = rng.range(66, 76);
  } else if (rarity === 'legendary') {
    primaryHue = rng.pick([28, 8, 44]) + rng.range(-12, 12);
    primarySat = rng.range(72, 86);
    primaryLight = rng.range(58, 68);
  }

  const accentHue =
    archetype === 'qq_cat' ||
    archetype === 'qq_crocodile' ||
    archetype === 'qq_axolotl' ||
    archetype === 'qq_snake' ||
    rarity === 'legendary'
      ? 44
      : archetype === 'qq_red_panda'
        ? 118
        : archetype === 'qq_koala'
          ? 148
          : archetype === 'qq_polar_bear'
            ? 196
            : archetype === 'qq_crystal_bat'
              ? 304
              : archetype === 'qq_glow_gecko'
                ? 112
                : archetype === 'qq_amethyst_pangolin'
                  ? 324
                  : archetype === 'qq_puffer' || archetype === 'qq_octopus'
            ? 176
            : (primaryHue + rng.pick([130, 165, 210])) % 360;

  const primaryColor = hslToHex(primaryHue, primarySat, primaryLight);
  const secondaryColor =
    archetype === 'qq_red_panda'
      ? '#faf1df'
      : archetype === 'qq_koala'
        ? '#f5f2ea'
        : archetype === 'qq_polar_bear'
          ? '#ffffff'
          : archetype === 'qq_snake'
            ? '#fef3c7'
            : archetype === 'qq_crystal_bat'
              ? '#e9d5ff'
              : archetype === 'qq_glow_gecko'
                ? '#d9f99d'
                : archetype === 'qq_amethyst_pangolin'
                  ? '#f5d0fe'
                  : archetype === 'qq_octopus'
          ? '#ffd8c4'
          : archetype === 'qq_axolotl'
            ? '#fff0f6'
            : hslToHex(primaryHue + rng.range(-14, 14), Math.max(20, primarySat - 24), 92);
  const accentColor = hslToHex(
    accentHue,
    archetype === 'qq_cat' || archetype === 'qq_crocodile' || archetype === 'qq_axolotl' || archetype === 'qq_octopus'
      ? 88
      : archetype === 'qq_red_panda' || archetype === 'qq_koala'
        ? 46
        : rarity === 'common'
          ? 56
          : 78,
    archetype === 'qq_axolotl' ? 68 : archetype === 'qq_koala' ? 56 : 64,
  );
  const eyeColor =
    archetype === 'qq_axolotl'
      ? '#2b1730'
      : archetype === 'qq_red_panda' || archetype === 'qq_koala'
        ? '#21150e'
        : archetype === 'qq_polar_bear'
          ? '#0c3b5e'
          : archetype === 'qq_snake'
            ? '#f59e0b'
            : archetype === 'qq_crystal_bat'
              ? '#f43f5e'
              : archetype === 'qq_glow_gecko'
                ? '#facc15'
                : archetype === 'qq_amethyst_pangolin'
                  ? '#fde047'
                  : archetype === 'qq_octopus'
          ? '#1a0e2e'
          : hslToHex(primaryHue + 180, 32, 16);

  const tailStyles: readonly QQVisualDNA['tailStyle'][] = ['fluffy', 'ribbon', 'leaf', 'crystal'];
  const isAquaticOrReptile =
    archetype === 'qq_puffer' ||
    archetype === 'qq_crocodile' ||
    archetype === 'qq_axolotl' ||
    archetype === 'qq_octopus' ||
    archetype === 'qq_snake' ||
    archetype === 'qq_glow_gecko' ||
    archetype === 'qq_amethyst_pangolin';
  const keepPureSilhouette =
    isAquaticOrReptile ||
    archetype === 'qq_cat' ||
    archetype === 'qq_red_panda' ||
    archetype === 'qq_koala' ||
    archetype === 'qq_polar_bear' ||
    archetype === 'qq_crystal_bat';

  return {
    archetype,
    primaryColor,
    secondaryColor,
    accentColor,
    eyeColor,
    scale:
      rarity === 'legendary'
        ? 1.14
        : rarity === 'rare'
          ? rng.range(0.98, 1.08)
          : rng.range(0.88, 1.04),
    hasWings:
      archetype === 'crystal_owl' ||
      archetype === 'divine_phoenix' ||
      archetype === 'qq_crystal_bat' ||
      (!keepPureSilhouette &&
        rarity === 'legendary' &&
        rng.next() > 0.35) ||
      (!keepPureSilhouette &&
        rng.next() > 0.78),
    hasHalo: rarity === 'legendary',
    hasAntlers:
      archetype === 'star_fawn' ||
      (!keepPureSilhouette &&
        rarity === 'rare' &&
        rng.next() > 0.5),
    tailStyle:
      archetype === 'qq_crystal_bat' || archetype === 'qq_amethyst_pangolin'
        ? 'crystal'
        : archetype === 'moss_turtle' || archetype === 'qq_crocodile'
        ? 'leaf'
        : archetype === 'qq_puffer' ||
            archetype === 'divine_phoenix' ||
            archetype === 'qq_axolotl' ||
            archetype === 'qq_octopus' ||
            archetype === 'qq_snake' ||
            archetype === 'qq_glow_gecko'
          ? 'ribbon'
          : archetype === 'qq_red_panda' || archetype === 'qq_koala' || archetype === 'qq_polar_bear'
            ? 'fluffy'
            : rng.pick(tailStyles),
  };
}

/**
 * Procedurally assigns a movement or environmental-interaction ability scaled by rarity potency.
 */
export function assignProceduralAbility(
  rng: SeededRNG,
  rarity: Rarity,
  archetype: QQArchetype,
  zone: ZoneId,
  forcedType?: QQAbilityType,
): QQAbilityInfo {
  let type: QQAbilityType;
  if (forcedType) {
    type = forcedType;
  } else {
    // Archetype & biome naturally lean toward thematic movement or environmental powers
    const pool: QQAbilityType[] =
      archetype === 'crystal_owl' || archetype === 'celestial_wyrm' || archetype === 'divine_phoenix'
        ? ['gale_leap', 'true_sight', 'seeker_pulse']
        : archetype === 'qq_cat'
          ? ['swift_paws', 'gale_leap', 'seeker_pulse']
          : archetype === 'qq_puffer'
            ? ['hazard_ward', 'harmony_call', 'true_sight']
            : archetype === 'qq_axolotl'
              ? ['ribbon_swim', 'harmony_call', 'true_sight']
              : archetype === 'qq_red_panda'
                ? ['somersault_dash', 'gale_leap', 'swift_paws']
                : archetype === 'qq_octopus'
                  ? ['ribbon_swim', 'true_sight', 'hazard_ward']
                  : archetype === 'qq_koala'
                    ? ['harmony_call', 'gale_leap', 'seeker_pulse']
                    : archetype === 'qq_polar_bear'
                      ? ['hazard_ward', 'harmony_call', 'swift_paws']
                      : archetype === 'qq_snake'
                        ? ['swift_paws', 'seeker_pulse', 'somersault_dash']
                        : archetype === 'qq_crystal_bat'
                          ? ['gale_leap', 'seeker_pulse', 'true_sight']
                          : archetype === 'qq_glow_gecko'
                            ? ['true_sight', 'swift_paws', 'harmony_call']
                            : archetype === 'qq_amethyst_pangolin'
                              ? ['hazard_ward', 'somersault_dash', 'true_sight']
                              : archetype === 'qq_crocodile'
                  ? ['hazard_ward', 'swift_paws', 'seeker_pulse']
                  : archetype === 'moss_turtle'
                    ? ['hazard_ward', 'harmony_call', 'true_sight']
                    : archetype === 'star_fawn'
                      ? ['swift_paws', 'harmony_call', 'gale_leap']
                      : zone === 'crystal_creek'
                        ? ['ribbon_swim', 'swift_paws', 'hazard_ward', 'true_sight']
                        : zone === 'sunken_ruins'
                          ? ['gale_leap', 'hazard_ward', 'seeker_pulse']
                          : ['seeker_pulse', 'swift_paws', 'harmony_call', 'true_sight'];
    type = rng.pick(pool);
  }

  const base = ABILITY_BASE_CATALOG[type];
  const potency = RARITY_POTENCY[rarity];

  return {
    ...base,
    potency,
    durationSec: Number((base.durationSec * (0.9 + potency * 0.14)).toFixed(1)),
    cooldownSec: Number(Math.max(4.5, base.cooldownSec / (0.88 + potency * 0.12)).toFixed(1)),
  };
}

export function getPropOffsetForQQ(
  placement: HidePlacement,
  propKind: PropKind,
): { x: number; y: number; z: number } {
  if (placement === 'underneath') return { x: 0, y: 0.08, z: 0 };
  if (placement === 'behind') return { x: 0, y: 0.06, z: -1.15 };
  if (propKind === 'stone_arch') return { x: 0, y: 2.35, z: 0 };
  if (propKind === 'lantern_post') return { x: 0, y: 2.1, z: 0 };
  return { x: 0, y: 1.85, z: 0 };
}

export function buildQQRiddle(
  name: string,
  placement: HidePlacement,
  propKind: PropKind,
  zone: ZoneId,
  _characteristic: string,
  rarity: Rarity,
  _abilityCategory: AbilityCategory,
): string {
  const prep =
    placement === 'underneath'
      ? 'under'
      : placement === 'behind'
        ? 'behind'
        : 'on top of';
  const propText = PROP_LABELS[propKind];
  const zoneText = ZONE_HINTS[zone];

  if (rarity === 'divine') {
    return `A glowing Divine QQ sits ${prep} a ${propText} ${zoneText}! Listen for ${name}'s bright chime.`;
  }
  return `Look ${prep} a ${propText} ${zoneText}! Listen for ${name}'s chime.`;
}

export interface SpawnQQOptions {
  rng: SeededRNG;
  seedNumber: number;
  spawnIndex: number;
  x: number;
  z: number;
  usedNames: Set<string>;
  excludeArchetypes?: ReadonlySet<QQArchetype>;
  forcedRarity?: Rarity;
  forcedArchetype?: QQArchetype;
  forcedPlacement?: HidePlacement;
  forcedAbility?: QQAbilityType;
  forcedPropKind?: PropKind;
  forcedPropRotationY?: number;
  forcedDivinePassive?: DivinePassiveKind;
  forcedDivineFinish?: DivineFinish;
  forcedZone?: ZoneId;
  forcedFloorY?: number;
  forcedId?: string;
  isCavernSecret?: boolean;
  luckBonus?: number;
  isWildSpawn?: boolean;
}

/**
 * Full single-entry Procedural QQ Spawner:
 * Determines a QQ's rarity tier, appearance DNA, movement/environmental ability,
 * hiding placement, prop geometry, and field riddle when it spawns at (x, z).
 */
export function spawnProceduralQQ(opts: SpawnQQOptions): QQCreature {
  const { rng, seedNumber, spawnIndex, x, z, usedNames } = opts;
  const zone = opts.forcedZone ?? getZoneAt(x, z);
  const rarity = opts.forcedRarity ?? rollProceduralRarity(rng, zone, opts.luckBonus ?? 0);
  const dna = synthesizeQQAppearance(
    rng,
    rarity,
    zone,
    opts.forcedArchetype,
    opts.forcedDivineFinish,
    opts.excludeArchetypes,
  );
  const ability = assignProceduralAbility(rng, rarity, dna.archetype, zone, opts.forcedAbility);
  const divinePassive =
    rarity === 'divine'
      ? assignDivinePassive(rng, opts.forcedDivinePassive)
      : undefined;

  const placement: HidePlacement =
    opts.forcedPlacement ??
    (rarity === 'divine'
      ? 'on_top'
      : rng.pick(['underneath', 'behind', 'on_top'] as const));

  const propKind: PropKind =
    opts.forcedPropKind ??
    (rarity === 'divine' ? 'crystal_boulder' : rng.pick(PROP_BY_PLACEMENT[placement]));

  // Unique procedural syllabic name
  let name = '';
  for (let tries = 0; tries < 30; tries++) {
    const cand = rng.pick(NAME_PREFIXES) + rng.pick(NAME_SUFFIXES);
    if (!usedNames.has(cand)) {
      name = cand;
      usedNames.add(cand);
      break;
    }
  }
  if (!name) name = `Lumiqq${spawnIndex + 1}`;

  const characteristic = rng.pick(CHARACTERISTICS[rarity]);
  const title = rng.pick(TITLES[rarity]);

  const py = opts.forcedFloorY ?? walkableHeightAt(x, z, seedNumber);
  const propRotationY =
    opts.forcedPropRotationY ?? (rarity === 'divine' ? 0 : rng.range(0, Math.PI * 2));

  const localOff = getPropOffsetForQQ(placement, propKind);
  const cosR = Math.cos(propRotationY);
  const sinR = Math.sin(propRotationY);
  const qx = x + localOff.x * cosR + localOff.z * sinR;
  const qz = z - localOff.x * sinR + localOff.z * cosR;
  const qy =
    placement === 'on_top'
      ? py + localOff.y
      : (opts.forcedFloorY ?? walkableHeightAt(qx, qz, seedNumber)) + localOff.y;

  return {
    id: opts.forcedId ?? `qq-${spawnIndex + 1}-${name.toLowerCase()}`,
    name,
    title,
    rarity,
    characteristic,
    ability,
    ...(divinePassive ? { divinePassive } : {}),
    dna,
    zone,
    hidePlacement: placement,
    propKind,
    propPosition: { x, y: py, z },
    propRotationY,
    qqPosition: { x: qx, y: qy, z: qz },
    riddle: buildQQRiddle(
      name,
      placement,
      propKind,
      zone,
      characteristic,
      rarity,
      ability.category,
    ),
    points: RARITY_META[rarity].points,
    isShy: rarity === 'rare' || rarity === 'legendary',
    spawnIndex,
    isWildSpawn: opts.isWildSpawn,
    ...(opts.isCavernSecret ? { isCavernSecret: true } : {}),
  };
}

/**
 * Finds a clear, reachable open spot in the world to dynamically spawn a fresh procedural wild QQ.
 */
export function findWildSpawnCoordinates(
  rng: SeededRNG,
  occupied: readonly { x: number; z: number }[],
  nearPlayer?: { x: number; z: number },
): { x: number; z: number } {
  // Try spawning within a rewarding exploration ring (12..34m from player if provided)
  for (let attempt = 0; attempt < 50; attempt++) {
    const angle = rng.range(0, Math.PI * 2);
    let cx = 0;
    let cz = 0;
    if (nearPlayer && attempt < 30) {
      const dist = rng.range(11, 26);
      cx = nearPlayer.x + Math.cos(angle) * dist;
      cz = nearPlayer.z + Math.sin(angle) * dist;
    } else {
      const r = rng.range(12, PLAYABLE_RADIUS - 6);
      cx = Math.cos(angle) * r;
      cz = Math.sin(angle) * r;
    }
    const radial = Math.hypot(cx, cz);
    if (radial < 9.5 || radial > PLAYABLE_RADIUS - 5) continue;
    if (isOnCreekBridge(cx, cz)) continue;
    const tooClose = occupied.some((p) => Math.hypot(p.x - cx, p.z - cz) < 7.5);
    if (!tooClose) return { x: cx, z: cz };
  }
  return { x: 14, z: 12 };
}
