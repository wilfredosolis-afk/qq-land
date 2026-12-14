import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_GUARDIAN_STYLE_P1,
  DEFAULT_GUARDIAN_STYLE_P2,
  GUARDIAN_AURA_PRESETS,
  GUARDIAN_CLOAK_PRESETS,
  GUARDIAN_EMOTE_LIST,
  GUARDIAN_HAT_PRESETS,
  evaluateEmoteMotion,
  getDefaultGuardianStyle,
  getGuardianEmote,
  resolveGuardianPalette,
  sanitizeGuardianStyle,
} from './cosmetics';
import { getShopItemById } from './shopCatalog';

test('Guardian P1 & P2 default styles are distinct and all shop-linked cosmetics exist in SHOP_CATALOG', () => {
  const p1 = getDefaultGuardianStyle('p1');
  const p2 = getDefaultGuardianStyle('p2');
  assert.deepEqual(p1, DEFAULT_GUARDIAN_STYLE_P1);
  assert.deepEqual(p2, DEFAULT_GUARDIAN_STYLE_P2);
  assert.notEqual(p1.cloakId, p2.cloakId);
  assert.notEqual(p1.hatId, p2.hatId);
  assert.notEqual(p1.auraId, p2.auraId);

  for (const preset of [...GUARDIAN_CLOAK_PRESETS, ...GUARDIAN_HAT_PRESETS, ...GUARDIAN_AURA_PRESETS]) {
    if (preset.shopItemId) {
      const shopItem = getShopItemById(preset.shopItemId);
      assert.ok(shopItem, `Cosmetic ${preset.id} references missing shopItemId ${preset.shopItemId}`);
      assert.equal(shopItem.cosmeticId, preset.id);
    }
  }
});

test('sanitizeGuardianStyle falls back to defaults for unowned cosmetics and allows owned unlocks', () => {
  const locked = sanitizeGuardianStyle(
    {
      cloakId: 'cloak_sunspire_amber',
      hatId: 'hat_frost_beanie',
      auraId: 'aura_solar_prism',
    },
    [],
    'p2',
  );
  assert.deepEqual(locked, DEFAULT_GUARDIAN_STYLE_P2);

  const unlocked = sanitizeGuardianStyle(
    {
      cloakId: 'cloak_sunspire_amber',
      hatId: 'hat_frost_beanie',
      auraId: 'aura_solar_prism',
    },
    ['oasis_cloak_sunspire', 'pippin_hat_frost_beanie', 'oasis_aura_solar_prism'],
    'p2',
  );
  assert.equal(unlocked.cloakId, 'cloak_sunspire_amber');
  assert.equal(unlocked.hatId, 'hat_frost_beanie');
  assert.equal(unlocked.auraId, 'aura_solar_prism');

  const palette = resolveGuardianPalette(unlocked, 'p2');
  assert.equal(palette.cloak.name, 'Sunspire Amber');
  assert.equal(palette.hat.style, 'frost_beanie');
  assert.equal(palette.aura.name, 'Solar Prism');
});

test('evaluateEmoteMotion produces finite bounded poses for Wave, Cheer, and loopable Dance', () => {
  assert.equal(GUARDIAN_EMOTE_LIST.length, 3);

  const waveMid = evaluateEmoteMotion('wave', 0.6);
  assert.equal(waveMid.finished, false);
  assert.ok(waveMid.rightArmZ < -1.0, `Expected raised waving arm, got ${waveMid.rightArmZ}`);

  const waveEnd = evaluateEmoteMotion('wave', getGuardianEmote('wave').durationSec + 0.1);
  assert.equal(waveEnd.finished, true);
  assert.equal(waveEnd.bodyHopY, 0);

  const cheerPeak = evaluateEmoteMotion('cheer', 0.17);
  assert.equal(cheerPeak.finished, false);
  assert.ok(cheerPeak.leftArmZ > 1.5 && cheerPeak.rightArmZ < -1.5);
  assert.ok(cheerPeak.bodyHopY > 0.1);

  const danceSpin = evaluateEmoteMotion('dance', 2.9);
  assert.equal(danceSpin.finished, false);
  assert.ok(Number.isFinite(danceSpin.bodySpinY) && Math.abs(danceSpin.bodySpinY) > 1.0);
  // Dance loops past its base duration
  const danceLoop = evaluateEmoteMotion('dance', 12.5);
  assert.equal(danceLoop.finished, false);
});
