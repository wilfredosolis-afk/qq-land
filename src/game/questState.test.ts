import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SIDE_QUEST_DEFINITIONS,
  acceptQuest,
  advanceQuestProgress,
  applyCoopSideQuestSnapshot,
  completeQuest,
  createInitialSideQuestState,
  isQuestReadyToTurnIn,
  syncLegacyCottageQuestsIntoState,
  toCoopSideQuestSnapshot,
} from './questState';

test('side-quest lifecycle transitions cleanly from available -> active -> ready_to_turn_in -> completed', () => {
  let state = createInitialSideQuestState();
  assert.ok(SIDE_QUEST_DEFINITIONS.length >= 6);
  assert.equal(state.quests.oasis_sunfire_dates.status, 'available');

  state = acceptQuest(state, 'oasis_sunfire_dates', 12.5);
  assert.equal(state.quests.oasis_sunfire_dates.status, 'active');
  assert.equal(state.quests.oasis_sunfire_dates.acceptedAtSec, 12.5);
  assert.equal(isQuestReadyToTurnIn(state, 'oasis_sunfire_dates'), false);

  // Premature completion must be rejected
  const premature = completeQuest(state, 'oasis_sunfire_dates', 20);
  assert.equal(premature.completed, false);

  // Advance progress incrementally and clamp at targetCount (3)
  state = advanceQuestProgress(state, 'oasis_sunfire_dates', 'gather_sunfire_dates', 2);
  assert.equal(state.quests.oasis_sunfire_dates.counts.gather_sunfire_dates, 2);
  assert.equal(state.quests.oasis_sunfire_dates.status, 'active');

  state = advanceQuestProgress(state, 'oasis_sunfire_dates', 'gather_sunfire_dates', 5);
  assert.equal(state.quests.oasis_sunfire_dates.counts.gather_sunfire_dates, 3);
  assert.equal(state.quests.oasis_sunfire_dates.status, 'ready_to_turn_in');
  assert.equal(isQuestReadyToTurnIn(state, 'oasis_sunfire_dates'), true);

  // Complete and grant reward once (idempotent on second call)
  const done = completeQuest(state, 'oasis_sunfire_dates', 48);
  assert.equal(done.completed, true);
  assert.equal(done.state.quests.oasis_sunfire_dates.status, 'completed');
  assert.equal(done.reward?.currency?.kind, 'sun_tokens');
  assert.equal(done.reward?.currency?.amount, 50);

  const repeat = completeQuest(done.state, 'oasis_sunfire_dates', 60);
  assert.equal(repeat.completed, false);
});

test('multi-objective Frostglen quest requires every objective before turn-in and syncs cleanly over Co-op', () => {
  let hostState = createInitialSideQuestState();
  hostState = acceptQuest(hostState, 'pippin_frostberry_scoop', 5);
  hostState = advanceQuestProgress(hostState, 'pippin_frostberry_scoop', 'gather_frostberries', 3);
  // Still needs scoop delivery to Polar Bear
  assert.equal(hostState.quests.pippin_frostberry_scoop.status, 'active');
  assert.equal(isQuestReadyToTurnIn(hostState, 'pippin_frostberry_scoop'), false);

  hostState = advanceQuestProgress(hostState, 'pippin_frostberry_scoop', 'deliver_polar_scoop', 1);
  assert.equal(hostState.quests.pippin_frostberry_scoop.status, 'ready_to_turn_in');

  // Bridge legacy V.1 cottage & Otter Feast completion into unified SideQuestState
  hostState = syncLegacyCottageQuestsIntoState(hostState, ['puffer_apothecary'], true);
  assert.equal(hostState.quests.puffer_apothecary.status, 'completed');
  assert.equal(hostState.quests.otter_salmon_feast.status, 'completed');
  assert.equal(hostState.quests.croc_workshop.status, 'available');

  // Round-trip Co-op snapshot serialization to Guest
  const snapshot = toCoopSideQuestSnapshot(hostState);
  const guestState = applyCoopSideQuestSnapshot(createInitialSideQuestState(), snapshot);
  assert.equal(guestState.quests.pippin_frostberry_scoop.status, 'ready_to_turn_in');
  assert.equal(guestState.quests.pippin_frostberry_scoop.counts.gather_frostberries, 3);
  assert.equal(guestState.quests.pippin_frostberry_scoop.counts.deliver_polar_scoop, 1);
  assert.equal(guestState.quests.otter_salmon_feast.status, 'completed');
  assert.equal(guestState.quests.puffer_apothecary.status, 'completed');
});
