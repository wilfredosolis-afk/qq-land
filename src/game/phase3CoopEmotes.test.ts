import test from 'node:test';
import assert from 'node:assert/strict';
import { generateWorldLayout } from './qqGenerator';
import {
  buyShopItemInState,
  createInitialRulesState,
  equipGuardianCosmeticInState,
} from './rules';
import {
  buildCoopWorldSnapshotPayload,
  cloneRulesStateForCoop,
  stepRemotePlayerRigInterpolation,
  type Object3DLike,
  type RemotePlayerRigLike,
} from './coopController';
import { interpolatePlayerPose, isCoopMessage } from './coopProtocol';
import {
  GUARDIAN_AURA_PRESETS,
  GUARDIAN_CLOAK_PRESETS,
  GUARDIAN_EMOTE_LIST,
  GUARDIAN_HAT_PRESETS,
} from './cosmetics';
import { getLocalizedCosmeticName, getLocalizedEmoteLabel, getUi } from './i18n';

function makeMockObj(): Object3DLike {
  const pos = {
    x: 0,
    y: 0,
    z: 0,
    set(x: number, y: number, z: number) {
      this.x = x;
      this.y = y;
      this.z = z;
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
    userData: {},
  };
}

function makeMockRemoteRig(): RemotePlayerRigLike {
  return {
    root: makeMockObj(),
    bodyPivot: makeMockObj(),
    leftLeg: makeMockObj(),
    rightLeg: makeMockObj(),
    leftArm: makeMockObj(),
    rightArm: makeMockObj(),
    scarfTail: makeMockObj(),
    crownSparks: [makeMockObj(), makeMockObj()],
    shadowDisc: makeMockObj(),
    wardDome: makeMockObj(),
  };
}

test('Player 1 and Player 2 customize Guardian cloaks, hats, and auras independently from shared unlocked pool', () => {
  const layout = generateWorldLayout('COOP-STYLE-3');
  let state = createInitialRulesState(layout.qqs);
  assert.equal(state.guardianStyle.cloakId, 'cloak_meadow_sage');
  assert.equal(state.p2GuardianStyle.cloakId, 'cloak_azure_starlight');

  // Give soft currency and have P2 buy the Frostglen Glacier Coat -> auto-equips on P2, P1 unchanged!
  state = {
    ...state,
    shopInventory: {
      ...state.shopInventory,
      wallet: { sun_tokens: 150, star_pearls: 100 },
    },
  };
  const p2Buy = buyShopItemInState(state, 'pippin_cloak_glacier', 'p2');
  assert.equal(p2Buy.purchased, true);
  state = p2Buy.state;
  assert.equal(state.p2GuardianStyle.cloakId, 'cloak_frostglen_glacier');
  assert.equal(state.guardianStyle.cloakId, 'cloak_meadow_sage');

  // P1 buys Sunspire Amber Cloak -> auto-equips on P1, P2 keeps Frostglen Glacier!
  const p1Buy = buyShopItemInState(state, 'oasis_cloak_sunspire', 'p1');
  assert.equal(p1Buy.purchased, true);
  state = p1Buy.state;
  assert.equal(state.guardianStyle.cloakId, 'cloak_sunspire_amber');
  assert.equal(state.p2GuardianStyle.cloakId, 'cloak_frostglen_glacier');

  // Both players can freely swap into any shared unlocked preset (or default starter presets)
  state = equipGuardianCosmeticInState(state, { cloakId: 'cloak_frostglen_glacier' }, 'p1');
  state = equipGuardianCosmeticInState(state, { cloakId: 'cloak_sunspire_amber' }, 'p2');
  assert.equal(state.guardianStyle.cloakId, 'cloak_frostglen_glacier');
  assert.equal(state.p2GuardianStyle.cloakId, 'cloak_sunspire_amber');

  // Trying to equip an unowned shop hat safely falls back to that player's default
  const blocked = equipGuardianCosmeticInState(state, { hatId: 'hat_sun_turban' }, 'p2');
  assert.equal(blocked.p2GuardianStyle.hatId, 'hat_starlight_crown');
});

test('Co-op snapshot syncs beckonedQQIds, penguinKioskCooldown, isolated p2GuardianStyle, and synced emote poses', () => {
  const layout = generateWorldLayout('COOP-AUDIT-3');
  const rules = createInitialRulesState(layout.qqs);
  const snap = buildCoopWorldSnapshotPayload({
    seq: 7,
    elapsedSec: 42,
    gameMode: 'cozy',
    timeOfDay: 'golden_hour',
    p1: { x: 1, y: 0, z: 2, yaw: 0.4, speed: 0, jumping: false, emoteId: 'wave', emoteElapsedSec: 0.5 },
    p2: { x: 3, y: 0, z: 2, yaw: -0.4, speed: 0, jumping: false, emoteId: 'cheer', emoteElapsedSec: 0.3 },
    thief: {
      x: 10,
      y: 0,
      z: 10,
      yaw: 0,
      state: 'prowling',
      stolenQQId: null,
      stunRemainingSec: 0,
      isHiding: false,
    },
    rules,
    openedPropIds: ['qq-1'],
    revealedQQIds: ['qq-1'],
    beckonedQQIds: ['qq-4'],
    resources: [],
    droppedResources: [],
    divines: [],
    fieldShrineCooldowns: [0, 12, 0],
    penguinKioskCooldown: 18,
    partyActive: false,
    partySpotlight: null,
  });

  assert.deepEqual(snap.beckonedQQIds, ['qq-4']);
  assert.equal(snap.penguinKioskCooldown, 18);
  assert.equal(snap.p1.emoteId, 'wave');
  assert.equal(snap.p2?.emoteId, 'cheer');

  const cloned = cloneRulesStateForCoop(snap.rules);
  cloned.p2GuardianStyle.cloakId = 'mutated';
  assert.equal(rules.p2GuardianStyle.cloakId, 'cloak_azure_starlight');

  // Pose interpolation preserves active emote state cleanly
  const lerped = interpolatePlayerPose(
    { x: 0, y: 0, z: 0, yaw: 0, speed: 0, jumping: false },
    { x: 1, y: 0, z: 0, yaw: 0.2, speed: 0, jumping: false, emoteId: 'dance', emoteElapsedSec: 1.2 },
    0.5,
  );
  assert.equal(lerped.emoteId, 'dance');
  assert.equal(lerped.emoteElapsedSec, 1.2);

  // Remote rig interpolation drives Wave, Cheer, and Dance arm/hop poses cleanly
  const rig = makeMockRemoteRig();
  stepRemotePlayerRigInterpolation({
    dt: 0.016,
    timeSec: 1.0,
    partyActive: false,
    partyElapsedSec: 0,
    hazardWardSec: 0,
    remotePose: { x: 0, y: 0, z: 0, yaw: 0, speed: 0, jumping: false, emoteId: 'cheer', emoteElapsedSec: 0.25 },
    remoteTargetPose: { x: 0, y: 0, z: 0, yaw: 0, speed: 0, jumping: false, emoteId: 'cheer', emoteElapsedSec: 0.25 },
    remoteWalkDist: 0,
    rig,
    sampleFloorY: () => 0,
  });
  assert.ok(rig.leftArm.rotation.z > 1.5, 'Cheer emote should raise remote left arm high');
  assert.ok(rig.rightArm.rotation.z < -1.5, 'Cheer emote should raise remote right arm high');
  assert.ok(rig.bodyPivot.position.y > 0.05, 'Cheer emote should hop remote Guardian upward');

  // Protocol validation accepts new emote intents & events
  assert.equal(
    isCoopMessage({ type: 'coop:intent', intent: { kind: 'triggerEmote', emoteId: 'wave' } }),
    true,
  );
  assert.equal(
    isCoopMessage({
      type: 'coop:event',
      event: { kind: 'emote', playerSlot: 'p1', emoteId: 'dance' },
    }),
    true,
  );
});

test('all Guardian cosmetic names and Wave/Cheer/Dance emotes localize cleanly across EN, ES, and DE', () => {
  const allPresets = [
    ...GUARDIAN_CLOAK_PRESETS,
    ...GUARDIAN_HAT_PRESETS,
    ...GUARDIAN_AURA_PRESETS,
  ];
  for (const p of allPresets) {
    const en = getLocalizedCosmeticName(p.id, p.name, 'en');
    const es = getLocalizedCosmeticName(p.id, p.name, 'es');
    const de = getLocalizedCosmeticName(p.id, p.name, 'de');
    assert.ok(en.length > 0 && es.length > 0 && de.length > 0);
    assert.notEqual(es, en, `Spanish cosmetic label should differ for ${p.id}`);
    assert.notEqual(de, en, `German cosmetic label should differ for ${p.id}`);
  }
  for (const em of GUARDIAN_EMOTE_LIST) {
    const en = getLocalizedEmoteLabel(em.id, 'en');
    const es = getLocalizedEmoteLabel(em.id, 'es');
    const de = getLocalizedEmoteLabel(em.id, 'de');
    assert.notEqual(es, en);
    assert.notEqual(de, en);
  }
  assert.notEqual(getUi('es').wardrobeTitle, getUi('en').wardrobeTitle);
  assert.notEqual(getUi('de').wardrobeTitle, getUi('en').wardrobeTitle);
});
