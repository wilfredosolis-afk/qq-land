import test from 'node:test';
import assert from 'node:assert/strict';
import {
  combineMovementInput,
  computeJoystickVector,
  computePinchZoomDelta,
} from './touchInput';

test('computeJoystickVector applies radial deadzone, clamps knob to pad radius, and scales analog speed smoothly', () => {
  // Inside deadzone -> zero movement, visual knob still tracks slight tilt
  const inside = computeJoystickVector(4, -3, 50, 0.14);
  assert.equal(inside.magnitude, 0);
  assert.equal(inside.x, 0);
  assert.equal(inside.z, 0);
  assert.equal(inside.outerEdge, false);

  // Mid-tilt forward (-Y) -> partial analog speed < 1
  const half = computeJoystickVector(0, -28, 50, 0.14);
  assert.ok(half.magnitude > 0.3 && half.magnitude < 0.7, `Expected mid magnitude, got ${half.magnitude}`);
  assert.ok(half.z < -0.3 && Math.abs(half.x) < 1e-6);
  assert.equal(half.outerEdge, false);

  // Dragged way past pad edge -> clamped cleanly to radius 50 and magnitude 1.0
  const far = computeJoystickVector(120, 90, 50, 0.14);
  assert.ok(Math.abs(Math.hypot(far.knobX, far.knobY) - 50) < 1e-6);
  assert.ok(Math.abs(far.magnitude - 1) < 1e-6);
  assert.equal(far.outerEdge, true);
});

test('combineMovementInput preserves analog touch speed and never exceeds unit magnitude on diagonals or dual input', () => {
  // Analog gentle touch only
  const gentle = combineMovementInput({ x: 0, z: 0 }, { x: 0.4, z: -0.3 });
  assert.ok(Math.abs(gentle.magnitude - 0.5) < 1e-6);
  assert.ok(Math.abs(gentle.x - 0.4) < 1e-6);
  assert.ok(Math.abs(gentle.z + 0.3) < 1e-6);

  // Diagonal keyboard input normalized to 1.0
  const diagKb = combineMovementInput({ x: 1, z: -1 }, { x: 0, z: 0 });
  assert.ok(Math.abs(diagKb.magnitude - 1) < 1e-6);

  // Simultaneous keyboard + full touch clamped to 1.0
  const both = combineMovementInput({ x: 1, z: 0 }, { x: 0.9, z: -0.4 });
  assert.ok(Math.abs(both.magnitude - 1) < 1e-6);
});

test('computePinchZoomDelta zooms in when fingers spread apart and zooms out when pinched together', () => {
  const spread = computePinchZoomDelta(100, 160, 0.025);
  assert.ok(spread < 0, 'Spreading fingers should decrease camera distance (zoom in)');
  const pinch = computePinchZoomDelta(160, 100, 0.025);
  assert.ok(pinch > 0, 'Pinching fingers together should increase camera distance (zoom out)');
  assert.equal(computePinchZoomDelta(120, 120, 0.025), 0);
});
