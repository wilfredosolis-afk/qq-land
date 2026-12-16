import test from 'node:test';
import assert from 'node:assert/strict';
import {
  QQ_ACCESSORY_ANCHORS,
  QQ_ACCESSORY_PRESETS,
  SANCTUARY_THEME_PRESETS,
  equipQQAccessoryInMap,
  getQQAccessoryAnchor,
  getQQAccessoryPreset,
  isQQAccessoryUnlocked,
  sanitizeQQAccessories,
} from './qqAccessories';
import {
  DAILY_BOUNTY_ALL_THREE_BONUS_PEARLS,
  claimDailyBounty,
  countClaimableBounties,
  createDailyBountyBoard,
  generateDailyBounties,
  parseDailyBountyBoard,
  recordBountyEvent,
  refreshDailyBountyBoardForDay,
  type DailyBountyKind,
} from './dailyBounties';
import {
  SHOP_CATALOG,
  awardCurrency,
  getShopItemById,
  getShopItemsByCategory,
  getShopItemsByVendor,
} from './shopCatalog';
import {
  buyShopItemInState,
  claimDailyBountyInState,
  collectQQInState,
  createInitialRulesState,
  equipQQAccessoryInState,
  equipSanctuaryThemeInState,
  recordDailyBountyEventInState,
} from './rules';
import { cloneRulesStateForCoop } from './coopController';
import {
  getLocalizedBountyCopy,
  getLocalizedCosmeticName,
  getLocalizedGlbTargetLabel,
  getLocalizedSanctuaryThemeCopy,
  getLocalizedShopItemCopy,
  getUi,
  type Language,
} from './i18n';
import { generateWorldLayout } from './qqGenerator';
import type { QQArchetype } from './types';

const ALL_20_ARCHETYPES: readonly QQArchetype[] = [
  'fox_sprig',
  'cloud_puff',
  'crystal_owl',
  'moss_turtle',
  'star_fawn',
  'celestial_wyrm',
  'divine_phoenix',
  'hero_otter',
  'qq_cat',
  'qq_puffer',
  'qq_crocodile',
  'qq_axolotl',
  'qq_red_panda',
  'qq_octopus',
  'qq_koala',
  'qq_polar_bear',
  'qq_snake',
  'qq_crystal_bat',
  'qq_glow_gecko',
  'qq_amethyst_pangolin',
];

const ALL_8_BOUNTY_KINDS: readonly DailyBountyKind[] = [
  'befriend_qqs',
  'secure_qqs',
  'gather_supplies',
  'bounce_mushrooms',
  'use_abilities',
  'perform_emote',
  'visit_cavern',
  'catch_salmon',
];

const LANGUAGES: readonly Language[] = ['en', 'es', 'de'];

test('QQ accessories cover all 20 archetypes, enforce unlock rules, and sanitize cleanly', () => {
  assert.equal(QQ_ACCESSORY_PRESETS.length, 6);
  const starter = getQQAccessoryPreset('acc_meadow_ribbon');
  assert.ok(starter);
  assert.equal(isQQAccessoryUnlocked(starter, []), true);

  const crown = getQQAccessoryPreset('acc_tiny_crown');
  assert.ok(crown && crown.shopItemId);
  assert.equal(isQQAccessoryUnlocked(crown, []), false);
  assert.equal(isQQAccessoryUnlocked(crown, [crown.shopItemId]), true);

  // Cannot equip locked accessory
  const lockedAttempt = equipQQAccessoryInMap({}, 'qq_1', 'acc_tiny_crown', []);
  assert.equal(lockedAttempt.changed, false);
  assert.deepEqual(lockedAttempt.map, {});

  // Starter equips and clears cleanly without mutating original
  const orig: Record<string, string> = {};
  const equipped = equipQQAccessoryInMap(orig, 'qq_1', 'acc_meadow_ribbon', []);
  assert.equal(equipped.changed, true);
  assert.equal(equipped.map.qq_1, 'acc_meadow_ribbon');
  assert.deepEqual(orig, {});

  const cleared = equipQQAccessoryInMap(equipped.map, 'qq_1', null, []);
  assert.equal(cleared.changed, true);
  assert.equal('qq_1' in cleared.map, false);

  // Sanitize strips unknown & locked entries
  const sanitized = sanitizeQQAccessories(
    {
      qq_1: 'acc_meadow_ribbon',
      qq_2: 'acc_tiny_crown',
      qq_3: 'acc_does_not_exist',
    },
    [],
  );
  assert.deepEqual(sanitized, { qq_1: 'acc_meadow_ribbon' });

  // Every archetype has valid positive scales & finite anchor vectors
  for (const arch of ALL_20_ARCHETYPES) {
    assert.ok(arch in QQ_ACCESSORY_ANCHORS, `Missing anchor for ${arch}`);
    const anchor = getQQAccessoryAnchor(arch);
    assert.ok(anchor.headScale > 0 && Number.isFinite(anchor.headScale));
    assert.ok(anchor.neckScale > 0 && Number.isFinite(anchor.neckScale));
    for (const v of [...anchor.headPos, ...anchor.neckPos]) {
      assert.ok(Number.isFinite(v), `Non-finite anchor value for ${arch}`);
    }
  }
});

test('Sanctuary Boutique expands shopCatalog with 5 QQ accessories and 2 Deluxe themes', () => {
  const boutique = getShopItemsByVendor('sanctuary_trader');
  assert.equal(boutique.length, 7);
  assert.equal(getShopItemsByVendor('oasis_bazaar').length, 8);
  assert.equal(getShopItemsByVendor('pippin_frost_scoops').length, 6);
  assert.equal(getShopItemsByCategory('qq_accessory').length, 5);
  assert.equal(getShopItemsByCategory('sanctuary_theme').length, 4);
  assert.equal(SANCTUARY_THEME_PRESETS.length, 5);

  const ids = new Set(SHOP_CATALOG.map((i) => i.id));
  assert.equal(ids.size, SHOP_CATALOG.length);

  for (const item of boutique) {
    assert.ok(
      item.robloxSlot === 'soft_currency' ||
        item.robloxSlot === 'game_pass' ||
        item.robloxSlot === 'dev_product',
    );
    assert.ok(item.price > 0);
  }

  // Buy and equip flow via rules.ts
  const layout = generateWorldLayout('V27-TEST');
  const firstQQ = layout.qqs[0];
  let rules = createInitialRulesState(layout.qqs, '2026-12-16');

  // Cannot dress uncollected QQ
  assert.equal(equipQQAccessoryInState(rules, firstQQ.id, 'acc_meadow_ribbon').changed, false);

  rules = collectQQInState(rules, firstQQ, layout.qqs).state;
  rules = equipQQAccessoryInState(rules, firstQQ.id, 'acc_meadow_ribbon').state;
  assert.equal(rules.equippedQQAccessories[firstQQ.id], 'acc_meadow_ribbon');

  // Buy Tiny Sun Crown with Star Pearls and Art Deco Observatory theme
  rules = {
    ...rules,
    shopInventory: awardCurrency(rules.shopInventory, 'star_pearls', 100),
  };
  const crownBuy = buyShopItemInState(rules, 'boutique_acc_tiny_crown');
  assert.equal(crownBuy.purchased, true);
  rules = crownBuy.state;
  rules = equipQQAccessoryInState(rules, firstQQ.id, 'acc_tiny_crown').state;
  assert.equal(rules.equippedQQAccessories[firstQQ.id], 'acc_tiny_crown');

  const themeBuy = buyShopItemInState(rules, 'sanctuary_theme_observatory');
  assert.equal(themeBuy.purchased, true);
  assert.equal(themeBuy.state.shopInventory.equippedSanctuaryThemeId, 'art_deco_observatory');
  rules = equipSanctuaryThemeInState(themeBuy.state, null);
  assert.equal(rules.shopInventory.equippedSanctuaryThemeId, null);

  // Confirm boutique catalog items match QQ_ACCESSORY_PRESETS
  for (const preset of QQ_ACCESSORY_PRESETS) {
    if (preset.shopItemId) {
      const def = getShopItemById(preset.shopItemId);
      assert.ok(def && def.accessoryId === preset.id);
    }
  }
});

test('Daily Bounties generate deterministically, clamp progress, award All-3 bonus, and track streaks', () => {
  const day1A = generateDailyBounties('2026-12-15');
  const day1B = generateDailyBounties('2026-12-15');
  assert.equal(day1A.length, 3);
  assert.deepEqual(day1A, day1B);
  assert.equal(new Set(day1A.map((b) => b.kind)).size, 3);

  let board = createDailyBountyBoard('2026-12-15');
  assert.equal(countClaimableBounties(board), 0);

  // Over-progress clamps to target and cannot be claimed twice
  const first = board.bounties[0];
  const rec = recordBountyEvent(board, first.kind, 99);
  assert.equal(rec.changed, true);
  assert.deepEqual(rec.newlyCompletedIds, [first.id]);
  assert.equal(rec.state.bounties[0].progress, first.target);
  assert.equal(countClaimableBounties(rec.state), 1);

  const claim1 = claimDailyBounty(rec.state, first.id);
  assert.equal(claim1.claimed, true);
  assert.equal(claim1.allThreeBonusTriggered, false);
  assert.equal(claim1.pearlsAwarded, first.rewardPearls);
  assert.equal(claimDailyBounty(claim1.state, first.id).claimed, false);

  // Complete and claim the remaining two -> All-3 Bonus + streak = 1
  board = claim1.state;
  board = recordBountyEvent(board, board.bounties[1].kind, 99).state;
  board = claimDailyBounty(board, board.bounties[1].id).state;
  const third = board.bounties[2];
  board = recordBountyEvent(board, third.kind, 99).state;
  const claim3 = claimDailyBounty(board, third.id);
  assert.equal(claim3.claimed, true);
  assert.equal(claim3.allThreeBonusTriggered, true);
  assert.equal(claim3.pearlsAwarded, third.rewardPearls + DAILY_BOUNTY_ALL_THREE_BONUS_PEARLS);
  assert.equal(claim3.state.streakCount, 1);
  assert.equal(claim3.state.lastCompletedDayKey, '2026-12-15');

  // Next consecutive day preserves streak and increments to 2 on completion
  let day2 = refreshDailyBountyBoardForDay(claim3.state, '2026-12-16');
  assert.equal(day2.streakCount, 1);
  assert.equal(day2.allThreeBonusClaimed, false);
  for (const b of day2.bounties) {
    day2 = recordBountyEvent(day2, b.kind, 99).state;
    day2 = claimDailyBounty(day2, b.id).state;
  }
  assert.equal(day2.streakCount, 2);

  // Skipping a day resets streak to 0
  const skipped = refreshDailyBountyBoardForDay(day2, '2026-12-19');
  assert.equal(skipped.streakCount, 0);
  assert.equal(skipped.lastCompletedDayKey, null);

  // Defensive parse recovers from corrupt payloads & stale dates
  const corrupt = parseDailyBountyBoard({ dayKey: '2026-12-19', bounties: [null, 'bad'] }, '2026-12-19');
  assert.equal(corrupt.bounties.length, 3);
  const clamped = parseDailyBountyBoard(
    {
      dayKey: '2026-12-19',
      bounties: corrupt.bounties.map((b) => ({ ...b, progress: 500 })),
      streakCount: 4,
      lastCompletedDayKey: '2026-12-18',
      allThreeBonusClaimed: false,
    },
    '2026-12-19',
  );
  assert.equal(clamped.bounties[0].progress, clamped.bounties[0].target);
  assert.equal(clamped.streakCount, 4);
});

test('rules.ts bounty claim & cloneRulesStateForCoop stay isolated across Host/Guest snapshots', () => {
  const layout = generateWorldLayout('V27-COOP');
  const firstQQ = layout.qqs[0];
  let rules = createInitialRulesState(layout.qqs, '2026-12-16');
  rules = collectQQInState(rules, firstQQ, layout.qqs).state;
  rules = equipQQAccessoryInState(rules, firstQQ.id, 'acc_meadow_ribbon').state;

  const tokensBefore = rules.shopInventory.wallet.sun_tokens;
  const pearlsBefore = rules.shopInventory.wallet.star_pearls;
  const bounty = rules.dailyBounties.bounties[0];
  rules = recordDailyBountyEventInState(rules, bounty.kind, bounty.target).state;
  const claim = claimDailyBountyInState(rules, bounty.id);
  assert.equal(claim.claimed, true);
  assert.equal(claim.state.shopInventory.wallet.star_pearls, pearlsBefore + bounty.rewardPearls);
  assert.equal(claim.state.shopInventory.wallet.sun_tokens, tokensBefore + bounty.rewardTokens);

  const cloned = cloneRulesStateForCoop(claim.state);
  cloned.equippedQQAccessories[firstQQ.id] = 'acc_tiny_crown';
  cloned.dailyBounties.bounties[1].progress = 999;
  assert.equal(claim.state.equippedQQAccessories[firstQQ.id], 'acc_meadow_ribbon');
  assert.equal(claim.state.dailyBounties.bounties[1].progress, 0);
});

test('every V.2.7 accessory, theme, boutique item, bounty, and GLB label is localized in EN/ES/DE', () => {
  for (const lang of LANGUAGES) {
    const ui = getUi(lang);
    assert.ok(ui.bountiesTitle.length > 0);
    assert.ok(ui.bannerBountyReady.length > 0);
    assert.ok(ui.bannerShopBought('Test', 'sanctuary_trader').length > 0);
    assert.ok(ui.glbExportButton.length > 0);

    for (const item of getShopItemsByVendor('sanctuary_trader')) {
      const copy = getLocalizedShopItemCopy(item.id, '', '', lang);
      assert.ok(copy.name.length > 0, `Missing ${lang} name for ${item.id}`);
      assert.ok(copy.description.length > 0, `Missing ${lang} desc for ${item.id}`);
    }
    for (const acc of QQ_ACCESSORY_PRESETS) {
      const name = getLocalizedCosmeticName(acc.id, '', lang);
      assert.ok(name.length > 0, `Missing ${lang} name for ${acc.id}`);
    }
    for (const theme of SANCTUARY_THEME_PRESETS) {
      const copy = getLocalizedSanctuaryThemeCopy(theme.id, '', '', lang);
      assert.ok(copy.name.length > 0, `Missing ${lang} theme name for ${theme.id ?? 'default'}`);
      assert.ok(copy.description.length > 0, `Missing ${lang} theme desc for ${theme.id ?? 'default'}`);
    }
    for (const kind of ALL_8_BOUNTY_KINDS) {
      const copy = getLocalizedBountyCopy(kind, 3, lang);
      assert.ok(copy.title.length > 0, `Missing ${lang} bounty title for ${kind}`);
      assert.ok(copy.hint.length > 0, `Missing ${lang} bounty hint for ${kind}`);
    }
    assert.ok(getLocalizedGlbTargetLabel('prism_grotto', '', lang).length > 0);
  }
});
