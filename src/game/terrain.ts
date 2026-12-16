import { fbm2D } from './rng';
import type { ZoneId } from './types';

export const PLAYABLE_RADIUS = 158;
export const WORLD_RADIUS = 242;
export const SAFE_HAVEN_RADIUS = 10.5;
export const WATER_LEVEL = -0.38;

// Distant dark northeast frontier clearing for the spooky Bandit Hideout & Jail (~141m from Campfire)
export const BANDIT_JAIL_COORDS = { x: 102, z: -98 };
export const BANDIT_HIDEOUT_RADIUS = 13.5;
export const BANDIT_HIDEOUT_PALISADE_RADIUS = 8.4;

// Expanded southern Moonlit Shrine highland dais
export const MOONLIT_SHRINE_COORDS = { x: 0, z: 126 };

// New outer landmark #1: Sparkling Rainbow Waterfall Cove at the upper-west headwaters of Crystal Creek
export const RAINBOW_WATERFALL_COVE_COORDS = { x: -84, z: 42 };
export const RAINBOW_WATERFALL_CLIFF_COORDS = { x: -98, z: 49.5 };

// New outer landmark #2: Towering Giant Mushroom Grove crowning the western ridge
export const GIANT_MUSHROOM_GROVE_COORDS = { x: -108, z: -34 };

// New outer landmark #3: Frostglen Hollow — Crisp Winter Snowfields filling the North-West expanse!
export const FROSTGLEN_COORDS = { x: -58, z: -96 };
export const FROSTGLEN_RADIUS = 38;
export const FROSTGLEN_KIOSK_COORDS = { x: -52, z: -90 };
export const FROSTGLEN_POND_COORDS = { x: -69, z: -102 };
export const FROSTGLEN_POND_RADIUS = 7.6;
export const FROSTGLEN_POND_ICE_Y = 1.46;
export const FROSTGLEN_POLAR_BEAR_COORDS = { x: -64.5, z: -90.5 };
export const FROSTGLEN_BERRY_SPOTS: readonly { id: string; x: number; z: number }[] = [
  { id: 'frostberry-1', x: -45, z: -105 },
  { id: 'frostberry-2', x: -75, z: -84 },
  { id: 'frostberry-3', x: -56, z: -115 },
] as const;

// New outer landmark #4: Sunspire Dunes & Oasis — Sunlit Golden Desert Biome in the Far-East expanse!
export const SUNSPIRE_COORDS = { x: 112, z: 4 };
export const SUNSPIRE_RADIUS = 34;
export const SUNSPIRE_BAZAAR_COORDS = { x: 103, z: 0 };
export const SUNSPIRE_OASIS_COORDS = { x: 119, z: 12 };
export const SUNSPIRE_OASIS_RADIUS = 6.8;
export const SUNSPIRE_OASIS_WATER_Y = 1.28;
export const SUNSPIRE_SNAKE_COORDS = { x: 115, z: -9.5 };
export const SUNSPIRE_DATE_SPOTS: readonly { id: string; x: number; z: number }[] = [
  { id: 'sunfire-date-1', x: 105, z: 16 },
  { id: 'sunfire-date-2', x: 127, z: -2 },
  { id: 'sunfire-date-3', x: 107, z: -18 },
] as const;

export const CREEK_ARC_MIN = 0.46;
export const CREEK_ARC_MAX = 2.68;

/**
 * Centerline radius of the meandering Crystal Creek channel at polar angle a (radians).
 */
export function creekCenterRadius(angle: number): number {
  return 82 + Math.sin((angle - Math.PI * 0.5) * 4.2) * 6.2;
}

/**
 * Exact shared world-space geometry for the arched timber-and-stone Crystal Creek Footbridge.
 * Both the Three.js bridge rig and entity walkable-surface math read from this single source of truth
 * so Player, QQs, and Bandit walk cleanly on top of the planks without ever clipping underneath.
 */
const _bridgeRadius = creekCenterRadius(Math.PI * 0.5);
const _bridgeAngle = Math.PI * 0.5 + Math.sin(_bridgeRadius * 0.055) * 0.16;
const _bridgeX = Math.cos(_bridgeAngle) * _bridgeRadius;
const _bridgeZ = Math.sin(_bridgeAngle) * _bridgeRadius;
const _bridgeYaw = Math.atan2(_bridgeX, _bridgeZ);

export const CREEK_BRIDGE = {
  x: _bridgeX,
  z: _bridgeZ,
  yaw: _bridgeYaw,
  sinYaw: Math.sin(_bridgeYaw),
  cosYaw: Math.cos(_bridgeYaw),
  /** Half-span from center to each stone abutment on dry ground (total span 18.4m). */
  halfLength: 9.2,
  /** Half-width of walkable wooden deck inside the side railings (total width 5.1m). */
  halfWidth: 2.55,
  /** Elevation of bridge deck at the north & south stone abutments (flush with dry creek banks). */
  baseDeckY: WATER_LEVEL + 0.68,
  /** Graceful upward arch rise at mid-span so shimmering creek water flows cleanly underneath. */
  archRise: 0.58,
  /** Plank slab thickness used by the 3D mesh so top faces align exactly with bridgeDeckHeightAt. */
  plankThickness: 0.24,
} as const;

/**
 * Transforms world (x, z) coordinates into local Crystal Creek Footbridge coordinates
 * where localZ runs along the span (negative = north/Sanctuary, positive = south/Shrine)
 * and localX runs across the deck width.
 */
export function worldToBridgeLocal(x: number, z: number): { localX: number; localZ: number } {
  const dx = x - CREEK_BRIDGE.x;
  const dz = z - CREEK_BRIDGE.z;
  return {
    localX: dx * CREEK_BRIDGE.cosYaw - dz * CREEK_BRIDGE.sinYaw,
    localZ: dx * CREEK_BRIDGE.sinYaw + dz * CREEK_BRIDGE.cosYaw,
  };
}

/**
 * Transforms local Crystal Creek Footbridge (localX, localZ) coordinates back to world (x, z).
 */
export function bridgeLocalToWorld(localX: number, localZ: number): { x: number; z: number } {
  return {
    x: CREEK_BRIDGE.x + localX * CREEK_BRIDGE.cosYaw + localZ * CREEK_BRIDGE.sinYaw,
    z: CREEK_BRIDGE.z - localX * CREEK_BRIDGE.sinYaw + localZ * CREEK_BRIDGE.cosYaw,
  };
}

/**
 * Computes the exact top-surface Y elevation of the arched bridge deck at a given localZ.
 */
export function bridgeDeckProfileY(localZ: number): number {
  const t = Math.min(1, Math.abs(localZ) / CREEK_BRIDGE.halfLength);
  const arch = Math.pow(Math.cos(t * Math.PI * 0.5), 1.35) * CREEK_BRIDGE.archRise;
  return CREEK_BRIDGE.baseDeckY + arch;
}

/**
 * Returns the exact walkable top-surface elevation of the Crystal Creek Footbridge at world (x, z),
 * or null if (x, z) is outside the bridge footprint.
 */
export function bridgeDeckHeightAt(x: number, z: number): number | null {
  const { localX, localZ } = worldToBridgeLocal(x, z);
  const absX = Math.abs(localX);
  const absZ = Math.abs(localZ);
  if (absX > CREEK_BRIDGE.halfWidth + 0.2 || absZ > CREEK_BRIDGE.halfLength + 0.75) {
    return null;
  }

  // Smooth stone abutment ramp taper over the last 0.75m beyond the wooden span
  if (absZ > CREEK_BRIDGE.halfLength) {
    const rampT = (absZ - CREEK_BRIDGE.halfLength) / 0.75;
    return CREEK_BRIDGE.baseDeckY - rampT * 0.1;
  }

  return bridgeDeckProfileY(localZ);
}

/**
 * True when (x, z) lies on the Crystal Creek Footbridge deck.
 */
export function isOnCreekBridge(x: number, z: number): boolean {
  return bridgeDeckHeightAt(x, z) !== null;
}

/**
 * Constrains an actor walking on top of the bridge so they stay cleanly inside the timber railings
 * and never slide sideways off the planks into the creek. Jumping high over the rail still works.
 */
export function constrainToBridgeRails(
  x: number,
  z: number,
  currentY: number,
  entityRadius = 0.45,
): { x: number; z: number; onBridge: boolean } {
  const { localX, localZ } = worldToBridgeLocal(x, z);
  const absZ = Math.abs(localZ);
  if (absZ > CREEK_BRIDGE.halfLength - 0.25) {
    return { x, z, onBridge: false };
  }

  const deckY = bridgeDeckProfileY(localZ);
  const maxAllowedX = Math.max(0.4, CREEK_BRIDGE.halfWidth - entityRadius - 0.14);

  // Only constrain entities currently on/near deck height (not swimming deep underneath or jumping over rail)
  if (
    Math.abs(localX) <= CREEK_BRIDGE.halfWidth + entityRadius + 0.35 &&
    currentY >= deckY - 0.55 &&
    currentY <= deckY + 1.05
  ) {
    if (Math.abs(localX) > maxAllowedX) {
      const clampedX = Math.sign(localX) * maxAllowedX;
      const world = bridgeLocalToWorld(clampedX, localZ);
      return { x: world.x, z: world.z, onBridge: true };
    }
    return { x, z, onBridge: true };
  }

  return { x, z, onBridge: false };
}

/**
 * Smoothstep utility clamped to [0, 1].
 */
function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Smooth organic snow coverage factor [0..1] for Frostglen Snowfields in the North-West quadrant.
 * Returns 1 inside the snowy winter heart and feathers smoothly to 0 along its scalloped rim.
 */
export function frostglenSnowWeightAt(x: number, z: number): number {
  const dx = x - FROSTGLEN_COORDS.x;
  const dz = z - FROSTGLEN_COORDS.z;
  const dist = Math.hypot(dx, dz);
  if (dist >= FROSTGLEN_RADIUS + 8) return 0;
  const angle = Math.atan2(dz, dx);
  const scalloped = Math.sin(angle * 5 + 0.4) * 2.4 + Math.cos(angle * 3 - 0.7) * 1.8;
  return 1 - smoothstep(FROSTGLEN_RADIUS - 13, FROSTGLEN_RADIUS + 3, dist + scalloped);
}

/**
 * Smooth organic desert sand coverage factor [0..1] for Sunspire Dunes & Oasis in the East expanse.
 * Returns 1 across the golden dunes & oasis heart and feathers smoothly to 0 along its wind-carved edge.
 */
export function sunspireSandWeightAt(x: number, z: number): number {
  const dx = x - SUNSPIRE_COORDS.x;
  const dz = z - SUNSPIRE_COORDS.z;
  const dist = Math.hypot(dx, dz);
  if (dist >= SUNSPIRE_RADIUS + 8) return 0;
  const angle = Math.atan2(dz, dx);
  const scalloped = Math.sin(angle * 4 - 0.6) * 2.3 + Math.cos(angle * 3 + 0.9) * 1.6;
  return 1 - smoothstep(SUNSPIRE_RADIUS - 12, SUNSPIRE_RADIUS + 3, dist + scalloped);
}

/**
 * Smooth organic packed-dirt & soot clearing weight [0..1] for the Bandit Hideout compound
 * in the NE frontier, including a subtle worn entrance trail extending south out of the archway.
 */
export function banditHideoutDirtWeightAt(x: number, z: number): number {
  const dx = x - BANDIT_JAIL_COORDS.x;
  const dz = z - BANDIT_JAIL_COORDS.z;
  const dist = Math.hypot(dx, dz);
  if (dist >= BANDIT_HIDEOUT_RADIUS + 8) return 0;
  const angle = Math.atan2(dz, dx);
  const scalloped = Math.sin(angle * 5 - 0.5) * 1.35 + Math.cos(angle * 3 + 0.8) * 1.05;
  let w = 1 - smoothstep(BANDIT_HIDEOUT_RADIUS - 3.6, BANDIT_HIDEOUT_RADIUS + 2.4, dist + scalloped);
  // Subtle trodden approach trail stub leading south (+Z) through the front spiked gateway arch
  if (dz > 5.0 && dz < 19.5) {
    const trailW =
      (1 - smoothstep(2.1, 4.4, Math.abs(dx))) *
      (1 - smoothstep(13.0, 19.5, dz));
    if (trailW > w) w = trailW;
  }
  return w;
}

/**
 * Classifies world coordinates into one of QQ Land's 6 interconnected biomes.
 * Central Sanctuary Meadow surrounds the Campfire Safe Haven (r <= 24m).
 * Outside the sanctuary, sweeping radial regions form Whispering Mushroom Grove (W),
 * Frostglen Snowfields (NW winter clearing), Sunspire Dunes & Oasis (E golden desert),
 * Sunken Ruin Steps (NE/E), and Crystal Creek (South).
 */
export function getZoneAt(x: number, z: number): ZoneId {
  const r = Math.hypot(x, z);
  if (r <= 24) return 'sanctuary_meadow';

  if (frostglenSnowWeightAt(x, z) >= 0.52) {
    return 'frostglen_hollow';
  }

  if (sunspireSandWeightAt(x, z) >= 0.52) {
    return 'sunspire_dunes';
  }

  const angle = Math.atan2(z, x); // -PI to PI
  // South sector: z > 0, angle between 0.35 and 2.79
  if (angle >= 0.35 && angle <= 2.79) {
    return 'crystal_creek';
  }
  // West/North-West sector: x < 0
  if (x < 0) {
    return 'mushroom_grove';
  }
  // East/North-East sector
  return 'sunken_ruins';
}

/**
 * Returns distance to the closest paved sanctuary trail connecting center to the 3 outer zones.
 */
export function distanceToTrail(x: number, z: number): number {
  const r = Math.hypot(x, z);
  if (r < 10.5) return 0; // Central campfire plaza

  const trailAngles = [-2.25, -0.75, Math.PI * 0.5];
  let best = 999;
  for (const baseA of trailAngles) {
    const curveOffset = Math.sin(r * 0.055) * 0.16;
    const targetA = baseA + curveOffset;
    const tx = Math.cos(targetA) * r;
    const tz = Math.sin(targetA) * r;
    const d = Math.hypot(x - tx, z - tz);
    if (d < best) best = d;
  }
  return best;
}

/**
 * Computes continuous, walkable procedural terrain elevation at (x, z).
 * Guarantees:
 * - Flat Sanctuary Campfire Safe Haven around (0, 0) & spawn point (0, 8.8)
 * - Sweeping rolling hills across the enlarged 230m-wide valley
 * - Stepped limestone ruins in the northeast & mossy glades in the northwest
 * - Bank-enclosed Crystal Creek basin in the south so water flows cleanly beneath the timber bridge
 * - Smooth bank ramps meeting both ends of the Crystal Creek Footbridge
 * - Level dark clearing around the distant Spooky Bandit Jail
 * - Natural rising canyon/mountain rim outside PLAYABLE_RADIUS
 */
export function groundHeightAt(x: number, z: number, seedNum: number): number {
  const r = Math.hypot(x, z);
  const angle = Math.atan2(z, x);

  // Smooth fade-out of terrain hills inside central Sanctuary Campfire Clearing (r < 16m)
  const smoothPlaza = smoothstep(11.5, 24.5, r);

  // Broad undulating valley hills
  const n1 = fbm2D((x + 210) * 0.019, (z + 210) * 0.019, seedNum, 3) - 0.5;
  const n2 = fbm2D((x - 110) * 0.046, (z + 65) * 0.046, seedNum + 31, 2) - 0.5;
  let h = (n1 * 4.8 + n2 * 1.1) * smoothPlaza;

  const zone = getZoneAt(x, z);
  if (zone === 'sunken_ruins' && r > 24) {
    const ruinFactor = Math.min(1, (r - 24) / 72);
    const terrace = Math.floor(ruinFactor * 4.2) * 0.62 + ((ruinFactor * 4.2) % 1) * 0.18;
    h += terrace * 0.92;
  } else if (zone === 'mushroom_grove' && r > 24) {
    h += Math.sin(x * 0.075 + seedNum * 0.01) * Math.cos(z * 0.075) * 0.85 * smoothPlaza;
  }

  // Keep non-creek valley floor safely above water level so water can never poke out or float
  if (r > 18 && r < PLAYABLE_RADIUS - 2) {
    const minDryLand = WATER_LEVEL + 0.52;
    if (h < minDryLand) {
      h = minDryLand + (h - minDryLand) * 0.18;
    }
  }

  // Bank-enclosed meandering Crystal Creek basin in the South sector
  const inCreekSector = angle >= CREEK_ARC_MIN - 0.18 && angle <= CREEK_ARC_MAX + 0.18 && r > 46 && r < 118;
  let creekMask = 0;
  if (inCreekSector) {
    const startFade = smoothstep(CREEK_ARC_MIN - 0.14, CREEK_ARC_MIN + 0.14, angle);
    const endFade = 1 - smoothstep(CREEK_ARC_MAX - 0.14, CREEK_ARC_MAX + 0.14, angle);
    const arcEnvelope = startFade * endFade;

    const creekR = creekCenterRadius(angle);
    const creekDist = Math.abs(r - creekR);

    if (creekDist < 12.5 && arcEnvelope > 0.001) {
      // Smoothly lift outer banks above WATER_LEVEL + 0.65 and carve riverbed down to WATER_LEVEL - 0.92
      const bankFloor = Math.max(h, WATER_LEVEL + 0.65);
      const carveFactor = (1 - smoothstep(4.4, 9.6, creekDist)) * arcEnvelope;
      const bedTarget = WATER_LEVEL - 0.92;
      h = bankFloor * (1 - carveFactor) + bedTarget * carveFactor;
      creekMask = carveFactor;
    }
  }

  // Sparkling Rainbow Waterfall Cove cliff backdrop + carved plunge basin at upper Crystal Creek
  const cliffDist = Math.hypot(
    x - RAINBOW_WATERFALL_CLIFF_COORDS.x,
    z - RAINBOW_WATERFALL_CLIFF_COORDS.z,
  );
  if (cliffDist < 14.5) {
    const cliffRise = 1 - smoothstep(3.0, 14.5, cliffDist);
    h += cliffRise * cliffRise * 7.6;
  }
  const covePoolDist = Math.hypot(
    x - RAINBOW_WATERFALL_COVE_COORDS.x,
    z - RAINBOW_WATERFALL_COVE_COORDS.z,
  );
  if (covePoolDist < 14.0) {
    const coveCarve = 1 - smoothstep(4.8, 11.4, covePoolDist);
    const bankFloor = Math.max(h, WATER_LEVEL + 0.68);
    const poolTarget = WATER_LEVEL - 0.96;
    h = bankFloor * (1 - coveCarve) + poolTarget * coveCarve;
    creekMask = Math.max(creekMask, coveCarve);
  }
  // Carve a recessed grotto alcove directly behind the waterfall curtain & beneath the secret Prism
  // Grotto portal (localZ = -8.2) so grassy cliff terrain never clips across the portal entrance,
  // even across coarser 80-segment iPad terrain triangles.
  if (covePoolDist < 18.0) {
    const toCoveX = RAINBOW_WATERFALL_COVE_COORDS.x - RAINBOW_WATERFALL_CLIFF_COORDS.x;
    const toCoveZ = RAINBOW_WATERFALL_COVE_COORDS.z - RAINBOW_WATERFALL_CLIFF_COORDS.z;
    const span = Math.hypot(toCoveX, toCoveZ) || 1;
    const fwdX = toCoveX / span;
    const fwdZ = toCoveZ / span;
    const ox = x - RAINBOW_WATERFALL_COVE_COORDS.x;
    const oz = z - RAINBOW_WATERFALL_COVE_COORDS.z;
    // Matches coveGroup rotation.y = atan2(fwdX, fwdZ): local +Z = (fwdX, fwdZ), local +X = (fwdZ, -fwdX)
    const localZ = ox * fwdX + oz * fwdZ;
    const localX = Math.abs(ox * fwdZ - oz * fwdX);
    if (localX < 10.8 && localZ > -15.8 && localZ < 1.0) {
      const xMask = 1 - smoothstep(5.6, 10.8, localX);
      const zBackMask = smoothstep(-15.8, -12.0, localZ);
      const zFrontMask = smoothstep(1.0, -3.2, localZ);
      const alcoveCarve = xMask * zBackMask * zFrontMask;
      const alcoveTarget = WATER_LEVEL - 0.68;
      if (alcoveCarve > 0 && h > alcoveTarget) {
        h = h * (1 - alcoveCarve) + alcoveTarget * alcoveCarve;
        creekMask = Math.max(creekMask, alcoveCarve);
      }
    }
  }

  // Giant Mushroom Grove elevated western ridge terrace
  const groveRidgeDist = Math.hypot(
    x - GIANT_MUSHROOM_GROVE_COORDS.x,
    z - GIANT_MUSHROOM_GROVE_COORDS.z,
  );
  if (groveRidgeDist < 26) {
    const ridgeLift = Math.cos((groveRidgeDist / 26) * Math.PI * 0.5);
    h += ridgeLift * ridgeLift * 2.15;
  }

  // Frostglen Snowfields gentle alpine snowdrifts, flat Penguin Ice Cream Kiosk terrace, & frozen skating pond
  const snowW = frostglenSnowWeightAt(x, z);
  if (snowW > 0.001) {
    const driftWave =
      (Math.sin(x * 0.095 + seedNum * 0.013) * Math.cos(z * 0.088) * 0.55 + 1.15) * snowW;
    h += driftWave;

    const pondDist = Math.hypot(x - FROSTGLEN_POND_COORDS.x, z - FROSTGLEN_POND_COORDS.z);
    if (pondDist < 14.8) {
      const pondBlend = 1 - smoothstep(9.2, 14.8, pondDist);
      const pondFloorY = 1.04;
      h = h * (1 - pondBlend) + pondFloorY * pondBlend;
    }

    const kioskDist = Math.hypot(x - FROSTGLEN_KIOSK_COORDS.x, z - FROSTGLEN_KIOSK_COORDS.z);
    if (kioskDist < 11.0) {
      const kioskBlend = 1 - smoothstep(5.4, 11.0, kioskDist);
      const kioskPadY = 2.05;
      h = h * (1 - kioskBlend) + kioskPadY * kioskBlend;
    }
  }

  // Sunspire Dunes & Oasis sweeping golden sand dunes, level Scorpion Bazaar terrace, & palm oasis pool
  const sandW = sunspireSandWeightAt(x, z);
  if (sandW > 0.001) {
    const duneWave =
      (Math.sin(x * 0.105 + z * 0.065 + seedNum * 0.017) * 0.78 +
        Math.cos(x * 0.06 - z * 0.095) * 0.45 +
        1.15) *
      sandW;
    h += duneWave;

    const oasisDist = Math.hypot(x - SUNSPIRE_OASIS_COORDS.x, z - SUNSPIRE_OASIS_COORDS.z);
    if (oasisDist < 14.8) {
      // Keep the entire terrain pad strictly below SUNSPIRE_OASIS_WATER_Y (1.28) out past the
      // oasis rim (r <= 8.4) so coarse terrain triangles NEVER clip on top of the smooth 48-seg water circle.
      // A dedicated 48-seg sculpted sand shore collar in sunspireDunesBiome.ts seals the 360° rim cleanly!
      const oasisBlend = 1 - smoothstep(8.4, 14.8, oasisDist);
      const oasisFloorY = 1.0;
      h = h * (1 - oasisBlend) + oasisFloorY * oasisBlend;
    }

    const bazaarDist = Math.hypot(x - SUNSPIRE_BAZAAR_COORDS.x, z - SUNSPIRE_BAZAAR_COORDS.z);
    if (bazaarDist < 11.5) {
      const bazaarBlend = 1 - smoothstep(5.6, 11.5, bazaarDist);
      const bazaarPadY = 2.08;
      h = h * (1 - bazaarBlend) + bazaarPadY * bazaarBlend;
    }

    const snakeDist = Math.hypot(x - SUNSPIRE_SNAKE_COORDS.x, z - SUNSPIRE_SNAKE_COORDS.z);
    if (snakeDist < 8.0) {
      const snakeBlend = 1 - smoothstep(3.8, 8.0, snakeDist);
      const snakePadY = 2.28;
      h = h * (1 - snakeBlend) + snakePadY * snakeBlend;
    }
  }

  // Moonlit Shrine natural highland dais at (0, 126)
  if (zone === 'crystal_creek' && r > 106 && r < 146 && Math.abs(x) < 28) {
    const shrineDist = Math.hypot(x - MOONLIT_SHRINE_COORDS.x, z - MOONLIT_SHRINE_COORDS.z);
    if (shrineDist < 19) {
      const lift = Math.cos((shrineDist / 19) * Math.PI * 0.5);
      h += lift * lift * 2.55;
    }
  }

  // Smooth dry-land trails so walking paths stay crisp (leave creek bed carved cleanly beneath the bridge!)
  const trailD = distanceToTrail(x, z);
  if (trailD < 4.2 && r > 10.5 && r < PLAYABLE_RADIUS - 4 && creekMask <= 0.15) {
    const trailBlend = 1 - trailD / 4.2;
    const targetH = Math.max(0.24, h * 0.55);
    h = h * (1 - trailBlend * 0.6) + targetH * (trailBlend * 0.6);
  }

  // Grounded stone approach pads at the north & south ends of the Crystal Creek Footbridge
  // so actors walk effortlessly onto the arched deck without any lip or dip
  const bridgeLocal = worldToBridgeLocal(x, z);
  const absBX = Math.abs(bridgeLocal.localX);
  const absBZ = Math.abs(bridgeLocal.localZ);
  if (absBX < CREEK_BRIDGE.halfWidth + 2.6 && absBZ >= CREEK_BRIDGE.halfLength - 1.2 && absBZ <= CREEK_BRIDGE.halfLength + 4.8) {
    const latBlend = 1 - smoothstep(CREEK_BRIDGE.halfWidth + 0.2, CREEK_BRIDGE.halfWidth + 2.6, absBX);
    const endDist = Math.abs(absBZ - (CREEK_BRIDGE.halfLength + 0.2));
    const longBlend =
      absBZ < CREEK_BRIDGE.halfLength
        ? 1 - smoothstep(0, 1.2, CREEK_BRIDGE.halfLength - absBZ)
        : 1 - smoothstep(0.6, 4.6, endDist);
    const approachBlend = latBlend * longBlend;
    const targetApproachY = CREEK_BRIDGE.baseDeckY - 0.03;
    h = h * (1 - approachBlend) + targetApproachY * approachBlend;
  }

  // Level eerie clearing pad around the Bandit Hideout & Jail so palisade, watchtower & dungeon slab sit flush
  const jailDist = Math.hypot(x - BANDIT_JAIL_COORDS.x, z - BANDIT_JAIL_COORDS.z);
  if (jailDist < 17.5) {
    const jailBlend = 1 - smoothstep(9.8, 17.5, jailDist);
    const jailBaseH = 1.85;
    h = h * (1 - jailBlend) + jailBaseH * jailBlend;
  }

  // Natural perimeter cliff/ridge ring outside PLAYABLE_RADIUS
  if (r > PLAYABLE_RADIUS - 6) {
    const edgeT = Math.min(1, (r - (PLAYABLE_RADIUS - 6)) / 46);
    const cliffNoise = fbm2D(x * 0.032, z * 0.032, seedNum + 99, 2);
    h += edgeT * edgeT * (19.5 + cliffNoise * 13.5);
  }

  return h;
}

/**
 * Returns the true walkable elevation at (x, z) including the arched Crystal Creek Footbridge deck.
 * Used by Player, QQs, Bandit QQ, Dropped Items, and Camera Grounding so nothing ever clips underneath the bridge.
 */
export function walkableHeightAt(x: number, z: number, seedNum: number): number {
  const terrainY = groundHeightAt(x, z, seedNum);
  const bridgeY = bridgeDeckHeightAt(x, z);
  let y = bridgeY !== null ? Math.max(terrainY, bridgeY) : terrainY;
  // Walk crisply atop Frostglen's frozen skating pond ice sheet without sinking into the carved ice-bowl floor
  const pondDist = Math.hypot(x - FROSTGLEN_POND_COORDS.x, z - FROSTGLEN_POND_COORDS.z);
  if (pondDist <= FROSTGLEN_POND_RADIUS + 0.35) {
    y = Math.max(y, FROSTGLEN_POND_ICE_Y);
  }
  return y;
}

/**
 * Computes the unit surface normal of the procedural terrain at (x, z) via finite differences.
 * Used to align stepping stones and ground-hugging props flush against sloped hills.
 */
export function terrainNormalAt(
  x: number,
  z: number,
  seedNum: number,
): { x: number; y: number; z: number } {
  const eps = 0.55;
  const hL = groundHeightAt(x - eps, z, seedNum);
  const hR = groundHeightAt(x + eps, z, seedNum);
  const hD = groundHeightAt(x, z - eps, seedNum);
  const hU = groundHeightAt(x, z + eps, seedNum);
  const nx = hL - hR;
  const ny = 2 * eps;
  const nz = hD - hU;
  const len = Math.hypot(nx, ny, nz) || 1;
  return { x: nx / len, y: ny / len, z: nz / len };
}

export function isInsidePlayableBounds(x: number, z: number): boolean {
  return Math.hypot(x, z) <= PLAYABLE_RADIUS - 1.5;
}

export function isInsideSafeHaven(x: number, z: number): boolean {
  return Math.hypot(x, z) <= SAFE_HAVEN_RADIUS;
}

export function getSpawnPoint(seedNum: number): { x: number; y: number; z: number; yaw: number } {
  // Spawn south of the central Sanctuary Campfire Safe Haven looking straight north (-Z)
  // directly toward the glowing Campfire hearth & towering Lantern Arch!
  const x = 0;
  const z = 8.8;
  const y = groundHeightAt(x, z, seedNum);
  return { x, y, z, yaw: 0 };
}

/** World anchor at the Rainbow Waterfall Cove cascade splashdown for 3D spatial water audio. */
export const WATERFALL_AUDIO_COORDS = { x: -91.5, y: 2.2, z: 46.0 } as const;

/**
 * True when world (x, z) lies inside the glossy Frostglen frozen ice-skating pond
 * (just inside the soft snowdrift rim collar so stepping off onto snow regains instant traction).
 */
export function isOnFrozenSkatingPond(x: number, z: number): boolean {
  const dx = x - FROSTGLEN_POND_COORDS.x;
  const dz = z - FROSTGLEN_POND_COORDS.z;
  const innerR = FROSTGLEN_POND_RADIUS - 0.15;
  return dx * dx + dz * dz <= innerR * innerR;
}

export interface IceSkatingStepInput {
  vx: number;
  vz: number;
  targetVx: number;
  targetVz: number;
  moving: boolean;
  maxGroundSpeed: number;
  dt: number;
}

export interface IceSkatingStepResult {
  vx: number;
  vz: number;
  /** Current horizontal slide speed (m/s). */
  speed: number;
  /** 0..1 intensity of hard edge-carving / braking against current slide momentum. */
  carveSlip: number;
  /** Signed banking lean (-1..1) into the skater's curve for body tilt animation. */
  bankLean: number;
}

/**
 * Low-friction ice-skating velocity integrator for the Frostglen frozen skating circle.
 * Gives breezy glide speed (+24%), long silky coasting momentum when releasing input,
 * and playful sweeping edge-carving when turning or reversing direction.
 */
export function stepIceSkatingVelocity(input: IceSkatingStepInput): IceSkatingStepResult {
  const { vx, vz, targetVx, targetVz, moving, maxGroundSpeed, dt } = input;
  const iceTopSpeed = maxGroundSpeed * 1.24;
  const prevSpeed = Math.hypot(vx, vz);

  let nextVx = vx;
  let nextVz = vz;
  let carveSlip = 0;
  let bankLean = 0;

  if (moving) {
    const desiredVx = targetVx * 1.24;
    const desiredVz = targetVz * 1.24;
    const desiredSpeed = Math.hypot(desiredVx, desiredVz);

    if (prevSpeed > 1.2 && desiredSpeed > 0.1) {
      const vnx = vx / prevSpeed;
      const vnz = vz / prevSpeed;
      const dnx = desiredVx / desiredSpeed;
      const dnz = desiredVz / desiredSpeed;
      const dot = Math.max(-1, Math.min(1, vnx * dnx + vnz * dnz));
      // Strong carve/brake spray when cutting across or opposing slide momentum
      carveSlip = Math.min(1, ((1 - dot) * 0.5) * Math.min(1, prevSpeed / 6.0));
      // Signed 2D cross product for graceful lateral skating lean into the curve
      const cross = vnx * dnz - vnz * dnx;
      bankLean = Math.max(-1, Math.min(1, cross * Math.min(1, prevSpeed / 5.0)));
    }

    // Slippery ice traction (~7x lower than dry ground's accel=16) so turns carve sweeping arcs
    const iceAccel = 2.35;
    const blend = 1 - Math.exp(-iceAccel * dt);
    nextVx = vx + (desiredVx - vx) * blend;
    nextVz = vz + (desiredVz - vz) * blend;
  } else {
    // Low-friction ice coasting: slides smoothly across the circle before gliding to a gentle stop
    const iceCoastDrag = 0.92;
    const decay = Math.exp(-iceCoastDrag * dt);
    nextVx = vx * decay;
    nextVz = vz * decay;
    if (Math.hypot(nextVx, nextVz) < 0.12) {
      nextVx = 0;
      nextVz = 0;
    }
  }

  let speed = Math.hypot(nextVx, nextVz);
  if (speed > iceTopSpeed && speed > 0.0001) {
    const clampScale = iceTopSpeed / speed;
    nextVx *= clampScale;
    nextVz *= clampScale;
    speed = iceTopSpeed;
  }

  return { vx: nextVx, vz: nextVz, speed, carveSlip, bankLean };
}

export interface WaterAudioProximity {
  creekX: number;
  creekY: number;
  creekZ: number;
  creekDist: number;
  creekIntensity: number;
  waterfallX: number;
  waterfallY: number;
  waterfallZ: number;
  waterfallDist: number;
  waterfallIntensity: number;
}

const CREEK_SEARCH_OFFSETS = [-0.12, -0.06, 0, 0.06, 0.12] as const;

/**
 * Computes the closest point along meandering Crystal Creek and smooth proximity intensities (0..1)
 * for both Crystal Creek and Rainbow Waterfall Cove so 3D spatial water audio follows the player
 * naturally along the entire shoreline and swells richly beneath the waterfall.
 */
export function sampleWaterAudioProximity(playerX: number, playerZ: number): WaterAudioProximity {
  const rawAngle = Math.atan2(playerZ, playerX);
  const baseAngle =
    rawAngle < 0
      ? playerX >= 0
        ? CREEK_ARC_MIN
        : CREEK_ARC_MAX
      : Math.max(CREEK_ARC_MIN, Math.min(CREEK_ARC_MAX, rawAngle));

  let bestX = 0;
  let bestZ = 82;
  let bestDistSq = Infinity;
  for (let i = 0; i < CREEK_SEARCH_OFFSETS.length; i++) {
    const a = Math.max(CREEK_ARC_MIN, Math.min(CREEK_ARC_MAX, baseAngle + CREEK_SEARCH_OFFSETS[i]));
    const r = creekCenterRadius(a);
    const cx = Math.cos(a) * r;
    const cz = Math.sin(a) * r;
    const dx = playerX - cx;
    const dz = playerZ - cz;
    const dSq = dx * dx + dz * dz;
    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      bestX = cx;
      bestZ = cz;
    }
  }

  const creekDist = Math.sqrt(bestDistSq);
  const creekIntensity = 1 - smoothstep(9, 48, creekDist);

  const waterfallDist = Math.hypot(
    playerX - WATERFALL_AUDIO_COORDS.x,
    playerZ - WATERFALL_AUDIO_COORDS.z,
  );
  const waterfallIntensity = 1 - smoothstep(12, 56, waterfallDist);

  return {
    creekX: bestX,
    creekY: WATER_LEVEL + 0.25,
    creekZ: bestZ,
    creekDist,
    creekIntensity,
    waterfallX: WATERFALL_AUDIO_COORDS.x,
    waterfallY: WATERFALL_AUDIO_COORDS.y,
    waterfallZ: WATERFALL_AUDIO_COORDS.z,
    waterfallDist,
    waterfallIntensity,
  };
}

export type WaterBodyKind = 'crystal_creek' | 'rainbow_waterfall' | 'desert_oasis';

export interface WaterContactInfo {
  inWater: boolean;
  body: WaterBodyKind | null;
  surfaceY: number;
}

/**
 * Pure water-body contact check across all 3 walkable bodies of water in QQ Land:
 * 1. Sunspire Dunes Desert Oasis pool (elevated turquoise spring)
 * 2. Rainbow Waterfall Cove plunge basin
 * 3. Crystal Creek meandering southern river (ignoring walkers high on the wooden footbridge)
 */
export function getWaterBodyAt(
  x: number,
  y: number,
  z: number,
  seedNum: number,
): WaterContactInfo {
  // 1. Sunspire Dunes Desert Oasis pool (inside the smooth 48-segment sandy shore collar at r <= 6.65)
  const oasisDist = Math.hypot(x - SUNSPIRE_OASIS_COORDS.x, z - SUNSPIRE_OASIS_COORDS.z);
  if (oasisDist <= SUNSPIRE_OASIS_RADIUS - 0.15 && y <= SUNSPIRE_OASIS_WATER_Y + 0.12) {
    return { inWater: true, body: 'desert_oasis', surfaceY: SUNSPIRE_OASIS_WATER_Y };
  }

  // Walking across the arched wooden footbridge stays dry above Crystal Creek
  if (isOnCreekBridge(x, z) && y >= WATER_LEVEL + 0.16) {
    return { inWater: false, body: null, surfaceY: WATER_LEVEL };
  }

  // 2. Rainbow Waterfall Cove plunge pool (strictly inside cove pool & submerged below visible WATER_LEVEL)
  const coveDist = Math.hypot(
    x - RAINBOW_WATERFALL_COVE_COORDS.x,
    z - RAINBOW_WATERFALL_COVE_COORDS.z,
  );
  if (
    coveDist <= 10.2 &&
    groundHeightAt(x, z, seedNum) < WATER_LEVEL - 0.02 &&
    y <= WATER_LEVEL + 0.14
  ) {
    return { inWater: true, body: 'rainbow_waterfall', surfaceY: WATER_LEVEL };
  }

  // 3. Crystal Creek river (strictly inside the sculpted southern CrystalCreek_WaterRibbon bounds & below WATER_LEVEL)
  const r = Math.hypot(x, z);
  const angle = Math.atan2(z, x);
  if (angle >= CREEK_ARC_MIN && angle <= CREEK_ARC_MAX && r > 46 && r < 118) {
    const u = (angle - CREEK_ARC_MIN) / (CREEK_ARC_MAX - CREEK_ARC_MIN);
    const endTaper = Math.min(1, Math.min(u / 0.1, (1 - u) / 0.1));
    const localHalfSpan = 6.2 + (10.6 - 6.2) * endTaper;
    if (
      Math.abs(r - creekCenterRadius(angle)) <= localHalfSpan &&
      groundHeightAt(x, z, seedNum) < WATER_LEVEL - 0.02 &&
      y <= WATER_LEVEL + 0.14
    ) {
      return { inWater: true, body: 'crystal_creek', surfaceY: WATER_LEVEL };
    }
  }

  return { inWater: false, body: null, surfaceY: WATER_LEVEL };
}
