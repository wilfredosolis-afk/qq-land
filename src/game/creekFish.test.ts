import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CREEK_FISH_PALETTE,
  generateCreekFishSchool,
  sampleCreekFishPose,
  sampleParadeLineTarget,
  sampleSilverSalmonPose,
} from './creekFish';
import { WATER_LEVEL, groundHeightAt } from './terrain';

test('generateCreekFishSchool is deterministic, varied in color and size, and stays submerged inside Crystal Creek', () => {
  const seedNum = 42026;
  const schoolA = generateCreekFishSchool(seedNum, 24);
  const schoolB = generateCreekFishSchool(seedNum, 24);

  assert.equal(schoolA.length, 24);
  assert.deepEqual(schoolA, schoolB);

  const uniqueColors = new Set(schoolA.map((f) => f.colorHex));
  assert.ok(uniqueColors.size >= 5, `Expected colorful fish variety, got ${uniqueColors.size} colors`);
  for (const c of uniqueColors) {
    assert.ok(CREEK_FISH_PALETTE.includes(c));
  }

  const scales = schoolA.map((f) => f.scale);
  const minScale = Math.min(...scales);
  const maxScale = Math.max(...scales);
  assert.ok(minScale < 0.6 && maxScale > 0.8, `Expected varied small fish sizes, got [${minScale}, ${maxScale}]`);

  // Every fish stays cleanly submerged below WATER_LEVEL and above the carved creek bed across time
  for (const fish of schoolA) {
    for (const t of [0, 2.5, 6.0, 11.4, 19.8]) {
      const pose = sampleCreekFishPose(fish, t);
      const bedY = groundHeightAt(pose.x, pose.z, seedNum);
      assert.ok(Number.isFinite(pose.x) && Number.isFinite(pose.y) && Number.isFinite(pose.z));
      assert.ok(Number.isFinite(pose.yaw));
      assert.ok(pose.y <= WATER_LEVEL - 0.09, `Fish ${fish.id} rose above water surface: y=${pose.y}`);
      assert.ok(
        bedY < WATER_LEVEL - 0.25,
        `Fish ${fish.id} swam outside carved creek bed at (${pose.x.toFixed(1)}, ${pose.z.toFixed(1)}), bedY=${bedY.toFixed(2)}`,
      );
      assert.ok(
        pose.y > bedY + 0.12,
        `Fish ${fish.id} clipped riverbed: y=${pose.y.toFixed(2)} vs bedY=${bedY.toFixed(2)}`,
      );
    }
  }
});

test('sampleSilverSalmonPose swims deterministically inside Crystal Creek and sampleParadeLineTarget tracks trail distance', () => {
  const seedNum = 42026;
  for (const t of [0, 3.2, 8.5, 16.4, 29.1]) {
    const p1 = sampleSilverSalmonPose(seedNum, t);
    const p2 = sampleSilverSalmonPose(seedNum, t);
    assert.deepEqual(p1, p2);
    const bedY = groundHeightAt(p1.x, p1.z, seedNum);
    assert.ok(p1.y <= WATER_LEVEL - 0.09);
    assert.ok(bedY < WATER_LEVEL - 0.3, `Silver Salmon left carved creek bed at t=${t}, bedY=${bedY}`);
    assert.ok(p1.y > bedY + 0.18);
  }

  // Straight trail heading +Z: player at (0, 10), older trail points back toward (0, 0)
  const trail = [
    { x: 0, z: 10 },
    { x: 0, z: 8 },
    { x: 0, z: 6 },
    { x: 0, z: 4 },
    { x: 0, z: 2 },
  ];
  const slot0 = sampleParadeLineTarget(trail, 2.0, 0, 10, 0);
  const slot1 = sampleParadeLineTarget(trail, 3.5, 0, 10, 0);
  const slot2 = sampleParadeLineTarget(trail, 5.0, 0, 10, 0);
  assert.ok(Math.abs(slot0.z - 8.0) < 1e-4 && slot0.dz > 0.99);
  assert.ok(Math.abs(slot1.z - 6.5) < 1e-4 && slot1.dz > 0.99);
  assert.ok(Math.abs(slot2.z - 5.0) < 1e-4 && slot2.dz > 0.99);
});
