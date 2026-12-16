import type { DivineFinish, QQArchetype, Rarity, TimeOfDay } from './types';

export type QQSurfaceKind = 'velvet_fur' | 'feathers' | 'reptile_scale' | 'pearl_glass' | 'wet_amphibian' | 'shell_moss' | 'fabric_spirit';

export interface QQMaterialRealismProfile {
  surface: QQSurfaceKind;
  /** Backlit sun-coupled Fresnel rim strength */
  rimStrength: number;
  /** Fresnel exponent controlling rim width (lower = broader soft plush velvet wrap) */
  rimPower: number;
  /** Warm wrapped subsurface tint strength in shadow terminator */
  sssStrength: number;
  /** Subtle warm hex tint for subsurface scattering */
  sssColorHex: number;
  /** Vertical micro-AO / meadow bounce strength */
  verticalShadeStrength: number;
  /** Extra translucent Fresnel edge-glow boost (e.g. iridescent Pufferfish) */
  pearlGlowStrength: number;
  /** Eye pupil style for soulful eye iris texture */
  eyeStyle: 'round' | 'slit';
  /** Normal map strength (x, y) */
  normalScale: number;
}

export interface AtmosphereRimLighting {
  rimColorHex: number;
  rimIntensity: number;
  bounceColorHex: number;
  bounceIntensity: number;
}

/**
 * Computes sun-coupled rim-light & meadow-bounce shader uniforms per TimeOfDay
 * so every QQ (on both desktop and iPad lightweight PBR) harmonizes seamlessly
 * with Golden Hour, Sunlit Noon, and Starlit Dusk lighting.
 */
export function computeAtmosphereRimUniforms(preset: TimeOfDay): AtmosphereRimLighting {
  if (preset === 'golden_hour') {
    return {
      rimColorHex: 0xffe2a8,
      rimIntensity: 1.08,
      bounceColorHex: 0x6ea85c,
      bounceIntensity: 0.24,
    };
  }
  if (preset === 'sunlit_noon') {
    return {
      rimColorHex: 0xfff8e6,
      rimIntensity: 0.92,
      bounceColorHex: 0x76b868,
      bounceIntensity: 0.28,
    };
  }
  return {
    rimColorHex: 0xc4b5fd,
    rimIntensity: 1.12,
    bounceColorHex: 0x3b6e7a,
    bounceIntensity: 0.22,
  };
}

/**
 * Selects species-authentic realism shading parameters (rim wrap, subsurface scatter,
 * normal relief, and iris pupil style) while keeping shader uniforms compact and
 * fully compatible with iPad lightweight PBR materials.
 */
export function getQQMaterialRealismProfile(
  archetype: QQArchetype,
  rarity: Rarity,
  divineFinish?: DivineFinish,
): QQMaterialRealismProfile {
  const rarityLift = rarity === 'divine' ? 0.16 : rarity === 'legendary' ? 0.1 : 0;

  if (archetype === 'qq_puffer') {
    return {
      surface: 'pearl_glass',
      rimStrength: 0.96 + rarityLift * 0.4,
      rimPower: 2.15,
      sssStrength: 0.48,
      sssColorHex: divineFinish === 'fire' ? 0xffb066 : 0xa5f3fc,
      verticalShadeStrength: 0.14,
      pearlGlowStrength: divineFinish ? 0.42 : 0.82,
      eyeStyle: 'round',
      normalScale: 0.22,
    };
  }

  if (archetype === 'qq_crocodile') {
    return {
      surface: 'reptile_scale',
      rimStrength: 0.56 + rarityLift * 0.35,
      rimPower: 3.1,
      sssStrength: 0.24,
      sssColorHex: 0x99d959,
      verticalShadeStrength: 0.28,
      pearlGlowStrength: 0,
      eyeStyle: 'slit',
      normalScale: 0.95,
    };
  }

  if (archetype === 'celestial_wyrm') {
    return {
      surface: 'reptile_scale',
      rimStrength: 0.72 + rarityLift * 0.4,
      rimPower: 2.75,
      sssStrength: 0.28,
      sssColorHex: 0x7dd3fc,
      verticalShadeStrength: 0.22,
      pearlGlowStrength: 0.22,
      eyeStyle: 'slit',
      normalScale: 0.78,
    };
  }

  if (archetype === 'moss_turtle') {
    return {
      surface: 'shell_moss',
      rimStrength: 0.48 + rarityLift * 0.3,
      rimPower: 3.2,
      sssStrength: 0.22,
      sssColorHex: 0xa3d977,
      verticalShadeStrength: 0.3,
      pearlGlowStrength: 0,
      eyeStyle: 'round',
      normalScale: 0.92,
    };
  }

  if (archetype === 'qq_axolotl') {
    return {
      surface: 'wet_amphibian',
      rimStrength: 0.78 + rarityLift * 0.35,
      rimPower: 2.45,
      sssStrength: 0.46,
      sssColorHex: 0xffa6c9,
      verticalShadeStrength: 0.2,
      pearlGlowStrength: 0.18,
      eyeStyle: 'round',
      normalScale: 0.18,
    };
  }

  if (archetype === 'crystal_owl' || archetype === 'divine_phoenix') {
    return {
      surface: 'feathers',
      rimStrength: 0.74 + rarityLift * 0.4,
      rimPower: 2.55,
      sssStrength: 0.3,
      sssColorHex: archetype === 'divine_phoenix' ? 0xffb36b : 0xd8e8ff,
      verticalShadeStrength: 0.25,
      pearlGlowStrength: archetype === 'divine_phoenix' ? 0.24 : 0.08,
      eyeStyle: 'round',
      normalScale: 0.72,
    };
  }

  if (archetype === 'qq_octopus') {
    return {
      surface: 'wet_amphibian',
      rimStrength: 0.92 + rarityLift * 0.35,
      rimPower: 2.25,
      sssStrength: 0.44,
      sssColorHex: divineFinish === 'fire' ? 0xff9f5a : 0x5eead4,
      verticalShadeStrength: 0.22,
      pearlGlowStrength: 0.34,
      eyeStyle: 'round',
      normalScale: 0.64,
    };
  }

  if (archetype === 'qq_polar_bear') {
    return {
      surface: 'velvet_fur',
      rimStrength: 0.92 + rarityLift * 0.35,
      rimPower: 2.1,
      sssStrength: 0.42,
      sssColorHex: 0xbae6fd,
      verticalShadeStrength: 0.22,
      pearlGlowStrength: 0.24,
      eyeStyle: 'round',
      normalScale: 0.72,
    };
  }

  if (archetype === 'qq_snake') {
    return {
      surface: 'reptile_scale',
      rimStrength: 0.94 + rarityLift * 0.35,
      rimPower: 2.15,
      sssStrength: 0.36,
      sssColorHex: 0xfde047,
      verticalShadeStrength: 0.2,
      pearlGlowStrength: 0.32,
      eyeStyle: 'slit',
      normalScale: 0.84,
    };
  }

  if (archetype === 'qq_crystal_bat') {
    return {
      surface: 'velvet_fur',
      rimStrength: 0.96 + rarityLift * 0.35,
      rimPower: 2.05,
      sssStrength: 0.44,
      sssColorHex: 0xc084fc,
      verticalShadeStrength: 0.22,
      pearlGlowStrength: 0.36,
      eyeStyle: 'round',
      normalScale: 0.66,
    };
  }

  if (archetype === 'qq_glow_gecko') {
    return {
      surface: 'wet_amphibian',
      rimStrength: 0.98 + rarityLift * 0.35,
      rimPower: 2.0,
      sssStrength: 0.48,
      sssColorHex: 0x34d399,
      verticalShadeStrength: 0.18,
      pearlGlowStrength: 0.42,
      eyeStyle: 'slit',
      normalScale: 0.56,
    };
  }

  if (archetype === 'qq_amethyst_pangolin') {
    return {
      surface: 'pearl_glass',
      rimStrength: 1.05 + rarityLift * 0.35,
      rimPower: 1.95,
      sssStrength: 0.42,
      sssColorHex: 0xe879f9,
      verticalShadeStrength: 0.22,
      pearlGlowStrength: 0.48,
      eyeStyle: 'round',
      normalScale: 0.88,
    };
  }

  if (archetype === 'qq_koala') {
    return {
      surface: 'velvet_fur',
      rimStrength: 0.88 + rarityLift * 0.3,
      rimPower: 2.15,
      sssStrength: 0.38,
      sssColorHex: 0xfff0d4,
      verticalShadeStrength: 0.26,
      pearlGlowStrength: 0,
      eyeStyle: 'round',
      normalScale: 0.78,
    };
  }

  if (archetype === 'qq_cat') {
    return {
      surface: 'velvet_fur',
      rimStrength: 0.84 + rarityLift * 0.35,
      rimPower: 2.25,
      sssStrength: 0.36,
      sssColorHex: 0xe2c4ff,
      verticalShadeStrength: 0.24,
      pearlGlowStrength: 0.14,
      eyeStyle: 'slit',
      normalScale: 0.68,
    };
  }

  if (archetype === 'star_fawn') {
    return {
      surface: 'velvet_fur',
      rimStrength: 0.94 + rarityLift * 0.4,
      rimPower: 2.15,
      sssStrength: 0.46,
      sssColorHex: 0xffb347,
      verticalShadeStrength: 0.24,
      pearlGlowStrength: 0.22,
      eyeStyle: 'round',
      normalScale: 0.66,
    };
  }

  // Velvety furred mammals: fox_sprig, cloud_puff, hero_otter, qq_red_panda
  return {
    surface: 'velvet_fur',
    rimStrength: (archetype === 'hero_otter' ? 0.68 : 0.78) + rarityLift * 0.35,
    rimPower: archetype === 'hero_otter' ? 2.65 : 2.3,
    sssStrength: archetype === 'cloud_puff' ? 0.42 : 0.32,
    sssColorHex: archetype === 'cloud_puff' ? 0xfff0d4 : 0xffcfa8,
    verticalShadeStrength: 0.25,
    pearlGlowStrength: 0,
    eyeStyle: 'round',
    normalScale: archetype === 'hero_otter' ? 0.58 : 0.66,
  };
}

/**
 * Computes the final 3D visual scale for a QQ creature rig from its DNA scale,
 * archetype, and rarity. Octopus and Divine QQs are scaled down by 20% and the
 * 3 secret Prism Grotto cave QQs by 10% so they read in natural proportion
 * alongside the Keeper and neighboring Sanctuary QQs.
 */
export function computeQQVisualScale(
  archetype: QQArchetype,
  rarity: Rarity,
  dnaScale: number,
): number {
  const isCavernSecret =
    archetype === 'qq_crystal_bat' ||
    archetype === 'qq_glow_gecko' ||
    archetype === 'qq_amethyst_pangolin';
  const speciesMultiplier =
    archetype === 'qq_octopus' || rarity === 'divine' ? 0.8 : isCavernSecret ? 0.9 : 1.0;
  return dnaScale * 1.18 * speciesMultiplier;
}
