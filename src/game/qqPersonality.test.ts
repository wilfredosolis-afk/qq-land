import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeOtterStunDroplet,
  evaluateCreatureIdleMotion,
  evaluateEyeExpression,
  evaluateFlameEmberCycle,
  evaluateFlameTailFlicker,
  resolveQQBehaviorMode,
  selectQQParticleProfile,
} from './qqPersonality';

test('resolveQQBehaviorMode distinguishes sleeping, peeking, scrambling, camp, and party', () => {
  assert.equal(
    resolveQQBehaviorMode({ revealed: false, hidePlacement: 'underneath', reactTimer: 0 }),
    'sleeping_curled',
  );
  assert.equal(
    resolveQQBehaviorMode({ revealed: false, hidePlacement: 'behind', reactTimer: 0 }),
    'peeking_shy',
  );
  assert.equal(
    resolveQQBehaviorMode({ revealed: true, hidePlacement: 'behind', reactTimer: 0.8 }),
    'scramble_react',
  );
  assert.equal(
    resolveQQBehaviorMode({ revealed: true, hidePlacement: 'on_top', reactTimer: 0, isCampSecured: true }),
    'happy_camp',
  );
  assert.equal(
    resolveQQBehaviorMode({
      revealed: true,
      hidePlacement: 'behind',
      reactTimer: 0,
      isCampSecured: true,
      isPartyActive: true,
    }),
    'party_dance',
  );
});

test('evaluateEyeExpression handles sleeping, happy squint, periodic blink, and curious player gaze', () => {
  const sleep = evaluateEyeExpression({
    timeSec: 1.2,
    phaseOffset: 0.3,
    behavior: 'sleeping_curled',
    playerDist: 3.0,
    relativeYaw: 0.4,
    reactTimer: 0,
  });
  assert.equal(sleep.isSleeping, true);
  assert.equal(sleep.blinkAmount, 1);
  assert.equal(sleep.isHappySquint, false);

  const happyParty = evaluateEyeExpression({
    timeSec: 2.0,
    phaseOffset: 0.5,
    behavior: 'party_dance',
    playerDist: 6.0,
    relativeYaw: 0.2,
    reactTimer: 0,
  });
  assert.equal(happyParty.isHappySquint, true);

  const happyReact = evaluateEyeExpression({
    timeSec: 2.0,
    phaseOffset: 0.5,
    behavior: 'scramble_react',
    playerDist: 2.5,
    relativeYaw: 0.2,
    reactTimer: 0.75,
  });
  assert.equal(happyReact.isHappySquint, true);

  // Curious gaze tracking toward player on the right (+yaw) vs left (-yaw)
  const lookRight = evaluateEyeExpression({
    timeSec: 1.0,
    phaseOffset: 0,
    behavior: 'wandering',
    playerDist: 4.0,
    relativeYaw: Math.PI / 3,
    reactTimer: 0,
  });
  const lookLeft = evaluateEyeExpression({
    timeSec: 1.0,
    phaseOffset: 0,
    behavior: 'wandering',
    playerDist: 4.0,
    relativeYaw: -Math.PI / 3,
    reactTimer: 0,
  });
  assert.ok(lookRight.pupilOffsetX > 0.5, `expected right gaze, got ${lookRight.pupilOffsetX}`);
  assert.ok(lookLeft.pupilOffsetX < -0.5, `expected left gaze, got ${lookLeft.pupilOffsetX}`);
  assert.ok(lookRight.pupilOffsetY > 0.2, 'expected slight upward look toward taller player');
  assert.ok(Math.abs(lookRight.pupilOffsetX) <= 1);
  assert.ok(Math.abs(lookLeft.pupilOffsetX) <= 1);

  // Natural periodic blink triggers within a 5-second window
  let maxBlink = 0;
  for (let t = 0; t < 5.0; t += 0.04) {
    const sample = evaluateEyeExpression({
      timeSec: t,
      phaseOffset: 0.25,
      behavior: 'wandering',
      playerDist: 5.0,
      relativeYaw: 0,
      reactTimer: 0,
    });
    if (sample.blinkAmount > maxBlink) maxBlink = sample.blinkAmount;
  }
  assert.ok(maxBlink > 0.85, `expected full blink peak in 5s window, got ${maxBlink}`);
});

test('evaluateCreatureIdleMotion produces breathing, curled sleep, peeking lean, and scramble hop', () => {
  const sleep = evaluateCreatureIdleMotion({
    timeSec: 1.5,
    phaseOffset: 0.2,
    behavior: 'sleeping_curled',
    reactTimer: 0,
    archetype: 'qq_cat',
  });
  assert.ok(sleep.bodyCurlPitch > 0.15);
  assert.ok(sleep.bodyCurlDropY < 0);
  assert.equal(sleep.earTwitchL, 0);

  const peekA = evaluateCreatureIdleMotion({
    timeSec: 0.6,
    phaseOffset: 0,
    behavior: 'peeking_shy',
    reactTimer: 0,
    archetype: 'fox_sprig',
  });
  assert.ok(Math.abs(peekA.peekLeanX) > 0.05);

  const scramble = evaluateCreatureIdleMotion({
    timeSec: 2.0,
    phaseOffset: 0,
    behavior: 'scramble_react',
    reactTimer: 0.65,
    archetype: 'qq_cat',
  });
  assert.ok(scramble.scrambleHopY > 0.02);

  // Breathing stays bounded and gentle
  const idle = evaluateCreatureIdleMotion({
    timeSec: 0.8,
    phaseOffset: 0.1,
    behavior: 'wandering',
    reactTimer: 0,
    archetype: 'qq_puffer',
  });
  assert.ok(idle.breathScaleY > 0.9 && idle.breathScaleY < 1.1);
  assert.ok(idle.breathScaleXZ > 0.9 && idle.breathScaleXZ < 1.1);
});

test('selectQQParticleProfile maps iconic species to distinct GPU particle shapes', () => {
  const cat = selectQQParticleProfile('qq_cat', 'common');
  const croc = selectQQParticleProfile('qq_crocodile', 'uncommon');
  const puffer = selectQQParticleProfile('qq_puffer', 'common');
  const otter = selectQQParticleProfile('hero_otter', 'rare');
  const phoenix = selectQQParticleProfile('divine_phoenix', 'divine', 'rainbow');
  const axolotl = selectQQParticleProfile('qq_axolotl', 'rare');
  const redPanda = selectQQParticleProfile('qq_red_panda', 'uncommon');
  const starFawn = selectQQParticleProfile('star_fawn', 'legendary');
  const polarBear = selectQQParticleProfile('qq_polar_bear', 'rare');

  assert.equal(cat.shape, 0, 'QQ Cat should emit shimmering stardust stars');
  assert.equal(croc.shape, 1, 'QQ Crocodile should emit glowing green forest spores');
  assert.equal(puffer.shape, 2, 'QQ Pufferfish should emit rising aquatic bubbles');
  assert.equal(otter.shape, 3, 'Hero Otter should emit swirling wet droplets');
  assert.equal(phoenix.shape, 0, 'Divine Phoenix should emit celestial stardust');
  assert.equal(axolotl.shape, 2, 'QQ Axolotl should emit shimmering aquatic bubbles');
  assert.equal(redPanda.shape, 1, 'QQ Red Panda should emit golden forest spores');
  assert.equal(starFawn.shape, 0, 'Legendary Star Fawn should emit blazing solar sparks');
  assert.equal(starFawn.primaryHex, 0xff8c1a, 'Star Fawn fire-tail sparks should glow fiery solar orange');
  assert.equal(polarBear.shape, 0, 'Polar Bear should emit crisp arctic snowflake motes');
  assert.equal(polarBear.primaryHex, 0xe0f2fe, 'Polar Bear snowflakes should glow glacial icy white');
  assert.ok(starFawn.riseSpeed >= 0.6, 'Fire-tail embers should rise briskly');
  assert.ok(puffer.riseSpeed > croc.riseSpeed, 'Aquatics bubbles rise briskly');
});

test('evaluateFlameTailFlicker and evaluateFlameEmberCycle drive smooth, bounded fire-tail motion', () => {
  const calm = evaluateFlameTailFlicker(1.4, 0, 0.2, 1.0);
  const excited = evaluateFlameTailFlicker(1.4, 2, 0.2, 1.65);

  for (const m of [calm, excited]) {
    assert.ok(Number.isFinite(m.rotX) && Number.isFinite(m.rotY) && Number.isFinite(m.rotZ));
    assert.ok(m.scaleX > 0.6 && m.scaleX < 1.6);
    assert.ok(m.scaleY > 0.6 && m.scaleY < 1.8);
    assert.ok(m.scaleZ > 0.6 && m.scaleZ < 1.6);
  }

  // Rising ember cycle starts near scale 0, peaks mid-flight, and rises steadily
  const start = evaluateFlameEmberCycle(0.02, 0, 1.0, 0.08, 0.2, 0.7, 1.0);
  const peak = evaluateFlameEmberCycle(0.5, 0, 1.0, 0.08, 0.2, 0.7, 1.0);
  assert.ok(peak.scale > start.scale && peak.scale > 0.75, 'Ember should peak brightly mid-rise');
  assert.ok(peak.y > start.y && peak.z > start.z, 'Ember should drift upward and backward off the tail');
});

test('computeOtterStunDroplet generates circular swirling ripple velocities', () => {
  const d0 = computeOtterStunDroplet(0, 12);
  const d6 = computeOtterStunDroplet(6, 12);
  assert.ok(d0.offsetX > 0 && d6.offsetX < 0);
  assert.ok(d0.vy > 0.8);
  assert.ok(Math.abs(d0.vz) > 1.0, 'expected tangential swirl velocity');
});
