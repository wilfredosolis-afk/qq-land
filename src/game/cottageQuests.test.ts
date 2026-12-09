import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  COTTAGE_QUESTS,
  computeRiversideCottageSpots,
  computeSpecialtyWildflowerSpots,
  evaluateCompleteCottageQuest,
  getCottageQuest,
  isCottageQuestReady,
} from './cottageQuests';
import { CREEK_BRIDGE, WATER_LEVEL, creekCenterRadius, isInsidePlayableBounds } from './terrain';
import { generateWorldLayout } from './qqGenerator';
import { hashSeed } from './rng';

describe('cottageQuests & riverside placement', () => {
  it('places all 3 riverside cottages on dry ground along Crystal Creek clear of the bridge', () => {
    const seeds = ['SUNLIT-QQ', 'VALLEY-42', 'OTTER-RIVER'];
    for (const seed of seeds) {
      const seedNum = hashSeed(seed);
      const spots = computeRiversideCottageSpots(seedNum);
      assert.equal(spots.length, 3);

      for (const spot of spots) {
        assert.ok(isInsidePlayableBounds(spot.x, spot.z), `${spot.cottageId} must be inside playable bounds`);
        assert.ok(
          spot.y >= WATER_LEVEL + 0.25,
          `${spot.cottageId} must sit on dry bank (got y=${spot.y}, water=${WATER_LEVEL})`,
        );
        const r = Math.hypot(spot.x, spot.z);
        assert.ok(r >= 58 && r <= 112, `${spot.cottageId} should sit further out around the river (r=${r})`);
        const angle = Math.atan2(spot.z, spot.x);
        const creekDist = Math.abs(r - creekCenterRadius(angle));
        assert.ok(
          creekDist >= 9.5 && creekDist <= 18,
          `${spot.cottageId} should overlook Crystal Creek bank (creekDist=${creekDist})`,
        );
        const bridgeDist = Math.hypot(spot.x - CREEK_BRIDGE.x, spot.z - CREEK_BRIDGE.z);
        assert.ok(bridgeDist >= 14, `${spot.cottageId} should stay clear of footbridge (dist=${bridgeDist})`);
      }

      // Ensure cottages are well separated from each other
      for (let i = 0; i < spots.length; i++) {
        for (let j = i + 1; j < spots.length; j++) {
          const sep = Math.hypot(spots[i].x - spots[j].x, spots[i].z - spots[j].z);
          assert.ok(sep >= 20, `cottages ${i} & ${j} must stay cleanly separated (sep=${sep})`);
        }
      }
    }
  });

  it('places both specialty wildflowers on dry walkable land', () => {
    const spots = computeSpecialtyWildflowerSpots(hashSeed('SUNLIT-QQ'));
    assert.equal(spots.length, 2);
    assert.deepEqual(
      spots.map((s) => s.kind).sort(),
      ['moonpetal_lily', 'sunbell_blossom'],
    );
    for (const s of spots) {
      assert.ok(isInsidePlayableBounds(s.x, s.z));
      assert.ok(s.y >= WATER_LEVEL + 0.25);
    }
  });

  it('evaluates and completes wildflower quests cleanly and installs Art Deco rewards', () => {
    const layout = generateWorldLayout('SUNLIT-QQ');
    const pufferQuest = getCottageQuest('puffer_apothecary');
    assert.ok(pufferQuest);

    // Not ready without Moonpetal Lily
    assert.equal(
      isCottageQuestReady(pufferQuest, {
        collectedWildflowers: ['sunbell_blossom'],
        collectedIds: [],
        allQQs: layout.qqs,
        completedCottageQuests: [],
      }),
      false,
    );

    // Ready with Moonpetal Lily
    assert.equal(
      isCottageQuestReady(pufferQuest, {
        collectedWildflowers: ['moonpetal_lily'],
        collectedIds: [],
        allQQs: layout.qqs,
        completedCottageQuests: [],
      }),
      true,
    );

    // Completing consumes Moonpetal Lily & installs deco_sunburst_arch
    const res = evaluateCompleteCottageQuest('puffer_apothecary', {
      collectedWildflowers: ['moonpetal_lily', 'sunbell_blossom'],
      collectedIds: [],
      allQQs: layout.qqs,
      completedCottageQuests: [],
      installedArtDecoIds: [],
    });
    assert.equal(res.completed, true);
    assert.equal(res.rewardId, 'deco_sunburst_arch');
    assert.deepEqual(res.nextWildflowers, ['sunbell_blossom']);
    assert.deepEqual(res.nextCompletedQuests, ['puffer_apothecary']);
    assert.deepEqual(res.nextInstalledArtDecoIds, ['deco_sunburst_arch']);
    assert.ok(res.scoreDelta > 0);

    // Cannot complete a second time
    const repeat = evaluateCompleteCottageQuest('puffer_apothecary', {
      collectedWildflowers: ['moonpetal_lily'],
      collectedIds: [],
      allQQs: layout.qqs,
      completedCottageQuests: res.nextCompletedQuests,
      installedArtDecoIds: res.nextInstalledArtDecoIds,
    });
    assert.equal(repeat.completed, false);
  });

  it('requires a Rare or higher QQ for the Crocodile Riverside Workshop request', () => {
    const layout = generateWorldLayout('SUNLIT-QQ');
    const commonQQ = layout.qqs.find((q) => q.rarity === 'common');
    const rareQQ = layout.qqs.find((q) => q.rarity === 'rare');
    const divineQQ = layout.qqs.find((q) => q.rarity === 'divine');
    assert.ok(commonQQ && rareQQ && divineQQ);

    const crocQuest = getCottageQuest('croc_workshop');
    assert.ok(crocQuest);

    assert.equal(
      isCottageQuestReady(crocQuest, {
        collectedWildflowers: [],
        collectedIds: [commonQQ.id],
        allQQs: layout.qqs,
        completedCottageQuests: [],
      }),
      false,
    );

    assert.equal(
      isCottageQuestReady(crocQuest, {
        collectedWildflowers: [],
        collectedIds: [rareQQ.id],
        allQQs: layout.qqs,
        completedCottageQuests: [],
      }),
      true,
    );

    assert.equal(
      isCottageQuestReady(crocQuest, {
        collectedWildflowers: [],
        collectedIds: [divineQQ.id],
        allQQs: layout.qqs,
        completedCottageQuests: [],
      }),
      true,
    );

    const done = evaluateCompleteCottageQuest('croc_workshop', {
      collectedWildflowers: [],
      collectedIds: [rareQQ.id],
      allQQs: layout.qqs,
      completedCottageQuests: [],
      installedArtDecoIds: [],
    });
    assert.equal(done.completed, true);
    assert.equal(done.rewardId, 'deco_obelisk_lanterns');
    assert.equal(COTTAGE_QUESTS.length, 3);
  });
});
