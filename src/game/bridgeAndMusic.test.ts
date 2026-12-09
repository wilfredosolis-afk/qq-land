import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CREEK_BRIDGE,
  WATER_LEVEL,
  bridgeDeckHeightAt,
  bridgeLocalToWorld,
  constrainToBridgeRails,
  groundHeightAt,
  isOnCreekBridge,
  walkableHeightAt,
  worldToBridgeLocal,
} from './terrain';
import {
  MUSIC_CYCLE_STEPS,
  getMusicStepEvents,
  midiToFreq,
  selectMusicMood,
} from './qqMusicScore';

test('Crystal Creek footbridge local/world transform round-trips cleanly and arches above WATER_LEVEL', () => {
  const centerLocal = worldToBridgeLocal(CREEK_BRIDGE.x, CREEK_BRIDGE.z);
  assert.ok(Math.abs(centerLocal.localX) < 1e-6);
  assert.ok(Math.abs(centerLocal.localZ) < 1e-6);

  const centerDeck = bridgeDeckHeightAt(CREEK_BRIDGE.x, CREEK_BRIDGE.z);
  assert.ok(centerDeck !== null);
  assert.ok(
    centerDeck > WATER_LEVEL + 1.15,
    `Expected arched center deck (${centerDeck}) well above WATER_LEVEL (${WATER_LEVEL})`,
  );

  // Sample across the entire bridge span and width: walkableHeightAt is ALWAYS dry and >= deck height!
  const seedNum = 420;
  for (let lz = -CREEK_BRIDGE.halfLength; lz <= CREEK_BRIDGE.halfLength; lz += 1.0) {
    for (let lx = -CREEK_BRIDGE.halfWidth + 0.1; lx <= CREEK_BRIDGE.halfWidth - 0.1; lx += 0.8) {
      const w = bridgeLocalToWorld(lx, lz);
      assert.equal(isOnCreekBridge(w.x, w.z), true);
      const deckY = bridgeDeckHeightAt(w.x, w.z)!;
      const walkY = walkableHeightAt(w.x, w.z, seedNum);
      assert.ok(walkY >= deckY - 1e-6, `walkY ${walkY} dipped below deckY ${deckY} at (${lx}, ${lz})`);
      assert.ok(walkY >= WATER_LEVEL + 0.65, `walkY ${walkY} dipped too close to water at (${lx}, ${lz})`);
    }
  }

  // Underneath the bridge center, groundHeightAt still stays carved below WATER_LEVEL so water flows cleanly under the arch
  const underBridgeBed = groundHeightAt(CREEK_BRIDGE.x, CREEK_BRIDGE.z, seedNum);
  assert.ok(
    underBridgeBed < WATER_LEVEL - 0.3,
    `Expected creek riverbed (${underBridgeBed}) carved beneath the bridge arch`,
  );

  // North and south bridge approaches blend smoothly to meet baseDeckY with no harsh step
  const northBank = bridgeLocalToWorld(0, -(CREEK_BRIDGE.halfLength + 0.5));
  const southBank = bridgeLocalToWorld(0, CREEK_BRIDGE.halfLength + 0.5);
  assert.ok(Math.abs(groundHeightAt(northBank.x, northBank.z, seedNum) - CREEK_BRIDGE.baseDeckY) < 0.25);
  assert.ok(Math.abs(groundHeightAt(southBank.x, southBank.z, seedNum) - CREEK_BRIDGE.baseDeckY) < 0.25);
});

test('constrainToBridgeRails keeps walking actors inside the timber railings without trapping ends', () => {
  const deckMid = bridgeDeckHeightAt(CREEK_BRIDGE.x, CREEK_BRIDGE.z)!;
  const pushedSide = bridgeLocalToWorld(CREEK_BRIDGE.halfWidth + 0.2, 0);
  const clamped = constrainToBridgeRails(pushedSide.x, pushedSide.z, deckMid, 0.45);
  assert.equal(clamped.onBridge, true);
  const localClamped = worldToBridgeLocal(clamped.x, clamped.z);
  assert.ok(
    Math.abs(localClamped.localX) <= CREEK_BRIDGE.halfWidth - 0.55,
    `Expected lateral clamp inside railings, got localX=${localClamped.localX}`,
  );

  // Past the bridge ends, actors move freely off the trail
  const pastEnd = bridgeLocalToWorld(CREEK_BRIDGE.halfWidth + 0.5, CREEK_BRIDGE.halfLength + 1.5);
  const free = constrainToBridgeRails(pastEnd.x, pastEnd.z, CREEK_BRIDGE.baseDeckY, 0.45);
  assert.equal(free.onBridge, false);
  assert.equal(free.x, pastEnd.x);
  assert.equal(free.z, pastEnd.z);
});

test('QQ Land adaptive music selects Meadow, Dusk, and Bandit moods and produces valid harmonic steps', () => {
  assert.equal(selectMusicMood('golden_hour', 'prowling'), 'meadow');
  assert.equal(selectMusicMood('sunlit_noon', 'stunned'), 'meadow');
  assert.equal(selectMusicMood('starlit_dusk', 'prowling'), 'dusk');
  assert.equal(selectMusicMood('golden_hour', 'stalking'), 'bandit');
  assert.equal(selectMusicMood('starlit_dusk', 'fleeing'), 'bandit');
  assert.equal(selectMusicMood('sunlit_noon', 'raiding_sanctuary'), 'bandit');
  assert.equal(selectMusicMood('starlit_dusk', 'stalking', true), 'party');
  assert.equal(selectMusicMood('golden_hour', 'prowling', true), 'party');

  assert.ok(Math.abs(midiToFreq(69) - 440) < 0.01);

  for (const mood of ['meadow', 'dusk', 'bandit', 'party'] as const) {
    let melodyNotes = 0;
    let padTriggers = 0;
    let percHits = 0;
    for (let step = 0; step < MUSIC_CYCLE_STEPS; step++) {
      const frame = getMusicStepEvents(mood, step);
      assert.ok(frame.stepSec > 0.15 && frame.stepSec < 0.5);
      if (frame.melodyMidi !== null) {
        melodyNotes++;
        const f = midiToFreq(frame.melodyMidi);
        assert.ok(f > 200 && f < 2500);
      }
      if (frame.padMidis) {
        padTriggers++;
        assert.equal(frame.padMidis.length, 4);
      }
      if (frame.percAccent > 0) {
        percHits++;
      }
    }
    assert.ok(melodyNotes >= 24, `Expected rich melody in ${mood} theme, got ${melodyNotes} notes`);
    assert.equal(padTriggers, 8, `Expected 8 bar chord pads in ${mood} theme`);
    if (mood === 'party') {
      assert.ok(percHits >= 48, `Expected upbeat festival percussion in party theme, got ${percHits}`);
    }
  }
});
