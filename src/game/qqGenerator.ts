import { hashSeed, SeededRNG } from './rng';
import {
  BANDIT_JAIL_COORDS,
  CREEK_BRIDGE,
  FROSTGLEN_COORDS,
  FROSTGLEN_KIOSK_COORDS,
  FROSTGLEN_POLAR_BEAR_COORDS,
  FROSTGLEN_POND_COORDS,
  GIANT_MUSHROOM_GROVE_COORDS,
  MOONLIT_SHRINE_COORDS,
  PLAYABLE_RADIUS,
  RAINBOW_WATERFALL_COVE_COORDS,
  SUNSPIRE_BAZAAR_COORDS,
  SUNSPIRE_COORDS,
  SUNSPIRE_DATE_SPOTS,
  SUNSPIRE_OASIS_COORDS,
  SUNSPIRE_SNAKE_COORDS,
  WATER_LEVEL,
  creekCenterRadius,
  getZoneAt,
  groundHeightAt,
  isInsidePlayableBounds,
  isOnCreekBridge,
} from './terrain';
import {
  computeRiversideCottageSpots,
  computeSpecialtyWildflowerSpots,
} from './cottageQuests';
import {
  ABILITY_BASE_CATALOG,
  DIVINE_FINISHES,
  getPropOffsetForQQ,
  RARITY_POTENCY,
  spawnProceduralQQ,
} from './qqSpawner';
import { getRedPandaSummitMushroom } from './valleyFeatures';
import {
  cavernFloorHeightAt,
  computeCavernBouncyMushrooms,
  getCavernSecretQQSpecs,
} from './cavernLayout';
import {
  RARITY_META,
  type DivineFinish,
  type DivinePassiveKind,
  type HazardDef,
  type HazardKind,
  type HidePlacement,
  type PropKind,
  type QQAbilityType,
  type QQArchetype,
  type QQCreature,
  type Rarity,
  type ResourceNodeDef,
  type WaystoneDef,
  type WorldLayout,
  type ZoneId,
} from './types';

export { ABILITY_BASE_CATALOG as ABILITY_CATALOG, BANDIT_JAIL_COORDS, getPropOffsetForQQ };

function getZoneAngleRange(zone: ZoneId): [number, number] {
  switch (zone) {
    case 'sanctuary_meadow':
      return [-Math.PI, Math.PI];
    case 'mushroom_grove':
      return [-Math.PI * 0.92, -Math.PI * 0.52];
    case 'sunken_ruins':
      return [-Math.PI * 0.44, 0.2];
    case 'crystal_creek':
      return [0.55, 2.55];
    case 'frostglen_hollow':
      return [-2.28, -1.85];
    case 'sunspire_dunes':
      return [-0.28, 0.28];
    case 'prism_grotto':
      return [-Math.PI, Math.PI];
  }
}

export function generateWorldLayout(seed: string): WorldLayout {
  const seedNumber = hashSeed(seed);
  const rng = new SeededRNG(seedNumber);

  // Deterministically shuffle Divine finishes & the 2 exclusive Divine models so Divines
  // never look alike AND never duplicate any of the 13 non-Divine species on the map!
  const shuffledDivineFinishes: DivineFinish[] = [...DIVINE_FINISHES];
  for (let i = shuffledDivineFinishes.length - 1; i > 0; i--) {
    const j = Math.floor(rng.next() * (i + 1));
    [shuffledDivineFinishes[i], shuffledDivineFinishes[j]] = [
      shuffledDivineFinishes[j],
      shuffledDivineFinishes[i],
    ];
  }
  const exclusiveDivineModels: QQArchetype[] = ['divine_phoenix', 'celestial_wyrm'];
  if (rng.next() < 0.5) {
    [exclusiveDivineModels[0], exclusiveDivineModels[1]] = [
      exclusiveDivineModels[1],
      exclusiveDivineModels[0],
    ];
  }

  // 14 outer-biome roster specs + 1 guaranteed near-Sanctuary Hero Otter QQ = 15 UNIQUE species (ZERO duplicates!)
  // Every non-Hero-Otter QQ now lives out in the wider valley with ecological habitat logic & balanced competitive progression:
  //  - Sanctuary Meadow Edge (1): Hero Otter Rippletide (sole starter exception for early Bandit-stun defense)
  //  - Crystal Creek & Waterfall Cove (6): ALL aquatic/amphibian QQs (Pufferfish, Moss Turtle, Crocodile, Octopus, Axolotl) + Wood Divine
  //  - Whispering Mushroom Grove (4): Woodland & arboreal QQs (Koala, Fox Sprig, Crystal Owl, Red Panda Summit mini-game)
  //  - Sunken Ruin Steps (4): Sunlit ruins & highland frontier QQs (Cat, Cloud Puff, Star Fawn, Stone Divine)
  const rosterSpec: {
    rarity: Rarity;
    zone: ZoneId;
    placement: HidePlacement;
    ability: QQAbilityType;
    minR: number;
    maxR: number;
    creekBank?: { angleMin: number; angleMax: number; preferSide: 'inner' | 'outer' };
    fixedPos?: { x: number; z: number };
    forcedArchetype: QQArchetype;
    forcedPropKind?: PropKind;
    forcedPropRotationY?: number;
    forcedDivinePassive?: DivinePassiveKind;
    forcedDivineFinish?: DivineFinish;
  }[] = [
    // Starter Leads #1–#3 (one early-mid lead in each outer biome; paired with Hero Otter at index 3 for the 4 starter riddles!)
    // East: Sun-basking Cat along the warm sunlit entrance of Sunken Ruin Steps
    {
      rarity: 'common',
      zone: 'sunken_ruins',
      placement: 'behind',
      ability: 'seeker_pulse',
      minR: 34,
      maxR: 50,
      forcedArchetype: 'qq_cat',
      forcedPropKind: 'ruin_pillar',
    },
    // West: Plush Eucalyptus Koala nestled at the woodland edge of Whispering Mushroom Grove
    {
      rarity: 'uncommon',
      zone: 'mushroom_grove',
      placement: 'behind',
      ability: 'harmony_call',
      minR: 36,
      maxR: 54,
      forcedArchetype: 'qq_koala',
      forcedPropKind: 'berry_bush',
    },
    // South-East Waterfront: Bioluminescent River Pufferfish along the eastern inner bank of Crystal Creek
    {
      rarity: 'common',
      zone: 'crystal_creek',
      placement: 'behind',
      ability: 'swift_paws',
      minR: 60,
      maxR: 84,
      creekBank: { angleMin: 0.56, angleMax: 1.08, preferSide: 'inner' },
      forcedArchetype: 'qq_puffer',
      forcedPropKind: 'berry_bush',
    },

    // Mid-valley habitats across all 3 outer biomes
    // Central Crystal Creek mossy shoreline (near, yet clear of, the footbridge)
    {
      rarity: 'uncommon',
      zone: 'crystal_creek',
      placement: 'behind',
      ability: 'harmony_call',
      minR: 60,
      maxR: 86,
      creekBank: { angleMin: 1.15, angleMax: 1.85, preferSide: 'inner' },
      forcedArchetype: 'moss_turtle',
    },
    // Inner Whispering Mushroom Grove shaded glade
    {
      rarity: 'common',
      zone: 'mushroom_grove',
      placement: 'underneath',
      ability: 'true_sight',
      minR: 50,
      maxR: 76,
      forcedArchetype: 'fox_sprig',
    },
    // Mid Sunken Ruin Steps breeze terrace
    {
      rarity: 'uncommon',
      zone: 'sunken_ruins',
      placement: 'underneath',
      ability: 'seeker_pulse',
      minR: 58,
      maxR: 86,
      forcedArchetype: 'cloud_puff',
    },

    // Across Crystal Creek & outer waterfront risk/reward habitats
    // South-West far marsh bank across Crystal Creek: River Crocodile guarding Aegis Dew (hazard_ward)
    {
      rarity: 'uncommon',
      zone: 'crystal_creek',
      placement: 'behind',
      ability: 'hazard_ward',
      minR: 84,
      maxR: 106,
      creekBank: { angleMin: 1.82, angleMax: 2.28, preferSide: 'outer' },
      forcedArchetype: 'qq_crocodile',
      forcedPropKind: 'berry_bush',
    },
    // Upper-West Creek Headwaters bend below Rainbow Waterfall Cove: Bioluminescent Tidepool Octopus
    {
      rarity: 'rare',
      zone: 'crystal_creek',
      placement: 'behind',
      ability: 'true_sight',
      minR: 84,
      maxR: 108,
      creekBank: { angleMin: 2.28, angleMax: 2.50, preferSide: 'outer' },
      forcedArchetype: 'qq_octopus',
      forcedPropKind: 'berry_bush',
    },

    // Outer biome challenges: Rare & Legendary QQs
    { rarity: 'rare', zone: 'mushroom_grove', placement: 'on_top', ability: 'gale_leap', minR: 84, maxR: 118, forcedArchetype: 'crystal_owl' },
    { rarity: 'legendary', zone: 'sunken_ruins', placement: 'on_top', ability: 'true_sight', minR: 98, maxR: 134, forcedArchetype: 'star_fawn' },

    // Rainbow Waterfall Cove: QQ Axolotl perched along the guaranteed-dry sparkling headwaters shore!
    {
      rarity: 'rare',
      zone: 'crystal_creek',
      placement: 'behind',
      ability: 'ribbon_swim',
      minR: 78,
      maxR: 96,
      fixedPos: {
        x: RAINBOW_WATERFALL_COVE_COORDS.x + 9.5,
        z: RAINBOW_WATERFALL_COVE_COORDS.z - 8.2,
      },
      forcedArchetype: 'qq_axolotl',
      forcedPropKind: 'berry_bush',
      forcedPropRotationY: 1.05,
    },

    // Giant Mushroom Grove Mini-Game: QQ Red Panda perched high atop the TALLEST bouncy mushroom!
    // Players bounce mushroom-to-mushroom up the 5-step spiral staircase to reach and befriend it.
    {
      rarity: 'rare',
      zone: 'mushroom_grove',
      placement: 'on_top',
      ability: 'somersault_dash',
      minR: 98,
      maxR: 124,
      fixedPos: {
        x: GIANT_MUSHROOM_GROVE_COORDS.x,
        z: GIANT_MUSHROOM_GROVE_COORDS.z,
      },
      forcedArchetype: 'qq_red_panda',
      forcedPropKind: 'giant_mushroom',
      forcedPropRotationY: 0,
    },

    // Frostglen Snowfields (North-West Winter Biome): Showstopper Species #16 — QQ Polar Bear!
    // Nestled in the crisp winter clearing overlooking the frozen crystal skating pond & Penguin Ice Cream Kiosk.
    {
      rarity: 'rare',
      zone: 'frostglen_hollow',
      placement: 'behind',
      ability: 'hazard_ward',
      minR: 96,
      maxR: 122,
      fixedPos: {
        x: FROSTGLEN_POLAR_BEAR_COORDS.x,
        z: FROSTGLEN_POLAR_BEAR_COORDS.z,
      },
      forcedArchetype: 'qq_polar_bear',
      forcedPropKind: 'berry_bush',
      forcedPropRotationY: 0.72,
    },

    // Sunspire Dunes & Oasis (Far-East Golden Desert Biome): Showstopper Species #17 — QQ Desert Snake!
    // Coiled on a sunlit sandstone terrace overlooking the Scorpion Merchant's Oasis Bazaar & Palm Pool.
    {
      rarity: 'rare',
      zone: 'sunspire_dunes',
      placement: 'behind',
      ability: 'swift_paws',
      minR: 98,
      maxR: 132,
      fixedPos: {
        x: SUNSPIRE_SNAKE_COORDS.x,
        z: SUNSPIRE_SNAKE_COORDS.z,
      },
      forcedArchetype: 'qq_snake',
      forcedPropKind: 'ruin_pillar',
      forcedPropRotationY: -1.15,
    },

    // Divine QQ #1 (Wood Forager — Timber Whisper) perched atop the southern Moonlit Shrine Crystal Altar
    {
      rarity: 'divine',
      zone: 'crystal_creek',
      placement: 'on_top',
      ability: 'seeker_pulse',
      minR: 120,
      maxR: 132,
      fixedPos: { x: MOONLIT_SHRINE_COORDS.x, z: MOONLIT_SHRINE_COORDS.z },
      forcedArchetype: exclusiveDivineModels[0],
      forcedDivinePassive: 'gather_wood',
      forcedDivineFinish: shuffledDivineFinishes[0],
    },
    // Divine QQ #2 (Stone Forager — Quarry Astral) perched atop an outer Sunken Ruins Astral Crest
    {
      rarity: 'divine',
      zone: 'sunken_ruins',
      placement: 'on_top',
      ability: 'swift_paws',
      minR: 92,
      maxR: 108,
      fixedPos: { x: 92, z: -42 },
      forcedArchetype: exclusiveDivineModels[1],
      forcedDivinePassive: 'gather_stone',
      forcedDivineFinish: shuffledDivineFinishes[1],
    },
  ];

  const banditJail = {
    x: BANDIT_JAIL_COORDS.x,
    y: groundHeightAt(BANDIT_JAIL_COORDS.x, BANDIT_JAIL_COORDS.z, seedNumber),
    z: BANDIT_JAIL_COORDS.z,
  };

  // Pre-compute deterministic landmark exclusions so no outer-biome QQ ever clips a cottage, bridge,
  // wildflower, waystone, waterfall plunge basin, giant mushroom staircase, or bandit jail!
  const riversideCottages = computeRiversideCottageSpots(seedNumber);
  const specialtyWildflowers = computeSpecialtyWildflowerSpots(seedNumber);
  const waystoneAnchors = [
    { x: -13.5, z: -8.5 },
    { x: -64, z: -56 },
    { x: 70, z: -34 },
    { x: 22, z: 94 },
  ];
  const landmarkExclusions: { x: number; z: number; minDist: number }[] = [
    { x: CREEK_BRIDGE.x, z: CREEK_BRIDGE.z, minDist: 15.0 },
    { x: banditJail.x, z: banditJail.z, minDist: 18.0 },
    { x: MOONLIT_SHRINE_COORDS.x, z: MOONLIT_SHRINE_COORDS.z, minDist: 16.0 },
    { x: 92, z: -42, minDist: 16.0 }, // Divine #2 Astral Crest in outer Sunken Ruins
    { x: RAINBOW_WATERFALL_COVE_COORDS.x, z: RAINBOW_WATERFALL_COVE_COORDS.z, minDist: 15.5 },
    {
      x: RAINBOW_WATERFALL_COVE_COORDS.x + 9.5,
      z: RAINBOW_WATERFALL_COVE_COORDS.z - 8.2,
      minDist: 14.0,
    }, // Axolotl front shore at Rainbow Waterfall Cove
    { x: GIANT_MUSHROOM_GROVE_COORDS.x, z: GIANT_MUSHROOM_GROVE_COORDS.z, minDist: 24.0 },
    { x: FROSTGLEN_KIOSK_COORDS.x, z: FROSTGLEN_KIOSK_COORDS.z, minDist: 14.0 },
    { x: FROSTGLEN_POND_COORDS.x, z: FROSTGLEN_POND_COORDS.z, minDist: 12.0 },
    { x: FROSTGLEN_POLAR_BEAR_COORDS.x, z: FROSTGLEN_POLAR_BEAR_COORDS.z, minDist: 14.0 },
    { x: SUNSPIRE_COORDS.x, z: SUNSPIRE_COORDS.z, minDist: 14.0 },
    { x: SUNSPIRE_BAZAAR_COORDS.x, z: SUNSPIRE_BAZAAR_COORDS.z, minDist: 14.0 },
    { x: SUNSPIRE_OASIS_COORDS.x, z: SUNSPIRE_OASIS_COORDS.z, minDist: 13.0 },
    { x: SUNSPIRE_SNAKE_COORDS.x, z: SUNSPIRE_SNAKE_COORDS.z, minDist: 14.0 },
    ...SUNSPIRE_DATE_SPOTS.map((d) => ({ x: d.x, z: d.z, minDist: 7.5 })),
    { x: FROSTGLEN_COORDS.x, z: FROSTGLEN_COORDS.z, minDist: 22.0 },
    ...riversideCottages.map((c) => ({ x: c.x, z: c.z, minDist: 12.5 })),
    ...specialtyWildflowers.map((w) => ({ x: w.x, z: w.z, minDist: 8.0 })),
    ...waystoneAnchors.map((w) => ({ x: w.x, z: w.z, minDist: 9.0 })),
  ];

  const usedNames = new Set<string>(['Rippletide']);
  const usedArchetypes = new Set<QQArchetype>(['hero_otter']);
  const placedPositions: { x: number; z: number }[] = [
    { x: 0, z: 0 },
    { x: 0, z: 8.8 },
    { x: banditJail.x, z: banditJail.z },
  ];

  const isValidOuterQQSpot = (
    cx: number,
    cz: number,
    zone: ZoneId,
    rotY: number | undefined,
    placement: HidePlacement,
    propKind: PropKind,
  ): boolean => {
    const radial = Math.hypot(cx, cz);
    if (radial < 28 || !isInsidePlayableBounds(cx, cz)) return false;
    if (getZoneAt(cx, cz) !== zone) return false;
    if (isOnCreekBridge(cx, cz)) return false;
    if (groundHeightAt(cx, cz, seedNumber) <= WATER_LEVEL + 0.35) return false;

    if (landmarkExclusions.some((ex) => Math.hypot(ex.x - cx, ex.z - cz) < ex.minDist)) {
      return false;
    }
    if (placedPositions.some((p) => Math.hypot(p.x - cx, p.z - cz) < 13.0)) {
      return false;
    }

    // Also verify the offset QQ standing spot sits cleanly on dry, playable land
    if (placement === 'behind' && rotY !== undefined) {
      const off = getPropOffsetForQQ(placement, propKind);
      const qx = cx + off.x * Math.cos(rotY) + off.z * Math.sin(rotY);
      const qz = cz - off.x * Math.sin(rotY) + off.z * Math.cos(rotY);
      if (!isInsidePlayableBounds(qx, qz) || isOnCreekBridge(qx, qz)) return false;
      if (groundHeightAt(qx, qz, seedNumber) <= WATER_LEVEL + 0.32) return false;
    }

    return true;
  };

  const qqs: QQCreature[] = [];

  for (let i = 0; i < rosterSpec.length; i++) {
    const spec = rosterSpec[i];
    let px = 0;
    let pz = 0;
    let resolvedRotY = spec.forcedPropRotationY;
    const previewPropKind: PropKind = spec.forcedPropKind ?? 'berry_bush';

    if (spec.fixedPos) {
      px = spec.fixedPos.x + (spec.rarity === 'divine' ? 0 : rng.range(-0.45, 0.45));
      pz = spec.fixedPos.z + (spec.rarity === 'divine' ? 0 : rng.range(-0.45, 0.45));
    } else if (spec.creekBank) {
      // Sample dry scenic shoreline right next to meandering Crystal Creek!
      const { angleMin, angleMax, preferSide } = spec.creekBank;
      const primarySign = preferSide === 'inner' ? -1 : 1;
      let found = false;

      for (let attempt = 0; attempt < 64; attempt++) {
        const angle = rng.range(angleMin, angleMax);
        const sideSign = attempt < 48 ? primarySign : -primarySign;
        const centerR = creekCenterRadius(angle);
        const bankR = centerR + sideSign * rng.range(11.0, 14.2);
        const cx = Math.cos(angle) * bankR;
        const cz = Math.sin(angle) * bankR;

        // Orient prop facing Crystal Creek so 'behind' QQs rest safely on the drier inland/outer-bank side
        const creekX = Math.cos(angle) * centerR;
        const creekZ = Math.sin(angle) * centerR;
        const candRotY = Math.atan2(creekX - cx, creekZ - cz) + rng.range(-0.45, 0.45);

        if (isValidOuterQQSpot(cx, cz, spec.zone, candRotY, spec.placement, previewPropKind)) {
          px = cx;
          pz = cz;
          resolvedRotY = candRotY;
          found = true;
          break;
        }
      }

      if (!found) {
        // Deterministic dry-bank sweep so waterfront QQs never fall back into water or inside a cottage
        const sides = [primarySign, -primarySign];
        outerSweep: for (const sideSign of sides) {
          for (let step = 0; step <= 24; step++) {
            const angle = angleMin + (step / 24) * (angleMax - angleMin);
            const centerR = creekCenterRadius(angle);
            const bankR = centerR + sideSign * 12.8;
            const cx = Math.cos(angle) * bankR;
            const cz = Math.sin(angle) * bankR;
            const creekX = Math.cos(angle) * centerR;
            const creekZ = Math.sin(angle) * centerR;
            const candRotY = Math.atan2(creekX - cx, creekZ - cz);
            if (isValidOuterQQSpot(cx, cz, spec.zone, candRotY, spec.placement, previewPropKind)) {
              px = cx;
              pz = cz;
              resolvedRotY = candRotY;
              found = true;
              break outerSweep;
            }
          }
        }
      }

      if (!found) {
        const midAngle = (angleMin + angleMax) * 0.5;
        const fallbackR = creekCenterRadius(midAngle) + primarySign * 13.4;
        px = Math.cos(midAngle) * fallbackR;
        pz = Math.sin(midAngle) * fallbackR;
      }
    } else {
      const [aMin, aMax] = getZoneAngleRange(spec.zone);
      let found = false;
      for (let attempt = 0; attempt < 60; attempt++) {
        const angle = rng.range(aMin, aMax);
        const radius = rng.range(spec.minR, Math.min(spec.maxR, PLAYABLE_RADIUS - 8));
        const cx = Math.cos(angle) * radius;
        const cz = Math.sin(angle) * radius;
        const candRotY = resolvedRotY ?? rng.range(0, Math.PI * 2);
        if (isValidOuterQQSpot(cx, cz, spec.zone, candRotY, spec.placement, previewPropKind)) {
          px = cx;
          pz = cz;
          resolvedRotY = candRotY;
          found = true;
          break;
        }
      }
      if (!found) {
        for (let step = 0; step <= 20; step++) {
          const angle = aMin + (step / 20) * (aMax - aMin);
          const radius = (spec.minR + Math.min(spec.maxR, PLAYABLE_RADIUS - 8)) * 0.5;
          const cx = Math.cos(angle) * radius;
          const cz = Math.sin(angle) * radius;
          const candRotY = resolvedRotY ?? 0;
          if (isValidOuterQQSpot(cx, cz, spec.zone, candRotY, spec.placement, previewPropKind)) {
            px = cx;
            pz = cz;
            resolvedRotY = candRotY;
            found = true;
            break;
          }
        }
      }
      if (!found) {
        const angle = (aMin + aMax) * 0.5;
        px = Math.cos(angle) * Math.max(32, spec.minR);
        pz = Math.sin(angle) * Math.max(32, spec.minR);
      }
    }

    placedPositions.push({ x: px, z: pz });

    const qq = spawnProceduralQQ({
      rng,
      seedNumber,
      spawnIndex: i,
      x: px,
      z: pz,
      usedNames,
      excludeArchetypes: usedArchetypes,
      forcedRarity: spec.rarity,
      forcedArchetype: spec.forcedArchetype,
      forcedPlacement: spec.placement,
      forcedAbility: spec.ability,
      forcedPropKind: spec.forcedPropKind,
      forcedPropRotationY: resolvedRotY,
      forcedDivinePassive: spec.forcedDivinePassive,
      forcedDivineFinish: spec.forcedDivineFinish,
    });
    if (qq.dna.archetype === 'qq_red_panda') {
      const summit = getRedPandaSummitMushroom(seedNumber);
      qq.propPosition = { x: summit.x, y: summit.y, z: summit.z };
      qq.qqPosition = { x: summit.x, y: summit.domeCrownY + 0.04, z: summit.z };
      qq.riddle =
        `Bounce up the giant pink mushrooms in the west to find ${qq.name} the Red Panda at the very top!`;
    } else if (qq.dna.archetype === 'qq_puffer') {
      qq.riddle =
        `Look behind a berry bush by the sunny east edge of Crystal Creek to find ${qq.name} the Pufferfish!`;
    } else if (qq.dna.archetype === 'qq_crocodile') {
      qq.riddle =
        `Cross Crystal Creek to the southwest bank! ${qq.name} the Crocodile hides behind a berry bush by the water.`;
    } else if (qq.dna.archetype === 'qq_octopus') {
      qq.riddle =
        `Follow Crystal Creek west toward the Rainbow Waterfall! ${qq.name} the Octopus hides behind a bush by the water.`;
    } else if (qq.dna.archetype === 'qq_axolotl') {
      qq.riddle =
        `Visit the Rainbow Waterfall in the west! ${qq.name} the Axolotl hides behind a berry bush right by the pool.`;
    } else if (qq.dna.archetype === 'qq_koala') {
      qq.riddle =
        `Head west into Mushroom Grove! ${qq.name} the Koala naps behind a berry bush near the front trees.`;
    } else if (qq.dna.archetype === 'qq_cat') {
      qq.riddle =
        `Head east to the start of Sunken Ruins! ${qq.name} the Cat peeks out from behind a tall stone pillar.`;
    } else if (qq.dna.archetype === 'qq_polar_bear') {
      qq.ability = {
        ...qq.ability,
        name: 'Glacier Aegis',
        shortRole: 'Icy shield against traps & Bandit',
        description:
          'Makes an icy shield that blocks traps and stops the Bandit from stealing!',
      };
      qq.riddle =
        `Go northwest to snowy Frostglen! Look for ${qq.name} the Polar Bear near the frozen pond and Penguin Ice Cream stand.`;
    } else if (qq.dna.archetype === 'qq_snake') {
      qq.ability = {
        ...qq.ability,
        name: 'Sun-Coil Glide',
        shortRole: 'Golden desert sprint burst & stamina refill',
        description:
          'Glides across sand and grass at top speed with a sparkling golden trail and full energy!',
      };
      qq.riddle =
        `Travel east to sunny Sunspire Dunes! Look for ${qq.name} the Snake coiled by a stone pillar near the Scorpion Oasis Bazaar.`;
    } else if (qq.dna.archetype === 'star_fawn' && qq.rarity === 'legendary') {
      qq.ability = {
        ...qq.ability,
        name: 'Solar Lantern Blaze',
        shortRole: 'Beacons + fast fire speed & shield',
        description:
          'Lights up hidden QQs, boosts your running speed, and shields you with fire!',
      };
      qq.riddle =
        `Look high up in the far east of Sunken Ruins for ${qq.name} — the Reindeer with a blazing tail of fire!`;
    }
    usedArchetypes.add(qq.dna.archetype);
    qqs.push(qq);
  }

  // Iconic Hero Otter QQ ("Rippletide") — SOLE near-Sanctuary starter QQ so players can recruit Bandit-stun defense early!
  const otterX = -11.8 + rng.range(-1.2, 1.2);
  const otterZ = 15.2 + rng.range(-1.2, 1.2);
  const otterPy = groundHeightAt(otterX, otterZ, seedNumber);
  const otterRotY = 0.45;
  const otterOff = getPropOffsetForQQ('behind', 'berry_bush');
  const oCos = Math.cos(otterRotY);
  const oSin = Math.sin(otterRotY);
  const oQx = otterX + otterOff.x * oCos + otterOff.z * oSin;
  const oQz = otterZ - otterOff.x * oSin + otterOff.z * oCos;
  const heroOtterQQ: QQCreature = {
    id: 'qq-hero-otter-rippletide',
    name: 'Rippletide',
    title: 'Hero Otter Guardian',
    rarity: 'rare',
    characteristic: 'Fearless River Champion',
    ability: {
      ...ABILITY_BASE_CATALOG.bandit_stun,
      potency: RARITY_POTENCY.rare,
      durationSec: 3.0,
    },
    dna: {
      archetype: 'hero_otter',
      primaryColor: '#6d452c',
      secondaryColor: '#eddcc0',
      accentColor: '#1ea7a4',
      eyeColor: '#2c1e16',
      scale: 1.06,
      hasWings: false,
      hasHalo: false,
      hasAntlers: false,
      tailStyle: 'fluffy',
    },
    zone: getZoneAt(otterX, otterZ),
    hidePlacement: 'behind',
    propKind: 'berry_bush',
    propPosition: { x: otterX, y: otterPy, z: otterZ },
    propRotationY: otterRotY,
    qqPosition: { x: oQx, y: groundHeightAt(oQx, oQz, seedNumber) + otterOff.y, z: oQz },
    riddle:
      'Rippletide the Hero Otter hides behind a berry bush near the south edge of Camp! He can freeze the Bandit for 3 seconds.',
    points: RARITY_META.rare.points,
    isShy: false,
    spawnIndex: qqs.length,
  };
  placedPositions.push({ x: otterX, z: otterZ });
  // Insert Hero Otter at index 3 right alongside the 3 outer-biome starter leads so all 4 riddles unlock immediately
  qqs.splice(3, 0, heroOtterQQ);

  // Generate 12 Interactive Hazards spread across the expanded outer zones
  const hazards: HazardDef[] = [];
  const hazardConfigs: { zone: ZoneId; kind: HazardKind; count: number; minR: number; maxR: number; radius: number; cycleSec: number }[] = [
    { zone: 'mushroom_grove', kind: 'spore_bloom', count: 4, minR: 40, maxR: 126, radius: 3.6, cycleSec: 5.5 },
    { zone: 'sunken_ruins', kind: 'steam_geyser', count: 4, minR: 40, maxR: 128, radius: 3.0, cycleSec: 4.8 },
    { zone: 'crystal_creek', kind: 'arc_crystal', count: 4, minR: 42, maxR: 112, radius: 4.4, cycleSec: 5.2 },
  ];

  let hIdx = 0;
  for (const cfg of hazardConfigs) {
    const [aMin, aMax] = getZoneAngleRange(cfg.zone);
    for (let k = 0; k < cfg.count; k++) {
      let hx = 0;
      let hz = 0;
      for (let attempt = 0; attempt < 35; attempt++) {
        const angle = rng.range(aMin + 0.08, aMax - 0.08);
        const radius = rng.range(cfg.minR, cfg.maxR);
        const cx = Math.cos(angle) * radius;
        const cz = Math.sin(angle) * radius;
        const tooClose =
          isOnCreekBridge(cx, cz) ||
          placedPositions.some((p) => Math.hypot(p.x - cx, p.z - cz) < 8.5) ||
          hazards.some((h) => Math.hypot(h.x - cx, h.z - cz) < 13.5);
        if (!tooClose) {
          hx = cx;
          hz = cz;
          break;
        }
      }
      if (hx === 0 && hz === 0) {
        const angle = aMin + ((aMax - aMin) * (k + 0.5)) / cfg.count;
        hx = Math.cos(angle) * (cfg.minR + 12);
        hz = Math.sin(angle) * (cfg.minR + 12);
      }
      hazards.push({
        id: `hazard-${++hIdx}-${cfg.kind}`,
        kind: cfg.kind,
        zone: cfg.zone,
        x: hx,
        y: groundHeightAt(hx, hz, seedNumber),
        z: hz,
        radius: cfg.radius,
        cycleSec: cfg.cycleSec + rng.range(-0.4, 0.5),
        phaseOffset: rng.range(0, cfg.cycleSec),
      });
    }
  }

  // Place 4 Ancient Narrative Waystones across the expanded valley
  const waystoneSpecs: { id: string; zone: ZoneId; name: string; x: number; z: number; eventId: string }[] = [
    { id: 'ws-meadow', zone: 'sanctuary_meadow', name: 'Waystone of First Echoes', x: -13.5, z: -8.5, eventId: 'waystone_meadow' },
    { id: 'ws-mushroom', zone: 'mushroom_grove', name: 'Sporekeeper Monolith', x: -64, z: -56, eventId: 'waystone_mushroom' },
    { id: 'ws-ruins', zone: 'sunken_ruins', name: 'Sun-Dial Obelisk', x: 70, z: -34, eventId: 'waystone_ruins' },
    { id: 'ws-crystal', zone: 'crystal_creek', name: 'Moonlit Shrine Tablet', x: 22, z: 94, eventId: 'waystone_crystal' },
  ];

  const waystones: WaystoneDef[] = waystoneSpecs.map((ws) => ({
    ...ws,
    y: groundHeightAt(ws.x, ws.z, seedNumber),
  }));

  // Generate scattered collectible Wood (Campfire fuel) & Stone (Sanctuary upgrades)
  // 10 Wood + 10 Stone = 20 total nodes spread across the expanded ~316m valley
  const resources: ResourceNodeDef[] = [];
  const starterResources: { kind: 'wood' | 'stone'; x: number; z: number }[] = [
    { kind: 'wood', x: -16.8, z: 6.4 },
    { kind: 'stone', x: 18.2, z: -7.8 },
  ];

  let rIdx = 0;
  for (const sr of starterResources) {
    resources.push({
      id: `res-${++rIdx}-${sr.kind}`,
      kind: sr.kind,
      zone: getZoneAt(sr.x, sr.z),
      x: sr.x,
      y: groundHeightAt(sr.x, sr.z, seedNumber),
      z: sr.z,
      rotationY: rng.range(0, Math.PI * 2),
    });
    placedPositions.push({ x: sr.x, z: sr.z });
  }

  const outerPerKind = 9;
  for (const kind of ['wood', 'stone'] as const) {
    const kindOffset = kind === 'stone' ? Math.PI / outerPerKind : 0;
    for (let k = 0; k < outerPerKind; k++) {
      let rx = 0;
      let rz = 0;
      const sectorBase = (k / outerPerKind) * Math.PI * 2 + kindOffset;
      const sectorSpan = (Math.PI * 2) / outerPerKind;
      // Stagger radial bands across sectors so nodes scatter across mid & far biomes
      const minBandR = k % 2 === 0 ? 34 : 78;
      const maxBandR = k % 2 === 0 ? 84 : PLAYABLE_RADIUS - 10;

      for (let attempt = 0; attempt < 42; attempt++) {
        const angle =
          attempt < 28
            ? sectorBase + rng.range(-sectorSpan * 0.42, sectorSpan * 0.42)
            : rng.range(0, Math.PI * 2);
        const radius =
          attempt < 28
            ? rng.range(minBandR, maxBandR)
            : rng.range(28, PLAYABLE_RADIUS - 8);
        const cx = Math.cos(angle) * radius;
        const cz = Math.sin(angle) * radius;
        const tooCloseToSameKind = resources.some(
          (r) => r.kind === kind && Math.hypot(r.x - cx, r.z - cz) < 22.0,
        );
        const tooCloseToAny =
          isOnCreekBridge(cx, cz) ||
          placedPositions.some((p) => Math.hypot(p.x - cx, p.z - cz) < 10.5) ||
          hazards.some((h) => Math.hypot(h.x - cx, h.z - cz) < 7.5);
        if (!tooCloseToSameKind && !tooCloseToAny) {
          rx = cx;
          rz = cz;
          break;
        }
      }
      if (rx === 0 && rz === 0) {
        const fallbackR = k % 2 === 0 ? 44 : 78;
        rx = Math.cos(sectorBase) * fallbackR;
        rz = Math.sin(sectorBase) * fallbackR;
      }
      placedPositions.push({ x: rx, z: rz });
      resources.push({
        id: `res-${++rIdx}-${kind}`,
        kind,
        zone: getZoneAt(rx, rz),
        x: rx,
        y: groundHeightAt(rx, rz, seedNumber),
        z: rz,
        rotationY: rng.range(0, Math.PI * 2),
      });
    }
  }

  // Generate the 3 bonus secret Underground Crystal Cavern ("Prism Grotto") QQs
  // (Crystal Bat, Glow Gecko, & Legendary Amethyst Pangolin — zero duplicate names with surface QQs!)
  const cavernSpecs = getCavernSecretQQSpecs();
  const cavernShrooms = computeCavernBouncyMushrooms();
  const cavernSummit = cavernShrooms[cavernShrooms.length - 1];
  const cavernRng = new SeededRNG(seedNumber + 7771);
  const cavernQQs: QQCreature[] = cavernSpecs.map((spec, idx) => {
    const floorY = cavernFloorHeightAt(spec.x, spec.z);
    const created = spawnProceduralQQ({
      rng: cavernRng,
      seedNumber,
      spawnIndex: qqs.length + idx,
      x: spec.x,
      z: spec.z,
      usedNames,
      forcedRarity: spec.rarity,
      forcedArchetype: spec.archetype,
      forcedPlacement: spec.placement,
      forcedAbility: spec.ability,
      forcedPropKind: spec.propKind,
      forcedPropRotationY: spec.propRotationY,
      forcedZone: 'prism_grotto',
      forcedFloorY: floorY,
      forcedId: spec.id,
      isCavernSecret: true,
    });
    if (spec.isSummitPerch && cavernSummit) {
      created.propPosition = { x: cavernSummit.x, y: cavernSummit.y, z: cavernSummit.z };
      created.qqPosition = { x: cavernSummit.x, y: cavernSummit.domeCrownY + 0.08, z: cavernSummit.z };
    } else if (spec.placement === 'behind') {
      created.qqPosition.y = cavernFloorHeightAt(created.qqPosition.x, created.qqPosition.z) + 0.06;
    }
    return created;
  });

  return {
    seed,
    seedNumber,
    qqs,
    cavernQQs,
    hazards,
    waystones,
    resources,
    banditJail,
  };
}
