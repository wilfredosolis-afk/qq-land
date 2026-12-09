import { SeededRNG } from './rng';
import { CREEK_ARC_MAX, CREEK_ARC_MIN, WATER_LEVEL, creekCenterRadius } from './terrain';

export interface CreekFishDef {
  id: number;
  /** Center polar angle along Crystal Creek (radians). */
  baseAngle: number;
  /** Half-span of the fish's patrol arc along the creek (radians). */
  patrolArc: number;
  /** Radial lane center offset from creek centerline (strictly inside [-3.0, +3.0]). */
  baseLaneOffset: number;
  /** Gentle side-to-side weave amplitude across the channel (meters). */
  weaveAmp: number;
  /** Swim speed factor along patrol arc (rad/sec equivalent). */
  speed: number;
  /** Phase offset so fish in the same school weave organically. */
  phase: number;
  /** Depth beneath WATER_LEVEL (meters, strictly inside [0.13, 0.34]). */
  depthBelowSurface: number;
  /** Uniform 3D size scale (varied small sizes 0.44..0.96). */
  scale: number;
  /** Vibrant RGB hex color for per-instance tinting. */
  colorHex: number;
}

export interface CreekFishPose {
  x: number;
  y: number;
  z: number;
  yaw: number;
  bankRoll: number;
}

/**
 * Vibrant storybook river fish palette chosen to stay crisp and readable
 * beneath translucent turquoise Crystal Creek water.
 */
export const CREEK_FISH_PALETTE: readonly number[] = [
  0xff4e00, // Vivid Tangerine Koi
  0xffcc00, // Bright Sunlit Goldfish
  0xff2e74, // Vibrant Coral Rose
  0x00c2ff, // Electric Sapphire Darter
  0xff2424, // Scarlet Vermilion Carp
  0x18e88a, // Luminous Emerald Loach
  0xb95cff, // Bright Orchid Pearl
  0xff8c1a, // Rich Apricot Koi
];

// Safe angular bounds well inside the carved creek channel (never clips dry banks or cove rim)
const SAFE_ARC_MIN = CREEK_ARC_MIN + 0.1;
const SAFE_ARC_MAX = CREEK_ARC_MAX - 0.14;
const MAX_SAFE_LANE_OFFSET = 3.2;

/**
 * Deterministically generates small colorful river fish of varied sizes grouped
 * into natural shoals along Crystal Creek, including a welcoming cluster near the
 * southern footbridge and riverside cottages.
 */
export function generateCreekFishSchool(seedNum: number, count: number): CreekFishDef[] {
  const rng = new SeededRNG(seedNum + 4321);
  const safeCount = Math.max(0, Math.floor(count));
  const fish: CreekFishDef[] = [];

  // Anchor a few cozy shoal centers along the creek (especially right near the footbridge at PI/2!)
  const shoalCenters = [
    Math.PI * 0.5, // Right beneath & beside the Crystal Creek Footbridge
    Math.PI * 0.5 - 0.28, // East of bridge near Pufferfish Apothecary & Cat Conservatory
    Math.PI * 0.5 + 0.32, // West of bridge near Crocodile Workshop
    SAFE_ARC_MIN + 0.28, // Eastern creek bend
    SAFE_ARC_MAX - 0.38, // Western creek approach toward Rainbow Waterfall Cove
  ];

  for (let i = 0; i < safeCount; i++) {
    const shoalAngle = shoalCenters[i % shoalCenters.length];
    const spread = i < 6 ? 0.14 : 0.24;
    const rawAngle = shoalAngle + rng.range(-spread, spread);
    const patrolArc = rng.range(0.11, 0.22);
    const clampedBase = Math.max(
      SAFE_ARC_MIN + patrolArc,
      Math.min(SAFE_ARC_MAX - patrolArc, rawAngle),
    );

    const baseLaneOffset = rng.range(-2.15, 2.15);
    const weaveAmp = rng.range(0.45, 0.95);
    const speed = rng.range(0.22, 0.44) * (rng.next() < 0.5 ? 1 : -1);
    const phase = rng.range(0, Math.PI * 2);
    const depthBelowSurface = rng.range(0.11, 0.25);

    // Distinct small sizes: tiny minnows (~0.48), mid dartfish (~0.72), plump koi (~0.98)
    const sizeTier = i % 3;
    const scale =
      sizeTier === 0
        ? rng.range(0.46, 0.58)
        : sizeTier === 1
          ? rng.range(0.66, 0.8)
          : rng.range(0.86, 1.0);

    const colorHex = CREEK_FISH_PALETTE[(i + Math.floor(rng.next() * CREEK_FISH_PALETTE.length)) % CREEK_FISH_PALETTE.length];

    fish.push({
      id: i,
      baseAngle: clampedBase,
      patrolArc,
      baseLaneOffset,
      weaveAmp,
      speed,
      phase,
      depthBelowSurface,
      scale,
      colorHex,
    });
  }

  return fish;
}

function sampleFishXZ(def: CreekFishDef, timeSec: number): { x: number; z: number; angle: number } {
  const t = timeSec * def.speed + def.phase;
  const angle = Math.max(
    SAFE_ARC_MIN,
    Math.min(SAFE_ARC_MAX, def.baseAngle + Math.sin(t) * def.patrolArc),
  );
  const rawLane = def.baseLaneOffset + Math.sin(t * 2.15 + def.id * 1.1) * def.weaveAmp;
  const lane = Math.max(-MAX_SAFE_LANE_OFFSET, Math.min(MAX_SAFE_LANE_OFFSET, rawLane));
  const r = creekCenterRadius(angle) + lane;
  return {
    x: Math.cos(angle) * r,
    z: Math.sin(angle) * r,
    angle,
  };
}

/**
 * Evaluates a fish's smooth world-space position, nose-forward yaw (`+Z` forward),
 * and gentle turning bank roll at `timeSec` strictly inside the Crystal Creek channel.
 */
export function sampleCreekFishPose(def: CreekFishDef, timeSec: number): CreekFishPose {
  const cur = sampleFishXZ(def, timeSec);
  const next = sampleFishXZ(def, timeSec + 0.08);
  const dx = next.x - cur.x;
  const dz = next.z - cur.z;
  const yaw = Math.hypot(dx, dz) > 1e-5 ? Math.atan2(dx, dz) : 0;

  // Gentle vertical undulation strictly below WATER_LEVEL and well above the riverbed
  const bob = Math.sin(timeSec * 1.9 + def.phase * 1.7) * 0.032;
  const y = Math.min(WATER_LEVEL - 0.1, WATER_LEVEL - def.depthBelowSurface + bob);

  // Subtle natural roll into turns
  const prev = sampleFishXZ(def, timeSec - 0.08);
  const prevYaw = Math.atan2(cur.x - prev.x, cur.z - prev.z);
  let dYaw = yaw - prevYaw;
  while (dYaw > Math.PI) dYaw -= Math.PI * 2;
  while (dYaw < -Math.PI) dYaw += Math.PI * 2;
  const bankRoll = Math.max(-0.28, Math.min(0.28, -dYaw * 2.2));

  return { x: cur.x, y, z: cur.z, yaw, bankRoll };
}

function sampleSilverSalmonXZ(seedNum: number, timeSec: number): { x: number; z: number } {
  const phase = ((seedNum % 997) / 997) * Math.PI * 2;
  // Cruises gracefully through the prime central stretch of Crystal Creek past the footbridge & cottages!
  const centerAngle = Math.PI * 0.5;
  const patrolSpan = 0.42;
  const t = timeSec * 0.13 + phase;
  const angle = Math.max(
    SAFE_ARC_MIN + 0.05,
    Math.min(SAFE_ARC_MAX - 0.05, centerAngle + Math.sin(t) * patrolSpan),
  );
  const lane = Math.sin(t * 2.3 + 0.7) * 2.15;
  const r = creekCenterRadius(angle) + lane;
  return {
    x: Math.cos(angle) * r,
    z: Math.sin(angle) * r,
  };
}

/**
 * Deterministic hero path for the Silver King Salmon along Crystal Creek.
 * Stays cleanly submerged near the sparkling surface so players on the bank,
 * footbridge, or wading shallow water can easily spot and scoop it.
 */
export function sampleSilverSalmonPose(seedNum: number, timeSec: number): CreekFishPose {
  const cur = sampleSilverSalmonXZ(seedNum, timeSec);
  const next = sampleSilverSalmonXZ(seedNum, timeSec + 0.09);
  const prev = sampleSilverSalmonXZ(seedNum, timeSec - 0.09);

  const dx = next.x - cur.x;
  const dz = next.z - cur.z;
  const yaw = Math.hypot(dx, dz) > 1e-5 ? Math.atan2(dx, dz) : 0;
  const prevYaw = Math.atan2(cur.x - prev.x, cur.z - prev.z);
  let dYaw = yaw - prevYaw;
  while (dYaw > Math.PI) dYaw -= Math.PI * 2;
  while (dYaw < -Math.PI) dYaw += Math.PI * 2;
  const bankRoll = Math.max(-0.24, Math.min(0.24, -dYaw * 2.1));

  // Swims near the bright surface (0.14m below WATER_LEVEL) so its silver-blue back & rosy stripe shine clearly!
  const bob = Math.sin(timeSec * 2.2) * 0.028;
  const y = Math.min(WATER_LEVEL - 0.1, WATER_LEVEL - 0.145 + bob);

  return { x: cur.x, y, z: cur.z, yaw, bankRoll };
}

export interface ParadeTrailPoint {
  x: number;
  z: number;
}

/**
 * Samples a smooth follow position and forward vector along the Keeper's recorded
 * breadcrumb trail (index 0 = newest player position) at `followDistance` meters behind.
 */
export function sampleParadeLineTarget(
  trail: readonly ParadeTrailPoint[],
  followDistance: number,
  fallbackX: number,
  fallbackZ: number,
  fallbackYaw: number,
): { x: number; z: number; dx: number; dz: number } {
  if (trail.length === 0) {
    const sinY = Math.sin(fallbackYaw);
    const cosY = Math.cos(fallbackYaw);
    return {
      x: fallbackX - sinY * followDistance,
      z: fallbackZ - cosY * followDistance,
      dx: sinY,
      dz: cosY,
    };
  }
  if (trail.length === 1) {
    const sinY = Math.sin(fallbackYaw);
    const cosY = Math.cos(fallbackYaw);
    return {
      x: trail[0].x - sinY * followDistance,
      z: trail[0].z - cosY * followDistance,
      dx: sinY,
      dz: cosY,
    };
  }

  let walked = 0;
  for (let i = 0; i < trail.length - 1; i++) {
    const a = trail[i];
    const b = trail[i + 1];
    const segX = b.x - a.x;
    const segZ = b.z - a.z;
    const segLen = Math.hypot(segX, segZ);
    if (segLen < 1e-4) continue;
    if (walked + segLen >= followDistance) {
      const frac = (followDistance - walked) / segLen;
      return {
        x: a.x + segX * frac,
        z: a.z + segZ * frac,
        // Forward direction points from older point b toward newer point a!
        dx: -segX / segLen,
        dz: -segZ / segLen,
      };
    }
    walked += segLen;
  }

  // Trail shorter than followDistance: extrapolate gently behind the tail of the trail
  const last = trail[trail.length - 1];
  const prev = trail[trail.length - 2];
  const tailDx = last.x - prev.x;
  const tailDz = last.z - prev.z;
  const tailLen = Math.hypot(tailDx, tailDz);
  const rem = Math.max(0, followDistance - walked);
  if (tailLen > 1e-4) {
    const nx = tailDx / tailLen;
    const nz = tailDz / tailLen;
    return {
      x: last.x + nx * rem,
      z: last.z + nz * rem,
      dx: -nx,
      dz: -nz,
    };
  }
  const sinY = Math.sin(fallbackYaw);
  const cosY = Math.cos(fallbackYaw);
  return {
    x: last.x - sinY * rem,
    z: last.z - cosY * rem,
    dx: sinY,
    dz: cosY,
  };
}
