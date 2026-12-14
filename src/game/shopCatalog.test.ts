import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SHOP_CATALOG,
  awardCurrency,
  canPurchaseShopItem,
  cloneShopInventoryState,
  consumeShopTreat,
  createInitialShopInventoryState,
  equipSanctuaryTheme,
  getShopItemById,
  getShopItemsByCategory,
  getShopItemsByVendor,
  purchaseShopItem,
} from './shopCatalog';

test('SHOP_CATALOG covers both Oasis Bazaar (Phase 2B) and Chef Pippin Frost Scoops (Phase 2C) across core categories', () => {
  const oasisItems = getShopItemsByVendor('oasis_bazaar');
  const pippinItems = getShopItemsByVendor('pippin_frost_scoops');
  assert.ok(oasisItems.length >= 6, `Expected Oasis Bazaar catalog items, got ${oasisItems.length}`);
  assert.ok(pippinItems.length >= 5, `Expected Chef Pippin catalog items, got ${pippinItems.length}`);

  assert.ok(getShopItemsByCategory('guardian_cloak').length >= 3);
  assert.ok(getShopItemsByCategory('guardian_hat').length >= 3);
  assert.ok(getShopItemsByCategory('sanctuary_theme').length >= 2);
  assert.ok(getShopItemsByCategory('treat_boost').length >= 3);
  assert.ok(getShopItemsByCategory('firework_pack').length >= 1);

  const uniqueIds = new Set(SHOP_CATALOG.map((i) => i.id));
  assert.equal(uniqueIds.size, SHOP_CATALOG.length, 'Every shop item ID must be unique');
});

test('wallet awards soft currencies cleanly and enforces purchase affordability & ownership rules', () => {
  let inv = createInitialShopInventoryState();
  assert.equal(inv.wallet.sun_tokens, 0);
  assert.equal(inv.wallet.star_pearls, 0);

  const cantAfford = canPurchaseShopItem(inv, 'oasis_cloak_sunspire');
  assert.equal(cantAfford.ok, false);
  assert.equal(cantAfford.reason, 'insufficient_funds');
  assert.equal(cantAfford.missingAmount, 45);

  inv = awardCurrency(inv, 'sun_tokens', 100);
  inv = awardCurrency(inv, 'star_pearls', 60);
  assert.equal(inv.wallet.sun_tokens, 100);
  assert.equal(inv.wallet.star_pearls, 60);

  // Buy a one-time Guardian cloak
  const firstBuy = purchaseShopItem(inv, 'oasis_cloak_sunspire');
  assert.equal(firstBuy.purchased, true);
  assert.equal(firstBuy.state.wallet.sun_tokens, 55);
  assert.ok(firstBuy.state.ownedItemIds.includes('oasis_cloak_sunspire'));

  // Buying the same non-repeatable cosmetic a second time must be rejected
  const duplicateBuy = purchaseShopItem(firstBuy.state, 'oasis_cloak_sunspire');
  assert.equal(duplicateBuy.purchased, false);
  assert.equal(duplicateBuy.reason, 'already_owned');
  assert.equal(duplicateBuy.state.wallet.sun_tokens, 55);

  // Unknown item fails gracefully
  const unknown = purchaseShopItem(firstBuy.state, 'non_existent_item');
  assert.equal(unknown.purchased, false);
  assert.equal(unknown.reason, 'unknown_item');
});

test('repeatable treats stack charges and consume cleanly while Sanctuary themes equip only when owned', () => {
  let inv = awardCurrency(createInitialShopInventoryState(), 'sun_tokens', 180);

  // Cannot equip unowned Sanctuary theme
  inv = equipSanctuaryTheme(inv, 'sunspire_oasis');
  assert.equal(inv.equippedSanctuaryThemeId, null);

  // Purchase Oasis Camp Theme -> auto-equips
  const themeBuy = purchaseShopItem(inv, 'oasis_theme_sanctuary');
  assert.equal(themeBuy.purchased, true);
  assert.equal(themeBuy.state.equippedSanctuaryThemeId, 'sunspire_oasis');
  inv = equipSanctuaryTheme(themeBuy.state, null);
  assert.equal(inv.equippedSanctuaryThemeId, null);
  inv = equipSanctuaryTheme(inv, 'sunspire_oasis');
  assert.equal(inv.equippedSanctuaryThemeId, 'sunspire_oasis');

  // Buy 2 Frostberry Zoom Scoops (repeatable consumable)
  const scoop1 = purchaseShopItem(inv, 'pippin_scoop_frostberry');
  assert.equal(scoop1.purchased, true);
  const scoop2 = purchaseShopItem(scoop1.state, 'pippin_scoop_frostberry');
  assert.equal(scoop2.purchased, true);
  assert.equal(scoop2.state.consumableCharges.pippin_scoop_frostberry, 2);

  // Consume both charges
  const use1 = consumeShopTreat(scoop2.state, 'pippin_scoop_frostberry');
  assert.equal(use1.consumed, true);
  assert.equal(use1.effect?.kind, 'swift_paws');
  assert.equal(use1.state.consumableCharges.pippin_scoop_frostberry, 1);

  const use2 = consumeShopTreat(use1.state, 'pippin_scoop_frostberry');
  assert.equal(use2.consumed, true);
  assert.equal(use2.state.consumableCharges.pippin_scoop_frostberry, undefined);

  const useEmpty = consumeShopTreat(use2.state, 'pippin_scoop_frostberry');
  assert.equal(useEmpty.consumed, false);

  // Clone produces isolated deep copy
  const cloned = cloneShopInventoryState(use2.state);
  assert.ok(getShopItemById('oasis_firework_pack'));
  cloned.ownedItemIds.push('mutated_id');
  assert.equal(use2.state.ownedItemIds.includes('mutated_id'), false);
});
