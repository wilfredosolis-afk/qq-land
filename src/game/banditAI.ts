import { PLAYABLE_RADIUS, SAFE_HAVEN_RADIUS } from './terrain';
import type { DivineForagerState, DivinePassiveKind, ResourceKind } from './types';

export interface Vec2 {
  x: number;
  z: number;
}

export interface ObstacleCircle {
  x: number;
  z: number;
  radius: number;
}

export interface ResourceCandidate {
  id: string;
  kind: ResourceKind;
  x: number;
  z: number;
  collected: boolean;
  buried: boolean;
}

/** Bandit can only detect a foraging Divine QQ if very close (<= 9.5m) outside the Sanctuary. */
export const DIVINE_DETECT_RADIUS = 9.5;
export const DIVINE_ATTACK_RADIUS = 2.45;
export const BANDIT_AMBUSH_TRIGGER_RADIUS = 13.5;
export const BANDIT_BURY_DURATION_SEC = 1.9;

function clampToPlayable(x: number, z: number, margin = 4.5): Vec2 {
  const maxR = PLAYABLE_RADIUS - margin;
  const r = Math.hypot(x, z);
  if (r <= maxR || r < 0.001) return { x, z };
  const s = maxR / r;
  return { x: x * s, z: z * s };
}

/**
 * All QQ creature & Bandit rigs face local -Z.
 * Returns the Y-axis yaw rotation (radians) so local (0, 0, -1) aligns with world travel vector (dx, dz).
 */
export function computeCreatureForwardYaw(dx: number, dz: number): number {
  return Math.atan2(-dx, -dz);
}

/**
 * Shortest-arc angular interpolation between two yaw angles in radians.
 */
export function lerpAngle(current: number, target: number, alpha: number): number {
  let diff = target - current;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * alpha;
}

/**
 * Computes a smart predictive intercept / Sanctuary cut-off target so the Bandit
 * takes shortcuts ahead of the player instead of trailing directly behind them.
 */
export function computeInterceptTarget(
  banditPos: Vec2,
  playerPos: Vec2,
  playerVel: Vec2,
  campfirePos: Vec2 = { x: 0, z: 0 },
): Vec2 {
  const distToPlayer = Math.hypot(playerPos.x - banditPos.x, playerPos.z - banditPos.z);
  const playerSpeed = Math.hypot(playerVel.x, playerVel.z);

  // If very close, lunge straight at the player
  if (distToPlayer < 4.5 || playerSpeed < 0.4) {
    return clampToPlayable(playerPos.x, playerPos.z);
  }

  // Check if player is retreating toward the Campfire Sanctuary -> cut off their homeward vector!
  const toCampX = campfirePos.x - playerPos.x;
  const toCampZ = campfirePos.z - playerPos.z;
  const distPlayerToCamp = Math.hypot(toCampX, toCampZ);

  if (distPlayerToCamp > SAFE_HAVEN_RADIUS + 2 && distPlayerToCamp < 48) {
    const campDirX = toCampX / distPlayerToCamp;
    const campDirZ = toCampZ / distPlayerToCamp;
    const velDirX = playerVel.x / playerSpeed;
    const velDirZ = playerVel.z / playerSpeed;
    const homewardAlignment = campDirX * velDirX + campDirZ * velDirZ;

    if (homewardAlignment > 0.42) {
      // Aim ahead of player along the line toward the Sanctuary perimeter
      const cutoffDist = Math.min(distPlayerToCamp - (SAFE_HAVEN_RADIUS + 1.8), 9.5);
      if (cutoffDist > 2.2) {
        return clampToPlayable(
          playerPos.x + campDirX * cutoffDist,
          playerPos.z + campDirZ * cutoffDist,
        );
      }
    }
  }

  // Standard predictive lead point along player velocity
  const leadTime = Math.max(0.25, Math.min(1.25, distToPlayer / 13.5));
  const predX = playerPos.x + playerVel.x * leadTime;
  const predZ = playerPos.z + playerVel.z * leadTime;
  return clampToPlayable(predX, predZ);
}

/**
 * When fleeing toward the Bandit Jail, checks if the player blocks the direct path
 * and picks a smart flanking shortcut around them.
 */
export function computeFlankingEscapeTarget(
  banditPos: Vec2,
  goalPos: Vec2,
  threatPos: Vec2,
): { target: Vec2; isFlanking: boolean } {
  const gx = goalPos.x - banditPos.x;
  const gz = goalPos.z - banditPos.z;
  const goalDist = Math.hypot(gx, gz);
  if (goalDist < 6) {
    return { target: goalPos, isFlanking: false };
  }

  const dirX = gx / goalDist;
  const dirZ = gz / goalDist;
  const tx = threatPos.x - banditPos.x;
  const tz = threatPos.z - banditPos.z;

  // Project threat onto the Bandit -> Goal ray
  const along = tx * dirX + tz * dirZ;
  const lateral = tx * -dirZ + tz * dirX; // signed perpendicular distance
  const threatDist = Math.hypot(tx, tz);

  // Only flank if threat is ahead on our path and within blocking corridor
  if (along > 1.5 && along < Math.min(goalDist, 18) && Math.abs(lateral) < 8.5 && threatDist < 20) {
    // Juke to the opposite side of the threat
    const flankSide = lateral >= 0 ? -1 : 1;
    const perpX = -dirZ * flankSide;
    const perpZ = dirX * flankSide;
    const rawX = banditPos.x + dirX * Math.min(14, goalDist * 0.6) + perpX * 11.5;
    const rawZ = banditPos.z + dirZ * Math.min(14, goalDist * 0.6) + perpZ * 11.5;
    return {
      target: clampToPlayable(rawX, rawZ),
      isFlanking: true,
    };
  }

  return { target: goalPos, isFlanking: false };
}

/**
 * Checks whether any solid obstacle sits cleanly between `from` and `to`,
 * obscuring direct line of sight.
 */
export function isLineOccludedByObstacle(
  from: Vec2,
  to: Vec2,
  obstacles: readonly ObstacleCircle[],
): boolean {
  const dx = to.x - from.x;
  const dz = to.z - from.z;
  const lenSq = dx * dx + dz * dz;
  if (lenSq < 0.01) return false;

  for (const obs of obstacles) {
    if (obs.radius < 0.85) continue;
    const t = Math.max(0, Math.min(1, ((obs.x - from.x) * dx + (obs.z - from.z) * dz) / lenSq));
    if (t <= 0.06 || t >= 0.94) continue;
    const projX = from.x + dx * t;
    const projZ = from.z + dz * t;
    const dist = Math.hypot(obs.x - projX, obs.z - projZ);
    if (dist <= obs.radius * 0.95) {
      return true;
    }
  }
  return false;
}

/**
 * Selects a tactical hiding spot behind a hut, boulder, or ruin pillar on the far side
 * away from the player so the Bandit can crouch out of sight and ambush.
 */
export function findNearestCoverSpot(
  banditPos: Vec2,
  playerPos: Vec2,
  obstacles: readonly ObstacleCircle[],
  minSafeHavenDist = SAFE_HAVEN_RADIUS + 4.5,
): { spot: Vec2; obstacle: ObstacleCircle } | null {
  let bestScore = Infinity;
  let bestResult: { spot: Vec2; obstacle: ObstacleCircle } | null = null;

  for (const obs of obstacles) {
    // Only hide behind meaningful cover (huts, ruins, big boulders, sturdy trunks)
    if (obs.radius < 1.05) continue;

    const toObsX = obs.x - playerPos.x;
    const toObsZ = obs.z - playerPos.z;
    const distPlayerToObs = Math.hypot(toObsX, toObsZ);
    if (distPlayerToObs < 6.0 || distPlayerToObs > 42.0) continue;

    const nx = toObsX / distPlayerToObs;
    const nz = toObsZ / distPlayerToObs;
    const spotX = obs.x + nx * (obs.radius + 1.15);
    const spotZ = obs.z + nz * (obs.radius + 1.15);

    const radial = Math.hypot(spotX, spotZ);
    if (radial < minSafeHavenDist || radial > PLAYABLE_RADIUS - 5) continue;

    const distFromBandit = Math.hypot(spotX - banditPos.x, spotZ - banditPos.z);
    if (distFromBandit > 36) continue;

    // Prefer nearby sturdy cover at a sweet ambush distance (11..24m from player)
    const idealPlayerDistPenalty = Math.abs(distPlayerToObs - 16) * 0.7;
    const coverBonus = Math.min(obs.radius, 3.5) * 1.4;
    const score = distFromBandit + idealPlayerDistPenalty - coverBonus;

    if (score < bestScore) {
      bestScore = score;
      bestResult = { spot: { x: spotX, z: spotZ }, obstacle: obs };
    }
  }

  return bestResult;
}

/**
 * Picks an uncollected, unburied Wood or Stone node outside the Sanctuary
 * that the Bandit can slyly run over and bury in a dirt mound.
 */
export function findResourceToBury(
  banditPos: Vec2,
  playerPos: Vec2,
  nodes: readonly ResourceCandidate[],
  maxRange = 46,
): ResourceCandidate | null {
  let best: ResourceCandidate | null = null;
  let bestScore = Infinity;

  for (const node of nodes) {
    if (node.collected || node.buried) continue;
    // Never bury inside Safe Haven perimeter
    if (Math.hypot(node.x, node.z) < SAFE_HAVEN_RADIUS + 3.0) continue;
    // Avoid running right under the player's nose just to bury a log
    const distToPlayer = Math.hypot(node.x - playerPos.x, node.z - playerPos.z);
    if (distToPlayer < 8.5) continue;

    const distToBandit = Math.hypot(node.x - banditPos.x, node.z - banditPos.z);
    if (distToBandit > maxRange) continue;

    // Slightly favor nodes closer to the Bandit and closer to the Sanctuary (higher player disruption)
    const campBias = Math.hypot(node.x, node.z) * 0.12;
    const score = distToBandit + campBias;
    if (score < bestScore) {
      bestScore = score;
      best = node;
    }
  }

  return best;
}

/**
 * Returns true ONLY if the Divine QQ has left the Sanctuary AND the Bandit is very close.
 */
export function canBanditDetectDivine(
  banditPos: Vec2,
  divinePos: Vec2,
  divineInSafeHaven: boolean,
  detectRadius = DIVINE_DETECT_RADIUS,
): boolean {
  if (divineInSafeHaven) return false;
  return Math.hypot(banditPos.x - divinePos.x, banditPos.z - divinePos.z) <= detectRadius;
}

/**
 * Finds the nearest available, unburied Wood or Stone node matching a Divine QQ's passive ability.
 */
export function findResourceForDivine(
  passiveKind: DivinePassiveKind,
  originPos: Vec2,
  nodes: readonly ResourceCandidate[],
): ResourceCandidate | null {
  const wantedKind: ResourceKind = passiveKind === 'gather_wood' ? 'wood' : 'stone';
  let best: ResourceCandidate | null = null;
  let bestDist = Infinity;

  for (const node of nodes) {
    if (node.collected || node.buried || node.kind !== wantedKind) continue;
    const d = Math.hypot(node.x - originPos.x, node.z - originPos.z);
    if (d < bestDist) {
      bestDist = d;
      best = node;
    }
  }
  return best;
}

export interface DivineAmbushOutcome {
  droppedKind: ResourceKind | null;
  nextState: DivineForagerState;
  nextCooldown: number;
}

/**
 * Resolves a Bandit attack on a foraging Divine QQ: drops any carried Wood/Stone
 * right where it was attacked and sends the Divine retreating back to Sanctuary.
 */
export function resolveDivineBanditAttack(
  carryingKind: ResourceKind | null,
  cooldownTotal: number,
): DivineAmbushOutcome {
  return {
    droppedKind: carryingKind,
    nextState: 'fleeing_home',
    nextCooldown: cooldownTotal,
  };
}
