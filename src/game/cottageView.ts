export interface CottageTransform {
  x: number;
  y: number;
  z: number;
  yaw: number;
}

export interface WindowPeekGeometry {
  /** World-space point directly in front of the picture window where the player stands to peek. */
  standPoint: { x: number; y: number; z: number };
  /** World-space center of the picture window opening. */
  windowCenter: { x: number; y: number; z: number };
  /** World-space outward unit normal pointing out from the front window wall. */
  outwardNormal: { x: number; z: number };
  /** World-space position of the cozy dining table inside the cottage. */
  tableTarget: { x: number; y: number; z: number };
  /** World-space exterior camera position right outside the window glass looking in. */
  peekCamPos: { x: number; y: number; z: number };
}

/**
 * Local-space landmarks of the Otter Family Cottage (`buildOtterFamilyCottageRig`):
 * Front wall lies at local +Z = +1.95; panoramic picture window spans local X = -0.25..+1.85
 * (center X = +0.80, Y = +1.70); oak dinner table sits just behind the window at (0.76, 1.18, 0.28).
 */
export const OTTER_COTTAGE_LOCAL = {
  windowCenter: { x: 0.76, y: 1.7, z: 1.96 },
  tableTarget: { x: 0.76, y: 1.16, z: 0.12 },
  standLocal: { x: -0.05, y: 0, z: 3.12 },
  peekCamLocal: { x: 0.76, y: 1.74, z: 2.52 },
  /** Maximum horizontal distance from standPoint to offer the Peek Window prompt. */
  interactRadius: 3.45,
  /** Maximum horizontal distance from window center before peeking automatically closes if pushed. */
  maxPeekDistance: 5.5,
  /** Max yaw/pitch look-around angles (radians) while peering through the window pane. */
  maxPeekYawRad: 0.36,
  maxPeekPitchRad: 0.18,
} as const;

/**
 * Transforms a local cottage point (lx, ly, lz) into world coordinates using Three.js Y-rotation convention.
 */
export function cottageLocalToWorld(
  cottage: CottageTransform,
  lx: number,
  ly: number,
  lz: number,
): { x: number; y: number; z: number } {
  const c = Math.cos(cottage.yaw);
  const s = Math.sin(cottage.yaw);
  return {
    x: cottage.x + lx * c + lz * s,
    y: cottage.y + ly,
    z: cottage.z - lx * s + lz * c,
  };
}

/**
 * Computes exact world-space coordinates for standing outside the Otter Family Cottage window,
 * positioning the exterior peek camera cleanly outside the glass pane, and aiming at the dinner table.
 */
export function computeWindowViewGeometry(cottage: CottageTransform): WindowPeekGeometry {
  const s = Math.sin(cottage.yaw);
  const c = Math.cos(cottage.yaw);
  return {
    standPoint: cottageLocalToWorld(
      cottage,
      OTTER_COTTAGE_LOCAL.standLocal.x,
      OTTER_COTTAGE_LOCAL.standLocal.y,
      OTTER_COTTAGE_LOCAL.standLocal.z,
    ),
    windowCenter: cottageLocalToWorld(
      cottage,
      OTTER_COTTAGE_LOCAL.windowCenter.x,
      OTTER_COTTAGE_LOCAL.windowCenter.y,
      OTTER_COTTAGE_LOCAL.windowCenter.z,
    ),
    outwardNormal: { x: s, z: c },
    tableTarget: cottageLocalToWorld(
      cottage,
      OTTER_COTTAGE_LOCAL.tableTarget.x,
      OTTER_COTTAGE_LOCAL.tableTarget.y,
      OTTER_COTTAGE_LOCAL.tableTarget.z,
    ),
    peekCamPos: cottageLocalToWorld(
      cottage,
      OTTER_COTTAGE_LOCAL.peekCamLocal.x,
      OTTER_COTTAGE_LOCAL.peekCamLocal.y,
      OTTER_COTTAGE_LOCAL.peekCamLocal.z,
    ),
  };
}

/**
 * Returns true when the player stands close enough in front of the cottage's picture window
 * (on the exterior front side, not behind the back wall) to peek inside.
 */
export function isPlayerNearCottageWindow(
  playerX: number,
  playerZ: number,
  geom: WindowPeekGeometry,
): boolean {
  const distToStand = Math.hypot(playerX - geom.standPoint.x, playerZ - geom.standPoint.z);
  if (distToStand > OTTER_COTTAGE_LOCAL.interactRadius) return false;

  // Verify player is on the outside (positive outward normal half-space) of the window wall
  const dx = playerX - geom.windowCenter.x;
  const dz = playerZ - geom.windowCenter.z;
  const frontDot = dx * geom.outwardNormal.x + dz * geom.outwardNormal.z;
  return frontDot > 0.25;
}

/**
 * Clamps manual mouse/touch look-around offsets while peering through the window
 * so the camera stays framed inside the glass opening without clipping into timber jambs.
 */
export function clampPeekLookOffset(
  yawOffset: number,
  pitchOffset: number,
): { yaw: number; pitch: number } {
  const maxY = OTTER_COTTAGE_LOCAL.maxPeekYawRad;
  const maxP = OTTER_COTTAGE_LOCAL.maxPeekPitchRad;
  return {
    yaw: Math.max(-maxY, Math.min(maxY, yawOffset)),
    pitch: Math.max(-maxP, Math.min(maxP, pitchOffset)),
  };
}
