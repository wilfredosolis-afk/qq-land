import {
  BANDIT_HIDEOUT_PALISADE_RADIUS,
  PLAYABLE_RADIUS,
  SAFE_HAVEN_RADIUS,
} from './terrain';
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
/**
 * Deposit distance from Bandit Jail center.
 * Must stay comfortably outside the Bandit Jail solid wall collider (`r = 2.75`) + Bandit body radius (`0.48`)
 * so the Bandit reliably locks stolen QQs into the Jail gate without getting blocked by the wall!
 */
export const BANDIT_JAIL_DEPOSIT_RADIUS = 4.2;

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
 * Smooth tangential obstacle-avoidance steering for the Bandit Thief QQ.
 * Detects solid huts, boulders, ruins, shrines, and the Campfire Safe Haven perimeter ahead
 * of the Bandit's travel vector and steers smoothly around the tangent so the Bandit never
 * gets dead-center stuck while fleeing to the Bandit Jail, stalking, or prowling.
 */
export function steerBanditAroundObstacles(
  banditPos: Vec2,
  desiredDir: Vec2,
  obstacles: readonly ObstacleCircle[],
  opts?: {
    banditRadius?: number;
    lookAhead?: number;
    clearance?: number;
    ignoreGoalCenter?: Vec2 | null;
    ignoreGoalRadius?: number;
    avoidCircle?: ObstacleCircle | null;
    preferredSide?: 1 | -1;
  },
): { x: number; z: number; avoiding: boolean } {
  const rawLen = Math.hypot(desiredDir.x, desiredDir.z);
  if (rawLen < 0.0001) return { x: 0, z: 0, avoiding: false };
  const dirX = desiredDir.x / rawLen;
  const dirZ = desiredDir.z / rawLen;

  const banditRadius = opts?.banditRadius ?? 0.48;
  const lookAhead = opts?.lookAhead ?? 3.6;
  const clearance = opts?.clearance ?? 0.55;
  const ignoreGoalCenter = opts?.ignoreGoalCenter ?? null;
  const ignoreGoalRadius = opts?.ignoreGoalRadius ?? 2.2;
  const preferredSide = opts?.preferredSide ?? 1;

  let blocking: ObstacleCircle | null = null;
  let blockingDist = Infinity;
  let blockingLateral = 0;
  let blockingSafeR = 0;

  const consider = (obs: ObstacleCircle): void => {
    if (ignoreGoalCenter) {
      const dGoal = Math.hypot(obs.x - ignoreGoalCenter.x, obs.z - ignoreGoalCenter.z);
      if (dGoal <= ignoreGoalRadius) return;
    }
    const toX = obs.x - banditPos.x;
    const toZ = obs.z - banditPos.z;
    const along = toX * dirX + toZ * dirZ;
    const safeR = obs.radius + banditRadius + clearance;
    if (along < -safeR * 0.35 || along > lookAhead + safeR) return;

    const lateral = toX * -dirZ + toZ * dirX;
    if (Math.abs(lateral) >= safeR) return;

    const hitDist = along - Math.sqrt(Math.max(0, safeR * safeR - lateral * lateral));
    if (hitDist < blockingDist) {
      blockingDist = hitDist;
      blocking = obs;
      blockingLateral = lateral;
      blockingSafeR = safeR;
    }
  };

  if (opts?.avoidCircle) {
    consider(opts.avoidCircle);
  }
  for (let i = 0; i < obstacles.length; i++) {
    consider(obstacles[i]);
  }

  if (!blocking) {
    return { x: dirX, z: dirZ, avoiding: false };
  }

  // Choose tangent side away from obstacle center; use deterministic preferredSide when dead-center head-on
  const side = Math.abs(blockingLateral) > 0.22 ? (blockingLateral > 0 ? -1 : 1) : preferredSide;
  const obs = blocking as ObstacleCircle;
  const outX = banditPos.x - obs.x;
  const outZ = banditPos.z - obs.z;
  const outLen = Math.hypot(outX, outZ) || 1;
  const radX = outX / outLen;
  const radZ = outZ / outLen;

  // Tangent perpendicular to the radial outward normal. Pick the forward-progress tangent (matching
  // `dir`) whenever the obstacle sits off-center so passing obstacles beside the Bandit never reverses
  // direction backward; fall back to `perp` (using `preferredSide`) when approaching dead-center head-on.
  const tangAX = -radZ;
  const tangAZ = radX;
  const perpX = -dirZ * side;
  const perpZ = dirX * side;
  const alignDir = tangAX * dirX + tangAZ * dirZ;
  const alignA =
    Math.abs(blockingLateral) > 0.22 && Math.abs(alignDir) > 0.08
      ? alignDir
      : tangAX * perpX + tangAZ * perpZ;
  const tangX = alignA >= 0 ? tangAX : -tangAX;
  const tangZ = alignA >= 0 ? tangAZ : -tangAZ;

  const urgency = Math.max(0, Math.min(1, 1 - blockingDist / Math.max(0.5, lookAhead)));
  const radialPush = outLen < blockingSafeR ? 0.35 : 0;
  const blendX = dirX * (1 - urgency * 0.85) + tangX * (0.65 + urgency * 1.15) + radX * radialPush;
  const blendZ = dirZ * (1 - urgency * 0.85) + tangZ * (0.65 + urgency * 1.15) + radZ * radialPush;
  const bLen = Math.hypot(blendX, blendZ) || 1;

  return { x: blendX / bLen, z: blendZ / bLen, avoiding: true };
}

/** Half-angle (radians) of the wide open South (+Z) Bandit Hideout gateway driveway. */
export const BANDIT_HIDEOUT_GATE_HALF_ANGLE = 0.86;

/**
 * Pure collider layout for the Bandit Hideout & Dungeon Jail compound centered at `(cx, cz)`.
 * Leaves a wide ~6.5m unobstructed South (+Z) gateway corridor so both players and the fleeing
 * Bandit enter cleanly between the twin spiked archway pillars.
 */
export function computeBanditHideoutColliders(
  cx: number,
  cz: number,
): Array<{ x: number; z: number; r: number }> {
  const colliders: Array<{ x: number; z: number; r: number }> = [
    // Central iron dungeon cage (strictly below BANDIT_JAIL_DEPOSIT_RADIUS - 0.48 = 3.72m)
    { x: cx, z: cz, r: 2.75 },
    // Twin spiked entrance gateway arch pillars (wide 7.8m center-to-center opening facing +Z)
    { x: cx - 3.9, z: cz + 6.6, r: 0.65 },
    { x: cx + 3.9, z: cz + 6.6, r: 0.65 },
    // Crooked lookout watchtower (NW flank) & contraband lean-to stash (East flank)
    { x: cx - 5.3, z: cz - 4.0, r: 1.5 },
    { x: cx + 5.1, z: cz - 2.3, r: 1.55 },
    // Inner flanking smoldering tripod braziers (matches actual tripod footprint for clean courtyard clearance)
    { x: cx - 3.5, z: cz + 2.7, r: 0.42 },
    { x: cx + 3.5, z: cz + 2.7, r: 0.42 },
  ];

  // Weathered timber palisade semicircle enclosing West, North, and East flanks (open around +PI/2 south)
  const gateCenter = Math.PI / 2;
  const startAngle = gateCenter + BANDIT_HIDEOUT_GATE_HALF_ANGLE;
  const endAngle = gateCenter + Math.PI * 2 - BANDIT_HIDEOUT_GATE_HALF_ANGLE;
  const postCount = 15;
  for (let i = 0; i < postCount; i++) {
    const t = i / (postCount - 1);
    const a = startAngle + t * (endAngle - startAngle);
    colliders.push({
      x: cx + Math.cos(a) * BANDIT_HIDEOUT_PALISADE_RADIUS,
      z: cz + Math.sin(a) * BANDIT_HIDEOUT_PALISADE_RADIUS,
      r: 0.72,
    });
  }

  // Short angled wing-wall colliders tying the gateway arch pillars into the palisade lips
  colliders.push(
    { x: cx - 5.15, z: cz + 6.05, r: 0.65 },
    { x: cx + 5.15, z: cz + 6.05, r: 0.65 },
  );

  return colliders;
}

/**
 * Returns true when `pos` lies inside the walled Bandit Hideout timber palisade courtyard
 * (including the open South gateway arch threshold up to `z = +8.4` so an exiting Bandit clears
 * both twin gateposts before turning sharply West or East).
 */
export function isInsideBanditHideout(pos: Vec2, jailPos: Vec2, margin = 0): boolean {
  const dx = pos.x - jailPos.x;
  const dz = pos.z - jailPos.z;
  const maxR = BANDIT_HIDEOUT_PALISADE_RADIUS + margin;
  if (dx * dx + dz * dz > maxR * maxR) return false;
  // Twin gateposts sit at (±3.9, +6.6) and wing walls taper back to (±6.36, +5.49)
  const gateLineZ = 6.6 - Math.max(0, Math.abs(dx) - 3.9) * 0.45;
  // Hold the doorway corridor slightly past the pillars (z = +8.4) when exiting center-aligned
  const doorwayPad = Math.abs(dx) <= 3.4 ? 1.8 : 0.45;
  return dz <= gateLineZ + doorwayPad + margin;
}

/**
 * Computes a clean multi-waypoint exit target guiding the Bandit out of its walled Hideout
 * courtyard through the open South (+Z) gateway arch — bypassing the central iron cage,
 * flanking smoldering braziers `(±3.5, +2.7)`, watchtower, stash, and palisade wing walls.
 * Returns `null` when the Bandit is already outside the compound or both Bandit and target
 * sit together inside the unobstructed front-gate pocket.
 */
export function getBanditHideoutExitTarget(
  banditPos: Vec2,
  jailPos: Vec2,
  desiredGoal?: Vec2 | null,
): Vec2 | null {
  const dx = banditPos.x - jailPos.x;
  const dz = banditPos.z - jailPos.z;
  // Fast reject when well clear of the hideout compound
  if (dx * dx + dz * dz > 16 * 16) return null;

  if (!isInsideBanditHideout(banditPos, jailPos)) {
    // Hysteresis apron just south of the open gateway arch: if the Bandit just stepped out and its
    // exterior target lies north of the gate (e.g. a NW/W/NE resource node or patrol point), sweep
    // laterally around the outside of the gateposts instead of cutting back north into the doorway.
    if (
      desiredGoal &&
      !isInsideBanditHideout(desiredGoal, jailPos) &&
      Math.abs(dx) < 10.6 &&
      dz >= 6.8 &&
      dz <= 11.4 &&
      desiredGoal.z - jailPos.z < 6.2
    ) {
      const gdx = desiredGoal.x - jailPos.x;
      const eastX = jailPos.x + 11.8;
      const eastZ = jailPos.z + 10.4;
      const preferEast = gdx > 1.5 && Math.hypot(eastX, eastZ) <= PLAYABLE_RADIUS - 8;
      return clampToPlayable(jailPos.x + (preferEast ? 11.8 : -11.8), jailPos.z + 10.4, 6.0);
    }
    return null;
  }

  // Allow direct pursuit when both Bandit and target share the wide-open front doorway pocket
  if (desiredGoal && Math.abs(dx) <= 2.9 && dz >= 2.8 && dz <= 8.2) {
    const gdx = desiredGoal.x - jailPos.x;
    const gdz = desiredGoal.z - jailPos.z;
    if (Math.abs(gdx) <= 2.9 && gdz >= 2.8 && gdz <= 8.2) {
      return null;
    }
  }

  // 1. Directly in front of the iron gate steps or aligned down the center doorway -> march straight South outside!
  if (Math.abs(dx) <= 2.5 && dz >= 2.6) {
    return clampToPlayable(jailPos.x, jailPos.z + 10.6, 6.0);
  }

  // 2. Front courtyard apron south of the flanking braziers -> converge to center gateway before turning
  if (dz >= 3.9) {
    return { x: jailPos.x, z: jailPos.z + 5.5 };
  }

  // 3. Alongside the cage / behind a flanking brazier (e.g. near (-3.6, +1.8) or (+3.6, +1.8)) ->
  //    step laterally out past the brazier first (strictly monotonic in dz once past z = +2.1 so it
  //    can never ping-pong), then cruise straight south down the wide outer alley to the front apron.
  if (dz >= -1.2) {
    const side = dx >= 0 ? 1 : -1;
    if (dz < 2.2 && Math.abs(dx) < 5.0) {
      return { x: jailPos.x + side * 5.8, z: jailPos.z + 1.6 };
    }
    return { x: jailPos.x + side * 5.4, z: jailPos.z + 4.3 };
  }

  // 4. Deep behind the cage -> route via the wider West alley between cage and watchtower
  //    (unless already well on the East flank in front of the contraband stash)
  if (dx > 2.8 && dz > -2.5) {
    return { x: jailPos.x + 5.8, z: jailPos.z + 1.6 };
  }
  if (dx > -3.0 && dz < -2.4) {
    return { x: jailPos.x - 3.3, z: jailPos.z - 2.3 };
  }
  return { x: jailPos.x - 5.8, z: jailPos.z + 1.6 };
}

/**
 * Computes a smart front-gateway approach waypoint when the Bandit flees back to its Hideout.
 * Keeps the Bandit from pressing against its own rear timber palisade when arriving from the
 * North, West, or East — routing it cleanly around the wall and straight through the South arch.
 */
export function getBanditJailApproachTarget(banditPos: Vec2, jailPos: Vec2): Vec2 {
  const dx = banditPos.x - jailPos.x;
  const dz = banditPos.z - jailPos.z;
  const distJail = Math.hypot(dx, dz);

  // Aligned cleanly down the unobstructed center of the open South archway -> charge straight to the cage gate
  if (dz >= 3.2 && Math.abs(dx) <= 2.5) {
    return jailPos;
  }

  // If already inside the walled courtyard but off to the side/behind a brazier, curve around into the front apron
  if (isInsideBanditHideout(banditPos, jailPos)) {
    const exitStep = getBanditHideoutExitTarget(banditPos, jailPos);
    if (exitStep && exitStep.z <= jailPos.z + 6.0) {
      return exitStep;
    }
    return { x: jailPos.x, z: jailPos.z + 4.8 };
  }

  // Within outer approach range of the walled compound: funnel cleanly around the wall & through the South arch
  if (distJail <= 36.0) {
    // Directly behind/beside the rear palisade: swing around the flank with better playable-map clearance
    if (dz < 2.0 && Math.abs(dx) < 10.6) {
      const westPt = { x: jailPos.x - 11.4, z: jailPos.z + 5.2 };
      const eastPt = { x: jailPos.x + 11.4, z: jailPos.z + 5.2 };
      const westR = Math.hypot(westPt.x, westPt.z);
      const eastR = Math.hypot(eastPt.x, eastPt.z);
      if (eastR > PLAYABLE_RADIUS - 8 || (dx <= 2.5 && westR < eastR)) {
        return clampToPlayable(westPt.x, westPt.z, 6.0);
      }
      return clampToPlayable(eastPt.x, eastPt.z, 6.0);
    }
    // Still north/beside the twin wing walls (dz < 8.4): step south into the open staging apron first
    if (dz < 8.4) {
      return clampToPlayable(jailPos.x, jailPos.z + 10.4, 6.0);
    }
    // South of the gateway arch: center right onto the wide open doorway before charging in
    return clampToPlayable(jailPos.x, jailPos.z + 7.2, 6.0);
  }

  return jailPos;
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
