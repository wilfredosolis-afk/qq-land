import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeAtmosphereRimUniforms,
  computeQQVisualScale,
  getQQMaterialRealismProfile,
} from './qqRealism';
import type { QQArchetype, TimeOfDay } from './types';

test('getQQMaterialRealismProfile returns distinct, valid realism profiles for all 17 QQ archetypes', () => {
  const archetypes: QQArchetype[] = [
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
  ];

  for (const arch of archetypes) {
    const p = getQQMaterialRealismProfile(arch, 'rare');
    assert.ok(p.rimStrength > 0.4 && p.rimStrength <= 1.3, `Unexpected rimStrength for ${arch}: ${p.rimStrength}`);
    assert.ok(p.rimPower >= 2.0 && p.rimPower <= 4.0, `Unexpected rimPower for ${arch}: ${p.rimPower}`);
    assert.ok(p.sssStrength > 0 && p.sssStrength <= 0.6, `Unexpected sssStrength for ${arch}: ${p.sssStrength}`);
    assert.ok(p.normalScale > 0 && p.normalScale <= 1.2, `Unexpected normalScale for ${arch}: ${p.normalScale}`);
  }

  // Flagship species traits matching reference art + new Octopus & Koala showstoppers
  const cat = getQQMaterialRealismProfile('qq_cat', 'rare');
  const puffer = getQQMaterialRealismProfile('qq_puffer', 'rare');
  const croc = getQQMaterialRealismProfile('qq_crocodile', 'rare');
  const octopus = getQQMaterialRealismProfile('qq_octopus', 'rare');
  const koala = getQQMaterialRealismProfile('qq_koala', 'uncommon');
  const polarBear = getQQMaterialRealismProfile('qq_polar_bear', 'rare');
  const snake = getQQMaterialRealismProfile('qq_snake', 'rare');

  assert.equal(cat.surface, 'velvet_fur');
  assert.equal(cat.eyeStyle, 'slit');
  assert.equal(puffer.surface, 'pearl_glass');
  assert.ok(puffer.pearlGlowStrength > 0.6, 'Pufferfish should carry strong pearlescent Fresnel rim glow');
  assert.equal(croc.surface, 'reptile_scale');
  assert.equal(croc.eyeStyle, 'slit');
  assert.ok(croc.normalScale >= 0.85, 'Crocodile should have bold sculpted diamond scale relief');
  assert.equal(octopus.surface, 'wet_amphibian');
  assert.ok(octopus.pearlGlowStrength > 0.25, 'Octopus should have bioluminescent wet-reef rim glow');
  assert.equal(koala.surface, 'velvet_fur');
  assert.ok(koala.normalScale >= 0.72, 'Koala should have plush thick woolly fur normal relief');
  assert.equal(polarBear.surface, 'velvet_fur');
  assert.ok(polarBear.pearlGlowStrength >= 0.2, 'Polar Bear should have subtle glacial arctic rim shimmer');
  assert.equal(snake.surface, 'reptile_scale');
  assert.equal(snake.eyeStyle, 'slit');
  assert.ok(snake.normalScale >= 0.8, 'Snake QQ should have crisp desert scale normal relief');
});

test('computeAtmosphereRimUniforms returns warm golden, sunlit noon, and moonlit dusk rim presets', () => {
  const moods: TimeOfDay[] = ['golden_hour', 'sunlit_noon', 'starlit_dusk'];
  for (const mood of moods) {
    const u = computeAtmosphereRimUniforms(mood);
    assert.ok(u.rimIntensity > 0.7 && u.rimIntensity < 1.4);
    assert.ok(u.bounceIntensity > 0.1 && u.bounceIntensity < 0.5);
  }
  const golden = computeAtmosphereRimUniforms('golden_hour');
  const dusk = computeAtmosphereRimUniforms('starlit_dusk');
  assert.notEqual(golden.rimColorHex, dusk.rimColorHex);
});

test('computeQQVisualScale reduces Octopus and Divine QQs by 20% while preserving standard scale for others', () => {
  const standardRare = computeQQVisualScale('qq_axolotl', 'rare', 1.0);
  const octopusRare = computeQQVisualScale('qq_octopus', 'rare', 1.0);
  assert.ok(Math.abs(standardRare - 1.18) < 1e-6);
  assert.ok(
    Math.abs(octopusRare - standardRare * 0.8) < 1e-6,
    `Expected Octopus visual scale (${octopusRare}) to be 20% smaller than standard (${standardRare})`,
  );

  const divinePhoenix = computeQQVisualScale('divine_phoenix', 'divine', 1.28);
  const divineWyrm = computeQQVisualScale('celestial_wyrm', 'divine', 1.28);
  const expectedDivine = 1.28 * 1.18 * 0.8;
  assert.ok(Math.abs(divinePhoenix - expectedDivine) < 1e-6);
  assert.ok(Math.abs(divineWyrm - expectedDivine) < 1e-6);

  // 3 secret Prism Grotto cave QQs are scaled down by 10%
  for (const arch of ['qq_crystal_bat', 'qq_glow_gecko'] as const) {
    assert.ok(Math.abs(computeQQVisualScale(arch, 'rare', 1.0) - standardRare * 0.9) < 1e-6);
  }
  assert.ok(Math.abs(computeQQVisualScale('qq_amethyst_pangolin', 'legendary', 1.14) - 1.14 * 1.18 * 0.9) < 1e-6);
});
