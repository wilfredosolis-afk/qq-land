/**
 * PeerJS Co-op state-broadcast, snapshot cloning, and entity/remote-player interpolation helpers.
 * Uses pure structural transform interfaces (zero Three.js runtime imports) so it stays
 * directly unit-testable in Node and cleanly maps to Roblox Server/Client replication later.
 */

import {
  COOP_SYNC_INTERVAL_SEC,
  interpolatePlayerPose,
  lerpAngleShortest,
  type CoopMessage,
  type CoopPlayerPose,
  type CoopRole,
  type CoopWorldSnapshot,
} from './coopProtocol';
import { evaluateEmoteMotion } from './cosmetics';
import { cloneDailyBountyBoard, createDailyBountyBoard, getLocalDayKey } from './dailyBounties';
import { getDanceBeat } from './partyDance';
import type { GameRulesState } from './rules';
import { cloneShopInventoryState } from './shopCatalog';
import type {
  DivineForagerState,
  GameMode,
  ResourceKind,
  ThiefStatus,
  TimeOfDay,
} from './types';

export interface SpatialTransformTarget {
  x: number;
  y: number;
  z: number;
  yaw: number;
}

export interface Vec3Like {
  x: number;
  y: number;
  z: number;
  set: (x: number, y: number, z: number) => unknown;
}

export interface ScaleLike {
  x: number;
  y: number;
  z: number;
  setScalar: (s: number) => unknown;
}

export interface EulerLike {
  x: number;
  y: number;
  z: number;
}

export interface Object3DLike {
  position: Vec3Like;
  rotation: EulerLike;
  scale: ScaleLike;
  visible: boolean;
  userData: Record<string, unknown>;
}

export interface RemotePlayerRigLike {
  root: Object3DLike;
  bodyPivot: Object3DLike;
  leftLeg: Object3DLike;
  rightLeg: Object3DLike;
  leftArm: Object3DLike;
  rightArm: Object3DLike;
  scarfTail: Object3DLike;
  crownSparks: Object3DLike[];
  shadowDisc: Object3DLike;
  wardDome: Object3DLike;
}

export interface GuestThiefRigLike {
  root: Object3DLike;
  bodyGroup: Object3DLike;
  legs: Object3DLike[];
  tail: Object3DLike;
  stunStarsGroup: Object3DLike;
}

export interface GuestDivineRigEntryLike {
  id: string;
  foragerState: DivineForagerState;
  curX: number;
  curY: number;
  curZ: number;
  curYaw: number;
  phase: number;
  rig: { root: Object3DLike };
}

export interface BuildCoopSnapshotInput {
  seq: number;
  elapsedSec: number;
  gameMode: GameMode;
  timeOfDay: TimeOfDay;
  p1: CoopPlayerPose;
  p2: CoopPlayerPose | null;
  thief: {
    x: number;
    y: number;
    z: number;
    yaw: number;
    state: ThiefStatus['state'];
    stolenQQId: string | null;
    stunRemainingSec: number;
    isHiding: boolean;
  };
  rules: GameRulesState;
  openedPropIds: string[];
  revealedQQIds: string[];
  beckonedQQIds?: string[];
  resources: Array<{ id: string; collected: boolean; buried: boolean }>;
  droppedResources: Array<{ id: string; kind: ResourceKind; x: number; y: number; z: number }>;
  divines: CoopWorldSnapshot['divines'];
  fieldShrineCooldowns: number[];
  penguinKioskCooldown?: number;
  partyActive: boolean;
  partySpotlight: { qqName: string; danceLabel: string } | null;
}

export function lerpScalar(a: number, b: number, alpha: number): number {
  return a + (b - a) * alpha;
}

/**
 * Produces an isolated deep clone of `RulesState` for network snapshots and Guest application
 * so neither side mutates shared arrays or nested objects.
 */
export function cloneRulesStateForCoop(rules: GameRulesState): GameRulesState {
  return {
    ...rules,
    collectedIds: [...rules.collectedIds],
    carryingIds: [...rules.carryingIds],
    securedIds: [...rules.securedIds],
    jailedIds: [...rules.jailedIds],
    droppedQQs: rules.droppedQQs.map((d) => ({ ...d })),
    revealedIds: [...rules.revealedIds],
    equippedSlots: [...rules.equippedSlots],
    slotCooldowns: [...rules.slotCooldowns],
    activeBuffs: { ...rules.activeBuffs },
    resonance: { ...rules.resonance },
    unlockedRiddleIds: [...rules.unlockedRiddleIds],
    triggeredEvents: [...rules.triggeredEvents],
    chosenChoices: [...rules.chosenChoices],
    collectedWildflowers: [...rules.collectedWildflowers],
    completedCottageQuests: [...rules.completedCottageQuests],
    installedArtDecoIds: [...rules.installedArtDecoIds],
    shopInventory: cloneShopInventoryState(rules.shopInventory),
    sideQuests: {
      quests: Object.fromEntries(
        Object.entries(rules.sideQuests.quests).map(([id, q]) => [
          id,
          { ...q, counts: { ...q.counts } },
        ]),
      ),
    },
    collectedSunfireDateIds: [...rules.collectedSunfireDateIds],
    oasisLanternInstalled: Boolean(rules.oasisLanternInstalled),
    collectedFrostberryIds: [...rules.collectedFrostberryIds],
    hasPolarBearScoop: Boolean(rules.hasPolarBearScoop),
    iceFountainInstalled: Boolean(rules.iceFountainInstalled),
    guardianStyle: { ...rules.guardianStyle },
    p2GuardianStyle: { ...rules.p2GuardianStyle },
    equippedQQAccessories: { ...(rules.equippedQQAccessories ?? {}) },
    dailyBounties: rules.dailyBounties
      ? cloneDailyBountyBoard(rules.dailyBounties)
      : createDailyBountyBoard(getLocalDayKey()),
  };
}

/**
 * Pure Host-side `CoopWorldSnapshot` assembler.
 */
export function buildCoopWorldSnapshotPayload(input: BuildCoopSnapshotInput): CoopWorldSnapshot {
  return {
    seq: input.seq,
    elapsedSec: input.elapsedSec,
    gameMode: input.gameMode,
    timeOfDay: input.timeOfDay,
    p1: { ...input.p1 },
    p2: input.p2 ? { ...input.p2 } : null,
    thief: { ...input.thief },
    rules: cloneRulesStateForCoop(input.rules),
    openedPropIds: [...input.openedPropIds],
    revealedQQIds: [...input.revealedQQIds],
    beckonedQQIds: input.beckonedQQIds ? [...input.beckonedQQIds] : [],
    resources: input.resources.map((r) => ({ ...r })),
    droppedResources: input.droppedResources.map((d) => ({ ...d })),
    divines: input.divines.map((d) => ({ ...d })),
    fieldShrineCooldowns: [...input.fieldShrineCooldowns],
    penguinKioskCooldown: input.penguinKioskCooldown ?? 0,
    partyActive: input.partyActive,
    partySpotlight: input.partySpotlight ? { ...input.partySpotlight } : null,
  };
}

/**
 * Steps the throttled ~18 Hz PeerJS broadcast timer and fires either Host world state
 * or Guest player pose when connected and not in local preview mode.
 */
export function stepCoopNetworkBroadcast(params: {
  coopSyncTimer: number;
  dt: number;
  coopRole: CoopRole;
  coopPeerConnected: boolean;
  coopPreviewMode: boolean;
  localPose: CoopPlayerPose;
  buildSnapshot: () => CoopWorldSnapshot;
  send: (msg: CoopMessage) => void;
  intervalSec?: number;
}): number {
  const interval = params.intervalSec ?? COOP_SYNC_INTERVAL_SEC;
  const nextTimer = params.coopSyncTimer + params.dt;
  if (nextTimer < interval || !params.coopPeerConnected || params.coopPreviewMode) {
    return nextTimer;
  }

  if (params.coopRole === 'host') {
    params.send({
      type: 'coop:state',
      snapshot: params.buildSnapshot(),
    });
  } else if (params.coopRole === 'guest') {
    params.send({
      type: 'coop:guest_pose',
      pose: { ...params.localPose },
    });
  }
  return 0;
}

/**
 * Smoothly interpolates Bandit and autonomous Divine forager transforms on the Guest client
 * from incoming Host snapshots.
 */
export function stepGuestWorldEntitiesInterpolation(params: {
  dt: number;
  timeSec: number;
  partyActive: boolean;
  thiefX: number;
  thiefZ: number;
  thiefYaw: number;
  thiefState: ThiefStatus['state'];
  thiefStridePhase: number;
  guestThiefTarget: SpatialTransformTarget | null;
  thiefRig: GuestThiefRigLike;
  campSecuredRigs: GuestDivineRigEntryLike[];
  guestDivineTargets: ReadonlyMap<string, SpatialTransformTarget>;
  hazardWardSec: number;
  localWardDome: Object3DLike;
}): {
  thiefX: number;
  thiefZ: number;
  thiefYaw: number;
  thiefStridePhase: number;
} {
  const { dt, timeSec, partyActive, guestThiefTarget, thiefRig, campSecuredRigs, guestDivineTargets } =
    params;
  const alpha = 1 - Math.exp(-14 * dt);

  let thiefX = params.thiefX;
  let thiefZ = params.thiefZ;
  let thiefYaw = params.thiefYaw;
  let thiefStridePhase = params.thiefStridePhase;

  if (guestThiefTarget) {
    thiefX = lerpScalar(thiefX, guestThiefTarget.x, alpha);
    thiefZ = lerpScalar(thiefZ, guestThiefTarget.z, alpha);
    const nextY = lerpScalar(thiefRig.root.position.y, guestThiefTarget.y, alpha);
    thiefYaw = lerpAngleShortest(thiefYaw, guestThiefTarget.yaw, alpha);
    thiefRig.root.position.set(thiefX, nextY, thiefZ);
    thiefRig.root.rotation.y = thiefYaw;
    thiefRig.bodyGroup.scale.y = params.thiefState === 'hiding' ? 0.65 : 1.0;
    const moveAmt = Math.hypot(guestThiefTarget.x - thiefX, guestThiefTarget.z - thiefZ);
    thiefStridePhase += dt * (moveAmt > 0.08 ? 11 : 2.5);
    const legSwing = moveAmt > 0.08 ? 0.55 : 0.08;
    for (let i = 0; i < thiefRig.legs.length; i++) {
      thiefRig.legs[i].rotation.x = Math.sin(thiefStridePhase + i * Math.PI) * legSwing;
    }
    thiefRig.tail.rotation.y = Math.sin(timeSec * 5.2) * 0.25;
    thiefRig.stunStarsGroup.visible = params.thiefState === 'stunned';
    if (params.thiefState === 'stunned') {
      thiefRig.stunStarsGroup.rotation.y += dt * 4.5;
    }
  }

  if (!partyActive) {
    for (const c of campSecuredRigs) {
      const target = guestDivineTargets.get(c.id);
      if (!target || c.foragerState === 'resting') continue;
      c.curX = lerpScalar(c.curX, target.x, alpha);
      c.curY = lerpScalar(c.curY, target.y, alpha);
      c.curZ = lerpScalar(c.curZ, target.z, alpha);
      c.curYaw = lerpAngleShortest(c.curYaw, target.yaw, alpha);
      c.rig.root.position.set(c.curX, c.curY + Math.sin(timeSec * 4.5 + c.phase) * 0.14, c.curZ);
      c.rig.root.rotation.y = c.curYaw;
    }
  }

  params.localWardDome.visible = params.hazardWardSec > 0;
  if (params.hazardWardSec > 0) {
    params.localWardDome.rotation.y += dt * 1.4;
  }

  return { thiefX, thiefZ, thiefYaw, thiefStridePhase };
}

/**
 * Smoothly interpolates and animates the remote co-op partner Guardian rig (P2 on Host, P1 on Guest).
 */
export function stepRemotePlayerRigInterpolation(params: {
  dt: number;
  timeSec: number;
  partyActive: boolean;
  partyElapsedSec: number;
  hazardWardSec: number;
  remotePose: CoopPlayerPose;
  remoteTargetPose: CoopPlayerPose;
  remoteWalkDist: number;
  rig: RemotePlayerRigLike;
  sampleFloorY: (x: number, z: number) => number;
}): {
  remotePose: CoopPlayerPose;
  remoteWalkDist: number;
} {
  const { dt, timeSec, partyActive, partyElapsedSec, rig } = params;
  rig.root.visible = true;
  const alpha = 1 - Math.exp(-15 * dt);
  const prevX = params.remotePose.x;
  const prevZ = params.remotePose.z;
  const remotePose = interpolatePlayerPose(params.remotePose, params.remoteTargetPose, alpha);
  const stepDist = Math.hypot(remotePose.x - prevX, remotePose.z - prevZ);
  const remoteWalkDist = params.remoteWalkDist + stepDist;

  rig.root.position.set(remotePose.x, remotePose.y, remotePose.z);
  rig.root.rotation.y = remotePose.yaw;

  const gait = Math.sin(remoteWalkDist * 3.1);
  const swing = !remotePose.jumping ? Math.min(1, remotePose.speed / 6.5) * 0.65 : 0.25;
  rig.leftLeg.rotation.x = gait * swing;
  rig.rightLeg.rotation.x = -gait * swing;
  rig.leftArm.rotation.x = -gait * swing * 0.65;
  rig.rightArm.rotation.x = gait * swing * 0.65;
  rig.scarfTail.rotation.x =
    0.25 + Math.min(0.6, remotePose.speed * 0.05) + Math.sin(timeSec * 6) * 0.08;

  const idleDamp = 1 - Math.exp(-13 * dt);
  if (remotePose.emoteId && remotePose.speed < 0.75 && !remotePose.jumping) {
    const sample = evaluateEmoteMotion(remotePose.emoteId, remotePose.emoteElapsedSec ?? 0);
    if (!sample.finished) {
      rig.bodyPivot.position.y = sample.bodyHopY;
      rig.bodyPivot.rotation.z = Math.sin(timeSec * 4.2) * 0.08;
      rig.root.rotation.y = remotePose.yaw + sample.bodySpinY;
      rig.leftArm.rotation.z = sample.leftArmZ;
      rig.rightArm.rotation.z = sample.rightArmZ;
    } else {
      rig.bodyPivot.position.y = lerpScalar(rig.bodyPivot.position.y, 0, idleDamp);
      rig.bodyPivot.rotation.z = lerpScalar(rig.bodyPivot.rotation.z, 0, idleDamp);
    }
  } else if (partyActive && remotePose.speed < 0.45) {
    const beat = getDanceBeat(partyElapsedSec) + 0.5;
    const bounce = Math.abs(Math.sin(beat * Math.PI)) * 0.16;
    const sway = Math.sin(beat * Math.PI) * 0.14;
    rig.bodyPivot.position.y = bounce;
    rig.bodyPivot.rotation.z = sway;
    rig.leftArm.rotation.z = 0.45 + Math.sin(beat * Math.PI * 2) * 0.45;
    rig.rightArm.rotation.z = -0.45 + Math.sin(beat * Math.PI * 2) * 0.45;
  } else {
    const cheerBob = Math.sin(timeSec * 3.6 + 1.1) * (remotePose.speed < 0.4 ? 0.12 : 0.05);
    rig.bodyPivot.position.y = lerpScalar(rig.bodyPivot.position.y, 0, idleDamp);
    rig.bodyPivot.rotation.z = lerpScalar(rig.bodyPivot.rotation.z, 0, idleDamp);
    rig.leftArm.rotation.z = cheerBob;
    rig.rightArm.rotation.z = -cheerBob;
  }

  for (let i = 0; i < rig.crownSparks.length; i++) {
    const spark = rig.crownSparks[i];
    const baseY = (spark.userData.baseY as number) ?? spark.position.y;
    const phase = timeSec * (partyActive ? 7.2 : 4.2) + i * 1.15 + 0.8;
    spark.position.y = baseY + Math.sin(phase) * (partyActive ? 0.06 : 0.032);
    const pulse = 0.88 + Math.sin(phase * 1.4) * (partyActive ? 0.34 : 0.2);
    spark.scale.x = 0.55 * pulse;
    spark.scale.z = 0.55 * pulse;
  }

  const remoteFloorY = params.sampleFloorY(remotePose.x, remotePose.z);
  const heightAbove = Math.max(0, remotePose.y - remoteFloorY);
  rig.shadowDisc.position.y = -heightAbove + 0.03;
  rig.shadowDisc.scale.setScalar(Math.max(0.45, 1 - heightAbove * 0.14));
  rig.wardDome.visible = params.hazardWardSec > 0;

  return { remotePose, remoteWalkDist };
}
