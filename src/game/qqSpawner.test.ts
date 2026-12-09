import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { SeededRNG } from './rng';
import {
  assignProceduralAbility,
  findWildSpawnCoordinates,
  RARITY_POTENCY,
  rollProceduralRarity,
  spawnProceduralQQ,
  synthesizeQQAppearance,
} from './qqSpawner';
import { PLAYABLE_RADIUS } from './terrain';
import { RARITY_ORDER, type Rarity } from './types';

const HEX_COLOR_RE = /^#[0-9a-f]{6}$/i;

describe('Procedural QQ Spawner & Synthesis Script', () => {
  it('rolls all five weighted rarity tiers and shifts odds with biome affinity and luck', () => {
    const rng = new SeededRNG(2026);
    const counts: Record<Rarity, number> = {
      common: 0,
      uncommon: 0,
      rare: 0,
      legendary: 0,
      divine: 0,
    };

    for (let i = 0; i < 450; i++) {
      const r = rollProceduralRarity(rng, 'sanctuary_meadow', 0);
      counts[r]++;
    }

    for (const tier of RARITY_ORDER) {
      assert.ok(counts[tier] > 0, `Expected rarity tier "${tier}" to spawn in 450 rolls`);
    }
    assert.ok(
      counts.common > counts.rare && counts.rare > counts.divine,
      'Common QQs should be more frequent than Rare, and Rare more frequent than Divine',
    );

    // Compare high-rarity frequency in Crystal Creek with luck bonus vs baseline meadow
    const rngLow = new SeededRNG(777);
    const rngHigh = new SeededRNG(777);
    let baselineHigh = 0;
    let boostedHigh = 0;
    for (let i = 0; i < 400; i++) {
      const rLow = rollProceduralRarity(rngLow, 'sanctuary_meadow', 0);
      const rHigh = rollProceduralRarity(rngHigh, 'crystal_creek', 10);
      if (rLow === 'rare' || rLow === 'legendary' || rLow === 'divine') baselineHigh++;
      if (rHigh === 'rare' || rHigh === 'legendary' || rHigh === 'divine') boostedHigh++;
    }
    assert.ok(
      boostedHigh > baselineHigh,
      `Expected Crystal Creek + luck bonus (${boostedHigh}) to roll more Rare+ QQs than baseline (${baselineHigh})`,
    );
  });

  it('synthesizes valid hex palettes, halos for Legendary/Divine, and rarity-scaled sizes', () => {
    const rng = new SeededRNG(4242);
    const commonDna = synthesizeQQAppearance(rng, 'common', 'sanctuary_meadow');
    const legendaryDna = synthesizeQQAppearance(rng, 'legendary', 'sunken_ruins');
    const divineDna = synthesizeQQAppearance(rng, 'divine', 'crystal_creek');

    for (const dna of [commonDna, legendaryDna, divineDna]) {
      assert.match(dna.primaryColor, HEX_COLOR_RE);
      assert.match(dna.secondaryColor, HEX_COLOR_RE);
      assert.match(dna.accentColor, HEX_COLOR_RE);
      assert.match(dna.eyeColor, HEX_COLOR_RE);
    }

    assert.equal(commonDna.hasHalo, false);
    assert.equal(legendaryDna.hasHalo, true);
    assert.equal(divineDna.hasHalo, true);
    assert.equal(divineDna.hasWings, true);
    assert.ok(divineDna.scale > legendaryDna.scale);
    assert.ok(legendaryDna.scale > commonDna.scale);
  });

  it('assigns movement or environmental abilities scaled by rarity potency', () => {
    const rng = new SeededRNG(1337);
    const commonGale = assignProceduralAbility(rng, 'common', 'fox_sprig', 'sanctuary_meadow', 'gale_leap');
    const divineGale = assignProceduralAbility(rng, 'divine', 'celestial_wyrm', 'crystal_creek', 'gale_leap');
    const rareWard = assignProceduralAbility(rng, 'rare', 'moss_turtle', 'mushroom_grove', 'hazard_ward');

    assert.equal(commonGale.category, 'movement');
    assert.equal(rareWard.category, 'environmental');
    assert.equal(commonGale.potency, RARITY_POTENCY.common);
    assert.equal(divineGale.potency, RARITY_POTENCY.divine);
    assert.ok(divineGale.potency > commonGale.potency);
    assert.ok(divineGale.durationSec > commonGale.durationSec);
    assert.ok(divineGale.cooldownSec < commonGale.cooldownSec);
  });

  it('spawns a complete wild procedural QQ with unique name, valid coordinates, and riddle', () => {
    const rng = new SeededRNG(9001);
    const usedNames = new Set<string>(['Pebblefin']);
    const qq = spawnProceduralQQ({
      rng,
      seedNumber: 9001,
      spawnIndex: 15,
      x: -22,
      z: -18,
      usedNames,
      luckBonus: 6,
      isWildSpawn: true,
    });

    assert.equal(qq.spawnIndex, 15);
    assert.equal(qq.isWildSpawn, true);
    assert.equal(qq.zone, 'mushroom_grove');
    assert.ok(usedNames.has(qq.name));
    assert.ok(qq.riddle.length > 20);
    assert.ok(qq.ability.category === 'movement' || qq.ability.category === 'environmental');
    assert.ok(Number.isFinite(qq.qqPosition.y));
  });

  it('selects clear wild spawn coordinates inside playable valley bounds', () => {
    const rng = new SeededRNG(555);
    const occupied = [
      { x: 12, z: 10 },
      { x: -14, z: -12 },
      { x: 0, z: 22 },
    ];

    for (let i = 0; i < 20; i++) {
      const pt = findWildSpawnCoordinates(rng, occupied, { x: 0, z: 8 });
      const radial = Math.hypot(pt.x, pt.z);
      assert.ok(radial >= 9.0 && radial <= PLAYABLE_RADIUS - 4, `Radial ${radial} out of safe bounds`);
      for (const occ of occupied) {
        assert.ok(
          Math.hypot(pt.x - occ.x, pt.z - occ.z) >= 7.0,
          'Wild spawn should maintain clearance from occupied props',
        );
      }
    }
  });

  it('synthesizes QQ Cat, QQ Pufferfish, QQ Crocodile, QQ Octopus, and QQ Koala with valid palettes and pure silhouettes', () => {
    const rng = new SeededRNG(8888);
    const usedNames = new Set<string>();
    const archetypes = ['qq_cat', 'qq_puffer', 'qq_crocodile', 'qq_octopus', 'qq_koala'] as const;

    for (let i = 0; i < archetypes.length; i++) {
      const arch = archetypes[i];
      const qq = spawnProceduralQQ({
        rng,
        seedNumber: 8888,
        spawnIndex: i,
        x: -6 + i * 6,
        z: 5,
        usedNames,
        forcedRarity: arch === 'qq_octopus' ? 'rare' : 'uncommon',
        forcedArchetype: arch,
      });
      assert.equal(qq.dna.archetype, arch);
      assert.match(qq.dna.primaryColor, HEX_COLOR_RE);
      assert.match(qq.dna.secondaryColor, HEX_COLOR_RE);
      assert.match(qq.dna.accentColor, HEX_COLOR_RE);
      assert.ok(qq.ability.potency > 1.0);
      if (arch === 'qq_octopus' || arch === 'qq_koala') {
        assert.equal(qq.dna.hasWings, false, `${arch} should preserve pure anatomical silhouette`);
        assert.equal(qq.dna.hasAntlers, false, `${arch} should not grow random antlers`);
      }
    }

    // Verify excludeArchetypes prevents duplicate species selection when unused species exist
    const excluded = new Set(['fox_sprig', 'cloud_puff', 'moss_turtle', 'qq_cat', 'qq_puffer'] as const);
    const nonDup = synthesizeQQAppearance(rng, 'common', 'sanctuary_meadow', undefined, undefined, excluded);
    assert.equal(nonDup.archetype, 'qq_koala');
  });

  it('synthesizes all five Divine finishes (gold, silver, bronze, fire, rainbow) with distinct palettes and models', () => {
    const rng = new SeededRNG(2027);
    const finishes = ['gold', 'silver', 'bronze', 'fire', 'rainbow'] as const;
    const models = ['divine_phoenix', 'celestial_wyrm', 'star_fawn', 'crystal_owl', 'qq_cat'] as const;
    const primaryColors = new Set<string>();

    for (let i = 0; i < finishes.length; i++) {
      const dna = synthesizeQQAppearance(rng, 'divine', 'crystal_creek', models[i], finishes[i]);
      assert.equal(dna.divineFinish, finishes[i]);
      assert.equal(dna.archetype, models[i]);
      assert.equal(dna.hasWings, true);
      assert.equal(dna.hasHalo, true);
      assert.match(dna.primaryColor, HEX_COLOR_RE);
      primaryColors.add(dna.primaryColor);
    }
    assert.equal(primaryColors.size, 5, 'Every Divine finish must have a unique primary color');
  });
});
