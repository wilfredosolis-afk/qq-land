import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FROSTGLEN_COORDS,
  SUNSPIRE_BAZAAR_COORDS,
  SUNSPIRE_COORDS,
  SUNSPIRE_DATE_SPOTS,
  SUNSPIRE_OASIS_COORDS,
  SUNSPIRE_OASIS_RADIUS,
  SUNSPIRE_OASIS_WATER_Y,
  SUNSPIRE_SNAKE_COORDS,
  frostglenSnowWeightAt,
  getZoneAt,
  groundHeightAt,
  isInsidePlayableBounds,
  sunspireSandWeightAt,
} from './terrain';
import { generateWorldLayout } from './qqGenerator';
import {
  SANCTUARY_TIERS,
  acceptOasisDatesQuestInState,
  buyShopItemInState,
  collectQQInState,
  collectSunfireDateInState,
  completeOasisDatesQuestInState,
  createInitialRulesState,
  equipGuardianCosmeticInState,
  equipSanctuaryThemeInState,
  useShopTreatInState,
} from './rules';
import { getLocalizedShopItemCopy, getUi } from './i18n';
import { cloneRulesStateForCoop } from './coopController';
import { parseSavedRun } from './saveRun';
import { getShopItemsByVendor } from './shopCatalog';

test('Sunspire Dunes & Oasis terrain sits cleanly in Far-East with zero overlap against Frostglen or Sanctuary', () => {
  const layout = generateWorldLayout('SUNSPIRE-2026');
  const seed = layout.seedNumber;

  assert.equal(isInsidePlayableBounds(SUNSPIRE_COORDS.x, SUNSPIRE_COORDS.z), true);
  assert.equal(isInsidePlayableBounds(SUNSPIRE_BAZAAR_COORDS.x, SUNSPIRE_BAZAAR_COORDS.z), true);
  assert.equal(isInsidePlayableBounds(SUNSPIRE_OASIS_COORDS.x, SUNSPIRE_OASIS_COORDS.z), true);
  assert.equal(isInsidePlayableBounds(SUNSPIRE_SNAKE_COORDS.x, SUNSPIRE_SNAKE_COORDS.z), true);

  assert.equal(getZoneAt(SUNSPIRE_COORDS.x, SUNSPIRE_COORDS.z), 'sunspire_dunes');
  assert.equal(getZoneAt(SUNSPIRE_BAZAAR_COORDS.x, SUNSPIRE_BAZAAR_COORDS.z), 'sunspire_dunes');
  assert.ok(sunspireSandWeightAt(SUNSPIRE_COORDS.x, SUNSPIRE_COORDS.z) > 0.95);

  // Strict biome separation: zero desert sand at Sanctuary or Frostglen, zero snow at Sunspire!
  assert.equal(sunspireSandWeightAt(0, 0), 0);
  assert.equal(sunspireSandWeightAt(FROSTGLEN_COORDS.x, FROSTGLEN_COORDS.z), 0);
  assert.equal(frostglenSnowWeightAt(SUNSPIRE_COORDS.x, SUNSPIRE_COORDS.z), 0);

  // Bazaar terrace pad is flat so Merchant Scorch's stall never floats
  const bCenter = groundHeightAt(SUNSPIRE_BAZAAR_COORDS.x, SUNSPIRE_BAZAAR_COORDS.z, seed);
  const bEdge = groundHeightAt(
    SUNSPIRE_BAZAAR_COORDS.x + 2.4,
    SUNSPIRE_BAZAAR_COORDS.z - 2.0,
    seed,
  );
  assert.ok(Math.abs(bCenter - bEdge) < 0.12, 'Oasis Bazaar pad must be level');

  // Turquoise Oasis Pool terrain pad stays strictly below water elevation across the entire 360 deg pool
  // footprint (so coarse terrain triangles NEVER clip on top of the smooth 48-seg water circle)
  const oasisCenterY = groundHeightAt(SUNSPIRE_OASIS_COORDS.x, SUNSPIRE_OASIS_COORDS.z, seed);
  assert.ok(
    oasisCenterY < SUNSPIRE_OASIS_WATER_Y - 0.25,
    `Oasis pool bed (${oasisCenterY}) must sit below water surface (${SUNSPIRE_OASIS_WATER_Y})`,
  );
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const edgeY = groundHeightAt(
      SUNSPIRE_OASIS_COORDS.x + Math.cos(a) * (SUNSPIRE_OASIS_RADIUS + 0.6),
      SUNSPIRE_OASIS_COORDS.z + Math.sin(a) * (SUNSPIRE_OASIS_RADIUS + 0.6),
      seed,
    );
    assert.ok(
      edgeY < SUNSPIRE_OASIS_WATER_Y - 0.15,
      `Oasis terrain pad at angle ${i} (${edgeY.toFixed(2)}) must stay below water (${SUNSPIRE_OASIS_WATER_Y}) so sand never clips over water`,
    );
  }
  assert.ok(SUNSPIRE_OASIS_RADIUS >= 6);

  // All 3 golden Sunfire Date clusters sit inside playable desert dunes
  assert.equal(SUNSPIRE_DATE_SPOTS.length, 3);
  for (const spot of SUNSPIRE_DATE_SPOTS) {
    assert.equal(isInsidePlayableBounds(spot.x, spot.z), true);
    assert.ok(sunspireSandWeightAt(spot.x, spot.z) >= 0.45, `Date ${spot.id} must sit in desert sand`);
  }
});

test('17th unique wild species (Snake QQ) spawns in Sunspire Dunes with Sun-Coil Glide and Level-4 Sanctuary capacity 17', () => {
  assert.equal(SANCTUARY_TIERS[SANCTUARY_TIERS.length - 1].capacity, 17);

  const layout = generateWorldLayout('COBRA-777');
  assert.equal(layout.qqs.length, 17);

  const snake = layout.qqs.find((q) => q.dna.archetype === 'qq_snake');
  assert.ok(snake, 'Expected Snake QQ in world layout');
  assert.equal(snake.zone, 'sunspire_dunes');
  assert.equal(snake.rarity, 'rare');
  assert.equal(snake.ability.type, 'swift_paws');
  assert.equal(snake.ability.name, 'Sun-Coil Glide');
  assert.ok(
    Math.hypot(
      snake.propPosition.x - SUNSPIRE_SNAKE_COORDS.x,
      snake.propPosition.z - SUNSPIRE_SNAKE_COORDS.z,
    ) < 1.5,
  );
});

test('Merchant Scorch Sunfire Dates quest, Oasis Bazaar purchases, live cosmetics, treats, Co-op clone & save round-trip work end-to-end', () => {
  const layout = generateWorldLayout('SCORCH-55');
  let state = createInitialRulesState(layout.qqs);

  // Befriending QQs naturally earns Sun Tokens & Star Pearls
  const rareQQ = layout.qqs.find((q) => q.rarity === 'rare')!;
  const divQQ = layout.qqs.find((q) => q.rarity === 'divine')!;
  state = collectQQInState(state, rareQQ, layout.qqs).state;
  state = collectQQInState(state, divQQ, layout.qqs).state;
  assert.ok(state.shopInventory.wallet.sun_tokens >= 50);
  assert.ok(state.shopInventory.wallet.star_pearls >= 40);

  // Accept Desert Quest -> gather all 3 Sunfire Dates -> complete quest
  state = acceptOasisDatesQuestInState(state, 12);
  assert.equal(state.sideQuests.quests.oasis_sunfire_dates.status, 'active');

  for (let i = 0; i < SUNSPIRE_DATE_SPOTS.length; i++) {
    const res = collectSunfireDateInState(state, SUNSPIRE_DATE_SPOTS[i].id);
    assert.equal(res.collected, true);
    state = res.state;
    assert.equal(res.totalCollected, i + 1);
    assert.equal(res.readyToTurnIn, i === SUNSPIRE_DATE_SPOTS.length - 1);
  }
  // Duplicate pickup is safely ignored
  assert.equal(collectSunfireDateInState(state, SUNSPIRE_DATE_SPOTS[0].id).collected, false);

  const tokensBeforeTurnIn = state.shopInventory.wallet.sun_tokens;
  const pearlsBeforeTurnIn = state.shopInventory.wallet.star_pearls;
  const completed = completeOasisDatesQuestInState(state, 45);
  assert.equal(completed.completed, true);
  state = completed.state;
  assert.equal(state.sideQuests.quests.oasis_sunfire_dates.status, 'completed');
  assert.equal(state.oasisLanternInstalled, true);
  assert.equal(state.shopInventory.wallet.sun_tokens, tokensBeforeTurnIn + 50);
  assert.equal(state.shopInventory.wallet.star_pearls, pearlsBeforeTurnIn + 15);

  // Buy Sunspire Amber Cloak & Oasis Sun Turban -> auto-equips on Guardian!
  const cloakBuy = buyShopItemInState(state, 'oasis_cloak_sunspire');
  assert.equal(cloakBuy.purchased, true);
  state = cloakBuy.state;
  assert.equal(state.guardianStyle.cloakId, 'cloak_sunspire_amber');

  const turbanBuy = buyShopItemInState(state, 'oasis_hat_sun_turban');
  assert.equal(turbanBuy.purchased, true);
  state = turbanBuy.state;
  assert.equal(state.guardianStyle.hatId, 'hat_sun_turban');

  // Switching back to classic cloak & re-equipping works cleanly
  state = equipGuardianCosmeticInState(state, { cloakId: 'cloak_meadow_sage' });
  assert.equal(state.guardianStyle.cloakId, 'cloak_meadow_sage');
  state = equipGuardianCosmeticInState(state, { cloakId: 'cloak_sunspire_amber' });
  assert.equal(state.guardianStyle.cloakId, 'cloak_sunspire_amber');

  // Buy & use Oasis Firework Pack -> launches 3 fireworks & consumes charge
  const fwBuy = buyShopItemInState(state, 'oasis_firework_pack');
  assert.equal(fwBuy.purchased, true);
  state = fwBuy.state;
  assert.equal(state.shopInventory.consumableCharges.oasis_firework_pack, 1);

  const fwUse = useShopTreatInState(state, 'oasis_firework_pack');
  assert.equal(fwUse.consumed, true);
  assert.equal(fwUse.launchFireworks, 3);
  state = fwUse.state;
  assert.equal(state.shopInventory.consumableCharges.oasis_firework_pack, undefined);

  // Equipping unowned Sanctuary theme is ignored safely
  const unchanged = equipSanctuaryThemeInState(state, 'sunspire_oasis');
  assert.equal(unchanged.shopInventory.equippedSanctuaryThemeId, null);

  // Deep co-op clone isolates shopInventory, sideQuests, collectedSunfireDateIds, and guardianStyle
  const cloned = cloneRulesStateForCoop(state);
  cloned.shopInventory.wallet.sun_tokens = 9999;
  cloned.collectedSunfireDateIds.push('fake');
  cloned.guardianStyle.cloakId = 'mutated';
  assert.notEqual(state.shopInventory.wallet.sun_tokens, 9999);
  assert.equal(state.collectedSunfireDateIds.length, 3);
  assert.equal(state.guardianStyle.cloakId, 'cloak_sunspire_amber');

  // Save/load parser preserves all Phase 2B fields cleanly
  const serialized = JSON.stringify({
    version: 1,
    savedAtMs: Date.now(),
    seed: 'SCORCH-55',
    gameMode: 'cozy',
    timeOfDay: 'golden_hour',
    elapsedSec: 45,
    playerX: 103,
    playerZ: 0,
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
  assert.equal(parsed.totalQQs, 17);
  assert.equal(parsed.rules.oasisLanternInstalled, true);
  assert.equal(parsed.rules.guardianStyle.hatId, 'hat_sun_turban');
  assert.equal(parsed.rules.collectedSunfireDateIds.length, 3);
});

test('all Oasis Bazaar shop items and UI strings localize cleanly across EN, ES, and DE', () => {
  const oasisItems = getShopItemsByVendor('oasis_bazaar');
  assert.equal(oasisItems.length, 8);
  for (const item of oasisItems) {
    const en = getLocalizedShopItemCopy(item.id, item.name, item.description, 'en');
    const es = getLocalizedShopItemCopy(item.id, item.name, item.description, 'es');
    const de = getLocalizedShopItemCopy(item.id, item.name, item.description, 'de');
    assert.ok(en.name.length > 0 && es.name.length > 0 && de.name.length > 0);
    assert.notEqual(es.name, en.name, `Spanish shop name should differ for ${item.id}`);
    assert.notEqual(de.name, en.name, `German shop name should differ for ${item.id}`);
  }
  assert.notEqual(getUi('es').oasisShopTitle, getUi('en').oasisShopTitle);
  assert.notEqual(getUi('de').oasisShopTitle, getUi('en').oasisShopTitle);
});
