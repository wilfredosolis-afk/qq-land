import {
  GIANT_MUSHROOM_GROVE_COORDS,
  PLAYABLE_RADIUS,
  WATER_LEVEL,
  groundHeightAt,
  isInsidePlayableBounds,
  isOnCreekBridge,
} from './terrain';
import { SeededRNG } from './rng';
import type { QQCreature } from './types';

export type BouncyMushroomColor = 'pink' | 'cyan';

export interface BouncyMushroomDef {
  id: string;
  x: number;
  y: number;
  z: number;
  scale: number;
  capRadius: number;
  capTopY: number;
  /** Exact visual dome apex in world space (`y + 2.85 * scale`). */
  domeCrownY: number;
  color: BouncyMushroomColor;
  inGroveLandmark: boolean;
  /** 1..4 = spiral bounce stepping-stones; 5 = towering Red Panda summit perch. */
  courseStep?: 1 | 2 | 3 | 4 | 5;
  /** True on the tallest central Giant Mushroom Grove toadstool where QQ Red Panda perches. */
  isRedPandaSummit?: boolean;
}

export const MUSHROOM_BOUNCE_VELOCITY = 17.8;
export const MUSHROOM_SQUASH_DURATION_SEC = 0.65;
export const IDLE_WAYFINDING_DELAY_SEC = 2.5;

/**
 * Generates deterministic giant bouncy pink & cyan mushrooms across the valley,
 * crowned by a towering glowing cluster on the western Giant Mushroom Grove ridge.
 */
export function computeBouncyMushrooms(seedNum: number): BouncyMushroomDef[] {
  const rng = new SeededRNG(seedNum + 7331);
  const out: BouncyMushroomDef[] = [];

  const pushMushroom = (
    id: string,
    x: number,
    z: number,
    scale: number,
    color: BouncyMushroomColor,
    inGroveLandmark: boolean,
    courseStep?: 1 | 2 | 3 | 4 | 5,
    isRedPandaSummit?: boolean,
  ) => {
    const y = groundHeightAt(x, z, seedNum);
    // Cap geometry in world space sits at y + 1.88 * scale with domed crown apex at y + 2.85 * scale
    const capRadius = 1.65 * scale;
    const capTopY = y + 2.42 * scale;
    const domeCrownY = y + 2.85 * scale;
    out.push({
      id,
      x,
      y,
      z,
      scale,
      capRadius,
      capTopY,
      domeCrownY,
      color,
      inGroveLandmark,
      courseStep,
      isRedPandaSummit,
    });
  };

  // 1. Western Ridge Giant Mushroom Grove Landmark:
  //    5-step spiraling bounce-platforming staircase culminating at the tallest Red Panda Summit Toadstool,
  //    framed by 4 scenic outer giant toadstools! Every step gap is cleanly non-overlapping and 100%
  //    reachable with normal walk air-control (no Sprint or Gale Leap required!).
  const gx = GIANT_MUSHROOM_GROVE_COORDS.x;
  const gz = GIANT_MUSHROOM_GROVE_COORDS.z;
  const groveSpecs: Array<{
    id: string;
    dx: number;
    dz: number;
    scale: number;
    color: BouncyMushroomColor;
    courseStep?: 1 | 2 | 3 | 4 | 5;
    isRedPandaSummit?: boolean;
  }> = [
    // Steps 1 -> 4 spiral upward counterclockwise from the sunlit SE entry toward the towering central summit!
    { id: 'bmush-grove-step1', dx: 15.6, dz: 11.2, scale: 0.94, color: 'cyan', courseStep: 1 },
    { id: 'bmush-grove-step2', dx: 15.2, dz: 4.4, scale: 1.42, color: 'pink', courseStep: 2 },
    { id: 'bmush-grove-step3', dx: 11.4, dz: -3.4, scale: 1.98, color: 'cyan', courseStep: 3 },
    { id: 'bmush-grove-step4', dx: 3.2, dz: -10.2, scale: 2.58, color: 'pink', courseStep: 4 },
    // Step 5 (Summit): Tallest giant bouncy toadstool on the map — cozy cushioned perch for QQ Red Panda!
    {
      id: 'bmush-grove-summit',
      dx: 0,
      dz: 0,
      scale: 3.25,
      color: 'pink',
      courseStep: 5,
      isRedPandaSummit: true,
    },
    // 4 flanking giant toadstools framing the western/southern grove ridge (cleanly clear of staircase caps!)
    { id: 'bmush-grove-6', dx: -11.8, dz: -5.8, scale: 1.92, color: 'cyan' },
    { id: 'bmush-grove-7', dx: -12.6, dz: 6.8, scale: 1.76, color: 'pink' },
    { id: 'bmush-grove-8', dx: -2.2, dz: 12.8, scale: 1.58, color: 'cyan' },
    { id: 'bmush-grove-9', dx: 6.4, dz: 13.8, scale: 1.25, color: 'pink' },
  ];

  groveSpecs.forEach((o) => {
    pushMushroom(
      o.id,
      gx + o.dx,
      gz + o.dz,
      o.scale,
      o.color,
      true,
      o.courseStep,
      o.isRedPandaSummit,
    );
  });

  // 2. Scenic bouncy mushroom stepping-stones near the Sanctuary edge so players discover them early!
  const earlyMushrooms: Array<{ x: number; z: number; scale: number; color: BouncyMushroomColor }> = [
    { x: -19.5, z: -9.5, scale: 1.28, color: 'pink' },
    { x: -27.0, z: -15.5, scale: 1.38, color: 'cyan' },
    { x: 24.5, z: -14.0, scale: 1.25, color: 'cyan' },
    { x: -34.0, z: 22.0, scale: 1.32, color: 'pink' },
    { x: 31.0, z: 28.0, scale: 1.28, color: 'pink' },
  ];
  earlyMushrooms.forEach((m, idx) => {
    pushMushroom(`bmush-path-${idx + 1}`, m.x, m.z, m.scale, m.color, false);
  });

  // 3. Scattered giant bouncy mushrooms across the expanded outer valley (18 additional trampolines)
  let scatteredCount = 0;
  for (let attempt = 0; attempt < 220 && scatteredCount < 18; attempt++) {
    const angle = rng.range(-Math.PI, Math.PI);
    const radius = rng.range(34, PLAYABLE_RADIUS - 14);
    const cx = Math.cos(angle) * radius;
    const cz = Math.sin(angle) * radius;

    if (!isInsidePlayableBounds(cx, cz) || isOnCreekBridge(cx, cz)) continue;
    const gy = groundHeightAt(cx, cz, seedNum);
    if (gy < WATER_LEVEL + 0.55) continue;

    const tooClose = out.some((m) => Math.hypot(m.x - cx, m.z - cz) < 12.5);
    if (tooClose) continue;

    scatteredCount++;
    const color: BouncyMushroomColor = scatteredCount % 2 === 0 ? 'cyan' : 'pink';
    const scale = rng.range(1.18, 1.62);
    pushMushroom(`bmush-valley-${scatteredCount}`, cx, cz, scale, color, false);
  }

  return out;
}

/**
 * Returns the towering Giant Mushroom Grove summit toadstool where the Red Panda QQ perches.
 */
export function getRedPandaSummitMushroom(seedNum: number): BouncyMushroomDef {
  const all = computeBouncyMushrooms(seedNum);
  const summit = all.find((m) => m.isRedPandaSummit);
  return summit ?? all[0];
}

export interface SummitPlatformResult {
  onSummit: boolean;
  mushroom: BouncyMushroomDef | null;
  surfaceY: number;
}

/**
 * Checks whether the player is landing on or walking across the cushioned standable
 * dome of the tallest Red Panda Summit mushroom so players can peacefully stand beside
 * the Red Panda and befriend it after bouncing up the giant mushroom staircase!
 */
export function checkSummitMushroomPlatform(
  playerX: number,
  playerY: number,
  playerZ: number,
  playerVy: number,
  mushrooms: readonly BouncyMushroomDef[],
): SummitPlatformResult {
  for (let i = 0; i < mushrooms.length; i++) {
    const m = mushrooms[i];
    if (!m.isRedPandaSummit) continue;
    const horizDist = Math.hypot(playerX - m.x, playerZ - m.z);
    if (horizDist > m.capRadius + 0.35) continue;
    const normR = Math.min(1, horizDist / Math.max(0.5, m.capRadius + 0.35));
    const surfaceY = m.domeCrownY - normR * normR * (0.56 * m.scale);
    if (playerY >= surfaceY - 1.15 && playerVy <= 3.5) {
      return { onSummit: true, mushroom: m, surfaceY };
    }
  }
  return { onSummit: false, mushroom: null, surfaceY: -999 };
}

export interface MushroomBounceCheckInput {
  playerX: number;
  playerY: number;
  playerZ: number;
  playerVy: number;
  mushrooms: readonly BouncyMushroomDef[];
  cooldownSec: number;
}

export interface MushroomBounceResult {
  bounced: boolean;
  mushroom: BouncyMushroomDef | null;
  launchVy: number;
  landingY: number;
}

/**
 * Checks whether the player is jumping or landing onto any giant bouncy mushroom cap.
 * Triggers when the player is horizontally over the domed cap, near cap elevation, and not
 * already skyrocketing upward from a bounce.
 */
export function checkMushroomTrampolineBounce(
  input: MushroomBounceCheckInput,
): MushroomBounceResult {
  if (input.cooldownSec > 0) {
    return { bounced: false, mushroom: null, launchVy: 0, landingY: input.playerY };
  }
  // Only trigger while descending or near apex / stepping onto low cap crown
  if (input.playerVy > 4.5) {
    return { bounced: false, mushroom: null, launchVy: 0, landingY: input.playerY };
  }

  for (let i = 0; i < input.mushrooms.length; i++) {
    const m = input.mushrooms[i];
    // The tallest Red Panda Summit mushroom acts as a cushioned standable perch instead of ejecting players!
    if (m.isRedPandaSummit) continue;
    const horizDist = Math.hypot(input.playerX - m.x, input.playerZ - m.z);
    if (horizDist > m.capRadius + 0.48) continue;

    // Smooth parabolic dome surface matching the visual sphere cap (`y + 2.85 * scale` at crown)
    const normR = Math.min(1, horizDist / Math.max(0.5, m.capRadius + 0.48));
    const localCapY = m.domeCrownY - normR * normR * (0.58 * m.scale);

    // Generous vertical trigger window so bouncing mushroom-to-mushroom feels effortless on keyboard & iPad!
    if (input.playerY >= localCapY - 1.35 && input.playerY <= localCapY + 0.85) {
      const scaleBonus = Math.min(3.2, (m.scale - 1.0) * 2.2);
      return {
        bounced: true,
        mushroom: m,
        launchVy: MUSHROOM_BOUNCE_VELOCITY + Math.max(0, scaleBonus),
        landingY: localCapY + 0.08,
      };
    }
  }

  return { bounced: false, mushroom: null, launchVy: 0, landingY: input.playerY };
}

/**
 * Evaluates elastic squash-and-stretch deformation for a bouncy mushroom after launch.
 * `elapsedSec` runs from 0 -> MUSHROOM_SQUASH_DURATION_SEC.
 */
export function sampleMushroomSquash(elapsedSec: number): { scaleXZ: number; scaleY: number } {
  if (elapsedSec <= 0 || elapsedSec >= MUSHROOM_SQUASH_DURATION_SEC) {
    return { scaleXZ: 1, scaleY: 1 };
  }
  const t = elapsedSec / MUSHROOM_SQUASH_DURATION_SEC;
  // Crisp initial squash down, then buoyant damped spring stretch upward
  const damp = Math.exp(-t * 4.8);
  const wave = -Math.sin(t * Math.PI * 3.2) * damp;
  const scaleY = 1 + wave * 0.38;
  const scaleXZ = 1 / Math.sqrt(Math.max(0.62, scaleY));
  return { scaleXZ, scaleY };
}

export interface WayfindingAssistResult {
  active: boolean;
  targetQQId: string | null;
  targetName: string | null;
  dirX: number;
  dirZ: number;
  distanceMeters: number;
}

/**
 * Gentle wayfinding assist: when the player stands still for >= 2.5 seconds,
 * computes a unit direction vector pointing toward the closest unfound QQ
 * so a subtle stream of glowing golden sparkles drifts in that direction.
 */
export function evaluateWayfindingAssist(
  playerX: number,
  playerZ: number,
  idleSec: number,
  allQQs: readonly QQCreature[],
  collectedIds: readonly string[],
): WayfindingAssistResult {
  if (idleSec < IDLE_WAYFINDING_DELAY_SEC) {
    return {
      active: false,
      targetQQId: null,
      targetName: null,
      dirX: 0,
      dirZ: 0,
      distanceMeters: 0,
    };
  }

  let bestQQ: QQCreature | null = null;
  let bestDist = Infinity;
  for (let i = 0; i < allQQs.length; i++) {
    const qq = allQQs[i];
    if (collectedIds.includes(qq.id)) continue;
    const d = Math.hypot(qq.qqPosition.x - playerX, qq.qqPosition.z - playerZ);
    if (d < bestDist) {
      bestDist = d;
      bestQQ = qq;
    }
  }

  if (!bestQQ || bestDist < 1.2) {
    return {
      active: false,
      targetQQId: null,
      targetName: null,
      dirX: 0,
      dirZ: 0,
      distanceMeters: 0,
    };
  }

  return {
    active: true,
    targetQQId: bestQQ.id,
    targetName: bestQQ.name,
    dirX: (bestQQ.qqPosition.x - playerX) / bestDist,
    dirZ: (bestQQ.qqPosition.z - playerZ) / bestDist,
    distanceMeters: bestDist,
  };
}
