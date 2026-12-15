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

export const CAVERN_RETURN_PORTAL_COORDS = { x: 0, z: 26.2 } as const;
export const CAVERN_SPAWN_POINT = { x: 0, z: 17.5, yaw: 0 } as const;

export const CAVERN_PORTAL_TRIGGER_RADIUS = 2.4;
export const CAVERN_PORTAL_PROMPT_RADIUS = 4.4;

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

  // 1. Southern Return Portal landing terrace
  const southDist = Math.hypot(x - CAVERN_RETURN_PORTAL_COORDS.x, z - 23.0);
  if (southDist < 9.5) {
    const blend = 1 - smoothstep(4.5, 9.5, southDist);
    h = h * (1 - blend) + 0.5 * blend;
  }

  // 2. Central bioluminescent underground crystal pool (strictly below CAVERN_WATER_Y out past rim)
  const poolDist = Math.hypot(x - CAVERN_POOL_CENTER.x, z - CAVERN_POOL_CENTER.z);
  if (poolDist < 13.4) {
    const poolBlend = 1 - smoothstep(8.9, 13.4, poolDist);
    h = h * (1 - poolBlend) + -0.62 * poolBlend;
  }

  // 3. Raised Northern Secret Vault dais + gradual ramp from z = -9 to z = -18
  const northDist = Math.hypot(x, z + 23.5);
  if (northDist < 11.5) {
    const northBlend = 1 - smoothstep(5.4, 11.5, northDist);
    h = h * (1 - northBlend) + 1.55 * northBlend;
  } else if (Math.abs(x) < 5.5 && z <= -9.5 && z >= -19.5) {
    const lat = 1 - smoothstep(2.6, 5.5, Math.abs(x));
    const ramp = smoothstep(-9.5, -18.5, z);
    h = h * (1 - lat * 0.7) + (0.45 + ramp * 1.1) * (lat * 0.7);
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
  // Flanking glowing crystal stalagmite pillars framing the grand subterranean hall
  { x: -11.5, z: 14.0, r: 1.5 },
  { x: 11.5, z: 14.0, r: 1.5 },
  { x: -15.5, z: 3.0, r: 1.75 },
  { x: 15.5, z: 3.0, r: 1.75 },
  { x: -11.0, z: -16.5, r: 1.65 },
  { x: 11.0, z: -16.5, r: 1.65 },
  // Hidden NE crystal screen boulders camouflaging the Glow Gecko alcove
  { x: 17.5, z: -10.5, r: 1.4 },
  { x: 23.2, z: -4.2, r: 1.45 },
];
