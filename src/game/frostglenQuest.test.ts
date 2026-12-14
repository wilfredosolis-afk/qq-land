import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FROSTGLEN_BERRY_SPOTS,
  FROSTGLEN_COORDS,
  FROSTGLEN_KIOSK_COORDS,
  FROSTGLEN_POLAR_BEAR_COORDS,
  FROSTGLEN_POND_COORDS,
  FROSTGLEN_POND_RADIUS,
  frostglenSnowWeightAt,
  isInsidePlayableBounds,
} from './terrain';
import { generateWorldLayout } from './qqGenerator';
import {
  acceptPippinQuestInState,
  buyShopItemInState,
  collectFrostberryInState,
  collectQQInState,
  craftPolarBearScoopInState,
  createInitialRulesState,
  deliverPolarBearScoopInState,
  equipSanctuaryThemeInState,
  useShopTreatInState,
} from './rules';
import { getLocalizedShopItemCopy, getUi } from './i18n';
import { cloneRulesStateForCoop } from './coopController';
import { parseSavedRun } from './saveRun';
import { getShopItemsByVendor } from './shopCatalog';

test('Frostglen Frostberry spots sit cleanly in snowy Frostglen clear of skating pond, kiosk, and Polar Bear', () => {
  assert.equal(FROSTGLEN_BERRY_SPOTS.length, 3);
  for (const spot of FROSTGLEN_BERRY_SPOTS) {
    assert.equal(isInsidePlayableBounds(spot.x, spot.z), true);
    assert.ok(
      frostglenSnowWeightAt(spot.x, spot.z) >= 0.6,
      `Frostberry ${spot.id} must sit cleanly inside snowfields`,
    );
    assert.ok(
      Math.hypot(spot.x - FROSTGLEN_POND_COORDS.x, spot.z - FROSTGLEN_POND_COORDS.z) >
        FROSTGLEN_POND_RADIUS + 4,
      `Frostberry ${spot.id} must stay clear of frozen pond`,
    );
    assert.ok(
      Math.hypot(spot.x - FROSTGLEN_KIOSK_COORDS.x, spot.z - FROSTGLEN_KIOSK_COORDS.z) > 8,
      `Frostberry ${spot.id} must stay clear of Penguin Kiosk`,
    );
    assert.ok(
      Math.hypot(spot.x - FROSTGLEN_POLAR_BEAR_COORDS.x, spot.z - FROSTGLEN_POLAR_BEAR_COORDS.z) > 7,
      `Frostberry ${spot.id} must stay clear of Polar Bear`,
    );
    assert.ok(
      Math.hypot(spot.x - FROSTGLEN_COORDS.x, spot.z - FROSTGLEN_COORDS.z) < 28,
      `Frostberry ${spot.id} should sit conveniently inside Frostglen`,
    );
  }
});

test('Chef Pippin 2-stage Frostberry quest, Frost Scoops shop, Ice Fountain reward, Co-op clone & save work end-to-end', () => {
  const layout = generateWorldLayout('PIPPIN-2026');
  let state = createInitialRulesState(layout.qqs);

  // Earn starter currency from befriending QQs
  const rareQQ = layout.qqs.find((q) => q.rarity === 'rare')!;
  const divQQ = layout.qqs.find((q) => q.rarity === 'divine')!;
  state = collectQQInState(state, rareQQ, layout.qqs).state;
  state = collectQQInState(state, divQQ, layout.qqs).state;

  // Accept Pippin's quest -> cannot craft scoop before picking all 3 Frostberries
  state = acceptPippinQuestInState(state, 10);
  assert.equal(state.sideQuests.quests.pippin_frostberry_scoop.status, 'active');
  assert.equal(craftPolarBearScoopInState(state).crafted, false);

  for (let i = 0; i < FROSTGLEN_BERRY_SPOTS.length; i++) {
    const pick = collectFrostberryInState(state, FROSTGLEN_BERRY_SPOTS[i].id);
    assert.equal(pick.collected, true);
    state = pick.state;
    assert.equal(pick.totalCollected, i + 1);
    assert.equal(pick.allBerriesGathered, i === 2);
  }
  // Duplicate pickup is a safe no-op
  assert.equal(collectFrostberryInState(state, FROSTGLEN_BERRY_SPOTS[0].id).collected, false);

  // Whip up fresh Frostberry Scoop -> deliver to Polar Bear!
  const crafted = craftPolarBearScoopInState(state);
  assert.equal(crafted.crafted, true);
  state = crafted.state;
  assert.equal(state.hasPolarBearScoop, true);

  const tokensBefore = state.shopInventory.wallet.sun_tokens;
  const pearlsBefore = state.shopInventory.wallet.star_pearls;
  const delivered = deliverPolarBearScoopInState(state, 52);
  assert.equal(delivered.completed, true);
  state = delivered.state;
  assert.equal(state.sideQuests.quests.pippin_frostberry_scoop.status, 'completed');
  assert.equal(state.hasPolarBearScoop, false);
  assert.equal(state.iceFountainInstalled, true);
  assert.equal(state.shopInventory.wallet.sun_tokens, tokensBefore + 45);
  assert.equal(state.shopInventory.wallet.star_pearls, pearlsBefore + 15);

  // Buy Frostglen Glacier Coat, Pom Beanie, & Cloud-Mint Bounce Cone!
  const coatBuy = buyShopItemInState(state, 'pippin_cloak_glacier');
  assert.equal(coatBuy.purchased, true);
  state = coatBuy.state;
  assert.equal(state.guardianStyle.cloakId, 'cloak_frostglen_glacier');

  const beanieBuy = buyShopItemInState(state, 'pippin_hat_frost_beanie');
  assert.equal(beanieBuy.purchased, true);
  state = beanieBuy.state;
  assert.equal(state.guardianStyle.hatId, 'hat_frost_beanie');

  const coneBuy = buyShopItemInState(state, 'pippin_scoop_cloud_mint');
  assert.equal(coneBuy.purchased, true);
  state = coneBuy.state;
  const coneUse = useShopTreatInState(state, 'pippin_scoop_cloud_mint');
  assert.equal(coneUse.consumed, true);
  state = coneUse.state;
  assert.ok(state.activeBuffs.galeLeapSec >= 25);

  // Give enough tokens to test purchasing & toggling the Frostglen Ice-Lantern Sanctuary Theme
  state = {
    ...state,
    shopInventory: {
      ...state.shopInventory,
      wallet: { ...state.shopInventory.wallet, sun_tokens: 100 },
    },
  };
  const themeBuy = buyShopItemInState(state, 'pippin_theme_ice_palace');
  assert.equal(themeBuy.purchased, true);
  state = themeBuy.state;
  assert.equal(state.shopInventory.equippedSanctuaryThemeId, 'frostglen_ice');
  state = equipSanctuaryThemeInState(state, null);
  assert.equal(state.shopInventory.equippedSanctuaryThemeId, null);
  state = equipSanctuaryThemeInState(state, 'frostglen_ice');
  assert.equal(state.shopInventory.equippedSanctuaryThemeId, 'frostglen_ice');

  // Deep Co-op clone isolates Frostglen quest arrays/flags
  const cloned = cloneRulesStateForCoop(state);
  cloned.collectedFrostberryIds.push('fake');
  cloned.iceFountainInstalled = false;
  assert.equal(state.collectedFrostberryIds.length, 3);
  assert.equal(state.iceFountainInstalled, true);

  // Save/load parser preserves all Phase 2C fields cleanly
  const serialized = JSON.stringify({
    version: 1,
    savedAtMs: Date.now(),
    seed: 'PIPPIN-2026',
    gameMode: 'cozy',
    timeOfDay: 'golden_hour',
    elapsedSec: 52,
    playerX: -52,
    playerZ: -90,
    playerYaw: 0,
    rules: state,
    openedPropIds: [],
    beckonedQQIds: [],
    resources: [],
    fieldShrineCooldowns: [],
    partyActive: false,
    totalQQs: 17,
  });
  const parsed = parseSavedRun(serialized);
  assert.ok(parsed);
  assert.equal(parsed.rules.iceFountainInstalled, true);
  assert.equal(parsed.rules.collectedFrostberryIds.length, 3);
  assert.equal(parsed.rules.shopInventory.equippedSanctuaryThemeId, 'frostglen_ice');
});

test('all 6 Chef Pippin Frost Scoops shop items and UI strings localize cleanly across EN, ES, and DE', () => {
  const items = getShopItemsByVendor('pippin_frost_scoops');
  assert.equal(items.length, 6);
  for (const item of items) {
    const en = getLocalizedShopItemCopy(item.id, item.name, item.description, 'en');
    const es = getLocalizedShopItemCopy(item.id, item.name, item.description, 'es');
    const de = getLocalizedShopItemCopy(item.id, item.name, item.description, 'de');
    assert.ok(en.name.length > 0 && es.name.length > 0 && de.name.length > 0);
    assert.notEqual(es.name, en.name, `Spanish shop name should differ for ${item.id}`);
    assert.notEqual(de.name, en.name, `German shop name should differ for ${item.id}`);
  }
  assert.notEqual(getUi('es').pippinShopTitle, getUi('en').pippinShopTitle);
  assert.notEqual(getUi('de').pippinShopTitle, getUi('en').pippinShopTitle);
});
