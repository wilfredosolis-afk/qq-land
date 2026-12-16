import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BANDIT_JAIL_DEPOSIT_RADIUS,
  DIVINE_DETECT_RADIUS,
  canBanditDetectDivine,
  computeBanditHideoutColliders,
  computeCreatureForwardYaw,
  computeFlankingEscapeTarget,
  computeInterceptTarget,
  findNearestCoverSpot,
  findResourceForDivine,
  findResourceToBury,
  getBanditHideoutExitTarget,
  getBanditJailApproachTarget,
  isInsideBanditHideout,
  isLineOccludedByObstacle,
  lerpAngle,
  resolveDivineBanditAttack,
  steerBanditAroundObstacles,
} from './banditAI';
import { BANDIT_JAIL_COORDS, PLAYABLE_RADIUS, banditHideoutDirtWeightAt } from './terrain';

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

test('Bandit Hideout colliders stay inside playable bounds, keep South gateway wide open, and Bandit enters from all 4 quadrants', () => {
  const jail = BANDIT_JAIL_COORDS;
  const rawColliders = computeBanditHideoutColliders(jail.x, jail.z);
  assert.ok(rawColliders.length >= 20, 'Expected full palisade, arch, watchtower, stash & cage colliders');

  for (const col of rawColliders) {
    assert.ok(
      Math.hypot(col.x, col.z) + col.r < PLAYABLE_RADIUS - 4,
      `Hideout collider (${col.x.toFixed(1)}, ${col.z.toFixed(1)}) must stay inside playable bounds`,
    );
  }
  // Wide South front gateway driveway must remain completely clear (radius >= 2.8m around center)
  for (const col of rawColliders) {
    const dGate = Math.hypot(col.x - jail.x, col.z - (jail.z + 6.6));
    assert.ok(dGate - col.r > 2.8, `South gateway arch driveway blocked by collider at (${col.x}, ${col.z})`);
  }
  // Dirt clearing covers courtyard & feathers to 0 far away
  assert.ok(banditHideoutDirtWeightAt(jail.x, jail.z) > 0.9);
  assert.ok(banditHideoutDirtWeightAt(jail.x, jail.z + 10) > 0.5);
  assert.equal(banditHideoutDirtWeightAt(0, 0), 0);

  // Verify fleeing Bandit enters through the open South gateway from SW, SE, NW, and directly North behind palisade!
  const obstacles = rawColliders.map((c) => ({ x: c.x, z: c.z, radius: c.r }));
  const starts = [
    { label: 'SW', x: jail.x - 18, z: jail.z + 18 },
    { label: 'SE', x: jail.x + 14, z: jail.z + 18 },
    { label: 'NW', x: jail.x - 18, z: jail.z - 12 },
    { label: 'North-Behind-Palisade', x: jail.x - 6, z: jail.z - 12 },
  ];

  for (const start of starts) {
    let bx = start.x;
    let bz = start.z;
    let reached = false;
    for (let step = 0; step < 360; step++) {
      if (Math.hypot(jail.x - bx, jail.z - bz) < BANDIT_JAIL_DEPOSIT_RADIUS) {
        reached = true;
        break;
      }
      const goal = getBanditJailApproachTarget({ x: bx, z: bz }, jail);
      const dx = goal.x - bx;
      const dz = goal.z - bz;
      const dist = Math.hypot(dx, dz) || 1;
      const steered = steerBanditAroundObstacles(
        { x: bx, z: bz },
        { x: dx / dist, z: dz / dist },
        obstacles,
        {
          banditRadius: 0.48,
          lookAhead: 4.0,
          ignoreGoalCenter: jail,
          ignoreGoalRadius: 2.2,
          preferredSide: 1,
        },
      );
      bx += steered.x * 8.5 * 0.05;
      bz += steered.z * 8.5 * 0.05;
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
    assert.equal(
      reached,
      true,
      `Bandit starting from ${start.label} must reach Jail gate cleanly (ended at ${bx.toFixed(1)}, ${bz.toFixed(1)})`,
    );
  }
});

test('Bandit cleanly exits the Hideout courtyard after jailing a QQ from every interior spot without snagging on braziers or gate', () => {
  const jail = BANDIT_JAIL_COORDS;
  const rawColliders = computeBanditHideoutColliders(jail.x, jail.z);
  const obstacles = rawColliders.map((c) => ({ x: c.x, z: c.z, radius: c.r }));

  // Inside/outside classification sanity checks
  assert.equal(isInsideBanditHideout({ x: jail.x, z: jail.z + 4.1 }, jail), true);
  assert.equal(isInsideBanditHideout({ x: jail.x - 3.6, z: jail.z + 1.8 }, jail), true);
  assert.equal(isInsideBanditHideout({ x: jail.x, z: jail.z + 9.2 }, jail), false);
  assert.equal(isInsideBanditHideout({ x: jail.x - 5.2, z: jail.z + 7.2 }, jail), false);

  // Representative & adversarial interior positions (including exact post-deposit & behind-West-brazier pockets)
  const interiorSpots = [
    { label: 'FrontCenter', dx: 0, dz: 4.1 },
    { label: 'FrontLeft', dx: -1.6, dz: 3.8 },
    { label: 'FrontRight', dx: 1.6, dz: 3.8 },
    { label: 'BehindWestBrazier', dx: -3.6, dz: 1.8 },
    { label: 'DeepWestPocket', dx: -4.4, dz: 2.6 },
    { label: 'WestSignpostCorner', dx: -5.2, dz: 4.1 },
    { label: 'BehindEastBrazier', dx: 3.6, dz: 1.8 },
    { label: 'DeepEastPocket', dx: 4.6, dz: 2.9 },
    { label: 'EastCorner', dx: 5.0, dz: 4.3 },
    { label: 'WestAlleyMid', dx: -4.8, dz: -0.6 },
    { label: 'WestBehindWatchtowerGap', dx: -3.4, dz: -2.2 },
    { label: 'BehindCageNorth', dx: 0.0, dz: -4.5 },
    { label: 'BehindCageNE', dx: 2.2, dz: -4.0 },
    { label: 'EastAlleyMid', dx: 3.8, dz: 0.0 },
  ];

  // Every compass patrol/chase direction (SW toward Sanctuary, W, NW, N, SE, S)
  const patrolTargets = [
    { label: 'SW-Sanctuary', x: 0, z: 0 },
    { label: 'WNW-Patrol', x: jail.x - 110, z: jail.z - 12 },
    { label: 'W-Patrol', x: jail.x - 95, z: jail.z + 18 },
    { label: 'NW-Node', x: jail.x - 45, z: jail.z - 25 },
    { label: 'N-BehindJail', x: jail.x - 4, z: jail.z - 18 },
    { label: 'NE-Flank', x: jail.x + 18, z: jail.z - 12 },
    { label: 'W-CloseOutside', x: jail.x - 13, z: jail.z + 2 },
    { label: 'S-Creek', x: jail.x, z: jail.z + 60 },
    { label: 'SE-Flank', x: jail.x + 28, z: jail.z + 36 },
  ];

  for (const spot of interiorSpots) {
    for (const target of patrolTargets) {
      let bx = jail.x + spot.dx;
      let bz = jail.z + spot.dz;
      let escaped = false;
      for (let step = 0; step < 260; step++) {
        const distFromJail = Math.hypot(bx - jail.x, bz - jail.z);
        if (distFromJail >= 12.0 && !isInsideBanditHideout({ x: bx, z: bz }, jail, 1.0)) {
          escaped = true;
          break;
        }
        const exitGoal = getBanditHideoutExitTarget({ x: bx, z: bz }, jail, target);
        const goal = exitGoal ?? target;
        const dx = goal.x - bx;
        const dz = goal.z - bz;
        const dist = Math.hypot(dx, dz) || 1;
        const steered = steerBanditAroundObstacles(
          { x: bx, z: bz },
          { x: dx / dist, z: dz / dist },
          obstacles,
          {
            banditRadius: 0.48,
            lookAhead: exitGoal ? 2.2 : 3.4,
            clearance: exitGoal ? 0.2 : 0.55,
            preferredSide: 1,
          },
        );
        bx += steered.x * 6.5 * 0.05;
        bz += steered.z * 6.5 * 0.05;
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
      assert.equal(
        escaped,
        true,
        `Bandit starting at ${spot.label} heading to ${target.label} must exit Hideout cleanly (ended at rel ${(bx - jail.x).toFixed(1)}, ${(bz - jail.z).toFixed(1)})`,
      );
    }
  }

  // Also verify direct pursuit inside the unobstructed front-gate pocket is preserved
  assert.equal(
    getBanditHideoutExitTarget({ x: jail.x - 1.0, z: jail.z + 4.4 }, jail, { x: jail.x + 1.0, z: jail.z + 5.2 }),
    null,
  );
  // And a Bandit carrying a QQ from side pockets behind the West brazier / alley still reaches deposit range
  for (const [startDx, startDz] of [
    [-5.2, 1.8],
    [-4.5, -1.8],
    [-4.5, -0.9],
    [4.6, 1.8],
  ]) {
    let fx = jail.x + startDx;
    let fz = jail.z + startDz;
    let deposited = false;
    for (let step = 0; step < 240; step++) {
      if (Math.hypot(jail.x - fx, jail.z - fz) < BANDIT_JAIL_DEPOSIT_RADIUS) {
        deposited = true;
        break;
      }
      const goal = getBanditJailApproachTarget({ x: fx, z: fz }, jail);
      const dx = goal.x - fx;
      const dz = goal.z - fz;
      const dist = Math.hypot(dx, dz) || 1;
      const steered = steerBanditAroundObstacles(
        { x: fx, z: fz },
        { x: dx / dist, z: dz / dist },
        obstacles,
        { banditRadius: 0.48, lookAhead: 2.2, clearance: 0.2, ignoreGoalCenter: jail, ignoreGoalRadius: 2.2, preferredSide: 1 },
      );
      fx += steered.x * 8.5 * 0.05;
      fz += steered.z * 8.5 * 0.05;
      for (const obs of obstacles) {
        const cdx = fx - obs.x;
        const cdz = fz - obs.z;
        const minD = obs.radius + 0.48;
        const d = Math.hypot(cdx, cdz);
        if (d < minD && d > 0.001) {
          fx += (cdx / d) * (minD - d);
          fz += (cdz / d) * (minD - d);
        }
      }
    }
    assert.equal(deposited, true, `Carrying Bandit starting at rel (${startDx}, ${startDz}) must still deposit (ended at rel ${(fx - jail.x).toFixed(1)}, ${(fz - jail.z).toFixed(1)})`);
  }
});
