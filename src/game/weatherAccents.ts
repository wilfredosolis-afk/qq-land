import { FROSTGLEN_COORDS, frostglenSnowWeightAt } from './terrain';
import type { TimeOfDay } from './types';

export const WEATHER_ACCENTS_STORAGE_KEY = 'qq-land-weather-accents-v1';

export interface WeatherAccentWeights {
  /** 0..1 intensity of falling blossom petals in Sunlit Sanctuary Meadow. */
  petalWeight: number;
  /** 0..1 intensity of gentle bioluminescent fireflies around the player at dusk. */
  fireflyWeight: number;
  /** 0..1 intensity of Frostglen Snowfields Aurora Borealis sky curtains. */
  auroraWeight: number;
  /** 0..1 intensity of twinkling upper-sky stars in the sky dome shader. */
  starWeight: number;
}

export interface WeatherParticleCounts {
  petalCount: number;
  fireflyCount: number;
  auroraSegments: number;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

/**
 * Loads persisted Weather & Sky Accents preference (defaults to enabled).
 */
export function loadWeatherAccentsEnabled(): boolean {
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      const saved = window.localStorage.getItem(WEATHER_ACCENTS_STORAGE_KEY);
      if (saved === '0' || saved === 'false') return false;
      if (saved === '1' || saved === 'true') return true;
    } catch {
      // Ignore restricted storage environments
    }
  }
  return true;
}

/**
 * Persists Weather & Sky Accents preference cleanly in localStorage.
 */
export function saveWeatherAccentsEnabled(enabled: boolean): void {
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(WEATHER_ACCENTS_STORAGE_KEY, enabled ? '1' : '0');
    } catch {
      // Ignore storage quota or privacy restrictions
    }
  }
}

/**
 * Selects iPad/mobile-friendly particle & mesh budgets so Dynamic Weather & Sky Accents
 * stay locked at 60fps across both desktop GPUs and touch tablets.
 */
export function selectWeatherParticleCounts(lightweightPbr: boolean): WeatherParticleCounts {
  if (lightweightPbr) {
    return {
      petalCount: 44,
      fireflyCount: 52,
      auroraSegments: 32,
    };
  }
  return {
    petalCount: 84,
    fireflyCount: 96,
    auroraSegments: 48,
  };
}

/**
 * Computes smooth biome- and time-of-day-aware weights for all Dynamic Weather & Sky Accents:
 * - Falling blossom petals drift in Sunlit Sanctuary Meadow during Golden Hour & Sunlit Noon
 *   (and taper softly during Starlit Dusk), fading away outside the meadow.
 * - Gentle fireflies glow softly in Golden Hour and shine vividly during Starlit Dusk,
 *   fading out inside snowy Frostglen Snowfields so the winter biome feels crisp.
 * - Aurora Borealis curtains shimmer over Frostglen Snowfields during Starlit Dusk
 *   (visible in the NW sky from afar, brightening further as you enter Frostglen) alongside
 *   twinkling stars in the upper sky dome.
 */
export function computeWeatherAccentWeights(
  timeOfDay: TimeOfDay,
  playerX: number,
  playerZ: number,
  enabled: boolean,
): WeatherAccentWeights {
  if (!enabled) {
    return {
      petalWeight: 0,
      fireflyWeight: 0,
      auroraWeight: 0,
      starWeight: 0,
    };
  }

  const radial = Math.hypot(playerX, playerZ);
  const snowWeight = frostglenSnowWeightAt(playerX, playerZ);
  const meadowMask = (1 - smoothstep(26, 56, radial)) * (1 - snowWeight);

  const petalTimeScale =
    timeOfDay === 'sunlit_noon' ? 1.0 : timeOfDay === 'golden_hour' ? 0.92 : 0.22;
  const petalWeight = clamp01(meadowMask * petalTimeScale);

  const fireflyTimeScale =
    timeOfDay === 'starlit_dusk' ? 1.0 : timeOfDay === 'golden_hour' ? 0.42 : 0.0;
  // Fireflies gently hush in freezing snowfields so Frostglen remains distinctly wintry
  const fireflyWeight = clamp01(fireflyTimeScale * (1 - snowWeight * 0.92));

  let auroraWeight = 0;
  let starWeight = 0;
  if (timeOfDay === 'starlit_dusk') {
    starWeight = 1.0;
    // Always softly visible in the NW sky from across the valley at Starlit Dusk,
    // blooming to full radiant splendor when approaching or skating in Frostglen Snowfields
    const distFrost = Math.hypot(playerX - FROSTGLEN_COORDS.x, playerZ - FROSTGLEN_COORDS.z);
    const frostBoost = 1 - smoothstep(32, 115, distFrost);
    auroraWeight = clamp01(0.62 + 0.38 * Math.max(snowWeight, frostBoost));
  }

  return {
    petalWeight,
    fireflyWeight,
    auroraWeight,
    starWeight,
  };
}
