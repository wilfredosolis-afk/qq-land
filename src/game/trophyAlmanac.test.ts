import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ALL_DIVINE_FINISHES,
  ALL_SPECIES_ARCHETYPES,
  MAX_SEED_HISTORY,
  SPEED_KEEPER_THRESHOLD_SEC,
  TOTAL_SPECIES_COUNT,
  TROPHY_BADGE_DEFS,
  createEmptyTrophyAlmanac,
  evaluateEarnedBadges,
  formatBestTime,
  parseTrophyAlmanac,
  recordQQDiscoveryInAlmanac,
  recordRunCompletionInAlmanac,
  recordSeedVisitedInAlmanac,
  toggleFavoriteSeedInAlmanac,
} from './trophyAlmanac';
import { getLocalizedTrophyBadge, getUi, type Language } from './i18n';
import type { DivineFinish, QQArchetype } from './types';

function makeQQStub(archetype: QQArchetype, divineFinish?: DivineFinish) {
  return {
    dna: {
      archetype,
      divineFinish,
    },
  };
}

test('Trophy Almanac records species and Divine shiny finishes without duplicates across runs', () => {
  let data = createEmptyTrophyAlmanac();
  data = recordSeedVisitedInAlmanac(data, 'aurora-420', 17, 1000);
  assert.equal(data.seedHistory.length, 1);
  assert.equal(data.seedHistory[0].seed, 'AURORA-420');

  // Record same species twice and a Divine finish
  data = recordQQDiscoveryInAlmanac(data, makeQQStub('hero_otter'), 'AURORA-420', 1, 17, 400, 1100);
  data = recordQQDiscoveryInAlmanac(data, makeQQStub('hero_otter'), 'SOLAR-900', 1, 17, 400, 1200);
  data = recordQQDiscoveryInAlmanac(
    data,
    makeQQStub('divine_phoenix', 'rainbow'),
    'SOLAR-900',
    2,
    17,
    2000,
    1300,
  );
  data = recordQQDiscoveryInAlmanac(
    data,
    makeQQStub('celestial_wyrm', 'rainbow'),
    'SOLAR-900',
    3,
    17,
    3600,
    1400,
  );

  assert.deepEqual(data.discoveredSpecies, ['hero_otter', 'divine_phoenix', 'celestial_wyrm']);
  assert.deepEqual(data.discoveredFinishes, ['rainbow']);
  assert.equal(data.totalQQsCollected, 4);
  assert.equal(data.bestScore, 3600);

  const solarRow = data.seedHistory.find((s) => s.seed === 'SOLAR-900');
  assert.ok(solarRow);
  assert.equal(solarRow.bestCollected, 3);
  assert.equal(solarRow.bestScore, 3600);
});

test('Trophy Almanac tracks run completions, best times, and preserves fastest record', () => {
  let data = createEmptyTrophyAlmanac();
  data = recordRunCompletionInAlmanac(data, {
    seed: 'FROST-111',
    elapsedSec: 615.4,
    score: 8200,
    collectedCount: 17,
    totalQQs: 17,
    nowMs: 2000,
  });

  assert.equal(data.completedRuns, 1);
  assert.equal(data.bestTimeSec, 615);
  assert.equal(data.bestScore, 8200);
  assert.equal(data.seedHistory[0].completed, true);
  assert.equal(data.seedHistory[0].bestTimeSec, 615);

  // Slower second completion should keep fastest time, update higher score & victory count
  data = recordRunCompletionInAlmanac(data, {
    seed: 'FROST-111',
    elapsedSec: 720,
    score: 9400,
    collectedCount: 17,
    totalQQs: 17,
    nowMs: 3000,
  });
  assert.equal(data.completedRuns, 2);
  assert.equal(data.bestTimeSec, 615);
  assert.equal(data.bestScore, 9400);

  // Faster third completion beats best time
  data = recordRunCompletionInAlmanac(data, {
    seed: 'DUNE-777',
    elapsedSec: 390,
    score: 9100,
    collectedCount: 17,
    totalQQs: 17,
    nowMs: 4000,
  });
  assert.equal(data.completedRuns, 3);
  assert.equal(data.bestTimeSec, 390);
  assert.equal(data.bestScore, 9400);
});

test('Favorite seeds stay pinned to top and are never evicted past MAX_SEED_HISTORY', () => {
  let data = createEmptyTrophyAlmanac();
  data = recordSeedVisitedInAlmanac(data, 'FAV-ONE', 17, 100);
  data = toggleFavoriteSeedInAlmanac(data, 'FAV-ONE', 17, 100);
  data = recordSeedVisitedInAlmanac(data, 'FAV-TWO', 17, 200);
  data = toggleFavoriteSeedInAlmanac(data, 'FAV-TWO', 17, 200);

  // Visit 10 more non-favorite seeds
  for (let i = 1; i <= 10; i++) {
    data = recordSeedVisitedInAlmanac(data, `SEED-${i}`, 17, 1000 + i * 10);
  }

  assert.equal(data.seedHistory.length, MAX_SEED_HISTORY);
  // Both favorites pinned first (most recent favorite first)
  assert.equal(data.seedHistory[0].seed, 'FAV-TWO');
  assert.equal(data.seedHistory[0].favorite, true);
  assert.equal(data.seedHistory[1].seed, 'FAV-ONE');
  assert.equal(data.seedHistory[1].favorite, true);
  // Remaining slots filled by newest regular seeds
  assert.equal(data.seedHistory[2].seed, 'SEED-10');
  assert.ok(!data.seedHistory.some((s) => s.seed === 'SEED-1'));

  // Unstarring moves it back into regular sorting
  data = toggleFavoriteSeedInAlmanac(data, 'FAV-ONE');
  assert.equal(data.seedHistory[0].seed, 'FAV-TWO');
  assert.equal(data.seedHistory[1].seed, 'SEED-10');
});

test('All 7 Collector Badges evaluate accurately as milestones unlock', () => {
  let data = createEmptyTrophyAlmanac();
  assert.deepEqual(evaluateEarnedBadges(data), []);

  // 1. first_friend
  data = recordQQDiscoveryInAlmanac(data, makeQQStub('fox_sprig'), 'AURORA-420', 1, 17, 100);
  assert.deepEqual(evaluateEarnedBadges(data), ['first_friend']);

  // 2. shiny_spotter
  data = recordQQDiscoveryInAlmanac(
    data,
    makeQQStub('divine_phoenix', 'gold'),
    'AURORA-420',
    2,
    17,
    1700,
  );
  assert.ok(evaluateEarnedBadges(data).includes('shiny_spotter'));
  assert.ok(!evaluateEarnedBadges(data).includes('prism_master'));

  // 3. prism_master (all 5 finishes)
  for (const finish of ALL_DIVINE_FINISHES) {
    data = recordQQDiscoveryInAlmanac(
      data,
      makeQQStub('divine_phoenix', finish),
      'AURORA-420',
      3,
      17,
      3000,
    );
  }
  assert.ok(evaluateEarnedBadges(data).includes('prism_master'));

  // 4. species_master & grotto_explorer (all 20 unique species: 17 surface + 3 secret cavern!)
  assert.equal(TOTAL_SPECIES_COUNT, 20);
  for (const species of ALL_SPECIES_ARCHETYPES) {
    data = recordQQDiscoveryInAlmanac(data, makeQQStub(species), 'AURORA-420', 17, 17, 6000);
  }
  assert.ok(evaluateEarnedBadges(data).includes('species_master'));
  assert.ok(evaluateEarnedBadges(data).includes('grotto_explorer'));

  // 5. valley_champion (slow run does not earn speed_keeper yet)
  data = recordRunCompletionInAlmanac(data, {
    seed: 'AURORA-420',
    elapsedSec: SPEED_KEEPER_THRESHOLD_SEC + 90,
    score: 8500,
    collectedCount: 17,
    totalQQs: 17,
  });
  assert.ok(evaluateEarnedBadges(data).includes('valley_champion'));
  assert.ok(!evaluateEarnedBadges(data).includes('speed_keeper'));

  // 6. speed_keeper (all 7 badges earned!)
  data = recordRunCompletionInAlmanac(data, {
    seed: 'SPEED-RUN',
    elapsedSec: SPEED_KEEPER_THRESHOLD_SEC - 30,
    score: 9800,
    collectedCount: 17,
    totalQQs: 17,
  });
  assert.equal(TROPHY_BADGE_DEFS.length, 7);
  assert.equal(evaluateEarnedBadges(data).length, TROPHY_BADGE_DEFS.length);
  assert.ok(evaluateEarnedBadges(data).includes('speed_keeper'));
});

test('parseTrophyAlmanac handles malformed JSON, invalid entries, and formats best time cleanly', () => {
  assert.equal(formatBestTime(null), '—');
  assert.equal(formatBestTime(0), '—');
  assert.equal(formatBestTime(65), '1:05');
  assert.equal(formatBestTime(480), '8:00');

  assert.deepEqual(parseTrophyAlmanac(null), createEmptyTrophyAlmanac());
  assert.deepEqual(parseTrophyAlmanac('{broken json'), createEmptyTrophyAlmanac());

  const sanitized = parseTrophyAlmanac(
    JSON.stringify({
      version: 1,
      discoveredSpecies: ['hero_otter', 'not_a_species', 'hero_otter', 'qq_snake'],
      discoveredFinishes: ['gold', 'platinum_fake', 'fire', 'gold'],
      completedRuns: -5,
      bestTimeSec: -12,
      bestScore: 1234.9,
      totalQQsCollected: 7,
      seedHistory: [
        { seed: 'aurora-420', bestCollected: 5, totalQQs: 17, bestScore: 1000, favorite: false, lastPlayedAtMs: 10 },
        { seed: 'AURORA-420', bestCollected: 12, totalQQs: 17, bestScore: 4500, favorite: true, lastPlayedAtMs: 20 },
        { seed: '   ', bestCollected: 1 },
      ],
    }),
  );

  assert.deepEqual(sanitized.discoveredSpecies, ['hero_otter', 'qq_snake']);
  assert.deepEqual(sanitized.discoveredFinishes, ['gold', 'fire']);
  assert.equal(sanitized.completedRuns, 0);
  assert.equal(sanitized.bestTimeSec, null);
  assert.equal(sanitized.bestScore, 1234);
  assert.equal(sanitized.seedHistory.length, 1);
  assert.equal(sanitized.seedHistory[0].seed, 'AURORA-420');
  assert.equal(sanitized.seedHistory[0].bestCollected, 12);
  assert.equal(sanitized.seedHistory[0].favorite, true);
});

test('Trophy Almanac UI copy and all 6 Collector Badges are localized across EN, ES, DE', () => {
  const langs: Language[] = ['en', 'es', 'de'];
  for (const lang of langs) {
    const ui = getUi(lang);
    assert.ok(ui.trophiesTab(2, 6).includes('2/6'));
    assert.ok(ui.trophiesModalTitle.length > 0);
    assert.ok(ui.trophyOpenTitleBtn.length > 0);
    assert.ok(ui.trophyPlaySeedBtn.length > 0);
    assert.ok(ui.trophySeedBestMeta(5, 17, 1200).includes('5/17'));

    for (const def of TROPHY_BADGE_DEFS) {
      const badge = getLocalizedTrophyBadge(def.id, lang);
      assert.ok(badge.name.length > 2, `Missing badge name for ${def.id} (${lang})`);
      assert.ok(badge.description.length > 8, `Missing badge description for ${def.id} (${lang})`);
    }
  }
});
