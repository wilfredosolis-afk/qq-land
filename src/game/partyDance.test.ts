import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DANCE_SPEED_MULTIPLIER,
  MINI_CELEBRATION_DURATION_SEC,
  PARTY_BPM,
  computePartyDanceSpots,
  getDanceBeat,
  getQQDanceMove,
  sampleDancePose,
  type PartyDanceStyle,
} from './partyDance';
import { generateWorldLayout } from './qqGenerator';

test('every QQ in a generated 16-QQ unique world gets a valid special dance move covering all 7 styles', () => {
  const layout = generateWorldLayout('AURORA-420');
  assert.equal(layout.qqs.length, 16);

  const seenStyles = new Set<PartyDanceStyle>();
  for (const qq of layout.qqs) {
    const move = getQQDanceMove(qq);
    assert.ok(move.label.length > 0);
    assert.ok(move.beatSpeed > 0);
    seenStyles.add(move.style);
  }

  // Guarantee all 7 signature moves are represented across the 14 QQs
  assert.equal(seenStyles.has('backflip_spin'), true, 'Expected Backflip Spin (Hero Otter)');
  assert.equal(seenStyles.has('puff_bounce'), true, 'Expected Disco Puff-Pop (QQ Pufferfish)');
  assert.equal(seenStyles.has('tail_breakdance'), true, 'Expected Tail Breakdance (QQ Crocodile)');
  assert.equal(seenStyles.has('moonwalk_twirl'), true, 'Expected Moonwalk Pirouette (QQ Cat)');
  assert.equal(seenStyles.has('celestial_spiral'), true, 'Expected Celestial Ribbon Spiral (Divines)');
  assert.equal(seenStyles.has('ribbon_twirl'), true, 'Expected Ribbon-Fin Twirl (QQ Axolotl)');
  assert.equal(seenStyles.has('somersault_groove'), true, 'Expected Somersault Groove (QQ Red Panda)');
});

test('all dance animations run at 10% slower tempo and produce distinctive, finite 3D poses', () => {
  assert.ok(PARTY_BPM >= 120 && PARTY_BPM <= 150);
  assert.equal(DANCE_SPEED_MULTIPLIER, 0.9);
  assert.equal(MINI_CELEBRATION_DURATION_SEC, 5.0);
  const rawBeatAt1s = PARTY_BPM / 60;
  assert.ok(Math.abs(getDanceBeat(1.0) - rawBeatAt1s * 0.9) < 1e-6);

  const styles: PartyDanceStyle[] = [
    'backflip_spin',
    'puff_bounce',
    'tail_breakdance',
    'moonwalk_twirl',
    'celestial_spiral',
    'ribbon_twirl',
    'somersault_groove',
  ];

  for (const style of styles) {
    let maxY = -Infinity;
    let maxScale = 0;
    let maxAbsX = 0;
    let maxAbsRotX = 0;
    let maxAbsRotY = 0;

    for (let b = 0; b <= 8; b += 0.125) {
      const p = sampleDancePose(style, b, 0);
      for (const val of Object.values(p)) {
        assert.equal(Number.isFinite(val), true, `Non-finite dance pose value in ${style}`);
      }
      maxY = Math.max(maxY, p.offsetY);
      maxScale = Math.max(maxScale, p.scaleX, p.scaleY, p.scaleZ);
      maxAbsX = Math.max(maxAbsX, Math.abs(p.offsetX));
      maxAbsRotX = Math.max(maxAbsRotX, Math.abs(p.rotX));
      maxAbsRotY = Math.max(maxAbsRotY, Math.abs(p.rotY));
    }

    if (style === 'backflip_spin') {
      assert.ok(maxAbsRotX >= Math.PI, `Expected full backflip rotation, got ${maxAbsRotX}`);
      assert.ok(maxY >= 1.2, `Expected high flip arc, got ${maxY}`);
    } else if (style === 'puff_bounce') {
      assert.ok(maxScale >= 1.3, `Expected dramatic puff inflation >= 1.3x, got ${maxScale}`);
    } else if (style === 'tail_breakdance') {
      assert.ok(maxAbsRotY >= Math.PI * 2, `Expected full breakdance spin, got ${maxAbsRotY}`);
    } else if (style === 'moonwalk_twirl') {
      assert.ok(maxAbsX >= 0.65, `Expected lateral moonwalk glide, got ${maxAbsX}`);
      assert.ok(maxAbsRotY >= Math.PI, `Expected pirouette spin, got ${maxAbsRotY}`);
    } else if (style === 'celestial_spiral') {
      assert.ok(maxY >= 1.8, `Expected elevated celestial spiral flight, got ${maxY}`);
      assert.ok(maxAbsX >= 0.9, `Expected wide ribbon orbit, got ${maxAbsX}`);
    } else if (style === 'ribbon_twirl') {
      assert.ok(maxY >= 0.5 && maxAbsRotY >= Math.PI, `Expected graceful ribbon twirl, got y=${maxY}, rotY=${maxAbsRotY}`);
    } else if (style === 'somersault_groove') {
      assert.ok(maxAbsRotX >= Math.PI, `Expected playful somersault roll, got ${maxAbsRotX}`);
    }
  }
});

test('computePartyDanceSpots arranges all 16 QQs in clear concentric dance rings around the Campfire', () => {
  const spots = computePartyDanceSpots(16);
  assert.equal(spots.length, 16);

  // Every spot stays safely outside the Campfire pit (>= 3.2m) and well separated from neighbors
  for (let i = 0; i < spots.length; i++) {
    const r = Math.hypot(spots[i].x, spots[i].z);
    assert.ok(r >= 3.2 && r <= 7.2, `Spot ${i} radius ${r} out of plaza range`);
    for (let j = i + 1; j < spots.length; j++) {
      const sep = Math.hypot(spots[i].x - spots[j].x, spots[i].z - spots[j].z);
      assert.ok(sep >= 1.65, `Spots ${i} and ${j} too close (${sep}m)`);
    }
  }
});
