export type PerformanceTier = 'desktop' | 'tablet_mobile' | 'software_gl';

export interface PerformanceBudget {
  tier: PerformanceTier;
  initialDpr: number;
  minDpr: number;
  maxDpr: number;
  antialias: boolean;
  shadowMapSize: number;
  shadowFrustumHalf: number;
  shadowUpdateInterval: number;
  useSoftShadows: boolean;
  terrainSegments: number;
  ambientParticleCount: number;
  ambientUpdateInterval: number;
  maxAnisotropy: number;
  creatureBumpSize: number;
  qqCullRadius: number;
  propCullRadius: number;
  cottageInteriorCullRadius: number;
  hudPushIntervalMs: number;
  lightweightPbr: boolean;
}

export interface DeviceCapabilityInput {
  isSoftwareGl: boolean;
  isTouchDevice: boolean;
  devicePixelRatio: number;
  hardwareConcurrency?: number;
  viewportWidth?: number;
}

/**
 * Selects a balanced rendering budget tuned for smooth 60fps gameplay on
 * desktop GPUs, iPads/tablets & phones (high-DPR tiled GPUs), and software WebGL.
 * Preserves the exact same world content, landmarks, and gameplay across all tiers.
 */
export function selectPerformanceBudget(input: DeviceCapabilityInput): PerformanceBudget {
  const dpr = Math.max(1, input.devicePixelRatio || 1);

  if (input.isSoftwareGl) {
    return {
      tier: 'software_gl',
      initialDpr: 1,
      minDpr: 1,
      maxDpr: 1,
      antialias: false,
      shadowMapSize: 0,
      shadowFrustumHalf: 32,
      shadowUpdateInterval: 1,
      useSoftShadows: false,
      terrainSegments: 96,
      ambientParticleCount: 110,
      ambientUpdateInterval: 2,
      maxAnisotropy: 1,
      creatureBumpSize: 256,
      qqCullRadius: 72,
      propCullRadius: 80,
      cottageInteriorCullRadius: 28,
      hudPushIntervalMs: 140,
      lightweightPbr: false,
    };
  }

  const lowCores = typeof input.hardwareConcurrency === 'number' && input.hardwareConcurrency > 0 && input.hardwareConcurrency <= 4;
  const isCompactTouch = input.isTouchDevice || (typeof input.viewportWidth === 'number' && input.viewportWidth <= 820 && dpr >= 2);

  if (isCompactTouch || lowCores) {
    // iPad / tablet / mobile Retina screens have huge native resolutions (up to 2732x2048).
    // Capping DPR around 1.25-1.35 without 4x MSAA cuts fragment fillrate by 2.5x-4x
    // while preserving crisp edges and full 3D visual fidelity.
    const maxDpr = Math.min(dpr, 1.35);
    const initialDpr = Math.min(dpr, 1.25);
    return {
      tier: 'tablet_mobile',
      initialDpr,
      minDpr: 0.85,
      maxDpr,
      antialias: false,
      shadowMapSize: 768,
      shadowFrustumHalf: 26,
      shadowUpdateInterval: 2,
      useSoftShadows: false,
      terrainSegments: 80,
      ambientParticleCount: 84,
      ambientUpdateInterval: 2,
      maxAnisotropy: 4,
      creatureBumpSize: 256,
      qqCullRadius: 54,
      propCullRadius: 62,
      cottageInteriorCullRadius: 24,
      hudPushIntervalMs: 200,
      lightweightPbr: true,
    };
  }

  const maxDpr = Math.min(dpr, 2);
  // Start high-DPI laptops at 1.5x (crisp, ~44% fewer pixels than 2.0x) and let AdaptivePerfController scale up/down smoothly!
  const initialDpr = Math.min(dpr, 1.5);
  return {
    tier: 'desktop',
    initialDpr,
    minDpr: 1.0,
    maxDpr,
    antialias: true,
    shadowMapSize: 1024,
    shadowFrustumHalf: 34,
    shadowUpdateInterval: 2,
    useSoftShadows: true,
    terrainSegments: 108,
    ambientParticleCount: 140,
    ambientUpdateInterval: 1,
    maxAnisotropy: 8,
    creatureBumpSize: 256,
    qqCullRadius: 72,
    propCullRadius: 82,
    cottageInteriorCullRadius: 32,
    hudPushIntervalMs: 160,
    lightweightPbr: false,
  };
}

/**
 * Dynamic Adaptive Resolution Scaler (DRS):
 * Monitors smoothed frame times and gently adjusts pixel ratio down when
 * a tablet/mobile GPU falls below ~38fps, and recovers upward when comfortably >54fps.
 */
export class AdaptivePerfController {
  private currentDpr: number;
  private readonly minDpr: number;
  private readonly maxDpr: number;
  private readonly enabled: boolean;
  private emaFrameMs = 16.7;
  private sinceLastChangeMs = 0;
  private readonly cooldownMs = 2000;

  constructor(budget: PerformanceBudget) {
    this.currentDpr = budget.initialDpr;
    this.minDpr = budget.minDpr;
    this.maxDpr = budget.maxDpr;
    this.enabled = budget.tier !== 'software_gl' && budget.maxDpr > budget.minDpr;
  }

  public getDpr(): number {
    return this.currentDpr;
  }

  public getEmaFrameMs(): number {
    return this.emaFrameMs;
  }

  /**
   * Records a frame delta in milliseconds and returns the new DPR if an
   * adjustment should be applied to the WebGLRenderer, or null if unchanged.
   */
  public sampleFrame(rawFrameMs: number): number | null {
    if (!this.enabled) return null;
    // Ignore tab-switch pauses or extreme spikes
    if (!Number.isFinite(rawFrameMs) || rawFrameMs <= 0 || rawFrameMs > 220) {
      return null;
    }

    this.emaFrameMs = this.emaFrameMs * 0.9 + rawFrameMs * 0.1;
    this.sinceLastChangeMs += rawFrameMs;

    if (this.sinceLastChangeMs < this.cooldownMs) {
      return null;
    }

    if (this.emaFrameMs > 23.5 && this.currentDpr > this.minDpr + 0.005) {
      this.currentDpr = Math.max(this.minDpr, Math.round((this.currentDpr - 0.15) * 100) / 100);
      this.sinceLastChangeMs = 0;
      return this.currentDpr;
    }

    if (this.emaFrameMs < 17.5 && this.currentDpr < this.maxDpr - 0.005) {
      this.currentDpr = Math.min(this.maxDpr, Math.round((this.currentDpr + 0.1) * 100) / 100);
      this.sinceLastChangeMs = 0;
      return this.currentDpr;
    }

    return null;
  }

  public resetToMax(devicePixelRatio: number): number {
    const cap = Math.min(Math.max(1, devicePixelRatio), this.maxDpr);
    this.currentDpr = Math.max(this.minDpr, Math.min(this.currentDpr, cap));
    return this.currentDpr;
  }
}

export interface LandmarkLightAnchor {
  id: string;
  x: number;
  y: number;
  z: number;
  color: number;
  intensity: number;
  distance: number;
}

/**
 * Selects the closest landmark accent light anchor to the player so the scene
 * only needs ONE roving accent PointLight instead of 5 separate distant PointLights
 * inflating every PBR fragment shader across the valley.
 */
export function selectNearestLandmarkLight(
  px: number,
  pz: number,
  anchors: readonly LandmarkLightAnchor[],
): LandmarkLightAnchor | null {
  if (anchors.length === 0) return null;
  let best = anchors[0];
  let bestDistSq = (best.x - px) ** 2 + (best.z - pz) ** 2;
  for (let i = 1; i < anchors.length; i++) {
    const a = anchors[i];
    const dSq = (a.x - px) ** 2 + (a.z - pz) ** 2;
    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      best = a;
    }
  }
  return best;
}

/**
 * Snaps a player-following directional shadow frustum origin to discrete
 * shadow-map texel increments so shadows stay crisp without shimmering while walking.
 */
export function computeSnappedShadowOrigin(
  px: number,
  pz: number,
  frustumHalf: number,
  shadowMapSize: number,
): { x: number; z: number } {
  if (shadowMapSize <= 0 || frustumHalf <= 0) {
    return { x: 0, z: 0 };
  }
  const texelWorldSize = (frustumHalf * 2) / shadowMapSize;
  return {
    x: Math.round(px / texelWorldSize) * texelWorldSize,
    z: Math.round(pz / texelWorldSize) * texelWorldSize,
  };
}
