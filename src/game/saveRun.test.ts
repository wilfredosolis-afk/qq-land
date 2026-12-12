import test from 'node:test';
import assert from 'node:assert/strict';
import { generateWorldLayout } from './qqGenerator';
import {
  MAX_FIRE_FUEL,
  applyHazardDamage,
  collectQQInState,
  createInitialRulesState,
  secureCarriedQQsAtCampfire,
  tickCampfireFuel,
} from './rules';
import {
  evaluateOnboardingGuide,
  parseSavedRun,
  summarizeSavedRun,
  type SavedRunData,
} from './saveRun';

test('Cozy Mode keeps Sanctuary Campfire forever warm and protects players from hazard damage', () => {
  const layout = generateWorldLayout('COZY-TEST-77');
  let state = createInitialRulesState(layout.qqs);
  state = { ...state, fireFuel: 45 };

  // Cozy Mode refills & keeps fire at 100% indefinitely
  const cozyTick = tickCampfireFuel(state, 30, 'cozy');
  assert.equal(cozyTick.state.fireFuel, MAX_FIRE_FUEL);
  assert.equal(cozyTick.justExtinguished, false);

  // Classic Mode still decays fuel normally
  const classicTick = tickCampfireFuel(state, 10, 'classic');
  assert.ok(classicTick.state.fireFuel < 45);

  // Cozy Mode prevents heart loss from hazards
  const cozyDmg = applyHazardDamage(cozyTick.state, 2, 'cozy');
  assert.equal(cozyDmg.protectedByCozy, true);
  assert.equal(cozyDmg.defeated, false);
  assert.equal(cozyDmg.state.hearts, cozyTick.state.hearts);

  // Classic Mode still applies damage
  const classicDmg = applyHazardDamage(cozyTick.state, 1, 'classic');
  assert.equal(classicDmg.protectedByCozy, false);
  assert.equal(classicDmg.state.hearts, cozyTick.state.hearts - 1);
});

test('Auto-Save serialization parses valid runs, summarizes cleanly, and rejects malformed or defeated saves', () => {
  const layout = generateWorldLayout('SAVE-SEED-12');
  let rules = createInitialRulesState(layout.qqs);
  const firstQQ = layout.qqs[0];
  rules = collectQQInState(rules, firstQQ, layout.qqs).state;
  rules = secureCarriedQQsAtCampfire(rules, layout.qqs).state;

  const valid: SavedRunData = {
    version: 1,
    savedAtMs: 1796900000000,
    seed: 'SAVE-SEED-12',
    gameMode: 'cozy',
    timeOfDay: 'starlit_dusk',
    elapsedSec: 142.5,
    playerX: -12.4,
    playerZ: 18.2,
    playerYaw: 1.25,
    rules,
    openedPropIds: [firstQQ.id],
    beckonedQQIds: [],
    resources: [{ id: layout.resources[0].id, collected: true, buried: false }],
    fieldShrineCooldowns: [0, 12.5, 0],
    partyActive: false,
    totalQQs: layout.qqs.length,
  };

  const parsed = parseSavedRun(JSON.stringify(valid));
  assert.ok(parsed !== null);
  assert.equal(parsed.seed, 'SAVE-SEED-12');
  assert.equal(parsed.gameMode, 'cozy');
  assert.equal(parsed.timeOfDay, 'starlit_dusk');
  assert.equal(parsed.rules.securedIds.length, 1);

  const summary = summarizeSavedRun(parsed);
  assert.equal(summary.collectedCount, 1);
  assert.equal(summary.securedCount, 1);
  assert.equal(summary.totalQQs, layout.qqs.length);
  assert.equal(summary.gameMode, 'cozy');

  // Rejects corrupted JSON, wrong version, and 0-heart defeated saves
  assert.equal(parseSavedRun('{not valid json'), null);
  assert.equal(parseSavedRun(JSON.stringify({ ...valid, version: 99 })), null);
  assert.equal(
    parseSavedRun(JSON.stringify({ ...valid, rules: { ...rules, hearts: 0 } })),
    null,
  );
});

test('First-Minute Onboarding Guide steps cleanly from Rippletide -> Campfire -> Fireflies and hides once learned or dismissed', () => {
  const step1 = evaluateOnboardingGuide({
    dismissed: false,
    partyActive: false,
    collectedCount: 0,
    carryingCount: 0,
    securedCount: 0,
  });
  assert.equal(step1.visible, true);
  assert.equal(step1.stepId, 'find_otter');
  assert.equal(step1.stepNumber, 1);

  const step2 = evaluateOnboardingGuide({
    dismissed: false,
    partyActive: false,
    collectedCount: 1,
    carryingCount: 1,
    securedCount: 0,
  });
  assert.equal(step2.visible, true);
  assert.equal(step2.stepId, 'bank_campfire');
  assert.equal(step2.stepNumber, 2);

  const step3 = evaluateOnboardingGuide({
    dismissed: false,
    partyActive: false,
    collectedCount: 1,
    carryingCount: 0,
    securedCount: 1,
  });
  assert.equal(step3.visible, true);
  assert.equal(step3.stepId, 'follow_fireflies');
  assert.equal(step3.stepNumber, 3);

  // Automatically hides once player has found 2+ QQs
  const done = evaluateOnboardingGuide({
    dismissed: false,
    partyActive: false,
    collectedCount: 2,
    carryingCount: 0,
    securedCount: 2,
  });
  assert.equal(done.visible, false);

  // Hides immediately when dismissed
  const dismissed = evaluateOnboardingGuide({
    dismissed: true,
    partyActive: false,
    collectedCount: 0,
    carryingCount: 0,
    securedCount: 0,
  });
  assert.equal(dismissed.visible, false);
});
