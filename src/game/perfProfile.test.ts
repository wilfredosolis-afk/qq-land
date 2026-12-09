import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AdaptivePerfController,
  computeSnappedShadowOrigin,
  selectNearestLandmarkLight,
  selectPerformanceBudget,
  type LandmarkLightAnchor,
} from './perfProfile';

test('selectPerformanceBudget assigns iPad/tablet touch devices a lighter DPR, shadow, and PBR budget', () => {
  const ipad = selectPerformanceBudget({
    isSoftwareGl: false,
    isTouchDevice: true,
    devicePixelRatio: 2,
    hardwareConcurrency: 6,
    viewportWidth: 1180,
  });
  const desktop = selectPerformanceBudget({
    isSoftwareGl: false,
    isTouchDevice: false,
    devicePixelRatio: 2,
    hardwareConcurrency: 8,
    viewportWidth: 1440,
  });
  const software = selectPerformanceBudget({
    isSoftwareGl: true,
    isTouchDevice: false,
    devicePixelRatio: 2,
  });

  assert.equal(ipad.tier, 'tablet_mobile');
  assert.ok(ipad.initialDpr <= 1.25 && ipad.maxDpr <= 1.35);
  assert.equal(ipad.antialias, false);
  assert.equal(ipad.shadowMapSize, 768);
  assert.equal(ipad.shadowUpdateInterval, 2);
  assert.equal(ipad.lightweightPbr, true);
  assert.ok(ipad.terrainSegments < desktop.terrainSegments);

  assert.equal(desktop.tier, 'desktop');
  assert.equal(desktop.maxDpr, 2);
  assert.equal(desktop.antialias, true);
  assert.equal(desktop.shadowMapSize, 1024);
  assert.equal(desktop.lightweightPbr, false);

  assert.equal(software.tier, 'software_gl');
  assert.equal(software.initialDpr, 1);
  assert.equal(software.shadowMapSize, 0);
});

test('AdaptivePerfController steps down DPR on sustained slow frames and recovers when smooth', () => {
  const budget = selectPerformanceBudget({
    isSoftwareGl: false,
    isTouchDevice: true,
    devicePixelRatio: 2,
    viewportWidth: 1024,
  });
  const ctrl = new AdaptivePerfController(budget);
  const startDpr = ctrl.getDpr();

  // Simulate ~3.5 seconds of sluggish 36ms frames (~27fps)
  let lowered: number | null = null;
  for (let i = 0; i < 100; i++) {
    const res = ctrl.sampleFrame(36);
    if (res !== null) lowered = res;
  }
  assert.ok(lowered !== null && lowered < startDpr, 'DPR should step down under heavy frame time');
  assert.ok(ctrl.getDpr() >= budget.minDpr, 'DPR must never drop below minDpr');

  // Simulate ~5 seconds of smooth 14ms frames (~70fps)
  let recovered: number | null = null;
  for (let i = 0; i < 360; i++) {
    const res = ctrl.sampleFrame(14);
    if (res !== null) recovered = res;
  }
  assert.ok(recovered !== null && recovered > (lowered ?? 0), 'DPR should recover when frames become fast');
  assert.ok(ctrl.getDpr() <= budget.maxDpr, 'DPR must never exceed maxDpr');
});

test('selectNearestLandmarkLight picks the closest biome landmark anchor to the player', () => {
  const anchors: LandmarkLightAnchor[] = [
    { id: 'arch', x: 0, y: 5.2, z: -5.6, color: 0xffcb77, intensity: 5.5, distance: 24 },
    { id: 'mushroom', x: -28, y: 4.5, z: -24, color: 0xb994ff, intensity: 4.2, distance: 26 },
    { id: 'jail', x: 52, y: 3.2, z: -58, color: 0x8b5cf6, intensity: 5.2, distance: 22 },
  ];

  assert.equal(selectNearestLandmarkLight(2, -4, anchors)?.id, 'arch');
  assert.equal(selectNearestLandmarkLight(-26, -20, anchors)?.id, 'mushroom');
  assert.equal(selectNearestLandmarkLight(48, -54, anchors)?.id, 'jail');
});

test('computeSnappedShadowOrigin quantizes coordinates to exact shadow-map texel steps', () => {
  const frustumHalf = 26;
  const mapSize = 768;
  const texel = (frustumHalf * 2) / mapSize;

  const a = computeSnappedShadowOrigin(10.01, -4.01, frustumHalf, mapSize);
  const b = computeSnappedShadowOrigin(10.02, -4.02, frustumHalf, mapSize);
  assert.equal(a.x, b.x);
  assert.equal(a.z, b.z);
  assert.ok(Math.abs(a.x - 10.01) <= texel * 0.51);
  assert.ok(Math.abs(a.z - -4.01) <= texel * 0.51);
});
