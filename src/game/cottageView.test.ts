import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clampPeekLookOffset,
  computeWindowViewGeometry,
  cottageLocalToWorld,
  isPlayerNearCottageWindow,
  OTTER_COTTAGE_LOCAL,
} from './cottageView';

test('computeWindowViewGeometry places peek camera outside the window aimed cleanly at the interior dinner table', () => {
  const cottage = { x: -18.5, y: 1.4, z: -13.5, yaw: 0.72 };
  const geom = computeWindowViewGeometry(cottage);

  // Outward normal should be unit length
  const nLen = Math.hypot(geom.outwardNormal.x, geom.outwardNormal.z);
  assert.ok(Math.abs(nLen - 1) < 1e-6);

  // Peek camera must sit OUTSIDE the window glass along outwardNormal
  const camRelX = geom.peekCamPos.x - geom.windowCenter.x;
  const camRelZ = geom.peekCamPos.z - geom.windowCenter.z;
  const camFrontDot = camRelX * geom.outwardNormal.x + camRelZ * geom.outwardNormal.z;
  assert.ok(camFrontDot > 0.5 && camFrontDot < 1.2, `expected peek cam outside glass, got dot=${camFrontDot}`);

  // Dinner table target must sit INSIDE the cottage behind the window pane
  const tableRelX = geom.tableTarget.x - geom.windowCenter.x;
  const tableRelZ = geom.tableTarget.z - geom.windowCenter.z;
  const tableFrontDot = tableRelX * geom.outwardNormal.x + tableRelZ * geom.outwardNormal.z;
  assert.ok(tableFrontDot < -1.0, `expected table inside cottage behind window, got dot=${tableFrontDot}`);

  // Camera sits slightly higher than the table so viewer looks gently down onto the bowls & otters
  assert.ok(geom.peekCamPos.y > geom.tableTarget.y + 0.35);
});

test('isPlayerNearCottageWindow detects players standing outside the window and rejects back-wall or distant positions', () => {
  const cottage = { x: -20, y: 0.8, z: -14, yaw: 1.1 };
  const geom = computeWindowViewGeometry(cottage);

  // Standing directly at the window stand point -> true
  assert.equal(isPlayerNearCottageWindow(geom.standPoint.x, geom.standPoint.z, geom), true);

  // Standing 1.5m to the side of the window outside -> still true
  const sideOutside = cottageLocalToWorld(cottage, 1.8, 0, 3.1);
  assert.equal(isPlayerNearCottageWindow(sideOutside.x, sideOutside.z, geom), true);

  // Standing behind the cottage back wall -> false
  const behindWall = cottageLocalToWorld(cottage, 0.8, 0, -2.5);
  assert.equal(isPlayerNearCottageWindow(behindWall.x, behindWall.z, geom), false);

  // Standing far away in front -> false
  const farAway = cottageLocalToWorld(cottage, 0.8, 0, 12.0);
  assert.equal(isPlayerNearCottageWindow(farAway.x, farAway.z, geom), false);
});

test('clampPeekLookOffset keeps manual window look-around safely inside window framing bounds', () => {
  const clampedHigh = clampPeekLookOffset(2.5, 1.4);
  assert.equal(clampedHigh.yaw, OTTER_COTTAGE_LOCAL.maxPeekYawRad);
  assert.equal(clampedHigh.pitch, OTTER_COTTAGE_LOCAL.maxPeekPitchRad);

  const clampedLow = clampPeekLookOffset(-2.5, -1.4);
  assert.equal(clampedLow.yaw, -OTTER_COTTAGE_LOCAL.maxPeekYawRad);
  assert.equal(clampedLow.pitch, -OTTER_COTTAGE_LOCAL.maxPeekPitchRad);

  const mid = clampPeekLookOffset(0.12, -0.06);
  assert.equal(mid.yaw, 0.12);
  assert.equal(mid.pitch, -0.06);
});
