/**
 * Pure touch & multi-device input calculations for QQ Land.
 * Decoupled from DOM/Three.js so analog deadzones, movement blending,
 * and pinch-to-zoom math are deterministically unit-tested.
 */

export interface JoystickOutput {
  /** Horizontal strafe input in [-1, 1] (negative = left, positive = right). */
  x: number;
  /** Forward/backward input in [-1, 1] (negative = forward, positive = backward). */
  z: number;
  /** Clamped visual knob offset X in pixels within [-maxRadius, maxRadius]. */
  knobX: number;
  /** Clamped visual knob offset Y in pixels within [-maxRadius, maxRadius]. */
  knobY: number;
  /** Effective normalized magnitude in [0, 1] after deadzone & response curve. */
  magnitude: number;
  /** True when pushed near the outer edge (>= 92%), useful for optional sprint assist. */
  outerEdge: boolean;
}

export function computeJoystickVector(
  dx: number,
  dy: number,
  maxRadius: number,
  deadzone = 0.14,
): JoystickOutput {
  const safeRadius = Math.max(1, maxRadius);
  const rawDist = Math.hypot(dx, dy);
  if (rawDist < 0.0001) {
    return { x: 0, z: 0, knobX: 0, knobY: 0, magnitude: 0, outerEdge: false };
  }

  const clampedDist = Math.min(rawDist, safeRadius);
  const nx = dx / rawDist;
  const ny = dy / rawDist;
  const knobX = nx * clampedDist;
  const knobY = ny * clampedDist;

  const norm = clampedDist / safeRadius;
  if (norm <= deadzone) {
    return { x: 0, z: 0, knobX, knobY, magnitude: 0, outerEdge: false };
  }

  // Smoothly rescale (deadzone..1] -> (0..1] with slight precision curve for gentle walking
  const linear = (norm - deadzone) / (1 - deadzone);
  const magnitude = Math.min(1, Math.pow(linear, 1.15));

  return {
    x: nx * magnitude,
    z: ny * magnitude,
    knobX,
    knobY,
    magnitude,
    outerEdge: norm >= 0.92,
  };
}

/**
 * Combines discrete keyboard input (WASD/Arrows) and analog touch joystick input.
 * Preserves analog speed (< 1.0) when using touch only, and clamps combined vector magnitude to <= 1.0.
 */
export function combineMovementInput(
  keyboard: { x: number; z: number },
  touch: { x: number; z: number },
): { x: number; z: number; magnitude: number } {
  const kLen = Math.hypot(keyboard.x, keyboard.z);
  const kx = kLen > 0.0001 ? keyboard.x / kLen : 0;
  const kz = kLen > 0.0001 ? keyboard.z / kLen : 0;

  const sumX = kx + touch.x;
  const sumZ = kz + touch.z;
  const sumLen = Math.hypot(sumX, sumZ);

  if (sumLen < 0.001) {
    return { x: 0, z: 0, magnitude: 0 };
  }
  if (sumLen > 1) {
    return { x: sumX / sumLen, z: sumZ / sumLen, magnitude: 1 };
  }
  return { x: sumX, z: sumZ, magnitude: sumLen };
}

/**
 * Computes camera distance delta for two-finger pinch-to-zoom.
 * Spreading fingers apart (nextDist > prevDist) zooms IN (negative delta).
 */
export function computePinchZoomDelta(
  prevDist: number,
  nextDist: number,
  sensitivity = 0.025,
): number {
  if (!Number.isFinite(prevDist) || !Number.isFinite(nextDist)) return 0;
  return (prevDist - nextDist) * sensitivity;
}
