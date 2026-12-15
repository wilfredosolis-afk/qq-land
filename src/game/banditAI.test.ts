import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BANDIT_JAIL_DEPOSIT_RADIUS,
  DIVINE_DETECT_RADIUS,
  canBanditDetectDivine,
  computeCreatureForwardYaw,
  computeFlankingEscapeTarget,
  computeInterceptTarget,
  findNearestCoverSpot,
  findResourceForDivine,
  findResourceToBury,
  isLineOccludedByObstacle,
  lerpAngle,
  resolveDivineBanditAttack,
  steerBanditAroundObstacles,
} from './banditAI';

test('Bandit predictive intercept cuts off players running back to Campfire Sanctuary', () => {
  const bandit = { x: 24, z: 24 };
  const player = { x: 28, z: 0 };
  // Player sprinting straight toward Campfire (0, 0)
  const velHome = { x: -8, z: 0 };

  const target = computeInterceptTarget(bandit, player, velHome, { x: 0, z: 0 });
  // Target should lead ahead of player toward the Sanctuary (x < player.x)
  assert.ok(target.x < player.x - 4, `Expected cutoff target ahead of player toward camp, got x=${target.x}`);
  assert.ok(target.x > 10, `Cutoff should stay outside Campfire Safe Haven, got x=${target.x}`);
});

test('Bandit flanking escape jukes around a blocking player on the way to Jail', () => {
  const bandit = { x: 20, z: -20 };
  const jail = { x: 74, z: -72 };
  // Player stands right in front of the Bandit along the direct diagonal to Jail
  const blockingPlayer = { x: 28, z: -27.5 };

  const flank = computeFlankingEscapeTarget(bandit, jail, blockingPlayer);
  assert.equal(flank.isFlanking, true);
  // Flanking waypoint must step laterally away from the direct line
  const distFromBlocking = Math.hypot(flank.target.x - blockingPlayer.x, flank.target.z - blockingPlayer.z);
  assert.ok(distFromBlocking > 7.5, `Expected flanking shortcut clear of player, got ${distFromBlocking}`);

  // When player is behind the Bandit, run straight to Jail without flanking
  const behindPlayer = { x: 10, z: -10 };
  const direct = computeFlankingEscapeTarget(bandit, jail, behindPlayer);
  assert.equal(direct.isFlanking, false);
  assert.deepEqual(direct.target, jail);
});

test('Bandit chooses hiding spots behind obstacles occluded from player sightline', () => {
  const bandit = { x: 22, z: 18 };
  const player = { x: 10, z: 0 };
  const obstacles = [
    { x: 24, z: 4, radius: 2.2 }, // Sturdy cottage / ruin boulder between player and cover
    { x: 6, z: 2, radius: 1.8 },  // Inside Safe Haven — must be ignored
  ];

  const cover = findNearestCoverSpot(bandit, player, obstacles);
  assert.ok(cover, 'Expected Bandit to find a valid cover spot');
  assert.equal(cover.obstacle.x, 24);
  // Cover spot sits on the far side of the obstacle from the player -> line of sight occluded!
  assert.equal(isLineOccludedByObstacle(player, cover.spot, obstacles), true);
  assert.ok(Math.hypot(cover.spot.x, cover.spot.z) > 15);
});

test('Bandit selects unburied Wood/Stone nodes outside Safe Haven to bury', () => {
  const bandit = { x: 30, z: 10 };
  const player = { x: 0, z: 0 };
  const nodes = [
    { id: 'too-close-camp', kind: 'wood' as const, x: 8, z: 2, collected: false, buried: false },
    { id: 'already-buried', kind: 'stone' as const, x: 28, z: 11, collected: false, buried: true },
    { id: 'already-collected', kind: 'wood' as const, x: 29, z: 12, collected: true, buried: false },
    { id: 'good-stone', kind: 'stone' as const, x: 34, z: 14, collected: false, buried: false },
    { id: 'far-wood', kind: 'wood' as const, x: 60, z: 14, collected: false, buried: false },
  ];

  const target = findResourceToBury(bandit, player, nodes);
  assert.ok(target);
  assert.equal(target.id, 'good-stone');
});

test('Bandit detects foraging Divine QQs ONLY outside Sanctuary and at very close range, causing resource drop on attack', () => {
  const bandit = { x: 30, z: 12 };

  // Inside Safe Haven -> never detected even if Bandit is right at the boundary
  assert.equal(canBanditDetectDivine({ x: 12, z: 0 }, { x: 9, z: 0 }, true), false);

  // Outside Safe Haven, far away (> DIVINE_DETECT_RADIUS) -> NOT detected
  assert.equal(
    canBanditDetectDivine(bandit, { x: bandit.x + DIVINE_DETECT_RADIUS + 2.5, z: bandit.z }, false),
    false,
  );

  // Outside Safe Haven, very close (<= DIVINE_DETECT_RADIUS) -> DETECTED!
  assert.equal(
    canBanditDetectDivine(bandit, { x: bandit.x + DIVINE_DETECT_RADIUS - 1.5, z: bandit.z }, false),
    true,
  );

  // Divine QQ picks only unburied nodes matching its passive resource kind
  const nodes = [
    { id: 'buried-wood', kind: 'wood' as const, x: 15, z: 0, collected: false, buried: true },
    { id: 'stone-1', kind: 'stone' as const, x: 18, z: 0, collected: false, buried: false },
    { id: 'open-wood', kind: 'wood' as const, x: 38, z: 5, collected: false, buried: false },
  ];
  assert.equal(findResourceForDivine('gather_wood', { x: 0, z: 0 }, nodes)?.id, 'open-wood');
  assert.equal(findResourceForDivine('gather_stone', { x: 0, z: 0 }, nodes)?.id, 'stone-1');

  // When attacked while carrying Wood, Divine drops Wood and retreats to Sanctuary with reset cooldown
  const ambush = resolveDivineBanditAttack('wood', 26);
  assert.equal(ambush.droppedKind, 'wood');
  assert.equal(ambush.nextState, 'fleeing_home');
  assert.equal(ambush.nextCooldown, 26);
});

test('computeCreatureForwardYaw aligns local -Z head forward with travel vector so Divines never fly backwards', () => {
  const dirs = [
    { dx: 0, dz: -1 }, // North (-Z)
    { dx: 0, dz: 1 },  // South (+Z)
    { dx: 1, dz: 0 },  // East (+X)
    { dx: -1, dz: 0 }, // West (-X)
    { dx: 3, dz: -4 }, // Diagonal NE
    { dx: -5, dz: 12 }, // Diagonal SW
  ];
  for (const { dx, dz } of dirs) {
    const yaw = computeCreatureForwardYaw(dx, dz);
    // Rotating local forward (0, 0, -1) by Y-yaw yields world forward (-sin(yaw), 0, -cos(yaw))
    const fx = -Math.sin(yaw);
    const fz = -Math.cos(yaw);
    const len = Math.hypot(dx, dz);
    const dot = (fx * dx + fz * dz) / len;
    assert.ok(dot > 0.9999, `Expected forward vector to align with (${dx},${dz}), dot=${dot}`);
  }

  // lerpAngle must take the shortest arc across the ±PI seam
  const wrapped = lerpAngle(Math.PI - 0.1, -Math.PI + 0.1, 0.5);
  assert.ok(Math.abs(Math.abs(wrapped) - Math.PI) < 0.01);
});

test('Bandit Jail deposit radius clears the Jail wall collider and tangential steering navigates past blocking obstacles to Jail', () => {
  // Jail solid collider radius is 2.75m + Bandit radius 0.48m = 3.23m -> deposit must trigger strictly outside that!
  assert.ok(
    BANDIT_JAIL_DEPOSIT_RADIUS > 2.75 + 0.48 + 0.5,
    `Expected BANDIT_JAIL_DEPOSIT_RADIUS > 3.73m, got ${BANDIT_JAIL_DEPOSIT_RADIUS}`,
  );

  // Simulate Bandit fleeing from SW (-26, 22) toward NE Bandit Jail (74, -64) with lit Campfire Safe Haven
  // AND a large cottage boulder dead-center along the direct line, plus the Jail's own 2.75m solid wall collider!
  const jail = { x: 74, z: -64 };
  const obstacles = [
    { x: 32, z: -28, radius: 3.4 }, // Blocking cottage/boulder dead-center on route to Jail
    { x: jail.x, z: jail.z, radius: 2.75 }, // Jail wall collider itself
  ];
  const safeHavenBarrier = { x: 0, z: 0, radius: 13.6 };

  let bx = -26;
  let bz = 22;
  const speed = 8.5;
  const dt = 0.05;
  let reachedJail = false;

  for (let step = 0; step < 500; step++) {
    const dx = jail.x - bx;
    const dz = jail.z - bz;
    const distJail = Math.hypot(dx, dz);
    if (distJail < BANDIT_JAIL_DEPOSIT_RADIUS) {
      reachedJail = true;
      break;
    }
    const steered = steerBanditAroundObstacles(
      { x: bx, z: bz },
      { x: dx / distJail, z: dz / distJail },
      obstacles,
      {
        banditRadius: 0.48,
        lookAhead: 4.4,
        ignoreGoalCenter: jail,
        ignoreGoalRadius: 2.2,
        avoidCircle: safeHavenBarrier,
        preferredSide: 1,
      },
    );
    bx += steered.x * speed * dt;
    bz += steered.z * speed * dt;

    // Enforce the exact same solid push-out constraints as QQWorldEngine
    const rCamp = Math.hypot(bx, bz);
    if (rCamp < safeHavenBarrier.radius) {
      bx = (bx / rCamp) * safeHavenBarrier.radius;
      bz = (bz / rCamp) * safeHavenBarrier.radius;
    }
    for (const obs of obstacles) {
      const cdx = bx - obs.x;
      const cdz = bz - obs.z;
      const minD = obs.radius + 0.48;
      const d = Math.hypot(cdx, cdz);
      if (d < minD && d > 0.001) {
        bx += (cdx / d) * (minD - d);
        bz += (cdz / d) * (minD - d);
      }
    }
  }

  assert.equal(reachedJail, true, `Bandit must smoothly navigate around Campfire & boulders and reach Jail gate (ended at ${bx.toFixed(1)}, ${bz.toFixed(1)})`);
});
