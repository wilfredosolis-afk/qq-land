import type { DivineFinish, HidePlacement, QQArchetype, Rarity } from './types';

export type QQBehaviorMode =
  | 'wandering'
  | 'sleeping_curled'
  | 'peeking_shy'
  | 'scramble_react'
  | 'happy_camp'
  | 'party_dance';

/**
 * Shape ID encoded into the shared GPU `THREE.Points` particle buffer:
 * - 0 = 4-point shimmering stardust star (QQ Cat, Star Fawn, Crystal Owl, Wyrm, Phoenix)
 * - 1 = soft glowing forest spore / woodland pollen (QQ Crocodile, Moss Turtle, Fox Sprig, Cloud Puff)
 * - 2 = glossy hollow aquatic bubble with specular glint (QQ Pufferfish)
 * - 3 = shimmering aquatic wet-droplet / ripple mote (Hero Otter Rippletide)
 */
export type QQParticleShape = 0 | 1 | 2 | 3;

export interface QQEyeExpression {
  /** 0 = fully open, 1 = fully closed blink/sleep */
  blinkAmount: number;
  /** True when showing "^ ^" happy crescent squint eyes */
  isHappySquint: boolean;
  /** True when peacefully curled up asleep */
  isSleeping: boolean;
  /** Normalized horizontal pupil gaze offset in [-1, 1] */
  pupilOffsetX: number;
  /** Normalized vertical pupil gaze offset in [-1, 1] */
  pupilOffsetY: number;
}

export interface QQIdleMotionSample {
  breathScaleY: number;
  breathScaleXZ: number;
  headTiltZ: number;
  earTwitchL: number;
  earTwitchR: number;
  tailWag: number;
  bodyCurlPitch: number;
  bodyCurlDropY: number;
  peekLeanX: number;
  scrambleHopY: number;
  scrambleRollZ: number;
}

export interface QQParticleProfile {
  shape: QQParticleShape;
  primaryHex: number;
  accentHex: number;
  emitIntervalSec: number;
  riseSpeed: number;
  driftSpeed: number;
  maxAgeSec: number;
  baseSize: number;
  /** When true, prefers emitting more frequently while moving or bobbing */
  trailBoost: number;
}

export interface QQBehaviorInput {
  revealed: boolean;
  hidePlacement: HidePlacement;
  reactTimer: number;
  isCampSecured?: boolean;
  isPartyActive?: boolean;
}

export function resolveQQBehaviorMode(input: QQBehaviorInput): QQBehaviorMode {
  if (input.isPartyActive) return 'party_dance';
  if (input.isCampSecured) return 'happy_camp';
  if (input.reactTimer > 0.01) return 'scramble_react';
  if (!input.revealed && input.hidePlacement === 'underneath') return 'sleeping_curled';
  if (!input.revealed && input.hidePlacement === 'behind') return 'peeking_shy';
  return 'wandering';
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

export interface EyeExpressionInput {
  timeSec: number;
  phaseOffset: number;
  behavior: QQBehaviorMode;
  playerDist: number;
  /** Signed angle from creature forward (-Z) to player direction in radians */
  relativeYaw: number;
  reactTimer: number;
}

/**
 * Computes lively, expressive eye states for a QQ creature:
 * - Natural periodic blinks
 * - "^ ^" happy squinting when interacted with, partying, or greeted warmly at camp
 * - Curious darting pupils that smoothly track the player within 10.5m
 */
export function evaluateEyeExpression(input: EyeExpressionInput): QQEyeExpression {
  const { timeSec, phaseOffset, behavior, playerDist, relativeYaw, reactTimer } = input;

  if (behavior === 'sleeping_curled') {
    return {
      blinkAmount: 1,
      isHappySquint: false,
      isSleeping: true,
      pupilOffsetX: 0,
      pupilOffsetY: -0.25,
    };
  }

  // "^ ^" Happy squinting during Grand Party, playful scramble/greet reactions, or cozy camp joy
  let isHappySquint = false;
  if (behavior === 'party_dance') {
    isHappySquint = true;
  } else if (behavior === 'scramble_react' && reactTimer > 0.14) {
    isHappySquint = true;
  } else if (behavior === 'happy_camp') {
    const campSmileCycle = ((timeSec + phaseOffset * 1.7) % 5.4 + 5.4) % 5.4;
    isHappySquint = playerDist < 4.4 || campSmileCycle < 1.55;
  }

  // Natural periodic blink every 3.4s..4.6s, smooth 0.17s eyelid pulse
  const blinkPeriod = 3.4 + (Math.abs(Math.sin(phaseOffset * 2.13)) * 1.2);
  const blinkPhase = ((timeSec + phaseOffset * 1.37) % blinkPeriod + blinkPeriod) % blinkPeriod;
  let blinkAmount = 0;
  const blinkDur = 0.17;
  if (!isHappySquint && blinkPhase < blinkDur) {
    const u = blinkPhase / blinkDur;
    blinkAmount = Math.sin(u * Math.PI);
  }

  // Curious pupil tracking toward nearby player + subtle darting glances
  let pupilOffsetX = 0;
  let pupilOffsetY = 0;

  if (!isHappySquint) {
    if (playerDist < 10.5) {
      const lookX = clamp(Math.sin(relativeYaw) * 1.15, -0.85, 0.85);
      const curiosityDart = Math.sin(timeSec * 3.1 + phaseOffset * 4.3) * 0.12;
      pupilOffsetX = clamp(lookX + curiosityDart, -1, 1);
      // Look subtly upward at the taller player when close
      const closeFactor = clamp(1 - playerDist / 10.5, 0, 1);
      pupilOffsetY = clamp(0.12 + closeFactor * 0.42 + Math.cos(timeSec * 2.2 + phaseOffset) * 0.08, -0.6, 0.75);
    } else {
      // Curious periodic darting glances left / center / right while idling
      const glanceStep = Math.floor((timeSec + phaseOffset * 2.7) * 0.55);
      const pseudo = Math.sin(glanceStep * 12.9898 + phaseOffset * 78.233) * 43758.5453;
      const frac = pseudo - Math.floor(pseudo);
      const targetX = frac < 0.34 ? -0.62 : frac < 0.68 ? 0.0 : 0.62;
      const targetY = frac > 0.78 ? 0.32 : frac < 0.18 ? -0.18 : 0.05;
      pupilOffsetX = clamp(targetX, -1, 1);
      pupilOffsetY = clamp(targetY, -0.6, 0.75);
    }
  }

  return {
    blinkAmount: clamp(blinkAmount, 0, 1),
    isHappySquint,
    isSleeping: false,
    pupilOffsetX,
    pupilOffsetY,
  };
}

export interface IdleMotionInput {
  timeSec: number;
  phaseOffset: number;
  behavior: QQBehaviorMode;
  reactTimer: number;
  archetype: QQArchetype;
}

/**
 * Evaluates gentle breathing pulses, asymmetric ear twitches, tail swishes,
 * curious head tilts, sleeping curl posture, shy peeking lean, and bounce/scramble reactions.
 */
export function evaluateCreatureIdleMotion(input: IdleMotionInput): QQIdleMotionSample {
  const { timeSec, phaseOffset, behavior, reactTimer, archetype } = input;
  const isPuffer = archetype === 'qq_puffer' || archetype === 'qq_octopus';
  const isBat = archetype === 'qq_crystal_bat';
  const isGecko = archetype === 'qq_glow_gecko';
  const isPangolin = archetype === 'qq_amethyst_pangolin';
  const isSlowReptile =
    archetype === 'moss_turtle' ||
    archetype === 'qq_crocodile' ||
    archetype === 'qq_koala' ||
    isPangolin;

  // Breathing pulse
  const breathFreq =
    behavior === 'sleeping_curled'
      ? 1.55
      : isBat
        ? 3.4
        : isGecko
          ? 2.65
          : isPuffer
            ? 2.5
            : isSlowReptile
              ? 1.9
              : 2.85;
  const breathWave = Math.sin(timeSec * breathFreq + phaseOffset * 1.9);
  const breathAmp =
    behavior === 'sleeping_curled' ? 0.055 : isPuffer ? 0.068 : isGecko ? 0.044 : 0.036;
  const breathScaleY = 1 + breathWave * breathAmp;
  const breathScaleXZ = 1 - breathWave * breathAmp * 0.48;

  // Asymmetric natural ear twitches (Crystal Bat scans wider with acoustic echo-ears!)
  const earPeriodL = isBat ? 2.2 : 3.1;
  const earPeriodR = isBat ? 2.9 : 4.3;
  const earWindow = isBat ? 0.34 : 0.22;
  const earAmp = isBat ? 0.36 : 0.28;
  const twitchCycleL = ((timeSec + phaseOffset * 1.1) % earPeriodL + earPeriodL) % earPeriodL;
  const twitchCycleR = ((timeSec + phaseOffset * 2.3 + 1.4) % earPeriodR + earPeriodR) % earPeriodR;
  const earTwitchL =
    behavior === 'sleeping_curled'
      ? 0
      : twitchCycleL < earWindow
        ? Math.sin((twitchCycleL / earWindow) * Math.PI) * earAmp
        : 0;
  const earTwitchR =
    behavior === 'sleeping_curled'
      ? 0
      : twitchCycleR < earWindow * 0.92
        ? -Math.sin((twitchCycleR / (earWindow * 0.92)) * Math.PI) * (earAmp * 0.93)
        : 0;

  // Curious head tilt (Glow Gecko does crisp inquisitive lizard head-cocks!)
  let headTiltZ = isGecko
    ? Math.tanh(Math.sin(timeSec * 1.55 + phaseOffset * 2.1) * 2.6) * 0.16
    : Math.sin(timeSec * 1.85 + phaseOffset * 2.1) * (isPuffer ? 0.04 : isBat ? 0.14 : 0.11);
  if (behavior === 'sleeping_curled') {
    headTiltZ = 0.26 + Math.sin(timeSec * 0.9 + phaseOffset) * 0.04;
  } else if (behavior === 'peeking_shy') {
    headTiltZ = Math.sin(timeSec * 1.45 + phaseOffset) * 0.2;
  } else if (behavior === 'scramble_react') {
    headTiltZ = Math.sin(timeSec * 15 + phaseOffset) * 0.22;
  }

  // Organic tail swish
  const tailFreq = isPuffer
    ? 7.4
    : isGecko
      ? 3.3
      : isSlowReptile
        ? 2.8
        : behavior === 'happy_camp'
          ? 5.8
          : 4.4;
  const tailAmp =
    behavior === 'sleeping_curled'
      ? 0.07
      : behavior === 'scramble_react'
        ? 0.56
        : isGecko
          ? 0.38
          : isSlowReptile
            ? 0.26
            : 0.34;
  const tailWag = Math.sin(timeSec * tailFreq + phaseOffset * 1.6) * tailAmp;

  // Curled-up sleeping posture (Amethyst Pangolin tucks snugly into an armored crystal pinecone!)
  const bodyCurlPitch =
    behavior === 'sleeping_curled' ? (isPangolin ? 0.48 : 0.24) : 0;
  const bodyCurlDropY =
    behavior === 'sleeping_curled' ? (isPangolin ? -0.13 : -0.07) : 0;

  // Cautious side-to-side peeking behind foliage
  const peekLeanX =
    behavior === 'peeking_shy'
      ? Math.sin(timeSec * 1.35 + phaseOffset) * 0.24
      : 0;

  // Energetic bounce / scramble reaction when uncovered or startled playfully
  const reactNorm = clamp(reactTimer / 1.15, 0, 1);
  const scrambleHopY =
    behavior === 'scramble_react'
      ? Math.abs(Math.sin(reactNorm * Math.PI * 2.5)) * 0.34 * reactNorm
      : 0;
  const scrambleRollZ =
    behavior === 'scramble_react'
      ? Math.sin(reactNorm * Math.PI * 5.0) * 0.18 * reactNorm
      : 0;

  return {
    breathScaleY,
    breathScaleXZ,
    headTiltZ,
    earTwitchL,
    earTwitchR,
    tailWag,
    bodyCurlPitch,
    bodyCurlDropY,
    peekLeanX,
    scrambleHopY,
    scrambleRollZ,
  };
}

/**
 * Selects the signature GPU particle profile for each QQ species so all 12 QQs
 * share ONE single pooled `THREE.Points` draw call while showing species-distinct magic.
 */
export function selectQQParticleProfile(
  archetype: QQArchetype,
  rarity: Rarity,
  divineFinish?: DivineFinish,
): QQParticleProfile {
  if (archetype === 'qq_cat') {
    return {
      shape: 0, // shimmering 4-point stardust star
      primaryHex: 0xe9d5ff,
      accentHex: 0xfef08a,
      emitIntervalSec: 0.26,
      riseSpeed: 0.42,
      driftSpeed: 0.28,
      maxAgeSec: 1.25,
      baseSize: 0.3,
      trailBoost: 1.8,
    };
  }
  if (archetype === 'qq_crocodile') {
    return {
      shape: 1, // glowing green forest spores
      primaryHex: 0x4ade80,
      accentHex: 0xbef264,
      emitIntervalSec: 0.42,
      riseSpeed: 0.34,
      driftSpeed: 0.32,
      maxAgeSec: 1.65,
      baseSize: 0.26,
      trailBoost: 1.25,
    };
  }
  if (archetype === 'qq_puffer') {
    return {
      shape: 2, // rising glossy aquatic bubbles
      primaryHex: 0xbae6fd,
      accentHex: 0xf0f9ff,
      emitIntervalSec: 0.24,
      riseSpeed: 0.72,
      driftSpeed: 0.22,
      maxAgeSec: 1.5,
      baseSize: 0.32,
      trailBoost: 1.2,
    };
  }
  if (archetype === 'qq_axolotl') {
    return {
      shape: 2, // shimmering rose-and-aqua watery bubbles
      primaryHex: 0xf9a8d4,
      accentHex: 0x7dd3fc,
      emitIntervalSec: 0.25,
      riseSpeed: 0.64,
      driftSpeed: 0.28,
      maxAgeSec: 1.45,
      baseSize: 0.31,
      trailBoost: 1.55,
    };
  }
  if (archetype === 'qq_octopus') {
    return {
      shape: 2, // iridescent turquoise-violet tidepool bubbles
      primaryHex: 0x5eead4,
      accentHex: 0xe879f9,
      emitIntervalSec: 0.24,
      riseSpeed: 0.62,
      driftSpeed: 0.3,
      maxAgeSec: 1.5,
      baseSize: 0.32,
      trailBoost: 1.6,
    };
  }
  if (archetype === 'qq_polar_bear') {
    // Arctic Polar Bear — crisp drifting glacial snowflakes & aurora frost-stars!
    return {
      shape: 0,
      primaryHex: 0xe0f2fe,
      accentHex: 0x7dd3fc,
      emitIntervalSec: 0.3,
      riseSpeed: 0.28,
      driftSpeed: 0.34,
      maxAgeSec: 1.55,
      baseSize: 0.28,
      trailBoost: 1.45,
    };
  }
  if (archetype === 'qq_snake') {
    // Sunspire Desert Snake — shimmering golden sun-sparks & turquoise oasis motes!
    return {
      shape: 0,
      primaryHex: 0xfde047,
      accentHex: 0x2dd4bf,
      emitIntervalSec: 0.26,
      riseSpeed: 0.38,
      driftSpeed: 0.3,
      maxAgeSec: 1.45,
      baseSize: 0.28,
      trailBoost: 1.55,
    };
  }
  if (archetype === 'qq_crystal_bat') {
    // Prism Grotto Crystal Bat — twinkling violet echo-stars & amethyst dust
    return {
      shape: 0,
      primaryHex: 0xc084fc,
      accentHex: 0x67e8f9,
      emitIntervalSec: 0.22,
      riseSpeed: 0.45,
      driftSpeed: 0.38,
      maxAgeSec: 1.4,
      baseSize: 0.27,
      trailBoost: 1.7,
    };
  }
  if (archetype === 'qq_glow_gecko') {
    // Prism Grotto Glow Gecko — luminous neon-mint & aqua bioluminescent firefly motes
    return {
      shape: 1,
      primaryHex: 0x34d399,
      accentHex: 0x67e8f9,
      emitIntervalSec: 0.24,
      riseSpeed: 0.34,
      driftSpeed: 0.32,
      maxAgeSec: 1.5,
      baseSize: 0.26,
      trailBoost: 1.5,
    };
  }
  if (archetype === 'qq_amethyst_pangolin') {
    // Legendary Amethyst Pangolin — radiant rose-quartz & violet crystalline prism sparks
    return {
      shape: 0,
      primaryHex: 0xe879f9,
      accentHex: 0xfde047,
      emitIntervalSec: 0.19,
      riseSpeed: 0.42,
      driftSpeed: 0.3,
      maxAgeSec: 1.55,
      baseSize: 0.31,
      trailBoost: 1.8,
    };
  }
  if (archetype === 'qq_koala') {
    return {
      shape: 1, // soft eucalyptus sage & warm golden woodland pollen
      primaryHex: 0x86efac,
      accentHex: 0xfef08a,
      emitIntervalSec: 0.38,
      riseSpeed: 0.32,
      driftSpeed: 0.26,
      maxAgeSec: 1.55,
      baseSize: 0.27,
      trailBoost: 1.35,
    };
  }
  if (archetype === 'qq_red_panda') {
    return {
      shape: 1, // warm golden-amber & leafy woodland spores
      primaryHex: 0xfb923c,
      accentHex: 0x86efac,
      emitIntervalSec: 0.34,
      riseSpeed: 0.4,
      driftSpeed: 0.32,
      maxAgeSec: 1.4,
      baseSize: 0.27,
      trailBoost: 1.6,
    };
  }
  if (archetype === 'hero_otter') {
    return {
      shape: 3, // swirling wet-droplet sparkles
      primaryHex: 0x38bdf8,
      accentHex: 0x99f6e4,
      emitIntervalSec: 0.3,
      riseSpeed: 0.38,
      driftSpeed: 0.42,
      maxAgeSec: 1.1,
      baseSize: 0.28,
      trailBoost: 1.9,
    };
  }
  if (archetype === 'moss_turtle') {
    return {
      shape: 1, // forest spores
      primaryHex: 0x86efac,
      accentHex: 0xfde047,
      emitIntervalSec: 0.52,
      riseSpeed: 0.28,
      driftSpeed: 0.24,
      maxAgeSec: 1.7,
      baseSize: 0.25,
      trailBoost: 1.1,
    };
  }
  if (archetype === 'divine_phoenix' || archetype === 'celestial_wyrm' || rarity === 'divine') {
    const primaryHex =
      divineFinish === 'silver'
        ? 0xe0f2fe
        : divineFinish === 'bronze'
          ? 0xfdba74
          : divineFinish === 'fire'
            ? 0xfb923c
            : divineFinish === 'rainbow'
              ? 0xf472b6
              : 0xfef08a;
    const accentHex =
      divineFinish === 'silver'
        ? 0x7dd3fc
        : divineFinish === 'rainbow'
          ? 0x38bdf8
          : 0xfde047;
    return {
      shape: 0, // celestial stardust stars
      primaryHex,
      accentHex,
      emitIntervalSec: 0.2,
      riseSpeed: 0.56,
      driftSpeed: 0.38,
      maxAgeSec: 1.35,
      baseSize: 0.34,
      trailBoost: 1.6,
    };
  }
  if (archetype === 'star_fawn') {
    // Legendary Solar-Ember Stag — rising golden-orange fire sparks & incandescent starlight embers!
    return {
      shape: 0, // glowing solar spark / starlight embers
      primaryHex: 0xff8c1a,
      accentHex: 0xfef08a,
      emitIntervalSec: 0.22,
      riseSpeed: 0.62,
      driftSpeed: 0.34,
      maxAgeSec: 1.25,
      baseSize: 0.31,
      trailBoost: 1.65,
    };
  }
  if (archetype === 'crystal_owl') {
    return {
      shape: 0, // crisp crystal/starlight motes
      primaryHex: 0x7dd3fc,
      accentHex: 0xe0e7ff,
      emitIntervalSec: 0.34,
      riseSpeed: 0.44,
      driftSpeed: 0.26,
      maxAgeSec: 1.35,
      baseSize: 0.27,
      trailBoost: 1.4,
    };
  }
  // fox_sprig & cloud_puff — gentle glowing woodland pollen motes
  return {
    shape: 1,
    primaryHex: archetype === 'fox_sprig' ? 0xfdba74 : 0xfef9c3,
    accentHex: 0xa7f3d0,
    emitIntervalSec: 0.46,
    riseSpeed: 0.36,
    driftSpeed: 0.28,
    maxAgeSec: 1.45,
    baseSize: 0.25,
    trailBoost: 1.3,
  };
}

export interface SwirlDropletSpec {
  offsetX: number;
  offsetY: number;
  offsetZ: number;
  vx: number;
  vy: number;
  vz: number;
}

/**
 * Generates swirling wet-droplet ripple trajectories around Hero Otter (Rippletide)
 * when preparing or unleashing Tidebreaker Stun.
 */
export function computeOtterStunDroplet(index: number, total: number, ringRadius = 0.52): SwirlDropletSpec {
  const safeTotal = Math.max(1, total);
  const angle = (index / safeTotal) * Math.PI * 2;
  const layer = index % 2;
  const r = ringRadius * (layer === 0 ? 0.85 : 1.15);
  const cosA = Math.cos(angle);
  const sinA = Math.sin(angle);
  // Combine outward radial ripple with tangential swirl velocity
  const radialSpeed = layer === 0 ? 1.85 : 2.45;
  const swirlSpeed = 2.1;
  return {
    offsetX: cosA * r,
    offsetY: 0.26 + layer * 0.22,
    offsetZ: sinA * r,
    vx: cosA * radialSpeed - sinA * swirlSpeed,
    vy: 1.15 + layer * 0.55,
    vz: sinA * radialSpeed + cosA * swirlSpeed,
  };
}

export interface FlamePlumeMotion {
  rotX: number;
  rotY: number;
  rotZ: number;
  scaleX: number;
  scaleY: number;
  scaleZ: number;
}

/**
 * Evaluates smooth, organic flickering flame tongue motion for Star Fawn's Legendary Tail of Fire.
 * Pure & allocation-light so every plume waves with independent phase, lift, and excitement scaling.
 */
export function evaluateFlameTailFlicker(
  timeSec: number,
  plumeIndex: number,
  phaseOffset: number,
  excited = 1.0,
): FlamePlumeMotion {
  const f1 = 5.4 + plumeIndex * 0.85;
  const f2 = 9.2 + plumeIndex * 1.15;
  const p = phaseOffset * 1.7 + plumeIndex * 1.38;
  const waveA = Math.sin(timeSec * f1 + p);
  const waveB = Math.cos(timeSec * f2 + p * 0.73);
  const amp = Math.max(0.45, Math.min(2.0, excited));

  return {
    rotX: (waveA * 0.085 + waveB * 0.045) * amp,
    rotY: (Math.cos(timeSec * (f1 * 0.82) + p) * 0.14 + waveB * 0.05) * amp,
    rotZ: (waveB * 0.12 - waveA * 0.06) * amp,
    scaleX: 1 + waveB * 0.075 * amp,
    scaleY: 1 + (0.08 * (amp - 0.7) + waveA * 0.11 + waveB * 0.05) * amp,
    scaleZ: 1 + (waveA * 0.085 - waveB * 0.04) * amp,
  };
}

export interface FlameEmberPose {
  x: number;
  y: number;
  z: number;
  scale: number;
}

/**
 * Evaluates the cyclic rising & curling spark pose for a floating tail-fire ember droplet.
 */
export function evaluateFlameEmberCycle(
  timeSec: number,
  phase: number,
  speed: number,
  spreadX: number,
  baseZ: number,
  riseH: number,
  excited = 1.0,
): FlameEmberPose {
  const amp = Math.max(0.5, Math.min(1.85, excited));
  const raw = timeSec * speed * (0.85 + amp * 0.25) + phase;
  const t = raw - Math.floor(raw); // smooth [0, 1) cycle
  const bell = Math.sin(t * Math.PI);
  const swirl = Math.sin(t * Math.PI * 2.5 + phase * 6.28);

  return {
    x: spreadX * (0.4 + t * 0.9) + swirl * 0.055,
    y: 0.1 + t * riseH * (0.9 + amp * 0.15),
    z: baseZ + t * (0.28 + amp * 0.08),
    scale: bell * (0.85 + amp * 0.22),
  };
}
