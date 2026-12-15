import type { QQCreature } from './types';

export const PARTY_BPM = 134;
/** All player & QQ dance animations run 10% slower for a smoother, joyful, readable groove. */
export const DANCE_SPEED_MULTIPLIER = 0.9;
/** Joyful 5-second mini-celebration whenever a QQ is banked at the Sanctuary Campfire. */
export const MINI_CELEBRATION_DURATION_SEC = 5.0;

/** Converts elapsed dance seconds into beat time scaled by the 0.90x dance tempo multiplier. */
export function getDanceBeat(elapsedSec: number): number {
  return elapsedSec * (PARTY_BPM / 60) * DANCE_SPEED_MULTIPLIER;
}

export type PartyDanceStyle =
  | 'backflip_spin'
  | 'puff_bounce'
  | 'tail_breakdance'
  | 'moonwalk_twirl'
  | 'celestial_spiral'
  | 'ribbon_twirl'
  | 'somersault_groove';

export interface QQDanceMoveInfo {
  style: PartyDanceStyle;
  label: string;
  beatSpeed: number;
}

export interface DancePose {
  offsetX: number;
  offsetY: number;
  offsetZ: number;
  rotX: number;
  rotY: number;
  rotZ: number;
  scaleX: number;
  scaleY: number;
  scaleZ: number;
  flapAmp: number;
}

export interface PartyDanceSpot {
  x: number;
  z: number;
  facingYaw: number;
  ring: 'inner' | 'outer';
}

/**
 * Assigns each QQ a signature special dance move based on species archetype and rarity.
 */
export function getQQDanceMove(qq: Pick<QQCreature, 'rarity' | 'dna'>): QQDanceMoveInfo {
  if (qq.rarity === 'divine') {
    return { style: 'celestial_spiral', label: 'Celestial Ribbon Spiral', beatSpeed: 1.0 };
  }
  switch (qq.dna.archetype) {
    case 'hero_otter':
    case 'fox_sprig':
      return { style: 'backflip_spin', label: 'Backflip Spin', beatSpeed: 1.0 };
    case 'qq_puffer':
    case 'cloud_puff':
      return { style: 'puff_bounce', label: 'Disco Puff-Pop', beatSpeed: 1.0 };
    case 'qq_crocodile':
    case 'moss_turtle':
      return { style: 'tail_breakdance', label: 'Tail Breakdance', beatSpeed: 1.0 };
    case 'qq_cat':
    case 'star_fawn':
      return { style: 'moonwalk_twirl', label: 'Moonwalk Pirouette', beatSpeed: 1.0 };
    case 'qq_axolotl':
    case 'qq_octopus':
    case 'qq_snake':
      return {
        style: 'ribbon_twirl',
        label:
          qq.dna.archetype === 'qq_snake'
            ? 'Desert Coil Charm'
            : qq.dna.archetype === 'qq_octopus'
              ? 'Tentacle Wave Twirl'
              : 'Ribbon-Swim Twirl',
        beatSpeed: 1.0,
      };
    case 'qq_red_panda':
    case 'qq_koala':
    case 'qq_polar_bear':
    case 'qq_amethyst_pangolin':
      return {
        style: 'somersault_groove',
        label:
          qq.dna.archetype === 'qq_amethyst_pangolin'
            ? 'Amethyst Roll Spin'
            : qq.dna.archetype === 'qq_polar_bear'
            ? 'Arctic Paw Slide'
            : qq.dna.archetype === 'qq_koala'
              ? 'Eucalyptus Tumble Groove'
              : 'Somersault Shuffle',
        beatSpeed: 1.0,
      };
    case 'qq_glow_gecko':
      return { style: 'tail_breakdance', label: 'Neon Gecko Shimmy', beatSpeed: 1.0 };
    case 'qq_crystal_bat':
    case 'divine_phoenix':
    case 'celestial_wyrm':
    case 'crystal_owl':
      return {
        style: 'celestial_spiral',
        label: qq.dna.archetype === 'qq_crystal_bat' ? 'Echo Wing Waltz' : 'Celestial Ribbon Spiral',
        beatSpeed: 1.0,
      };
  }
}

/**
 * Computes a deterministic, beat-synced 3D dance pose for a given special dance style.
 * `beatTime` is measured in musical beats (e.g. elapsedSec * (PARTY_BPM / 60)).
 */
export function sampleDancePose(
  style: PartyDanceStyle,
  beatTime: number,
  phaseOffset = 0,
): DancePose {
  const b = beatTime + phaseOffset;
  const beatFrac = ((b % 1) + 1) % 1;
  const barPhase = ((b % 4) + 4) % 4; // 0..4 beats per bar
  const pi2 = Math.PI * 2;

  switch (style) {
    case 'backflip_spin': {
      // Energetic hop every beat; on beats 2..3 launches a full 360-degree mid-air somersault!
      const inFlip = barPhase >= 2.0 && barPhase < 3.0;
      const flipT = inFlip ? barPhase - 2.0 : 0;
      const flipArc = inFlip ? Math.sin(flipT * Math.PI) : 0;
      const regularHop = Math.abs(Math.sin(b * Math.PI)) * 0.42;
      const offsetY = inFlip ? 0.25 + flipArc * 1.45 : regularHop;
      const rotX = inFlip ? -flipT * pi2 : Math.sin(b * pi2) * 0.14;
      const rotY = Math.sin(b * Math.PI * 0.5) * 0.65 + (inFlip ? flipT * Math.PI : 0);
      const rotZ = Math.sin(b * Math.PI) * 0.16;
      const squash = inFlip ? 1.0 + flipArc * 0.12 : 1.0 - Math.pow(1 - beatFrac, 3) * 0.14;
      return {
        offsetX: Math.sin(b * Math.PI * 0.5) * 0.28,
        offsetY,
        offsetZ: Math.cos(b * Math.PI * 0.5) * 0.18,
        rotX,
        rotY,
        rotZ,
        scaleX: 1 / Math.sqrt(Math.max(0.75, squash)),
        scaleY: squash,
        scaleZ: 1 / Math.sqrt(Math.max(0.75, squash)),
        flapAmp: inFlip ? 2.2 : 1.35,
      };
    }

    case 'puff_bounce': {
      // Rhythmic disco puffing: inflates dramatically on every beat while bouncing & wiggling!
      const puffPulse = 0.5 + 0.5 * Math.sin(b * pi2 - Math.PI * 0.35);
      const bigInflate = barPhase >= 3.0 ? 1.0 : puffPulse;
      const scale = 0.92 + bigInflate * 0.48; // Swells up to 1.40x!
      const hop = Math.abs(Math.sin(b * Math.PI)) * 0.68;
      return {
        offsetX: Math.sin(b * Math.PI) * 0.22,
        offsetY: 0.12 + hop,
        offsetZ: 0,
        rotX: Math.sin(b * pi2) * 0.12,
        rotY: b * Math.PI * 0.75,
        rotZ: Math.sin(b * pi2) * 0.28,
        scaleX: scale,
        scaleY: scale * (0.94 + Math.sin(b * pi2) * 0.08),
        scaleZ: scale,
        flapAmp: 1.9,
      };
    }

    case 'tail_breakdance': {
      // Drops into a funky low groove, then whips into a rapid 720° floor breakdance spin on beats 2..4!
      const spinning = barPhase >= 2.0;
      const spinT = spinning ? (barPhase - 2.0) / 2.0 : 0;
      const grooveBounce = Math.abs(Math.sin(b * pi2)) * 0.22;
      const spinAngle = spinning ? spinT * pi2 * 2.0 : Math.sin(b * Math.PI) * 0.75;
      const tilt = spinning ? 0.32 * Math.sin(spinT * Math.PI) : Math.sin(b * pi2) * 0.24;
      return {
        offsetX: Math.sin(b * Math.PI) * (spinning ? 0.36 : 0.24),
        offsetY: spinning ? 0.14 + Math.sin(spinT * Math.PI) * 0.32 : grooveBounce,
        offsetZ: Math.cos(b * Math.PI) * (spinning ? 0.36 : 0.14),
        rotX: spinning ? -0.18 * Math.sin(spinT * Math.PI) : Math.sin(b * pi2) * 0.16,
        rotY: spinAngle,
        rotZ: tilt,
        scaleX: 1.06 + Math.sin(b * pi2) * 0.06,
        scaleY: 0.92 - Math.sin(b * pi2) * 0.06,
        scaleZ: 1.06 + Math.sin(b * pi2) * 0.06,
        flapAmp: 1.6,
      };
    }

    case 'moonwalk_twirl': {
      // Silky lateral moonwalk glide on beats 0..2, then graceful ballet pirouette spin on beats 2..4!
      const twirling = barPhase >= 2.0;
      const twirlT = twirling ? (barPhase - 2.0) / 2.0 : 0;
      const slideX = Math.sin(b * Math.PI * 0.5) * 0.78;
      const pawStepY = Math.abs(Math.sin(b * pi2)) * 0.26;
      return {
        offsetX: slideX,
        offsetY: twirling ? 0.24 + Math.sin(twirlT * Math.PI) * 0.55 : pawStepY,
        offsetZ: Math.cos(b * Math.PI * 0.5) * 0.22,
        rotX: Math.sin(b * pi2) * 0.1,
        rotY: twirling ? twirlT * pi2 : Math.sin(b * Math.PI) * 0.35,
        rotZ: Math.sin(b * Math.PI) * 0.22,
        scaleX: 0.96,
        scaleY: 1.05 + Math.abs(Math.sin(b * Math.PI)) * 0.08,
        scaleZ: 0.96,
        flapAmp: 1.5,
      };
    }

    case 'celestial_spiral': {
      // Soaring luminous figure-eight ribbon orbit above the Campfire dance floor with barrel-roll flourish!
      const t = b * Math.PI * 0.5;
      const rollActive = barPhase >= 3.0;
      const rollT = rollActive ? barPhase - 3.0 : 0;
      return {
        offsetX: Math.sin(t) * 1.15,
        offsetY: 1.65 + Math.sin(t * 2.0) * 0.48,
        offsetZ: Math.sin(t * 2.0) * 0.62,
        rotX: Math.cos(t * 2.0) * 0.22,
        rotY: Math.atan2(Math.cos(t) * 1.15, Math.cos(t * 2.0) * 1.24),
        rotZ: rollActive ? rollT * pi2 : -Math.cos(t) * 0.34,
        scaleX: 1.04 + Math.sin(b * pi2) * 0.06,
        scaleY: 1.04 + Math.sin(b * pi2) * 0.06,
        scaleZ: 1.04 + Math.sin(b * pi2) * 0.06,
        flapAmp: 2.3,
      };
    }

    case 'ribbon_twirl': {
      // Graceful watery ribbon-swim figure-S glide with shimmering helical gill twirl on beats 2..4!
      const twirl = barPhase >= 2.0;
      const twirlT = twirl ? (barPhase - 2.0) / 2.0 : 0;
      const wave = Math.sin(b * Math.PI);
      return {
        offsetX: Math.sin(b * Math.PI * 0.5) * 0.68,
        offsetY: 0.34 + Math.sin(b * pi2) * 0.22 + (twirl ? Math.sin(twirlT * Math.PI) * 0.45 : 0),
        offsetZ: Math.cos(b * Math.PI * 0.5) * 0.36,
        rotX: Math.sin(b * pi2) * 0.16,
        rotY: twirl ? twirlT * pi2 : Math.sin(b * Math.PI * 0.5) * 0.72,
        rotZ: wave * 0.24,
        scaleX: 0.96 + Math.abs(wave) * 0.08,
        scaleY: 1.04 - Math.abs(wave) * 0.05,
        scaleZ: 1.05 + Math.abs(wave) * 0.06,
        flapAmp: 1.75,
      };
    }

    case 'somersault_groove': {
      // Playful red-panda paw-bounce groove on beats 0..2, then joyful forward somersault tumble on beats 2..3.2!
      const tumbling = barPhase >= 2.0 && barPhase < 3.2;
      const tumbleT = tumbling ? (barPhase - 2.0) / 1.2 : 0;
      const tumbleArc = tumbling ? Math.sin(tumbleT * Math.PI) : 0;
      const pawHop = Math.abs(Math.sin(b * Math.PI)) * 0.38;
      return {
        offsetX: Math.sin(b * Math.PI * 0.5) * 0.34,
        offsetY: tumbling ? 0.22 + tumbleArc * 1.18 : pawHop,
        offsetZ: tumbling ? Math.sin(tumbleT * Math.PI) * 0.42 : Math.cos(b * Math.PI) * 0.14,
        rotX: tumbling ? tumbleT * pi2 : Math.sin(b * pi2) * 0.12,
        rotY: Math.sin(b * Math.PI * 0.5) * 0.55,
        rotZ: tumbling ? Math.sin(tumbleT * pi2) * 0.18 : Math.sin(b * Math.PI) * 0.22,
        scaleX: 1.04 - tumbleArc * 0.08,
        scaleY: 0.96 + tumbleArc * 0.14,
        scaleZ: 1.04 - tumbleArc * 0.08,
        flapAmp: tumbling ? 2.1 : 1.45,
      };
    }
  }
}

/**
 * Arranges dancing QQs in two festive concentric dance rings around the Sanctuary Campfire,
 * keeping a welcoming southern viewing gap (angle ~ +PI/2) so the player can step right in.
 */
export function computePartyDanceSpots(
  count: number,
  innerRadius = 3.85,
  outerRadius = 6.15,
): PartyDanceSpot[] {
  if (count <= 0) return [];
  const innerCount = Math.min(count, Math.max(4, Math.ceil(count * 0.45)));
  const outerCount = Math.max(0, count - innerCount);
  const spots: PartyDanceSpot[] = [];

  // Arc sweeps around north/west/east from south-east to south-west, leaving a friendly front opening
  const arcStart = Math.PI * 0.66;
  const arcEnd = Math.PI * 2.34;
  const arcSpan = arcEnd - arcStart;

  for (let i = 0; i < innerCount; i++) {
    const t = innerCount === 1 ? 0.5 : i / (innerCount - 1);
    const angle = arcStart + t * arcSpan;
    const x = Math.cos(angle) * innerRadius;
    const z = Math.sin(angle) * innerRadius;
    spots.push({
      x,
      z,
      facingYaw: Math.atan2(-x, -z),
      ring: 'inner',
    });
  }

  for (let i = 0; i < outerCount; i++) {
    const t = outerCount === 1 ? 0.5 : (i + 0.5) / outerCount;
    const angle = arcStart - 0.14 + t * (arcSpan + 0.28);
    const x = Math.cos(angle) * outerRadius;
    const z = Math.sin(angle) * outerRadius;
    spots.push({
      x,
      z,
      facingYaw: Math.atan2(-x, -z),
      ring: 'outer',
    });
  }

  return spots;
}
