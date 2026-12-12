import test from 'node:test';
import assert from 'node:assert/strict';
import {
  IDLE_WAYFINDING_DELAY_SEC,
  MUSHROOM_BOUNCE_VELOCITY,
  MUSHROOM_SQUASH_DURATION_SEC,
  checkMushroomTrampolineBounce,
  checkSummitMushroomPlatform,
  computeBouncyMushrooms,
  evaluateWayfindingAssist,
  getRedPandaSummitMushroom,
  sampleMushroomSquash,
} from './valleyFeatures';
import {
  FROSTGLEN_POND_COORDS,
  FROSTGLEN_POND_RADIUS,
  GIANT_MUSHROOM_GROVE_COORDS,
  PLAYABLE_RADIUS,
  RAINBOW_WATERFALL_COVE_COORDS,
  WATER_LEVEL,
  WORLD_RADIUS,
  groundHeightAt,
  isInsidePlayableBounds,
  isOnFrozenSkatingPond,
  stepIceSkatingVelocity,
} from './terrain';
import { generateWorldLayout } from './qqGenerator';

test('expanded valley terrain includes Rainbow Waterfall Cove and Giant Mushroom Grove inside bounds', () => {
  const layout = generateWorldLayout('AURORA-420');
  assert.ok(PLAYABLE_RADIUS >= 150, `Expected expanded PLAYABLE_RADIUS >= 150, got ${PLAYABLE_RADIUS}`);
  assert.ok(WORLD_RADIUS >= 235, `Expected expanded WORLD_RADIUS >= 235, got ${WORLD_RADIUS}`);
  assert.equal(isInsidePlayableBounds(RAINBOW_WATERFALL_COVE_COORDS.x, RAINBOW_WATERFALL_COVE_COORDS.z), true);
  assert.equal(isInsidePlayableBounds(GIANT_MUSHROOM_GROVE_COORDS.x, GIANT_MUSHROOM_GROVE_COORDS.z), true);

  // Waterfall plunge pool sits cleanly below WATER_LEVEL while Giant Mushroom Grove sits elevated on dry ridge
  const covePoolY = groundHeightAt(
    RAINBOW_WATERFALL_COVE_COORDS.x,
    RAINBOW_WATERFALL_COVE_COORDS.z,
    layout.seedNumber,
  );
  const groveRidgeY = groundHeightAt(
    GIANT_MUSHROOM_GROVE_COORDS.x,
    GIANT_MUSHROOM_GROVE_COORDS.z,
    layout.seedNumber,
  );
  assert.ok(covePoolY < WATER_LEVEL - 0.3, `Expected waterfall cove plunge pool below water, got ${covePoolY}`);
  assert.ok(groveRidgeY > WATER_LEVEL + 2.0, `Expected elevated Giant Mushroom Grove ridge, got ${groveRidgeY}`);
});

test('computeBouncyMushrooms generates deterministic pink and cyan trampolines across Giant Mushroom Grove and valley', () => {
  const layout = generateWorldLayout('AURORA-420');
  const a1 = computeBouncyMushrooms(layout.seedNumber);
  const a2 = computeBouncyMushrooms(layout.seedNumber);
  assert.deepEqual(a1, a2);
  assert.ok(a1.length >= 25, `Expected >= 25 bouncy mushrooms across expanded valley, got ${a1.length}`);

  const groveMushrooms = a1.filter((m) => m.inGroveLandmark);
  assert.ok(groveMushrooms.length >= 8, 'Expected iconic Giant Mushroom Grove landmark cluster');
  assert.ok(a1.some((m) => m.color === 'pink'), 'Expected giant pink bouncy mushrooms');
  assert.ok(a1.some((m) => m.color === 'cyan'), 'Expected giant cyan bouncy mushrooms');

  for (const m of a1) {
    assert.equal(isInsidePlayableBounds(m.x, m.z), true);
    assert.ok(m.capTopY > m.y + 1.8);
    assert.ok(m.capRadius > 1.5);
  }
});

test('checkMushroomTrampolineBounce launches player high, respects cooldown, and sampleMushroomSquash animates elastically', () => {
  const layout = generateWorldLayout('AURORA-420');
  const mushrooms = computeBouncyMushrooms(layout.seedNumber);
  const target = mushrooms[0];

  // Landing on the cap crown launches upward with strong trampoline velocity
  const hit = checkMushroomTrampolineBounce({
    playerX: target.x + 0.2,
    playerY: target.capTopY + 0.1,
    playerZ: target.z - 0.1,
    playerVy: -5.2,
    mushrooms,
    cooldownSec: 0,
  });
  assert.equal(hit.bounced, true);
  assert.equal(hit.mushroom?.id, target.id);
  assert.ok(hit.launchVy >= MUSHROOM_BOUNCE_VELOCITY);

  // Cooldown suppresses double-triggering on consecutive frames
  const blocked = checkMushroomTrampolineBounce({
    playerX: target.x,
    playerY: target.capTopY,
    playerZ: target.z,
    playerVy: -2.0,
    mushrooms,
    cooldownSec: 0.2,
  });
  assert.equal(blocked.bounced, false);

  // Elastic squash-and-stretch returns cleanly to (1, 1) at bounds and deforms in between
  assert.deepEqual(sampleMushroomSquash(0), { scaleXZ: 1, scaleY: 1 });
  assert.deepEqual(sampleMushroomSquash(MUSHROOM_SQUASH_DURATION_SEC), { scaleXZ: 1, scaleY: 1 });
  const squashed = sampleMushroomSquash(0.08);
  assert.ok(squashed.scaleY < 0.95 && squashed.scaleXZ > 1.02, 'Expected initial squash compression');
});

test('evaluateWayfindingAssist stays quiet under 2.5s and points toward closest unfound QQ when idle', () => {
  const layout = generateWorldLayout('AURORA-420');
  const early = evaluateWayfindingAssist(0, 0, IDLE_WAYFINDING_DELAY_SEC - 0.1, layout.qqs, []);
  assert.equal(early.active, false);

  const active = evaluateWayfindingAssist(0, 0, IDLE_WAYFINDING_DELAY_SEC + 0.2, layout.qqs, []);
  assert.equal(active.active, true);
  assert.ok(active.targetQQId !== null);
  assert.ok(Math.abs(Math.hypot(active.dirX, active.dirZ) - 1) < 1e-5, 'Direction vector must be unit length');

  // Verify it picked the true closest uncollected QQ
  let minD = Infinity;
  let minId = '';
  for (const qq of layout.qqs) {
    const d = Math.hypot(qq.qqPosition.x, qq.qqPosition.z);
    if (d < minD) {
      minD = d;
      minId = qq.id;
    }
  }
  assert.equal(active.targetQQId, minId);

  // Once every QQ is collected, wayfinding assist turns off cleanly
  const allCollected = evaluateWayfindingAssist(
    0,
    0,
    5.0,
    layout.qqs,
    layout.qqs.map((q) => q.id),
  );
  assert.equal(allCollected.active, false);
});

test('Red Panda sits atop the tallest Giant Mushroom summit and every bounce staircase step is physically reachable', () => {
  const layout = generateWorldLayout('AURORA-420');
  const mushrooms = computeBouncyMushrooms(layout.seedNumber);
  const summit = getRedPandaSummitMushroom(layout.seedNumber);
  const redPanda = layout.qqs.find((q) => q.dna.archetype === 'qq_red_panda');
  assert.ok(redPanda, 'Expected QQ Red Panda in layout');
  assert.equal(redPanda.hidePlacement, 'on_top');
  assert.ok(Math.hypot(redPanda.qqPosition.x - summit.x, redPanda.qqPosition.z - summit.z) < 0.01);
  assert.ok(redPanda.qqPosition.y >= summit.domeCrownY);

  // Summit must be strictly the tallest bouncy mushroom and well above any normal ground jump (~1.65m)
  for (const m of mushrooms) {
    if (m.id !== summit.id) {
      assert.ok(
        summit.domeCrownY > m.domeCrownY,
        `Summit (${summit.domeCrownY.toFixed(2)}) must be taller than ${m.id} (${m.domeCrownY.toFixed(2)})`,
      );
    }
  }
  assert.ok(summit.domeCrownY - summit.y >= 8.5, 'Summit should sit high above the ridge');

  // Verify the 5-step spiral staircase (Steps 1..5): non-overlapping caps + physically reachable at normal walk speed (8.6 m/s)
  const steps = ([1, 2, 3, 4, 5] as const).map((s) => {
    const found = mushrooms.find((m) => m.courseStep === s);
    assert.ok(found, `Missing staircase mushroom step ${s}`);
    return found;
  });

  const g = 23.5;
  const walkSpeed = 8.6;
  // Step 1 must be reachable from a standard ground jump (apex 8.8^2 / (2*23.5) = 1.65m)
  const step1 = steps[0];
  const jumpApex = (8.8 * 8.8) / (2 * g);
  const step1Hit = checkMushroomTrampolineBounce({
    playerX: step1.x + step1.capRadius * 0.7,
    playerY: step1.y + jumpApex,
    playerZ: step1.z,
    playerVy: 0,
    mushrooms,
    cooldownSec: 0,
  });
  assert.equal(step1Hit.bounced, true, 'Step 1 entry mushroom must be reachable via normal jump from ground');

  for (let i = 0; i < 4; i++) {
    const cur = steps[i];
    const next = steps[i + 1];
    const centerDist = Math.hypot(next.x - cur.x, next.z - cur.z);
    // Caps must not overlap horizontally so upward jumps never clip the next cap's underside
    assert.ok(
      centerDist > cur.capRadius + next.capRadius + 0.5,
      `Caps overlap between step ${i + 1} and ${i + 2}: dist=${centerDist.toFixed(2)} vs sumR=${(cur.capRadius + next.capRadius).toFixed(2)}`,
    );

    const launchVy = MUSHROOM_BOUNCE_VELOCITY + Math.min(3.2, Math.max(0, (cur.scale - 1.0) * 2.2));
    const apexY = cur.domeCrownY + (launchVy * launchVy) / (2 * g);
    assert.ok(
      apexY > next.domeCrownY + 2.5,
      `Bounce apex (${apexY.toFixed(2)}) must comfortably clear step ${i + 2} crown (${next.domeCrownY.toFixed(2)})`,
    );

    const tUp = launchVy / g;
    const tDown = Math.sqrt((2 * (apexY - next.domeCrownY)) / g);
    const maxHorizReach = walkSpeed * (tUp + tDown);
    const requiredReach = Math.max(0, centerDist - next.capRadius * 0.7);
    assert.ok(
      maxHorizReach > requiredReach + 2.5,
      `Step ${i + 1} -> ${i + 2} should be comfortably reachable without sprint (reach ${maxHorizReach.toFixed(1)}m vs needed ${requiredReach.toFixed(1)}m)`,
    );
  }

  // Landing atop Step 5 (Summit) registers cleanly as a standable cushioned summit platform
  const summitLand = checkSummitMushroomPlatform(
    summit.x + 0.5,
    summit.domeCrownY + 0.05,
    summit.z - 0.3,
    -2.0,
    mushrooms,
  );
  assert.equal(summitLand.onSummit, true);
  assert.equal(summitLand.mushroom?.id, summit.id);
});

test('Frostglen frozen skating circle detects rink interior and produces smooth low-friction sliding and edge-carving', () => {
  // Center and interior are icy; snowdrift rim & Sanctuary are not
  assert.equal(isOnFrozenSkatingPond(FROSTGLEN_POND_COORDS.x, FROSTGLEN_POND_COORDS.z), true);
  assert.equal(
    isOnFrozenSkatingPond(FROSTGLEN_POND_COORDS.x + FROSTGLEN_POND_RADIUS - 0.4, FROSTGLEN_POND_COORDS.z),
    true,
  );
  assert.equal(
    isOnFrozenSkatingPond(FROSTGLEN_POND_COORDS.x + FROSTGLEN_POND_RADIUS + 0.5, FROSTGLEN_POND_COORDS.z),
    false,
  );
  assert.equal(isOnFrozenSkatingPond(0, 0), false);

  // Releasing movement input after sliding at 8 m/s coasts smoothly for over 1 second (unlike instant dry-ground stop)
  let vx = 8.0;
  let vz = 0;
  let coastDist = 0;
  for (let i = 0; i < 60; i++) {
    const dt = 1 / 60;
    const step = stepIceSkatingVelocity({
      vx,
      vz,
      targetVx: 0,
      targetVz: 0,
      moving: false,
      maxGroundSpeed: 8.6,
      dt,
    });
    vx = step.vx;
    vz = step.vz;
    coastDist += step.speed * dt;
  }
  assert.ok(vx > 2.5, `Expected strong coasting momentum after 1s on ice, got vx=${vx.toFixed(2)}`);
  assert.ok(coastDist > 4.5, `Expected player to glide several meters on ice, got ${coastDist.toFixed(2)}m`);

  // Sharp perpendicular carve triggers both carveSlip spray and lateral banking lean
  const carve = stepIceSkatingVelocity({
    vx: 8.5,
    vz: 0,
    targetVx: 0,
    targetVz: 8.6,
    moving: true,
    maxGroundSpeed: 8.6,
    dt: 0.016,
  });
  assert.ok(carve.carveSlip > 0.45, `Expected high carveSlip on 90° turn, got ${carve.carveSlip}`);
  assert.ok(Math.abs(carve.bankLean) > 0.7, `Expected clear skating lean on curve, got ${carve.bankLean}`);
  assert.ok(carve.vx > 7.8, 'Momentum carries sideways cleanly instead of snapping instantaneously');

  // Reversing direction triggers even stronger hockey-stop carve spray
  const stopCarve = stepIceSkatingVelocity({
    vx: 9.0,
    vz: 0,
    targetVx: -8.6,
    targetVz: 0,
    moving: true,
    maxGroundSpeed: 8.6,
    dt: 0.016,
  });
  assert.ok(stopCarve.carveSlip > 0.9, `Expected strong brake carveSlip, got ${stopCarve.carveSlip}`);
});
