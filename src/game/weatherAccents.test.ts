import test from 'node:test';
import assert from 'node:assert/strict';
import { FROSTGLEN_COORDS, FROSTGLEN_POND_COORDS } from './terrain';
import {
  computeWeatherAccentWeights,
  selectWeatherParticleCounts,
} from './weatherAccents';

test('Weather accents disable cleanly when toggled off', () => {
  const off = computeWeatherAccentWeights('starlit_dusk', FROSTGLEN_COORDS.x, FROSTGLEN_COORDS.z, false);
  assert.deepEqual(off, {
    petalWeight: 0,
    fireflyWeight: 0,
    auroraWeight: 0,
    starWeight: 0,
  });
});

test('Meadow falling petals peak in Sanctuary Meadow during daytime and fade outside the meadow', () => {
  const meadowNoon = computeWeatherAccentWeights('sunlit_noon', 0, 8, true);
  assert.ok(meadowNoon.petalWeight > 0.95, `Expected full petals in Sanctuary Meadow at noon, got ${meadowNoon.petalWeight}`);
  assert.equal(meadowNoon.fireflyWeight, 0);
  assert.equal(meadowNoon.auroraWeight, 0);
  assert.equal(meadowNoon.starWeight, 0);

  const meadowGolden = computeWeatherAccentWeights('golden_hour', 5, -6, true);
  assert.ok(meadowGolden.petalWeight > 0.85);
  assert.ok(meadowGolden.fireflyWeight > 0.35 && meadowGolden.fireflyWeight < 0.55);

  const farCreek = computeWeatherAccentWeights('sunlit_noon', 0, 82, true);
  assert.equal(farCreek.petalWeight, 0);
});

test('Starlit Dusk activates gentle fireflies in warm biomes and radiant Aurora shimmer over Frostglen', () => {
  const meadowDusk = computeWeatherAccentWeights('starlit_dusk', 0, 8, true);
  assert.ok(meadowDusk.fireflyWeight > 0.95, `Expected full fireflies in Meadow at Starlit Dusk, got ${meadowDusk.fireflyWeight}`);
  assert.equal(meadowDusk.starWeight, 1);
  assert.ok(
    meadowDusk.auroraWeight >= 0.6 && meadowDusk.auroraWeight < 0.95,
    `Expected visible NW aurora from Sanctuary at dusk, got ${meadowDusk.auroraWeight}`,
  );

  const frostDusk = computeWeatherAccentWeights(
    'starlit_dusk',
    FROSTGLEN_POND_COORDS.x,
    FROSTGLEN_POND_COORDS.z,
    true,
  );
  assert.ok(frostDusk.auroraWeight > 0.98, `Expected full Frostglen aurora over skating pond, got ${frostDusk.auroraWeight}`);
  assert.ok(frostDusk.fireflyWeight < 0.12, `Expected warm fireflies hushed inside freezing Frostglen, got ${frostDusk.fireflyWeight}`);
  assert.equal(frostDusk.petalWeight, 0);
});

test('iPad lightweightPbr profile scales weather particle counts down cleanly', () => {
  const desktop = selectWeatherParticleCounts(false);
  const ipad = selectWeatherParticleCounts(true);
  assert.ok(ipad.petalCount < desktop.petalCount && ipad.petalCount >= 32);
  assert.ok(ipad.fireflyCount < desktop.fireflyCount && ipad.fireflyCount >= 32);
  assert.ok(ipad.auroraSegments < desktop.auroraSegments && ipad.auroraSegments >= 24);
});
