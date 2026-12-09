import { SeededRNG } from './rng';

export interface TitleCameraPose {
  pos: { x: number; y: number; z: number };
  lookAt: { x: number; y: number; z: number };
}

export interface SmokePuffState {
  x: number;
  y: number;
  z: number;
  scale: number;
  opacity: number;
}

export interface EmberSparkState {
  x: number;
  y: number;
  z: number;
  scale: number;
  opacity: number;
}

export interface RimDecorPlacement {
  kind: 'grass' | 'clover' | 'pebble';
  x: number;
  z: number;
  rotY: number;
  scale: number;
  tilt: number;
}

/**
 * Smooth vertical gradient factor [0, 1] used to bake warm sunlit highlights
 * on the top of tree canopies / mushroom caps and cool deeper shading underneath.
 */
export function computeVerticalGradientWeight(y: number, minY: number, maxY: number): number {
  const span = maxY - minY;
  if (span <= 1e-5) return 0.5;
  const t = Math.max(0, Math.min(1, (y - minY) / span));
  // Smoothstep for natural painterly rolloff
  return t * t * (3 - 2 * t);
}

/**
 * Computes the gentle front-three-quarter title-screen camera sway.
 * Stays strictly in front of the Sanctuary (z > 14, never swings behind or clips
 * the Grand Lantern Arch at z = -7.2) while framing the Campfire, Player Keeper,
 * and two nearby meadow QQs cleanly in the center-right to balance the left UI.
 */
export function computeTitleCameraPose(timeSec: number): TitleCameraPose {
  const sway = Math.sin(timeSec * 0.24);
  const breathe = Math.cos(timeSec * 0.19);
  const posX = -5.6 + sway * 1.85;
  const posY = 5.35 + breathe * 0.28;
  const posZ = 17.4 + breathe * 0.85;

  // Looking slightly left-of-center pushes the Campfire (0,0), Player (0,8.8),
  // and right-flank meadow QQs cleanly into the center-right of the viewport.
  const lookX = -2.35 + sway * 0.35;
  const lookY = 2.05 + breathe * 0.08;
  const lookZ = 1.9;

  return {
    pos: { x: posX, y: posY, z: posZ },
    lookAt: { x: lookX, y: lookY, z: lookZ },
  };
}

/**
 * Computes soft expanding and smoothly fading hearth chimney smoke wisps.
 * Opacity fades in gently over the first 18% and fades out completely by 100%,
 * preventing any hard-edged pop or abrupt disappearance.
 */
export function computeSmokePuffState(
  cycle: number,
  idx: number,
  timeSec: number,
  fuelRatio: number,
): SmokePuffState {
  const c = ((cycle % 1) + 1) % 1;
  const fuel = Math.max(0, Math.min(1, fuelRatio));
  const fadeIn = Math.min(1, c / 0.18);
  const fadeOut = Math.pow(Math.max(0, 1 - c), 1.35);
  const opacity = fadeIn * fadeOut * (0.44 + fuel * 0.28);

  const driftRadius = 0.16 + c * 0.92;
  const x = Math.sin(timeSec * 0.65 + idx * 1.45) * driftRadius + c * 0.62;
  const y = 5.45 + c * 4.5;
  const z = Math.cos(timeSec * 0.55 + idx * 1.1) * (0.1 + c * 0.45);
  const scale = (0.95 + c * 2.55) * (0.62 + fuel * 0.38);

  return { x, y, z, scale, opacity };
}

/**
 * Computes tiny rising warm orange ember sparks drifting upward from the Campfire flames.
 */
export function computeEmberSparkState(
  cycle: number,
  idx: number,
  timeSec: number,
  fuelRatio: number,
): EmberSparkState {
  const c = ((cycle % 1) + 1) % 1;
  const fuel = Math.max(0, Math.min(1, fuelRatio));
  const fadeIn = Math.min(1, c / 0.12);
  const fadeOut = Math.pow(Math.max(0, 1 - c), 1.5);
  const flicker = 0.82 + 0.18 * Math.sin(timeSec * 14 + idx * 2.3);
  const opacity = fadeIn * fadeOut * flicker * (0.65 + fuel * 0.32);

  const angle = idx * 1.7 + timeSec * (1.1 + (idx % 3) * 0.35);
  const swirlR = 0.24 + c * 0.85;
  const x = Math.cos(angle) * swirlR;
  const y = 1.15 + c * (4.1 + fuel * 1.3);
  const z = Math.sin(angle) * swirlR;
  const scale = (0.32 - c * 0.16) * (0.72 + fuel * 0.38);

  return { x, y, z, scale: Math.max(0.08, scale), opacity };
}

/**
 * Generates deterministic overlapping grass blades, clover tufts, and small pebbles
 * distributed along the Sanctuary stone plaza rim so the circular stone edge
 * blends organically into the surrounding clover meadow without blocking the front path.
 */
export function computeSanctuaryRimDecorPositions(
  count: number,
  innerRadius = 9.45,
  outerRadius = 11.35,
  seed = 4207,
): RimDecorPlacement[] {
  const rng = new SeededRNG(seed);
  const results: RimDecorPlacement[] = [];

  for (let i = 0; i < count; i++) {
    const baseAngle = (i / count) * Math.PI * 2;
    const angle = baseAngle + rng.range(-0.045, 0.045);
    const r = rng.range(innerRadius, outerRadius);
    const x = Math.cos(angle) * r;
    const z = Math.sin(angle) * r;

    // Leave a neat welcoming opening right along the southern stepping-stone walkway
    if (z > 8.6 && Math.abs(x) < 1.85) continue;

    const roll = rng.next();
    const kind: RimDecorPlacement['kind'] =
      roll < 0.56 ? 'grass' : roll < 0.82 ? 'clover' : 'pebble';

    results.push({
      kind,
      x,
      z,
      rotY: rng.range(0, Math.PI * 2),
      scale:
        kind === 'grass'
          ? rng.range(0.75, 1.32)
          : kind === 'clover'
            ? rng.range(0.65, 1.18)
            : rng.range(0.6, 1.25),
      tilt: rng.range(-0.14, 0.14),
    });
  }

  return results;
}
