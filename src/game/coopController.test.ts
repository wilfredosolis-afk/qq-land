import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCoopWorldSnapshotPayload,
  cloneRulesStateForCoop,
  stepCoopNetworkBroadcast,
  stepGuestWorldEntitiesInterpolation,
  stepRemotePlayerRigInterpolation,
  type Object3DLike,
} from './coopController';
import { COOP_SYNC_INTERVAL_SEC, type CoopMessage } from './coopProtocol';
import { generateWorldLayout } from './qqGenerator';
import { createInitialRulesState } from './rules';

function makeMockObj(y = 0): Object3DLike {
  const pos = {
    x: 0,
    y,
    z: 0,
    set(nx: number, ny: number, nz: number) {
      this.x = nx;
      this.y = ny;
      this.z = nz;
    },
  };
  const scale = {
    x: 1,
    y: 1,
    z: 1,
    setScalar(s: number) {
      this.x = s;
      this.y = s;
      this.z = s;
    },
  };
  return {
    position: pos,
    rotation: { x: 0, y: 0, z: 0 },
    scale,
    visible: true,
    userData: { baseY: y },
  };
}

test('cloneRulesStateForCoop and buildCoopWorldSnapshotPayload isolate nested arrays from mutation', () => {
  const layout = generateWorldLayout('COOP-MOD-TEST');
  const rules = createInitialRulesState(layout.qqs);
  const cloned = cloneRulesStateForCoop(rules);
  cloned.collectedIds.push('qq-fake');
  cloned.activeBuffs.hazardWardSec = 99;

  assert.equal(rules.collectedIds.length, 0);
  assert.equal(rules.activeBuffs.hazardWardSec, 0);

  const snap = buildCoopWorldSnapshotPayload({
    seq: 7,
    elapsedSec: 42.5,
    gameMode: 'classic',
    timeOfDay: 'golden_hour',
    p1: { x: 1, y: 2, z: 3, yaw: 0.5, speed: 4, jumping: false },
    p2: { x: -2, y: 2, z: 4, yaw: -0.5, speed: 3, jumping: false },
    thief: {
      x: 20,
      y: 0,
      z: -15,
      yaw: 1.2,
      state: 'stalking',
      stolenQQId: null,
      stunRemainingSec: 0,
      isHiding: false,
    },
    rules,
    openedPropIds: ['qq-1'],
    revealedQQIds: ['qq-1'],
    resources: [{ id: 'res-1', collected: false, buried: true }],
    droppedResources: [],
    divines: [],
    fieldShrineCooldowns: [0, 12],
    partyActive: false,
    partySpotlight: null,
  });

  assert.equal(snap.seq, 7);
  assert.equal(snap.gameMode, 'classic');
  assert.equal(snap.thief.state, 'stalking');
  assert.deepEqual(snap.fieldShrineCooldowns, [0, 12]);
});

test('stepCoopNetworkBroadcast throttles to ~18 Hz and interpolates remote player & guest entities cleanly', () => {
  const sent: CoopMessage[] = [];
  let timer = 0;
  timer = stepCoopNetworkBroadcast({
    coopSyncTimer: timer,
    dt: 0.016,
    coopRole: 'guest',
    coopPeerConnected: true,
    coopPreviewMode: false,
    localPose: { x: 3, y: 1, z: 4, yaw: 0.2, speed: 5, jumping: false },
    buildSnapshot: () => {
      throw new Error('Guest must not build snapshot');
    },
    send: (m) => sent.push(m),
  });
  assert.equal(sent.length, 0);
  assert.ok(timer > 0);

  timer = stepCoopNetworkBroadcast({
    coopSyncTimer: timer,
    dt: COOP_SYNC_INTERVAL_SEC,
    coopRole: 'guest',
    coopPeerConnected: true,
    coopPreviewMode: false,
    localPose: { x: 3, y: 1, z: 4, yaw: 0.2, speed: 5, jumping: false },
    buildSnapshot: () => {
      throw new Error('Guest must not build snapshot');
    },
    send: (m) => sent.push(m),
  });
  assert.equal(timer, 0);
  assert.equal(sent.length, 1);
  assert.equal(sent[0].type, 'coop:guest_pose');

  // Remote partner rig interpolation
  const rig = {
    root: makeMockObj(),
    bodyPivot: makeMockObj(),
    leftLeg: makeMockObj(),
    rightLeg: makeMockObj(),
    leftArm: makeMockObj(),
    rightArm: makeMockObj(),
    scarfTail: makeMockObj(),
    crownSparks: [makeMockObj(0.5), makeMockObj(0.7)],
    shadowDisc: makeMockObj(),
    wardDome: makeMockObj(),
  };
  const nextRemote = stepRemotePlayerRigInterpolation({
    dt: 0.05,
    timeSec: 3.2,
    partyActive: false,
    partyElapsedSec: 0,
    hazardWardSec: 5,
    remotePose: { x: 0, y: 0, z: 0, yaw: 0, speed: 5, jumping: false },
    remoteTargetPose: { x: 4, y: 1, z: 0, yaw: 1.0, speed: 5, jumping: false },
    remoteWalkDist: 0,
    rig,
    sampleFloorY: () => 0,
  });
  assert.ok(nextRemote.remotePose.x > 1.5 && nextRemote.remotePose.x < 4.0);
  assert.ok(nextRemote.remoteWalkDist > 1.5);
  assert.equal(rig.wardDome.visible, true);

  // Guest Bandit interpolation
  const thiefRig = {
    root: makeMockObj(),
    bodyGroup: makeMockObj(),
    legs: [makeMockObj(), makeMockObj()],
    tail: makeMockObj(),
    stunStarsGroup: makeMockObj(),
  };
  const localWardDome = makeMockObj();
  const nextThief = stepGuestWorldEntitiesInterpolation({
    dt: 0.05,
    timeSec: 1.4,
    partyActive: false,
    thiefX: 0,
    thiefZ: 0,
    thiefYaw: 0,
    thiefState: 'hiding',
    thiefStridePhase: 0,
    guestThiefTarget: { x: 10, y: 0, z: 0, yaw: 0.8 },
    thiefRig,
    campSecuredRigs: [],
    guestDivineTargets: new Map(),
    hazardWardSec: 4,
    localWardDome,
  });
  assert.ok(nextThief.thiefX > 3 && nextThief.thiefX < 10);
  assert.equal(thiefRig.bodyGroup.scale.y, 0.65);
  assert.equal(localWardDome.visible, true);
});
