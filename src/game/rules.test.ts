import test from 'node:test';
import assert from 'node:assert/strict';
import { generateWorldLayout } from './qqGenerator';
import {
  CREEK_ARC_MAX,
  CREEK_ARC_MIN,
  FROSTGLEN_COORDS,
  FROSTGLEN_KIOSK_COORDS,
  FROSTGLEN_POLAR_BEAR_COORDS,
  FROSTGLEN_POND_COORDS,
  FROSTGLEN_POND_ICE_Y,
  FROSTGLEN_POND_RADIUS,
  PLAYABLE_RADIUS,
  RAINBOW_WATERFALL_COVE_COORDS,
  WATER_LEVEL,
  creekCenterRadius,
  frostglenSnowWeightAt,
  getSpawnPoint,
  getZoneAt,
  groundHeightAt,
  isInsidePlayableBounds,
  isInsideSafeHaven,
  isOnCreekBridge,
  terrainNormalAt,
  walkableHeightAt,
} from './terrain';
import { computeRiversideCottageSpots } from './cottageQuests';
import { buildAdaptiveNarrativeEvent, getDominantResonance } from './narrative';
import {
  FIRE_DECAY_PER_SEC,
  HERO_OTTER_STUN_SEC,
  MAX_FIRE_FUEL,
  WOOD_FUEL_RESTORE,
  activateSlotAbility,
  applyFieldShrineBlessing,
  applyHazardDamage,
  applyNarrativeChoice,
  applyPenguinIceCreamTreat,
  banditGrabDroppedQQ,
  catchSilverSalmonInState,
  collectQQInState,
  collectResourceInState,
  completeOtterSalmonFeastInState,
  createInitialRulesState,
  depositStolenQQInJail,
  equipQQToSlot,
  gatherAllQQsForParty,
  pickupDroppedQQ,
  reclaimStolenQQ,
  rescueAllJailedQQs,
  secureCarriedQQsAtCampfire,
  stealCarriedQQ,
  stealQQsFromTarget,
  stokeCampfireWithWood,
  tickCampfireFuel,
  toggleParadeWhistleInState,
  upgradeSanctuaryWithStone,
} from './rules';

test('world layout generation is deterministic per seed and includes Hero Otter, Bandit Jail, and Wood/Stone nodes', () => {
  const a1 = generateWorldLayout('AURORA-420');
  const a2 = generateWorldLayout('AURORA-420');
  const b = generateWorldLayout('VESPER-812');

  assert.equal(a1.qqs.length, 17);
  assert.ok(PLAYABLE_RADIUS >= 150);
  assert.deepEqual(
    a1.qqs.map((q) => q.name),
    a2.qqs.map((q) => q.name),
  );
  assert.notDeepEqual(
    a1.qqs.map((q) => q.name),
    b.qqs.map((q) => q.name),
  );

  // Zero duplicate species on the map across every seed (all 15 archetypes appear exactly once!)
  for (const seed of ['AURORA-420', 'VESPER-812', 'MEADOW-314', 'CORAL-999']) {
    const layout = generateWorldLayout(seed);
    const species = layout.qqs.map((q) => q.dna.archetype);
    assert.equal(
      new Set(species).size,
      layout.qqs.length,
      `Expected zero duplicate QQ species on map for seed ${seed}, got: ${species.join(', ')}`,
    );
  }

  // Hero Otter + Cat, Pufferfish, Crocodile, Octopus, Koala, Axolotl, and Red Panda QQ models are guaranteed in every seed
  const heroOtter = a1.qqs.find((q) => q.dna.archetype === 'hero_otter');
  assert.ok(heroOtter);
  assert.equal(heroOtter.ability.type, 'bandit_stun');
  assert.equal(heroOtter.ability.durationSec, HERO_OTTER_STUN_SEC);
  assert.ok(a1.qqs.some((q) => q.dna.archetype === 'qq_cat'), 'Expected QQ Cat in world layout');
  assert.ok(a1.qqs.some((q) => q.dna.archetype === 'qq_puffer'), 'Expected QQ Pufferfish in world layout');
  assert.ok(a1.qqs.some((q) => q.dna.archetype === 'qq_crocodile'), 'Expected QQ Crocodile in world layout');
  assert.ok(a1.qqs.some((q) => q.dna.archetype === 'qq_octopus'), 'Expected QQ Octopus in world layout');
  assert.ok(a1.qqs.some((q) => q.dna.archetype === 'qq_koala'), 'Expected QQ Koala in world layout');
  assert.ok(a1.qqs.some((q) => q.dna.archetype === 'qq_polar_bear'), 'Expected QQ Polar Bear in Frostglen Snowfields');
  assert.ok(a1.qqs.some((q) => q.dna.archetype === 'qq_snake'), 'Expected QQ Snake in Sunspire Dunes & Oasis');
  assert.ok(
    a1.qqs.some((q) => q.dna.archetype === 'qq_axolotl' && q.ability.type === 'ribbon_swim'),
    'Expected QQ Axolotl with Ribbon-Swim near Rainbow Waterfall Cove',
  );
  assert.ok(
    a1.qqs.some((q) => q.dna.archetype === 'qq_red_panda' && q.ability.type === 'somersault_dash'),
    'Expected QQ Red Panda with Somersault Dash in Giant Mushroom Grove',
  );

  // Both Wood-foraging and Stone-foraging Divine QQs are guaranteed in every seed with distinct models & finishes
  const divines = a1.qqs.filter((q) => q.rarity === 'divine');
  assert.equal(divines.length, 2, 'Expected 2 Divine QQs in world layout');
  assert.ok(divines.some((q) => q.divinePassive?.kind === 'gather_wood'), 'Expected a Wood-foraging Divine QQ');
  assert.ok(divines.some((q) => q.divinePassive?.kind === 'gather_stone'), 'Expected a Stone-foraging Divine QQ');
  assert.notEqual(
    divines[0].dna.archetype,
    divines[1].dna.archetype,
    'Divine QQs in the same world must use different 3D models',
  );
  assert.ok(divines[0].dna.divineFinish && divines[1].dna.divineFinish, 'Divines must have signature finishes');
  assert.notEqual(
    divines[0].dna.divineFinish,
    divines[1].dna.divineFinish,
    'Divine QQs in the same world must have different signature finishes',
  );

  // Bandit Jail and widely scattered Wood/Stone resource nodes sit inside playable bounds
  assert.equal(isInsidePlayableBounds(a1.banditJail.x, a1.banditJail.z), true);
  const woods = a1.resources.filter((r) => r.kind === 'wood');
  const stones = a1.resources.filter((r) => r.kind === 'stone');
  assert.equal(woods.length, 10);
  assert.equal(stones.length, 10);
  const avgResourceRadius =
    a1.resources.reduce((acc, r) => acc + Math.hypot(r.x, r.z), 0) / a1.resources.length;
  assert.ok(avgResourceRadius >= 50, `Expected resources widely scattered across expanded valley (avg radius >= 50m), got ${avgResourceRadius}`);
  for (const r of a1.resources) {
    assert.equal(isInsidePlayableBounds(r.x, r.z), true);
  }
});

test('procedural QQ roster includes all 5 rarities, all 3 hiding placements, and unique names', () => {
  const layout = generateWorldLayout('MEADOW-314');
  const rarities = new Set(layout.qqs.map((q) => q.rarity));
  const placements = new Set(layout.qqs.map((q) => q.hidePlacement));
  const names = new Set(layout.qqs.map((q) => q.name));

  assert.deepEqual(
    [...rarities].sort(),
    ['common', 'divine', 'legendary', 'rare', 'uncommon'],
  );
  assert.deepEqual(
    [...placements].sort(),
    ['behind', 'on_top', 'underneath'],
  );
  assert.equal(names.size, 17);

  // Every QQ and hazard must sit within playable bounds
  for (const qq of layout.qqs) {
    assert.equal(isInsidePlayableBounds(qq.propPosition.x, qq.propPosition.z), true);
  }
  for (const h of layout.hazards) {
    assert.equal(isInsidePlayableBounds(h.x, h.z), true);
    // Hazards never spawn inside central safe clearing
    assert.ok(Math.hypot(h.x, h.z) >= 24);
  }
});

test('spawn point sits inside Campfire Safe Haven in flat Sanctuary Meadow', () => {
  const layout = generateWorldLayout('SOLIS-108');
  const spawn = getSpawnPoint(layout.seedNumber);
  assert.equal(getZoneAt(spawn.x, spawn.z), 'sanctuary_meadow');
  assert.equal(isInsideSafeHaven(spawn.x, spawn.z), true);
  assert.equal(isInsideSafeHaven(30, 0), false);
  assert.ok(Math.abs(spawn.y) < 0.25);
  assert.ok(Math.abs(groundHeightAt(0, 0, layout.seedNumber)) < 0.25);

  // Distant Spooky Bandit Jail sits far from starting plaza (> 95m) on a level pad
  const jailDistFromCamp = Math.hypot(layout.banditJail.x, layout.banditJail.z);
  assert.ok(jailDistFromCamp >= 95, `Expected jail >= 95m away, got ${jailDistFromCamp}`);
  const jCenter = groundHeightAt(layout.banditJail.x, layout.banditJail.z, layout.seedNumber);
  const jCorner = groundHeightAt(layout.banditJail.x + 3, layout.banditJail.z + 3, layout.seedNumber);
  assert.ok(Math.abs(jCenter - jCorner) < 0.15, 'Bandit jail pad should be level so plinth never floats');

  // Crystal Creek banks strictly enclose BOTH edges of the water ribbon so water never floats
  // (up to the upper western mouth where Crystal Creek merges seamlessly into Rainbow Waterfall Cove!)
  for (let i = 0; i <= 19; i++) {
    const a = CREEK_ARC_MIN + (i / 20) * (CREEK_ARC_MAX - CREEK_ARC_MIN);
    const centerR = creekCenterRadius(a);
    const innerEdgeH = groundHeightAt(Math.cos(a) * (centerR - 10.6), Math.sin(a) * (centerR - 10.6), layout.seedNumber);
    const outerEdgeH = groundHeightAt(Math.cos(a) * (centerR + 10.6), Math.sin(a) * (centerR + 10.6), layout.seedNumber);
    assert.ok(innerEdgeH > WATER_LEVEL, `Inner creek bank must be above WATER_LEVEL at i=${i}, got ${innerEdgeH}`);
    assert.ok(outerEdgeH > WATER_LEVEL, `Outer creek bank must be above WATER_LEVEL at i=${i}, got ${outerEdgeH}`);
  }
  // And the mid-creek riverbed off the footbridge sits cleanly below WATER_LEVEL
  const midCreekA = 1.05;
  const midCreekR = creekCenterRadius(midCreekA);
  const bedH = groundHeightAt(Math.cos(midCreekA) * midCreekR, Math.sin(midCreekA) * midCreekR, layout.seedNumber);
  assert.ok(bedH < WATER_LEVEL - 0.4, `Expected carved riverbed below water, got ${bedH}`);

  // Terrain normal helper produces normalized upward-facing surface normals
  const n = terrainNormalAt(24, -18, layout.seedNumber);
  assert.ok(Math.abs(Math.hypot(n.x, n.y, n.z) - 1) < 1e-5);
  assert.ok(n.y > 0.7);
});

test('collecting QQs auto-equips companions, tracks carried state, scores points, and unlocks riddles', () => {
  const layout = generateWorldLayout('FERN-202');
  let state = createInitialRulesState(layout.qqs);

  const first = collectQQInState(state, layout.qqs[0], layout.qqs);
  assert.equal(first.isNew, true);
  assert.equal(first.autoEquippedSlot, 0);
  assert.equal(first.state.score, layout.qqs[0].points);
  assert.equal(first.state.equippedSlots[0], layout.qqs[0].id);
  assert.deepEqual(first.state.carryingIds, [layout.qqs[0].id]);
  assert.deepEqual(first.state.securedIds, []);

  // Duplicate collection is a no-op
  const dup = collectQQInState(first.state, layout.qqs[0], layout.qqs);
  assert.equal(dup.isNew, false);

  // Activate equipped companion ability
  const act = activateSlotAbility(first.state, 0, layout.qqs);
  assert.equal(act.activatedQQ?.id, layout.qqs[0].id);
  assert.ok(act.state.slotCooldowns[0] > 0);

  // Equip swap works cleanly
  state = act.state;
  const second = collectQQInState(state, layout.qqs[1], layout.qqs);
  const swapped = equipQQToSlot(second.state, layout.qqs[0].id, 1);
  assert.equal(swapped.equippedSlots[1], layout.qqs[0].id);
  assert.equal(swapped.equippedSlots[0], layout.qqs[1].id);
});

test('Sanctuary starts at 4 capacity and expands cleanly using collected Stone', () => {
  const layout = generateWorldLayout('QUARRY-303');
  let state = createInitialRulesState(layout.qqs);
  assert.equal(state.sanctuaryLevel, 1);
  assert.equal(state.sanctuaryCapacity, 4);

  // Collect 5 QQs — only 4 can be secured at level 1
  for (let i = 0; i < 5; i++) {
    state = collectQQInState(state, layout.qqs[i], layout.qqs).state;
  }
  const sec1 = secureCarriedQQsAtCampfire(state, layout.qqs);
  assert.equal(sec1.newlySecuredCount, 4);
  assert.equal(sec1.remainingCarriedCount, 1);
  assert.equal(sec1.capacityFull, true);
  assert.equal(sec1.state.securedIds.length, 4);
  assert.equal(sec1.state.carryingIds.length, 1);

  // Upgrading fails without 2 Stone
  state = collectResourceInState(sec1.state, 'stone', 1);
  assert.equal(upgradeSanctuaryWithStone(state).upgraded, false);

  // Adding 1 more Stone (total 2) unlocks Level 2 (capacity 8)
  state = collectResourceInState(state, 'stone', 1);
  const up = upgradeSanctuaryWithStone(state);
  assert.equal(up.upgraded, true);
  assert.equal(up.costUsed, 2);
  assert.equal(up.state.stoneCount, 0);
  assert.equal(up.state.sanctuaryLevel, 2);
  assert.equal(up.state.sanctuaryCapacity, 8);

  // Now the 5th carried QQ secures cleanly
  const sec2 = secureCarriedQQsAtCampfire(up.state, layout.qqs);
  assert.equal(sec2.newlySecuredCount, 1);
  assert.equal(sec2.state.securedIds.length, 5);
  assert.equal(sec2.state.carryingIds.length, 0);

  // Collecting all 17 QQs triggers victory and gatherAllQQsForParty reunites everyone at the Sanctuary
  let partyState = sec2.state;
  let lastVictory = false;
  for (const qq of layout.qqs) {
    const c = collectQQInState(partyState, qq, layout.qqs);
    partyState = c.state;
    if (c.victory) lastVictory = true;
  }
  assert.equal(lastVictory, true);
  const reunited = gatherAllQQsForParty(partyState, layout.qqs);
  assert.equal(reunited.securedIds.length, 17);
  assert.equal(reunited.carryingIds.length, 0);
  assert.equal(reunited.fireFuel, MAX_FIRE_FUEL);
  assert.equal(reunited.hearts, reunited.maxHearts);
});

test('Campfire decays smoothly, stokes with Wood, and lets Bandit raid Sanctuary ONLY when fire hits 0', () => {
  const layout = generateWorldLayout('EMBER-612');
  let state = createInitialRulesState(layout.qqs);
  state = collectQQInState(state, layout.qqs[0], layout.qqs).state;
  state = collectQQInState(state, layout.qqs[1], layout.qqs).state;
  state = secureCarriedQQsAtCampfire(state, layout.qqs).state;
  assert.equal(state.fireFuel, MAX_FIRE_FUEL);

  // While lit, Bandit cannot raid the Sanctuary
  const blockedRaid = stealQQsFromTarget(state, layout.qqs, {
    source: 'sanctuary',
    inSafeHaven: false,
    dropPosition: { x: 0, y: 0, z: 0 },
  });
  assert.equal(blockedRaid.blockedByFire, true);
  assert.equal(blockedRaid.carriedByBandit, null);

  // Campfire wood fuel consumption rate is slowed by 15% (0.85 * 0.85 = 0.7225/sec)
  assert.ok(Math.abs(FIRE_DECAY_PER_SEC - 0.7225) < 1e-6, `Expected 15% slower decay 0.7225, got ${FIRE_DECAY_PER_SEC}`);

  // Drain campfire down by 50s (~36.125 fuel consumed -> ~63.875 left) and stoke with 1 Wood (+35 fuel)
  const drained = tickCampfireFuel(state, 50);
  assert.equal(drained.justExtinguished, false);
  assert.ok(drained.state.fireFuel > 62 && drained.state.fireFuel < 66);
  const stoked = stokeCampfireWithWood(drained.state);
  assert.equal(stoked.stoked, true);
  assert.equal(stoked.relit, false);
  assert.ok(stoked.state.fireFuel >= drained.state.fireFuel + WOOD_FUEL_RESTORE - 0.1);

  // Drain completely to 0
  const out = tickCampfireFuel(stoked.state, 200);
  assert.equal(out.justExtinguished, true);
  assert.equal(out.state.fireFuel, 0);

  // Now Bandit CAN raid the unlit Sanctuary, carrying 1 and dropping extras!
  const raid = stealQQsFromTarget(out.state, layout.qqs, {
    source: 'sanctuary',
    inSafeHaven: false,
    dropPosition: { x: 1, y: 0, z: 1 },
    maxSteal: 2,
  });
  assert.equal(raid.blockedByFire, false);
  assert.ok(raid.carriedByBandit);
  assert.equal(raid.droppedHere.length, 1);
  assert.equal(raid.state.securedIds.length, 0);
  assert.equal(raid.state.droppedQQs.length, 1);

  // Relighting with Wood works cleanly
  const withWood = collectResourceInState(raid.state, 'wood', 1);
  const relit = stokeCampfireWithWood(withWood);
  assert.equal(relit.stoked, true);
  assert.equal(relit.relit, true);
  assert.equal(relit.state.fireFuel, WOOD_FUEL_RESTORE);
});

test('Bandit steals multiple QQs (carries 1 to Jail, drops extras in place) and Hero Otter stuns Bandit for 3 seconds', () => {
  const layout = generateWorldLayout('OTTER-777');
  let state = createInitialRulesState(layout.qqs);

  // Find guaranteed Hero Otter and 2 other QQs
  const otter = layout.qqs.find((q) => q.dna.archetype === 'hero_otter');
  assert.ok(otter);
  const others = layout.qqs.filter((q) => q.id !== otter.id).slice(0, 2);

  state = collectQQInState(state, otter, layout.qqs).state;
  state = collectQQInState(state, others[0], layout.qqs).state;
  state = collectQQInState(state, others[1], layout.qqs).state;

  // Activating Hero Otter in Slot 0 triggers exact 3.0s banditStunSec
  const stunAct = activateSlotAbility(state, 0, layout.qqs);
  assert.equal(stunAct.activatedQQ?.id, otter.id);
  assert.equal(stunAct.state.activeBuffs.banditStunSec, 3.0);

  // Multi-QQ theft from player outside Safe Haven steals 2 QQs: 1 carried, 1 dropped right at (12, 0, -14)
  const theft = stealQQsFromTarget(stunAct.state, layout.qqs, {
    source: 'player',
    inSafeHaven: false,
    dropPosition: { x: 12, y: 0, z: -14 },
    maxSteal: 2,
  });
  assert.ok(theft.carriedByBandit);
  assert.equal(theft.droppedHere.length, 1);
  assert.equal(theft.state.carryingIds.length, 1);
  assert.equal(theft.state.droppedQQs.length, 1);
  assert.ok(Math.hypot(theft.state.droppedQQs[0].x - 12, theft.state.droppedQQs[0].z + 14) < 2.2);

  // Bandit deposits carried QQ inside Bandit Jail
  let jailedState = depositStolenQQInJail(theft.state, theft.carriedByBandit.id);
  assert.deepEqual(jailedState.jailedIds, [theft.carriedByBandit.id]);

  // Player picks up the dropped QQ where it fell
  const droppedQQ = theft.droppedHere[0];
  const afterPickup = pickupDroppedQQ(jailedState, droppedQQ);
  assert.equal(afterPickup.droppedQQs.length, 0);
  assert.equal(afterPickup.carryingIds.includes(droppedQQ.id), true);

  // Or Bandit can scoop a dropped QQ if player didn't grab it
  const afterBanditGrab = banditGrabDroppedQQ(jailedState, droppedQQ.id);
  assert.equal(afterBanditGrab.droppedQQs.length, 0);

  // Unlocking the Bandit Jail rescues ALL jailed QQs back to player carrying satchel
  const rescued = rescueAllJailedQQs(afterPickup, layout.qqs);
  assert.equal(rescued.rescuedQQs.length, 1);
  assert.equal(rescued.state.jailedIds.length, 0);
  assert.equal(rescued.state.carryingIds.includes(theft.carriedByBandit.id), true);
});

test('Campfire Safe Haven secures carried QQs and protects them from the Bandit Thief QQ', () => {
  const layout = generateWorldLayout('HEARTH-909');
  let state = createInitialRulesState(layout.qqs);

  state = collectQQInState(state, layout.qqs[0], layout.qqs).state;
  state = collectQQInState(state, layout.qqs[1], layout.qqs).state;
  state.hearts = 3;

  // Inside lit Safe Haven, Bandit Thief cannot steal
  const safeBlock = stealCarriedQQ(state, layout.qqs, true);
  assert.equal(safeBlock.blockedByWard, false);
  assert.equal(safeBlock.stolenQQ, null);
  assert.equal(safeBlock.state.carryingIds.length, 2);

  // With Aegis Dew ward outside Safe Haven, Bandit Thief is blocked
  const wardedState = { ...state, activeBuffs: { ...state.activeBuffs, hazardWardSec: 4 } };
  const wardBlock = stealCarriedQQ(wardedState, layout.qqs, false);
  assert.equal(wardBlock.blockedByWard, true);
  assert.equal(wardBlock.stolenQQ, null);

  // Outside Safe Haven without ward, single-steal wrapper steals 1 QQ
  const theft = stealCarriedQQ(state, layout.qqs, false);
  assert.ok(theft.stolenQQ);
  assert.equal(theft.stolenQQ.id, layout.qqs[1].id);
  assert.deepEqual(theft.state.carryingIds, [layout.qqs[0].id]);

  // Reclaiming restores the stolen QQ to carrying & collection
  const reclaimed = reclaimStolenQQ(theft.state, theft.stolenQQ);
  assert.equal(reclaimed.carryingIds.includes(theft.stolenQQ.id), true);

  // Securing at Campfire moves all carried QQs into securedIds, reports newlySecuredIds for mini-celebration, and restores hearts
  const secured = secureCarriedQQsAtCampfire(reclaimed, layout.qqs);
  assert.equal(secured.newlySecuredCount, 2);
  assert.equal(secured.newlySecuredIds.length, 2);
  assert.equal(secured.healed, true);
  assert.equal(secured.state.carryingIds.length, 0);
  assert.equal(secured.state.securedIds.length, 2);
  assert.equal(secured.state.hearts, secured.state.maxHearts);
});

test('hazard damage respects Aegis Dew ward and reaches defeat at 0 hearts', () => {
  const layout = generateWorldLayout('LANTERN-555');
  let state = createInitialRulesState(layout.qqs);

  state.activeBuffs.hazardWardSec = 5;
  const blocked = applyHazardDamage(state, 1);
  assert.equal(blocked.blockedByWard, true);
  assert.equal(blocked.state.hearts, 5);

  state.activeBuffs.hazardWardSec = 0;
  let defeated = false;
  for (let i = 0; i < 5; i++) {
    const res = applyHazardDamage(state, 1);
    state = res.state;
    defeated = res.defeated;
  }
  assert.equal(state.hearts, 0);
  assert.equal(defeated, true);
});

test('adaptive narrative choices shift resonance and adapt later events', () => {
  const layout = generateWorldLayout('MOSS-777');
  let state = createInitialRulesState(layout.qqs);

  const ev1 = buildAdaptiveNarrativeEvent('milestone_first_qq', state.resonance, 1, state.chosenChoices);
  assert.ok(ev1);
  const curiosityChoice = ev1.choices.find((c) => c.resonance === 'curiosity');
  assert.ok(curiosityChoice);

  const afterChoice = applyNarrativeChoice(state, ev1.id, curiosityChoice, layout.qqs);
  state = afterChoice.state;
  assert.equal(getDominantResonance(state.resonance), 'curiosity');
  assert.ok(state.seekerRangeBonus > 0);

  const ev8 = buildAdaptiveNarrativeEvent('milestone_eight_qq', state.resonance, 8, state.chosenChoices);
  assert.ok(ev8);
  assert.ok(ev8.body.includes('studied the Arch runes'));
  assert.equal(ev8.choices.length, 3);
});

test('applyFieldShrineBlessing grants distinct useful blessings for supply, chime, and healing shrines', () => {
  const layout = generateWorldLayout('SHRINE-101');
  let state = createInitialRulesState(layout.qqs);
  state = { ...state, hearts: 3 };

  const supplyRes = applyFieldShrineBlessing(state, 'supply_hearth', 'wood');
  assert.equal(supplyRes.grantedResource, 'wood');
  assert.equal(supplyRes.state.woodCount, state.woodCount + 1);
  assert.ok(supplyRes.state.activeBuffs.swiftPawsSec >= 10);
  assert.equal(supplyRes.refillStamina, true);
  state = supplyRes.state;

  const chimeRes = applyFieldShrineBlessing(state, 'chime_arch');
  assert.equal(chimeRes.triggerSeeker, true);
  assert.ok(chimeRes.state.activeBuffs.seekerPulseSec >= 12);
  assert.ok(chimeRes.state.activeBuffs.trueSightSec >= 10);
  state = chimeRes.state;

  const springRes = applyFieldShrineBlessing(state, 'healing_spring');
  assert.equal(springRes.state.hearts, 4);
  assert.ok(springRes.state.activeBuffs.hazardWardSec >= 12);
  assert.equal(springRes.refillStamina, true);
});

test('Silver King Salmon capture, Otter Family Feast delivery, and QQ Parade Whistle lifecycle work cleanly', () => {
  const layout = generateWorldLayout('SALMON-77');
  let state = createInitialRulesState(layout.qqs);

  // Whistle is locked before delivering the Silver King Salmon
  const lockedRes = toggleParadeWhistleInState(state);
  assert.equal(lockedRes.changed, false);
  assert.equal(lockedRes.reason, 'locked');

  // Catch Silver King Salmon (idempotent on second attempt)
  const catch1 = catchSilverSalmonInState(state);
  assert.equal(catch1.caught, true);
  assert.equal(catch1.state.hasSilverSalmon, true);
  const catch2 = catchSilverSalmonInState(catch1.state);
  assert.equal(catch2.caught, false);
  state = catch1.state;

  // Deliver Salmon to the Otter Family -> unlocks Parade Whistle & completes otter_family quest
  const feast = completeOtterSalmonFeastInState(state);
  assert.equal(feast.completed, true);
  assert.equal(feast.state.hasSilverSalmon, false);
  assert.equal(feast.state.otterFeastCompleted, true);
  assert.equal(feast.state.paradeWhistleUnlocked, true);
  assert.ok(feast.state.completedCottageQuests.includes('otter_family'));
  state = feast.state;

  // Calling whistle with 0 secured QQs reports no_secured_qqs cleanly
  const emptyWhistle = toggleParadeWhistleInState(state);
  assert.equal(emptyWhistle.changed, false);
  assert.equal(emptyWhistle.reason, 'no_secured_qqs');

  // Collect & secure a QQ at the Campfire, then toggle Parade Whistle ON and OFF
  state = collectQQInState(state, layout.qqs[0], layout.qqs).state;
  state = secureCarriedQQsAtCampfire(state, layout.qqs).state;
  const onRes = toggleParadeWhistleInState(state);
  assert.equal(onRes.changed, true);
  assert.equal(onRes.paradeActive, true);
  const offRes = toggleParadeWhistleInState(onRes.state);
  assert.equal(offRes.changed, true);
  assert.equal(offRes.paradeActive, false);
});

test('only Hero Otter spawns near Sanctuary; all other 14 QQs live in ecological, dry, non-overlapping outer biomes', () => {
  const seeds = ['AURORA-420', 'VESPER-812', 'MEADOW-314', 'CORAL-999', 'SOLIS-108', 'OTTER-777'];
  const aquaticSpecies = new Set(['qq_puffer', 'moss_turtle', 'qq_crocodile', 'qq_octopus', 'qq_axolotl']);
  const woodlandSpecies = new Set(['qq_koala', 'fox_sprig', 'crystal_owl', 'qq_red_panda']);
  const ruinsSpecies = new Set(['qq_cat', 'cloud_puff', 'star_fawn']);

  for (const seed of seeds) {
    const layout = generateWorldLayout(seed);
    const initialState = createInitialRulesState(layout.qqs);
    const cottages = computeRiversideCottageSpots(layout.seedNumber);

    const heroOtter = layout.qqs.find((q) => q.dna.archetype === 'hero_otter');
    assert.ok(heroOtter, `Missing Hero Otter in seed ${seed}`);
    assert.equal(heroOtter.zone, 'sanctuary_meadow', `Hero Otter should stay near Sanctuary meadow in ${seed}`);
    assert.ok(
      Math.hypot(heroOtter.propPosition.x, heroOtter.propPosition.z) <= 24,
      `Hero Otter should spawn within starter meadow radius in ${seed}`,
    );
    assert.ok(
      initialState.unlockedRiddleIds.includes(heroOtter.id),
      `Hero Otter riddle should unlock at start in ${seed}`,
    );

    // Starter 4 riddles include Hero Otter + one balanced lead from each outer biome
    const starterZones = new Set(
      initialState.unlockedRiddleIds
        .map((id) => layout.qqs.find((q) => q.id === id)?.zone)
        .filter(Boolean),
    );
    assert.deepEqual(
      [...starterZones].sort(),
      ['crystal_creek', 'mushroom_grove', 'sanctuary_meadow', 'sunken_ruins'],
      `Starter riddles should cover Sanctuary (Hero Otter) + all 3 outer biomes in ${seed}`,
    );

    for (const qq of layout.qqs) {
      const px = qq.propPosition.x;
      const pz = qq.propPosition.z;
      const qx = qq.qqPosition.x;
      const qz = qq.qqPosition.z;
      const pr = Math.hypot(px, pz);
      const qr = Math.hypot(qx, qz);

      // Dry footing & bridge/cottage safety for every QQ
      assert.equal(isOnCreekBridge(px, pz), false, `${qq.dna.archetype} prop must not spawn on footbridge (${seed})`);
      assert.equal(isOnCreekBridge(qx, qz), false, `${qq.dna.archetype} must not stand on footbridge (${seed})`);
      assert.ok(
        groundHeightAt(px, pz, layout.seedNumber) > WATER_LEVEL + 0.2,
        `${qq.dna.archetype} prop must sit on dry land in ${seed}`,
      );
      assert.ok(
        groundHeightAt(qx, qz, layout.seedNumber) > WATER_LEVEL + 0.2,
        `${qq.dna.archetype} standing spot must sit on dry land in ${seed}`,
      );
      for (const c of cottages) {
        const dCottage = Math.hypot(px - c.x, pz - c.z);
        assert.ok(
          dCottage >= 10.0,
          `${qq.dna.archetype} too close (${dCottage.toFixed(1)}m) to cottage ${c.cottageId} in ${seed}`,
        );
      }

      if (qq.dna.archetype === 'hero_otter') continue;

      // Every non-Hero-Otter QQ must be strictly relocated away from Sanctuary Meadow
      assert.notEqual(
        qq.zone,
        'sanctuary_meadow',
        `${qq.dna.archetype} must not spawn in sanctuary_meadow (${seed})`,
      );
      assert.ok(
        pr >= 28 && qr >= 26.5,
        `${qq.dna.archetype} must spawn outside Sanctuary clearing (r >= 28m), got prop=${pr.toFixed(1)}m, qq=${qr.toFixed(1)}m in ${seed}`,
      );

      // Ecological biome logic
      if (aquaticSpecies.has(qq.dna.archetype)) {
        assert.equal(qq.zone, 'crystal_creek', `Water species ${qq.dna.archetype} must live in crystal_creek (${seed})`);
        const angle = Math.atan2(pz, px);
        const distFromCreek = Math.abs(pr - creekCenterRadius(angle));
        const distFromWaterfall = Math.hypot(
          px - RAINBOW_WATERFALL_COVE_COORDS.x,
          pz - RAINBOW_WATERFALL_COVE_COORDS.z,
        );
        assert.ok(
          distFromCreek <= 18 || distFromWaterfall <= 20,
          `Water species ${qq.dna.archetype} should spawn near water (creek delta=${distFromCreek.toFixed(1)}m, cove=${distFromWaterfall.toFixed(1)}m) in ${seed}`,
        );
      } else if (woodlandSpecies.has(qq.dna.archetype)) {
        assert.equal(qq.zone, 'mushroom_grove', `Woodland species ${qq.dna.archetype} must live in mushroom_grove (${seed})`);
      } else if (ruinsSpecies.has(qq.dna.archetype)) {
        assert.equal(qq.zone, 'sunken_ruins', `Ruin species ${qq.dna.archetype} must live in sunken_ruins (${seed})`);
      } else if (qq.dna.archetype === 'qq_polar_bear') {
        assert.equal(qq.zone, 'frostglen_hollow', `Polar Bear QQ must live in frostglen_hollow (${seed})`);
        assert.ok(
          frostglenSnowWeightAt(px, pz) >= 0.65,
          `Polar Bear QQ should sit cleanly inside snowy Frostglen in ${seed}`,
        );
      } else if (qq.dna.archetype === 'qq_snake') {
        assert.equal(qq.zone, 'sunspire_dunes', `Snake QQ must live in sunspire_dunes (${seed})`);
      }
    }

    // All 15 QQs are well spaced from each other
    for (let i = 0; i < layout.qqs.length; i++) {
      for (let j = i + 1; j < layout.qqs.length; j++) {
        const a = layout.qqs[i];
        const b = layout.qqs[j];
        const sep = Math.hypot(
          a.propPosition.x - b.propPosition.x,
          a.propPosition.z - b.propPosition.z,
        );
        assert.ok(
          sep >= 10.0,
          `QQs ${a.dna.archetype} and ${b.dna.archetype} spawned too close (${sep.toFixed(1)}m) in ${seed}`,
        );
      }
    }
  }
});

test('Legendary Star Fawn activates Solar Lantern Blaze with beacons, fire-tail speed boost, and flame ward', () => {
  const layout = generateWorldLayout('SOLAR-STAG-99');
  const stag = layout.qqs.find((q) => q.dna.archetype === 'star_fawn');
  assert.ok(stag, 'Expected Legendary Star Fawn in world layout');
  assert.equal(stag.rarity, 'legendary');
  assert.equal(stag.ability.name, 'Solar Lantern Blaze');

  let state = createInitialRulesState(layout.qqs);
  state = collectQQInState(state, stag, layout.qqs).state;
  const act = activateSlotAbility(state, 0, layout.qqs);
  assert.equal(act.activatedQQ?.id, stag.id);
  assert.ok(act.state.activeBuffs.trueSightSec >= 9.0, 'Expected full Legendary Lantern Sight duration');
  assert.ok(act.state.activeBuffs.swiftPawsSec >= 6.5, 'Expected Fire-Tail sprint surge buff');
  assert.ok(act.state.activeBuffs.hazardWardSec >= 6.5, 'Expected Solar Flame protective ward buff');
});

test('Frostglen Snowfields NW winter terrain, Polar Bear QQ, and Chef Pippin Penguin Ice Cream treats work cleanly', () => {
  const layout = generateWorldLayout('FROSTGLEN-88');

  // Frostglen winter landmarks all sit inside playable NW bounds with full snow weight
  assert.equal(isInsidePlayableBounds(FROSTGLEN_COORDS.x, FROSTGLEN_COORDS.z), true);
  assert.equal(isInsidePlayableBounds(FROSTGLEN_KIOSK_COORDS.x, FROSTGLEN_KIOSK_COORDS.z), true);
  assert.equal(isInsidePlayableBounds(FROSTGLEN_POND_COORDS.x, FROSTGLEN_POND_COORDS.z), true);
  assert.equal(getZoneAt(FROSTGLEN_COORDS.x, FROSTGLEN_COORDS.z), 'frostglen_hollow');
  assert.equal(getZoneAt(FROSTGLEN_KIOSK_COORDS.x, FROSTGLEN_KIOSK_COORDS.z), 'frostglen_hollow');
  assert.ok(frostglenSnowWeightAt(FROSTGLEN_COORDS.x, FROSTGLEN_COORDS.z) > 0.95);
  assert.equal(frostglenSnowWeightAt(0, 0), 0);

  // Kiosk terrace pad is level so Chef Pippin's Ice Cream Kiosk never floats
  const kCenter = groundHeightAt(FROSTGLEN_KIOSK_COORDS.x, FROSTGLEN_KIOSK_COORDS.z, layout.seedNumber);
  const kEdge = groundHeightAt(FROSTGLEN_KIOSK_COORDS.x + 2.5, FROSTGLEN_KIOSK_COORDS.z - 2.0, layout.seedNumber);
  assert.ok(Math.abs(kCenter - kEdge) < 0.12, 'Penguin Ice Cream Kiosk terrace pad must be level');

  // Frozen skating pond bowl stays cleanly below the ice surface so terrain never clips through the ice,
  // while walkableHeightAt keeps actors standing crisply ON TOP of the frozen ice sheet!
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const px = FROSTGLEN_POND_COORDS.x + Math.cos(a) * (FROSTGLEN_POND_RADIUS - 0.2);
    const pz = FROSTGLEN_POND_COORDS.z + Math.sin(a) * (FROSTGLEN_POND_RADIUS - 0.2);
    assert.ok(
      groundHeightAt(px, pz, layout.seedNumber) < FROSTGLEN_POND_ICE_Y - 0.2,
      `Pond floor must sit below ice sheet at rim sample ${i}`,
    );
    assert.ok(
      walkableHeightAt(px, pz, layout.seedNumber) >= FROSTGLEN_POND_ICE_Y,
      `Walkable surface must stay atop frozen pond ice at rim sample ${i}`,
    );
  }

  // Polar Bear QQ spawns in Frostglen Snowfields with Glacier Aegis
  const bear = layout.qqs.find((q) => q.dna.archetype === 'qq_polar_bear');
  assert.ok(bear, 'Expected Polar Bear QQ in world layout');
  assert.equal(bear.zone, 'frostglen_hollow');
  assert.equal(bear.ability.name, 'Glacier Aegis');
  assert.ok(
    Math.hypot(
      bear.propPosition.x - FROSTGLEN_POLAR_BEAR_COORDS.x,
      bear.propPosition.z - FROSTGLEN_POLAR_BEAR_COORDS.z,
    ) < 1.5,
  );

  // Ordering ice cream treats from Chef Pippin heals +1 Heart, rotates flavors, and grants 12s Frost Rush & Shield
  let state = createInitialRulesState(layout.qqs);
  state = { ...state, hearts: 3 };
  const scoop1 = applyPenguinIceCreamTreat(state, 0);
  const scoop2 = applyPenguinIceCreamTreat(scoop1.state, 1);
  assert.equal(scoop1.flavor, 'Aurora Mint Cone');
  assert.equal(scoop2.flavor, 'Glacier Berry Swirl');
  assert.equal(scoop1.healed, true);
  assert.equal(scoop1.refillStamina, true);
  assert.equal(scoop1.state.hearts, 4);
  assert.equal(scoop1.state.score, state.score + 50);
  assert.ok(scoop1.state.activeBuffs.swiftPawsSec >= 12);
  assert.ok(scoop1.state.activeBuffs.hazardWardSec >= 12);
});
