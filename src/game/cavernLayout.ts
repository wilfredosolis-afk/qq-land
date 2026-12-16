import {
  RAINBOW_WATERFALL_CLIFF_COORDS,
  RAINBOW_WATERFALL_COVE_COORDS,
  WATER_LEVEL,
  type WaterContactInfo,
} from './terrain';
import type { BouncyMushroomDef } from './valleyFeatures';
import type { HidePlacement, PropKind, QQAbilityType, QQArchetype, Rarity } from './types';

/**
 * Pure, deterministic Underground Crystal Cavern ("Prism Grotto") geometry, portal coordinates,
 * cave floor heightfield, bioluminescent spring contact, and 3 secret QQ hiding placements.
 * Zero Three.js or DOM dependencies — directly unit-testable and portable to Roblox Luau.
 */

export const WATERFALL_PORTAL_LOCAL_Z = -8.2;
export const WATERFALL_EXIT_LOCAL_Z = -1.6;
export const WATERFALL_PORTAL_TRIGGER_RADIUS = 2.65;
export const WATERFALL_PORTAL_PROMPT_RADIUS = 4.6;

export const CAVERN_RADIUS = 36;
export const CAVERN_PLAYABLE_RADIUS = 30.8;
export const CAVERN_WATER_Y = -0.22;
export const CAVERN_POOL_CENTER = { x: 0, z: 2.5 } as const;
export const CAVERN_POOL_RADIUS = 8.4;

export const CAVERN_RETURN_PORTAL_COORDS = { x: 0, z: 27.4 } as const;
export const CAVERN_SPAWN_POINT = { x: 0, z: 15.8, yaw: 0 } as const;

export const CAVERN_PORTAL_TRIGGER_RADIUS = 2.4;
export const CAVERN_PORTAL_PROMPT_RADIUS = 4.4;

export type CavernChamberId = 'entry_grotto' | 'echo_pool' | 'amethyst_vault';

/** Ceiling sinkhole opening above the Entry Waterfall Grotto feeding twilight light-shaft cones. */
export const CAVERN_SKYLIGHT_COORDS = { x: 0, z: 19.6, radius: 4.1 } as const;

/** Ancient carved stone stairway ascending smoothly from the Central Echo Pool to the Deep Amethyst Vault. */
export const CAVERN_VAULT_STAIRS = {
  startZ: -10.8,
  endZ: -18.0,
  stepCount: 10,
  width: 6.2,
  startY: 0.48,
  endY: 1.55,
} as const;

export interface CavernArchwayDef {
  id: string;
  pierA: { x: number; z: number };
  pierB: { x: number; z: number };
  crownY: number;
  thickness: number;
  accentHex: number;
  /** True for primary chamber-dividing arches that carry upper spandrel rocks tying into the vault ceiling. */
  hasSpandrel: boolean;
}

/** Natural stone archways framing the 3 interconnected chambers + the NE Amethyst Geode alcove. */
export const CAVERN_CHAMBER_ARCHWAYS: readonly CavernArchwayDef[] = [
  {
    id: 'entry-to-pool',
    pierA: { x: -11.5, z: 14.0 },
    pierB: { x: 11.5, z: 14.0 },
    crownY: 10.2,
    thickness: 1.7,
    accentHex: 0x38bdf8,
    hasSpandrel: true,
  },
  {
    id: 'pool-cathedral-rib',
    pierA: { x: -15.5, z: 3.0 },
    pierB: { x: 15.5, z: 3.0 },
    crownY: 14.8,
    thickness: 1.55,
    accentHex: 0x818cf8,
    hasSpandrel: false,
  },
  {
    id: 'pool-to-vault',
    pierA: { x: -11.0, z: -16.5 },
    pierB: { x: 11.0, z: -16.5 },
    crownY: 11.8,
    thickness: 1.8,
    accentHex: 0xc084fc,
    hasSpandrel: true,
  },
  {
    id: 'pool-to-geode',
    pierA: { x: 15.5, z: 3.0 },
    pierB: { x: 17.5, z: -10.5 },
    crownY: 9.8,
    thickness: 1.3,
    accentHex: 0x34d399,
    hasSpandrel: false,
  },
];

export interface CavernLanternPostDef {
  id: string;
  x: number;
  z: number;
  /** Y-yaw pointing the hanging cross-arm gently inward toward the explorer sightline path. */
  yaw: number;
  glowHex: number;
  height: number;
}

/** Warm explorer hanging rope-lantern posts guiding sightlines from the Entry Grotto to the North Vault. */
export const CAVERN_LANTERN_POSTS: readonly CavernLanternPostDef[] = [
  { id: 'lantern-entry-w', x: -3.9, z: 19.8, yaw: 0.35, glowHex: 0xfbbf24, height: 2.55 },
  { id: 'lantern-entry-e', x: 3.9, z: 19.8, yaw: Math.PI - 0.35, glowHex: 0xfbbf24, height: 2.55 },
  { id: 'lantern-gate-w', x: -6.4, z: 14.0, yaw: 0.25, glowHex: 0xf59e0b, height: 2.75 },
  { id: 'lantern-gate-e', x: 6.4, z: 14.0, yaw: Math.PI - 0.25, glowHex: 0xf59e0b, height: 2.75 },
  { id: 'lantern-pool-w', x: -12.6, z: 4.8, yaw: 0.15, glowHex: 0xfbbf24, height: 2.6 },
  { id: 'lantern-pool-e', x: 12.6, z: 4.8, yaw: Math.PI - 0.15, glowHex: 0xfbbf24, height: 2.6 },
  { id: 'lantern-stair-bot-w', x: -5.4, z: -10.0, yaw: 0.22, glowHex: 0xfde68a, height: 2.7 },
  { id: 'lantern-stair-bot-e', x: 5.4, z: -10.0, yaw: Math.PI - 0.22, glowHex: 0xfde68a, height: 2.7 },
  { id: 'lantern-stair-top-w', x: -5.6, z: -18.0, yaw: 0.2, glowHex: 0xf5d0fe, height: 2.85 },
  { id: 'lantern-stair-top-e', x: 5.6, z: -18.0, yaw: Math.PI - 0.2, glowHex: 0xf5d0fe, height: 2.85 },
];

export interface CavernDripEmitterDef {
  x: number;
  z: number;
  ceilingY: number;
  phase: number;
  period: number;
}

export interface WaterfallPortalWorldCoords {
  x: number;
  y: number;
  z: number;
  yaw: number;
  exitX: number;
  exitZ: number;
  exitYaw: number;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Computes exact world-space coordinates for the shimmering secret portal tucked directly
 * behind the Rainbow Waterfall curtain, plus the dry-shore return exit spot in the cove.
 */
export function getWaterfallPortalWorldCoords(): WaterfallPortalWorldCoords {
  const cx = RAINBOW_WATERFALL_COVE_COORDS.x;
  const cz = RAINBOW_WATERFALL_COVE_COORDS.z;
  const fx = RAINBOW_WATERFALL_CLIFF_COORDS.x;
  const fz = RAINBOW_WATERFALL_CLIFF_COORDS.z;
  const yaw = Math.atan2(cx - fx, cz - fz);
  const sinY = Math.sin(yaw);
  const cosY = Math.cos(yaw);

  return {
    x: cx + sinY * WATERFALL_PORTAL_LOCAL_Z,
    y: WATER_LEVEL,
    z: cz + cosY * WATERFALL_PORTAL_LOCAL_Z,
    yaw,
    exitX: cx + sinY * WATERFALL_EXIT_LOCAL_Z,
    exitZ: cz + cosY * WATERFALL_EXIT_LOCAL_Z,
    exitYaw: yaw,
  };
}

/**
 * Continuous walkable subterranean floor elevation inside Prism Grotto.
 * Guarantees:
 * - Level southern Return Portal landing terrace around (0, 21..26.5)
 * - Shallow bioluminescent crystal pool basin around (0, 2.5) strictly below CAVERN_WATER_Y
 * - Raised Northern Amethyst Vault dais around (0, -23.5) with smooth approach ramp
 * - Smooth NW Stalagmite Bounce Alcove (-18, -11) and NE Amethyst Geode Alcove (20, -7)
 */
export function cavernFloorHeightAt(x: number, z: number): number {
  const r = Math.hypot(x, z);
  let h = 0.45 + Math.sin(x * 0.14) * Math.cos(z * 0.13) * 0.24;

  // 1. Southern Return Portal landing terrace (covers spawn z=15.8 through portal z=27.4)
  const southDist = Math.hypot(x - CAVERN_RETURN_PORTAL_COORDS.x, z - 22.0);
  if (southDist < 10.8) {
    const blend = 1 - smoothstep(5.2, 10.8, southDist);
    h = h * (1 - blend) + 0.5 * blend;
  }

  // 2. Central bioluminescent underground crystal pool (strictly below CAVERN_WATER_Y out past rim)
  const poolDist = Math.hypot(x - CAVERN_POOL_CENTER.x, z - CAVERN_POOL_CENTER.z);
  if (poolDist < 13.4) {
    const poolBlend = 1 - smoothstep(8.9, 13.4, poolDist);
    h = h * (1 - poolBlend) + -0.62 * poolBlend;
  }

  // 3. Raised Northern Secret Vault dais + continuous linear carved-stairway ramp from z = -10.8 to -18.0
  const northDist = Math.hypot(x, z + 23.5);
  if (northDist < 11.8) {
    const northBlend = 1 - smoothstep(5.4, 11.8, northDist);
    h = h * (1 - northBlend) + CAVERN_VAULT_STAIRS.endY * northBlend;
  }
  if (
    Math.abs(x) < 6.0 &&
    z <= CAVERN_VAULT_STAIRS.startZ + 1.4 &&
    z >= CAVERN_VAULT_STAIRS.endZ - 1.2
  ) {
    const lat = 1 - smoothstep(CAVERN_VAULT_STAIRS.width * 0.5, 6.0, Math.abs(x));
    const endFade =
      smoothstep(CAVERN_VAULT_STAIRS.startZ + 1.4, CAVERN_VAULT_STAIRS.startZ, z) *
      smoothstep(CAVERN_VAULT_STAIRS.endZ - 1.2, CAVERN_VAULT_STAIRS.endZ, z);
    const ramp = Math.max(
      0,
      Math.min(
        1,
        (CAVERN_VAULT_STAIRS.startZ - z) /
          (CAVERN_VAULT_STAIRS.startZ - CAVERN_VAULT_STAIRS.endZ),
      ),
    );
    const stairH =
      CAVERN_VAULT_STAIRS.startY +
      ramp * (CAVERN_VAULT_STAIRS.endY - CAVERN_VAULT_STAIRS.startY);
    const w = lat * endFade;
    h = h * (1 - w) + stairH * w;
  }

  // 4. NW Bioluminescent Cave-Shroom Alcove pad (-17, -10)
  const nwDist = Math.hypot(x + 17.5, z + 10.5);
  if (nwDist < 10.5) {
    const blend = 1 - smoothstep(5.0, 10.5, nwDist);
    h = h * (1 - blend) + 0.62 * blend;
  }

  // 5. NE Amethyst Geode Alcove pad (20, -7)
  const neDist = Math.hypot(x - 20.0, z + 7.5);
  if (neDist < 9.5) {
    const blend = 1 - smoothstep(4.8, 9.5, neDist);
    h = h * (1 - blend) + 0.78 * blend;
  }

  // Natural gently sloping rocky rim outside playable radius
  if (r > CAVERN_PLAYABLE_RADIUS - 1.5) {
    const edgeT = smoothstep(CAVERN_PLAYABLE_RADIUS - 1.5, CAVERN_RADIUS, r);
    h += edgeT * edgeT * 6.5;
  }

  return h;
}

/**
 * Water contact detection for the underground bioluminescent Crystal Pool inside Prism Grotto.
 */
export function getCavernWaterAt(x: number, y: number, z: number): WaterContactInfo {
  const poolDist = Math.hypot(x - CAVERN_POOL_CENTER.x, z - CAVERN_POOL_CENTER.z);
  if (poolDist <= CAVERN_POOL_RADIUS - 0.15 && y <= CAVERN_WATER_Y + 0.12) {
    return { inWater: true, body: 'rainbow_waterfall', surfaceY: CAVERN_WATER_Y };
  }
  return { inWater: false, body: null, surfaceY: CAVERN_WATER_Y };
}

export function isInsideCavernBounds(x: number, z: number): boolean {
  return Math.hypot(x, z) <= CAVERN_PLAYABLE_RADIUS;
}

/** Classifies which of the 3 interconnected Prism Grotto chambers contains `(x, z)`. */
export function getCavernChamberAt(x: number, z: number): CavernChamberId {
  if (z >= 13.0) return 'entry_grotto';
  if (z <= -13.5 && Math.abs(x) <= 13.5) return 'amethyst_vault';
  return 'echo_pool';
}

/**
 * Analytical sculpted rock ceiling height above `(x, z)` matching the 3-chamber Vault Dome.
 * Stalactites, ceiling ribs, hanging roots, water-drip emitters, and camera ceiling clamping
 * all sample this helper so nothing floats or pokes outside the dome rock!
 */
export function getCavernCeilingHeightAt(x: number, z: number): number {
  const shellR = CAVERN_RADIUS + 4;
  const rSq = Math.min(x * x + z * z, shellR * shellR);
  let y = Math.sqrt(Math.max(0, shellR * shellR - rSq)) * 0.62 - 2.0;

  // Slightly cozier low-vault coves over the Entry Waterfall Grotto & Deep Amethyst Vault,
  // with a soaring cathedral lift above the Central Echo Pool.
  y -= 1.4 * smoothstep(11.0, 22.0, z);
  y -= 1.3 * smoothstep(-11.0, -22.0, z);
  const poolDist = Math.hypot(x - CAVERN_POOL_CENTER.x, z - CAVERN_POOL_CENTER.z);
  y += 1.2 * (1 - smoothstep(0, 14.0, poolDist));

  // Gentle organic limestone ceiling crag (flattened slightly right around the skylight rim)
  const skyDist = Math.hypot(x - CAVERN_SKYLIGHT_COORDS.x, z - CAVERN_SKYLIGHT_COORDS.z);
  const cragFade = smoothstep(CAVERN_SKYLIGHT_COORDS.radius - 0.5, CAVERN_SKYLIGHT_COORDS.radius + 3.0, skyDist);
  y += (Math.sin(x * 0.19 + z * 0.14) * 0.65 + Math.cos(x * 0.13 - z * 0.21) * 0.45) * cragFade;
  return y;
}

/** Deterministic stalactite ceiling water-drip emitters hovering strictly over the Central Echo Pool. */
export const CAVERN_DRIP_EMITTERS: readonly CavernDripEmitterDef[] = (
  [
    [0.0, 0.2, 0.0, 2.35],
    [-3.8, 1.9, 0.42, 2.7],
    [4.1, 3.6, 0.78, 2.55],
    [-2.2, 6.2, 0.19, 2.9],
    [2.6, -1.8, 0.63, 2.45],
    [-5.6, 4.4, 0.51, 3.1],
    [5.4, 0.4, 0.11, 2.8],
    [0.8, 4.8, 0.89, 2.25],
    [-3.1, -1.6, 0.31, 3.0],
    [3.5, 6.1, 0.72, 2.65],
  ] as const
).map(([x, z, phase, period]) => ({
  x,
  z,
  ceilingY: getCavernCeilingHeightAt(x, z),
  phase,
  period,
}));

/**
 * 3 bioluminescent glowing cave-shrooms ascending cleanly to the NW Stalagmite Summit
 * where the secret Rare Crystal Bat QQ perches!
 * Uses the exact same trampoline & summit stand physics as Whispering Mushroom Grove.
 */
export function computeCavernBouncyMushrooms(): BouncyMushroomDef[] {
  const rawSteps: Array<{
    id: string;
    x: number;
    z: number;
    scale: number;
    color: 'pink' | 'cyan';
    courseStep: 1 | 2 | 3 | 4 | 5;
    isSummit?: boolean;
  }> = [
    {
      id: 'cavern-shroom-1',
      x: -10.6,
      z: -4.8,
      scale: 0.94,
      color: 'cyan',
      courseStep: 1,
    },
    {
      id: 'cavern-shroom-2',
      x: -15.4,
      z: -8.8,
      scale: 1.56,
      color: 'pink',
      courseStep: 2,
    },
    {
      id: 'cavern-shroom-summit',
      x: -20.2,
      z: -14.2,
      scale: 2.15,
      color: 'cyan',
      courseStep: 5,
      isSummit: true,
    },
  ];

  return rawSteps.map((s) => {
    const y = cavernFloorHeightAt(s.x, s.z);
    const capRadius = 1.65 * s.scale;
    const capTopY = y + 2.42 * s.scale;
    const domeCrownY = y + 2.85 * s.scale;
    return {
      id: s.id,
      x: s.x,
      y,
      z: s.z,
      scale: s.scale,
      capRadius,
      capTopY,
      domeCrownY,
      color: s.color,
      inGroveLandmark: true,
      courseStep: s.courseStep,
      isRedPandaSummit: Boolean(s.isSummit),
    };
  });
}

export interface CavernSecretQQSpec {
  id: string;
  archetype: QQArchetype;
  rarity: Rarity;
  placement: HidePlacement;
  propKind: PropKind;
  ability: QQAbilityType;
  x: number;
  z: number;
  propRotationY: number;
  isSummitPerch?: boolean;
}

/**
 * The 3 ultra-well-hidden secret Underground Cavern QQs inside Prism Grotto:
 *  1. Crystal Bat (Rare) — perched high atop the glowing NW Cave-Shroom Summit!
 *  2. Glow Gecko (Rare) — camouflaged tightly behind a giant Amethyst Crystal Boulder in the NE alcove!
 *  3. Amethyst Pangolin (Legendary) — curled underneath an Ancient Prism Slab in the far North Vault!
 */
export function getCavernSecretQQSpecs(): readonly CavernSecretQQSpec[] {
  const shrooms = computeCavernBouncyMushrooms();
  const summit = shrooms[shrooms.length - 1];
  return [
    {
      id: 'qq-cavern-crystal-bat',
      archetype: 'qq_crystal_bat',
      rarity: 'rare',
      placement: 'on_top',
      propKind: 'giant_mushroom',
      ability: 'gale_leap',
      x: summit.x,
      z: summit.z,
      propRotationY: 0.65,
      isSummitPerch: true,
    },
    {
      id: 'qq-cavern-glow-gecko',
      archetype: 'qq_glow_gecko',
      rarity: 'rare',
      placement: 'behind',
      propKind: 'crystal_boulder',
      ability: 'true_sight',
      x: 20.6,
      z: -7.8,
      propRotationY: -2.15,
    },
    {
      id: 'qq-cavern-amethyst-pangolin',
      archetype: 'qq_amethyst_pangolin',
      rarity: 'legendary',
      placement: 'underneath',
      propKind: 'moss_slab',
      ability: 'hazard_ward',
      x: 0.0,
      z: -24.2,
      propRotationY: 0.0,
    },
  ];
}

export const CAVERN_STATIC_COLLIDERS: readonly { x: number; z: number; r: number }[] = [
  // Primary chamber-archway buttress piers (matched 1:1 with CAVERN_CHAMBER_ARCHWAYS)
  { x: -11.5, z: 14.0, r: 1.7 },
  { x: 11.5, z: 14.0, r: 1.7 },
  { x: -15.5, z: 3.0, r: 1.85 },
  { x: 15.5, z: 3.0, r: 1.85 },
  { x: -11.0, z: -16.5, r: 1.75 },
  { x: 11.0, z: -16.5, r: 1.75 },
  // Hidden NE crystal screen boulders camouflaging the Glow Gecko alcove (pierB of pool-to-geode arch + flank)
  { x: 17.5, z: -10.5, r: 1.45 },
  { x: 23.2, z: -4.2, r: 1.45 },
  // Flanking rocky chamber partition buttresses tying Entry & Vault archways into the outer cave walls
  { x: -17.6, z: 13.6, r: 2.2 },
  { x: 17.6, z: 13.6, r: 2.2 },
  { x: -23.6, z: 13.0, r: 2.4 },
  { x: 23.6, z: 13.0, r: 2.4 },
  { x: -15.5, z: -20.6, r: 2.0 },
  { x: 15.8, z: -19.8, r: 2.1 },
];
