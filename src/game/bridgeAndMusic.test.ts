import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  CREEK_BRIDGE,
  FROSTGLEN_COORDS,
  RAINBOW_WATERFALL_COVE_COORDS,
  SUNSPIRE_OASIS_COORDS,
  SUNSPIRE_OASIS_WATER_Y,
  WATER_LEVEL,
  bridgeDeckHeightAt,
  bridgeLocalToWorld,
  constrainToBridgeRails,
  creekCenterRadius,
  frostglenSnowWeightAt,
  getWaterBodyAt,
  groundHeightAt,
  isOnCreekBridge,
  sampleWaterAudioProximity,
  walkableHeightAt,
  worldToBridgeLocal,
} from './terrain';
import {
  BANDIT_CHASE_ATTRIBUTION,
  BANDIT_CHASE_TRACK_PATH,
  MENU_MUSIC_ATTRIBUTION,
  MENU_MUSIC_TRACK_PATH,
  MUSIC_CYCLE_STEPS,
  PARTY_MUSIC_ATTRIBUTION,
  PARTY_MUSIC_TRACK_PATH,
  WATER_AMBIENCE_ATTRIBUTION,
  WATER_AMBIENCE_TRACK_PATH,
  WATER_SPLASH_ATTRIBUTION,
  WATER_SPLASH_TRACK_PATH,
  WINTER_WIND_ATTRIBUTION,
  WINTER_WIND_TRACK_PATH,
  computeBanditChaseIntensity,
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

test('End-game celebration MP3 asset and CC BY 4.0 attribution metadata are intact', () => {
  assert.equal(PARTY_MUSIC_ATTRIBUTION.title, 'Teaser Background Music');
  assert.equal(PARTY_MUSIC_ATTRIBUTION.author, 'Migfus20');
  assert.equal(PARTY_MUSIC_ATTRIBUTION.url, 'https://freesound.org/s/560738/');
  assert.ok(PARTY_MUSIC_ATTRIBUTION.license.includes('4.0'));

  const thisDir = path.dirname(fileURLToPath(import.meta.url));
  const audioFile = path.resolve(thisDir, '../../public', PARTY_MUSIC_TRACK_PATH);
  assert.ok(fs.existsSync(audioFile), `Expected celebration audio file at ${audioFile}`);
  const stat = fs.statSync(audioFile);
  assert.ok(stat.size > 100_000, `Expected non-empty MP3 asset, got ${stat.size} bytes`);

  assert.equal(MENU_MUSIC_ATTRIBUTION.author, 'SciCodeDev');
  assert.equal(MENU_MUSIC_ATTRIBUTION.url, 'https://freesound.org/s/442911/');
  const menuFile = path.resolve(thisDir, '../../public', MENU_MUSIC_TRACK_PATH);
  assert.ok(fs.existsSync(menuFile), `Expected menu music file at ${menuFile}`);
  const menuStat = fs.statSync(menuFile);
  assert.ok(menuStat.size > 100_000, `Expected non-empty menu MP3 asset, got ${menuStat.size} bytes`);
});

test('Spatial river & waterfall water ambience tracks Crystal Creek shoreline and Rainbow Waterfall Cove', () => {
  // Silent at Sanctuary Campfire & Frostglen Snowfields
  const camp = sampleWaterAudioProximity(0, 0);
  assert.equal(camp.creekIntensity, 0);
  assert.equal(camp.waterfallIntensity, 0);

  const frost = sampleWaterAudioProximity(-58, -96);
  assert.equal(frost.creekIntensity, 0);
  assert.equal(frost.waterfallIntensity, 0);

  // Full intensity standing on Crystal Creek Footbridge and along SE/SW meandering river bends
  const bridge = sampleWaterAudioProximity(CREEK_BRIDGE.x, CREEK_BRIDGE.z);
  assert.ok(bridge.creekIntensity > 0.95, `Expected full creek intensity on bridge, got ${bridge.creekIntensity}`);

  const seAngle = 0.72;
  const seR = creekCenterRadius(seAngle);
  const seBank = sampleWaterAudioProximity(Math.cos(seAngle) * seR, Math.sin(seAngle) * seR);
  assert.ok(seBank.creekIntensity > 0.95, `Expected full creek intensity along SE bend, got ${seBank.creekIntensity}`);
  assert.ok(seBank.creekDist < 2.5, `Expected closest point to track SE bend closely, got ${seBank.creekDist}`);

  // Full waterfall intensity right inside Rainbow Waterfall Cove
  const cove = sampleWaterAudioProximity(
    RAINBOW_WATERFALL_COVE_COORDS.x,
    RAINBOW_WATERFALL_COVE_COORDS.z,
  );
  assert.ok(cove.waterfallIntensity > 0.95, `Expected full waterfall intensity at cove, got ${cove.waterfallIntensity}`);

  // Verify optimized seamless WAV asset & CC BY 4.0 InspectorJ attribution
  assert.equal(WATER_AMBIENCE_ATTRIBUTION.author, 'InspectorJ');
  assert.ok(WATER_AMBIENCE_ATTRIBUTION.license.includes('4.0'));
  const thisDir = path.dirname(fileURLToPath(import.meta.url));
  const wavFile = path.resolve(thisDir, '../../public', WATER_AMBIENCE_TRACK_PATH);
  assert.ok(fs.existsSync(wavFile), `Expected water ambience WAV at ${wavFile}`);
  const stat = fs.statSync(wavFile);
  assert.ok(stat.size > 500_000 && stat.size < 2_500_000, `Expected compact optimized WAV, got ${stat.size} bytes`);

  // Verify Frostglen winter wind weight curve & a23spyro CC0 seamless WAV asset
  assert.equal(frostglenSnowWeightAt(0, 0), 0);
  assert.equal(frostglenSnowWeightAt(FROSTGLEN_COORDS.x, FROSTGLEN_COORDS.z), 1);
  assert.equal(WINTER_WIND_ATTRIBUTION.author, 'a23spyro');
  assert.equal(WINTER_WIND_ATTRIBUTION.url, 'https://freesound.org/s/329037/');
  assert.equal(WINTER_WIND_ATTRIBUTION.license, 'Creative Commons 0');
  const windFile = path.resolve(thisDir, '../../public', WINTER_WIND_TRACK_PATH);
  assert.ok(fs.existsSync(windFile), `Expected winter winds WAV at ${windFile}`);
  const windStat = fs.statSync(windFile);
  assert.ok(windStat.size > 500_000 && windStat.size < 2_500_000, `Expected compact winter wind WAV, got ${windStat.size} bytes`);

  // Verify Bandit chase proximity curve & PearceWilsonKing CC0 MP3 loop asset
  const farBandit = computeBanditChaseIntensity(70);
  const midBandit = computeBanditChaseIntensity(28);
  const closeBandit = computeBanditChaseIntensity(5);
  assert.ok(farBandit >= 0.06 && farBandit <= 0.12, `Expected subtle distant bandit intensity, got ${farBandit}`);
  assert.ok(midBandit > farBandit + 0.25 && midBandit < closeBandit - 0.15, `Expected smooth mid-range ramp, got ${midBandit}`);
  assert.equal(closeBandit, 1.0);
  assert.equal(BANDIT_CHASE_ATTRIBUTION.author, 'PearceWilsonKing');
  assert.equal(BANDIT_CHASE_ATTRIBUTION.url, 'https://freesound.org/s/422274/');
  assert.equal(BANDIT_CHASE_ATTRIBUTION.license, 'Creative Commons 0');
  const banditFile = path.resolve(thisDir, '../../public', BANDIT_CHASE_TRACK_PATH);
  assert.ok(fs.existsSync(banditFile), `Expected bandit chase MP3 at ${banditFile}`);
  const banditStat = fs.statSync(banditFile);
  assert.ok(banditStat.size > 100_000 && banditStat.size < 3_500_000, `Expected compact bandit loop MP3, got ${banditStat.size} bytes`);
});

test('Water entry detection covers Crystal Creek, Rainbow Waterfall Cove, and Sunspire Desert Oasis with CC0 splash WAV', () => {
  const seedNum = 420;

  // Entire Sanctuary Meadow (around campfire, Hero Otter spawn, and Otter Family House) must ALWAYS stay dry
  for (let gx = -32; gx <= 32; gx += 2) {
    for (let gz = -32; gz <= 32; gz += 2) {
      const gy = groundHeightAt(gx, gz, seedNum);
      const res = getWaterBodyAt(gx, gy, gz, seedNum);
      assert.equal(
        res.inWater,
        false,
        `Sanctuary Meadow at (${gx}, ${gz}, y=${gy.toFixed(2)}) must never trigger water splash`,
      );
    }
  }

  // Walking across the arched Crystal Creek Footbridge stays dry
  const bridgeY = bridgeDeckHeightAt(CREEK_BRIDGE.x, CREEK_BRIDGE.z);
  assert.ok(bridgeY !== null);
  const onBridge = getWaterBodyAt(CREEK_BRIDGE.x, bridgeY, CREEK_BRIDGE.z, seedNum);
  assert.equal(onBridge.inWater, false);

  // Wading in Crystal Creek river (east of footbridge) triggers crystal_creek
  const creekAngle = Math.PI * 0.35;
  const creekR = creekCenterRadius(creekAngle);
  const cx = Math.cos(creekAngle) * creekR;
  const cz = Math.sin(creekAngle) * creekR;
  const inCreek = getWaterBodyAt(cx, groundHeightAt(cx, cz, seedNum), cz, seedNum);
  assert.equal(inCreek.inWater, true);
  assert.equal(inCreek.body, 'crystal_creek');
  assert.equal(inCreek.surfaceY, WATER_LEVEL);

  // Jumping high above Crystal Creek exits water until landing back in
  const jumpingOverCreek = getWaterBodyAt(cx, WATER_LEVEL + 1.4, cz, seedNum);
  assert.equal(jumpingOverCreek.inWater, false);

  // Wading in Rainbow Waterfall Cove plunge basin triggers rainbow_waterfall
  const wx = RAINBOW_WATERFALL_COVE_COORDS.x;
  const wz = RAINBOW_WATERFALL_COVE_COORDS.z;
  const inWaterfall = getWaterBodyAt(wx, groundHeightAt(wx, wz, seedNum), wz, seedNum);
  assert.equal(inWaterfall.inWater, true);
  assert.equal(inWaterfall.body, 'rainbow_waterfall');
  assert.equal(inWaterfall.surfaceY, WATER_LEVEL);

  // Wading in Sunspire Dunes Desert Oasis triggers desert_oasis
  const ox = SUNSPIRE_OASIS_COORDS.x;
  const oz = SUNSPIRE_OASIS_COORDS.z;
  const inOasis = getWaterBodyAt(ox, groundHeightAt(ox, oz, seedNum), oz, seedNum);
  assert.equal(inOasis.inWater, true);
  assert.equal(inOasis.body, 'desert_oasis');
  assert.equal(inOasis.surfaceY, SUNSPIRE_OASIS_WATER_Y);

  // Standing outside the desert oasis rim stays dry
  const oasisBank = getWaterBodyAt(ox + 9.5, groundHeightAt(ox + 9.5, oz, seedNum), oz, seedNum);
  assert.equal(oasisBank.inWater, false);

  // Verify qubodup CC0 water splash WAV asset & attribution metadata
  assert.equal(WATER_SPLASH_ATTRIBUTION.author, 'qubodup');
  assert.equal(WATER_SPLASH_ATTRIBUTION.url, 'https://freesound.org/s/867459/');
  assert.equal(WATER_SPLASH_ATTRIBUTION.license, 'Creative Commons 0');
  const thisDir = path.dirname(fileURLToPath(import.meta.url));
  const splashFile = path.resolve(thisDir, '../../public', WATER_SPLASH_TRACK_PATH);
  assert.ok(fs.existsSync(splashFile), `Expected water splash WAV at ${splashFile}`);
  const header = fs.readFileSync(splashFile).subarray(0, 12).toString('ascii');
  assert.ok(header.startsWith('RIFF') && header.endsWith('WAVE'), `Expected RIFF/WAVE header, got ${header}`);
});
