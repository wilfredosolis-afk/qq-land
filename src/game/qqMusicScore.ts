import type { ThiefStatus, TimeOfDay } from './types';

export type QQMusicMood = 'meadow' | 'dusk' | 'bandit' | 'party';

/**
 * End-game Grand Sanctuary Celebration track & required CC BY 4.0 attribution:
 * Teaser Background Music by Migfus20 -- https://freesound.org/s/560738/ -- License: Attribution 4.0
 */
export const PARTY_MUSIC_TRACK_PATH = 'audio/party-celebration-migfus20.mp3';

export const PARTY_MUSIC_ATTRIBUTION = {
  title: 'Teaser Background Music',
  author: 'Migfus20',
  url: 'https://freesound.org/s/560738/',
  license: 'Attribution 4.0',
  licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
  fullCredit:
    'Teaser Background Music by Migfus20 -- https://freesound.org/s/560738/ -- License: Attribution 4.0',
} as const;

/**
 * Spatial Crystal Creek & Rainbow Waterfall Cove ambient water sound & required CC BY 4.0 attribution:
 * Stream, Water, C.wav by InspectorJ -- https://freesound.org/s/339324/ -- License: Attribution 4.0
 * (Normalized, mono-mixed for 3D HRTF spatialization, and seamlessly looped for game ambience.)
 */
export const WATER_AMBIENCE_TRACK_PATH = 'audio/stream-water-inspectorj.wav';

export const WATER_AMBIENCE_ATTRIBUTION = {
  title: 'Stream, Water, C.wav',
  author: 'InspectorJ',
  url: 'https://freesound.org/s/339324/',
  license: 'Attribution 4.0',
  licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
  changesNote: 'Trimmed, normalized & seamlessly looped for game ambience',
  fullCredit:
    'Stream, Water, C.wav by InspectorJ -- https://freesound.org/s/339324/ -- License: Attribution 4.0',
} as const;

/**
 * Main Menu / Title Screen background music:
 * calm_happy_rpgTownBackground.mp3 by SciCodeDev -- https://freesound.org/s/442911/ -- License: CC0 1.0
 */
export const MENU_MUSIC_TRACK_PATH = 'audio/title-menu-scicodedev.mp3';

export const MENU_MUSIC_ATTRIBUTION = {
  title: 'Calm Happy RPG Town Background',
  author: 'SciCodeDev',
  url: 'https://freesound.org/s/442911/',
  license: 'CC0 1.0',
  licenseUrl: 'https://creativecommons.org/publicdomain/zero/1.0/',
  fullCredit:
    'Calm Happy RPG Town Background by SciCodeDev -- https://freesound.org/s/442911/ -- License: CC0 1.0',
} as const;

/**
 * Frostglen Snowfields winter wind biome ambience:
 * Winter Wind Mash-Up fast 2 by a23spyro -- https://freesound.org/s/329037/ -- License: Creative Commons 0
 * (Trimmed to a smooth 12s section, equal-power crossfaded, and normalized for seamless looping in Frostglen Snowfields.)
 */
export const WINTER_WIND_TRACK_PATH = 'audio/winter-winds-a23spyro.wav';

export const WINTER_WIND_ATTRIBUTION = {
  title: 'Winter Wind Mash-Up fast 2',
  author: 'a23spyro',
  url: 'https://freesound.org/s/329037/',
  license: 'Creative Commons 0',
  licenseUrl: 'https://creativecommons.org/publicdomain/zero/1.0/',
  changesNote: 'Trimmed to 12s, equal-power crossfaded & normalized for seamless Frostglen loop',
  fullCredit:
    'Winter Wind Mash-Up fast 2 by a23spyro -- https://freesound.org/s/329037/ -- License: Creative Commons 0',
} as const;

/**
 * Bandit QQ ("Umbra Snatch") proximity-reactive chase loop:
 * Horror Chase Music loop by PearceWilsonKing -- https://freesound.org/s/422274/ -- License: Creative Commons 0
 */
export const BANDIT_CHASE_TRACK_PATH = 'audio/bandit-chase-pearcewilsonking.mp3';

export const BANDIT_CHASE_ATTRIBUTION = {
  title: 'Horror Chase Music loop',
  author: 'PearceWilsonKing',
  url: 'https://freesound.org/s/422274/',
  license: 'Creative Commons 0',
  licenseUrl: 'https://creativecommons.org/publicdomain/zero/1.0/',
  fullCredit:
    'Horror Chase Music loop by PearceWilsonKing -- https://freesound.org/s/422274/ -- License: Creative Commons 0',
} as const;

/**
 * Water entry splash SFX (Crystal Creek, Rainbow Waterfall Cove, & Sunspire Desert Oasis):
 * Waboba Moon Ball Water Splash 4 by qubodup -- https://freesound.org/s/867459/ -- License: Creative Commons 0
 * (Decoded from 96kHz FLAC to 44.1kHz 16-bit PCM WAV for universal Web Audio & iPad Safari support.)
 */
export const WATER_SPLASH_TRACK_PATH = 'audio/water-splash-qubodup.wav';

export const WATER_SPLASH_ATTRIBUTION = {
  title: 'Waboba Moon Ball Water Splash 4',
  author: 'qubodup',
  url: 'https://freesound.org/s/867459/',
  license: 'Creative Commons 0',
  licenseUrl: 'https://creativecommons.org/publicdomain/zero/1.0/',
  fullCredit:
    'Waboba Moon Ball Water Splash 4 by qubodup -- https://freesound.org/s/867459/ -- License: Creative Commons 0',
} as const;

/**
 * Computes normalized chase intensity (0.08 far away -> 1.00 right behind player)
 * so the Bandit's bass-line theme swells unmistakably louder and brighter the closer Umbra Snatch gets!
 */
export function computeBanditChaseIntensity(distanceMeters: number): number {
  if (Number.isNaN(distanceMeters) || distanceMeters <= 5) return 1.0;
  if (!Number.isFinite(distanceMeters) || distanceMeters >= 60) return 0.08;
  const t = (distanceMeters - 5) / (60 - 5); // 0 at 5m -> 1 at 60m
  const smooth = t * t * (3 - 2 * t);
  const closeness = Math.pow(1 - smooth, 1.35);
  return 0.08 + 0.92 * closeness;
}

export interface MusicStepFrame {
  /** Duration of one 8th-note step in seconds. */
  stepSec: number;
  /** Lead melody MIDI note (null = rest / breathing phrase). */
  melodyMidi: number | null;
  melodyVel: number;
  melodyBeats: number;
  /** Sparkling kalimba / harp counter-arpeggio MIDI note. */
  arpMidi: number | null;
  arpVel: number;
  /** Warm root/fifth acoustic bass MIDI note. */
  bassMidi: number | null;
  bassVel: number;
  /** Lush sustained pad chord MIDI notes (triggered at bar starts). */
  padMidis: readonly number[] | null;
  /** Soft rhythmic pulse accent (0 = none, 1 = soft shaker/woodblock, 2 = accented pulse). */
  percAccent: 0 | 1 | 2;
}

/**
 * Converts a MIDI note number (e.g. 60 = C4) into frequency in Hz.
 */
export function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

/**
 * Selects the adaptive QQ Land soundtrack mood based on Grand Party celebration,
 * live Bandit QQ danger, and time-of-day.
 */
export function selectMusicMood(
  timeOfDay: TimeOfDay,
  thiefState?: ThiefStatus['state'] | null,
  partyActive = false,
): QQMusicMood {
  if (partyActive) {
    return 'party';
  }
  if (
    thiefState === 'stalking' ||
    thiefState === 'fleeing' ||
    thiefState === 'hunting_divine' ||
    thiefState === 'raiding_sanctuary' ||
    thiefState === 'retrieving_drop'
  ) {
    return 'bandit';
  }
  if (timeOfDay === 'starlit_dusk') {
    return 'dusk';
  }
  return 'meadow';
}

// --- 1. MEADOW THEME: Warm G-Major Pastoral QQ Theme (8 bars × 8 eighth-notes = 64 steps, ~106 BPM) ---
// Progression: Gmaj7 | Em9 | Cmaj7 | D6 | Bm7 | Em7 | Am9 | D9sus4
const MEADOW_CHORDS: readonly (readonly number[])[] = [
  [55, 59, 62, 66], // Gmaj7
  [52, 55, 59, 62], // Em7
  [48, 52, 55, 59], // Cmaj7
  [50, 54, 57, 64], // Dadd9
  [47, 50, 54, 57], // Bm7
  [52, 55, 59, 64], // Em
  [45, 48, 52, 55], // Am7
  [50, 55, 57, 62], // D7sus4
];

// Singable, whimsical QQ melody (64 eighth-note steps, G4=67..E6=88)
const MEADOW_MELODY: readonly (number | null)[] = [
  // Bar 1 (Gmaj7)
  74, null, 76, 79, 83, null, 81, 79,
  // Bar 2 (Em7)
  76, null, 74, null, 71, null, null, null,
  // Bar 3 (Cmaj7)
  72, null, 74, 76, 79, null, 81, 79,
  // Bar 4 (Dadd9)
  78, null, 76, 74, 74, null, null, null,
  // Bar 5 (Bm7)
  79, null, 81, 83, 86, null, 83, 81,
  // Bar 6 (Em)
  79, null, 76, null, 74, null, 76, 79,
  // Bar 7 (Am7)
  81, null, 79, 76, 74, null, 72, 74,
  // Bar 8 (D7sus4 -> gentle lift back to G)
  76, null, 74, null, 71, null, 69, null,
];

const MEADOW_ARP_PATTERN = [0, 1, 2, 3, 2, 1, 3, 2] as const;

// --- 2. DUSK THEME: Shimmering D-Major / B-Minor Starlit Lullaby (64 steps, ~84 BPM) ---
// Progression: Dmaj9 | Bm9 | Gmaj7 | A6 | F#m7 | Bm7 | Em9 | A9sus4
const DUSK_CHORDS: readonly (readonly number[])[] = [
  [50, 54, 57, 61], // Dmaj7
  [47, 50, 54, 57], // Bm7
  [43, 47, 50, 54], // Gmaj7
  [45, 49, 52, 57], // A
  [42, 45, 49, 52], // F#m7
  [47, 50, 54, 59], // Bm
  [40, 43, 47, 50], // Em7
  [45, 50, 52, 57], // Asus4
];

const DUSK_MELODY: readonly (number | null)[] = [
  // Bar 1 (Dmaj7)
  78, null, null, 81, 85, null, 81, null,
  // Bar 2 (Bm7)
  74, null, 76, 78, 74, null, null, null,
  // Bar 3 (Gmaj7)
  79, null, 78, 74, 71, null, 74, null,
  // Bar 4 (A)
  73, null, null, 76, 73, null, null, null,
  // Bar 5 (F#m7)
  81, null, 78, null, 76, null, 73, null,
  // Bar 6 (Bm)
  74, null, 78, 81, 83, null, 81, null,
  // Bar 7 (Em7)
  79, null, 76, null, 74, null, 71, null,
  // Bar 8 (Asus4)
  73, null, 76, null, 74, null, null, null,
];

const DUSK_ARP_PATTERN = [0, 2, 3, 1, 2, 3, 1, 2] as const;

// --- 3. BANDIT THEME: Playful Sneaky E-Minor Pizzicato Chase (64 steps, ~128 BPM) ---
// Progression: Em | Em | Cmaj7 | B7 | Em | Am | F#dim7 | B7
const BANDIT_CHORDS: readonly (readonly number[])[] = [
  [40, 47, 52, 55], // Em
  [40, 47, 52, 55], // Em
  [48, 52, 55, 59], // Cmaj7
  [47, 51, 54, 57], // B7
  [40, 47, 52, 55], // Em
  [45, 48, 52, 57], // Am
  [42, 45, 48, 54], // F#m7b5
  [47, 51, 54, 59], // B7
];

const BANDIT_MELODY: readonly (number | null)[] = [
  // Bar 1 (Em)
  76, null, 79, 78, 76, null, 71, null,
  // Bar 2 (Em)
  72, 71, 67, null, 71, null, null, null,
  // Bar 3 (Cmaj7)
  72, null, 76, 79, 76, null, 72, null,
  // Bar 4 (B7)
  75, null, 71, null, 75, 78, 75, null,
  // Bar 5 (Em)
  76, null, 79, 83, 81, null, 79, 76,
  // Bar 6 (Am)
  81, null, 76, null, 72, null, 76, null,
  // Bar 7 (F#m7b5)
  78, null, 76, 74, 72, null, 71, 69,
  // Bar 8 (B7)
  71, null, 75, null, 78, null, 75, null,
];

const BANDIT_ARP_PATTERN = [0, 2, 1, 3, 0, 2, 3, 1] as const;

// --- 4. GRAND SANCTUARY PARTY THEME: Upbeat 134 BPM Festival Brass/Marimba Celebration (64 steps) ---
// Progression: Cmaj7 | G6 | Am7 | Fmaj7 | Cmaj7 | Em7 | Dm9 | G13 (exuberant dance-floor fanfare!)
const PARTY_CHORDS: readonly (readonly number[])[] = [
  [48, 52, 55, 60], // C
  [43, 47, 50, 55], // G
  [45, 48, 52, 57], // Am
  [41, 45, 48, 53], // F
  [48, 52, 55, 60], // C
  [40, 47, 52, 55], // Em
  [50, 53, 57, 60], // Dm7
  [43, 47, 50, 57], // G6/9
];

const PARTY_MELODY: readonly (number | null)[] = [
  // Bar 1 (C) — jubilant ascending fanfare hook
  72, 76, 79, null, 84, null, 83, 79,
  // Bar 2 (G) — bouncy dance groove
  81, 79, 76, 74, 79, null, 76, null,
  // Bar 3 (Am) — playful leaping chorus
  81, null, 84, 83, 81, 79, 76, null,
  // Bar 4 (F) — joyous bright lift
  77, 81, 84, null, 86, null, 84, 81,
  // Bar 5 (C) — triumphant soaring climax
  88, null, 84, 86, 88, 84, 79, null,
  // Bar 6 (Em) — celebratory syncopated riff
  83, 84, 83, 79, 76, null, 79, 83,
  // Bar 7 (Dm7) — energetic run-up
  81, null, 84, 81, 77, 81, 84, 86,
  // Bar 8 (G6/9) — festive turnaround back to C!
  83, 79, 83, 86, 88, null, 86, 83,
];

const PARTY_ARP_PATTERN = [0, 2, 3, 1, 2, 3, 2, 1] as const;

export const MUSIC_CYCLE_STEPS = 64;

/**
 * Returns the exact musical events for a given mood and eighth-note step index.
 * Loops seamlessly every 64 steps (8 bars).
 */
export function getMusicStepEvents(mood: QQMusicMood, rawStep: number): MusicStepFrame {
  const step = ((Math.floor(rawStep) % MUSIC_CYCLE_STEPS) + MUSIC_CYCLE_STEPS) % MUSIC_CYCLE_STEPS;
  const barIdx = Math.floor(step / 8);
  const subStep = step % 8;

  if (mood === 'party') {
    const chord = PARTY_CHORDS[barIdx];
    const mel = PARTY_MELODY[step];
    const arpIdx = PARTY_ARP_PATTERN[subStep];
    return {
      stepSec: 60 / 134 / 2, // ~0.224s per 8th note (energetic 134 BPM!)
      melodyMidi: mel,
      melodyVel: mel !== null ? (subStep === 0 || subStep === 4 ? 0.96 : 0.82) : 0,
      melodyBeats: mel !== null && PARTY_MELODY[(step + 1) % MUSIC_CYCLE_STEPS] === null ? 1.55 : 0.86,
      arpMidi: chord[arpIdx] + 12,
      arpVel: subStep % 2 === 0 ? 0.42 : 0.3,
      bassMidi:
        subStep === 0
          ? chord[0] - 12
          : subStep === 2
            ? chord[0]
            : subStep === 4
              ? chord[2] - 12
              : subStep === 6
                ? chord[1] - 12
                : null,
      bassVel: subStep === 0 || subStep === 4 ? 0.78 : 0.56,
      padMidis: subStep === 0 ? chord : null,
      // Driving 4-on-the-floor kick/clap accents + sparkling off-beat shakers
      percAccent: subStep === 0 || subStep === 2 || subStep === 4 || subStep === 6 ? 2 : 1,
    };
  }

  if (mood === 'dusk') {
    const chord = DUSK_CHORDS[barIdx];
    const mel = DUSK_MELODY[step];
    const arpIdx = DUSK_ARP_PATTERN[subStep];
    return {
      stepSec: 60 / 84 / 2, // ~0.357s per 8th note
      melodyMidi: mel,
      melodyVel: mel !== null ? (subStep === 0 ? 0.85 : 0.68) : 0,
      melodyBeats: mel !== null && DUSK_MELODY[(step + 1) % MUSIC_CYCLE_STEPS] === null ? 2.4 : 1.15,
      arpMidi: subStep % 2 === 0 || subStep === 5 ? chord[arpIdx] + 12 : null,
      arpVel: subStep === 0 ? 0.34 : 0.24,
      bassMidi: subStep === 0 ? chord[0] - 12 : subStep === 4 ? chord[2] - 12 : null,
      bassVel: subStep === 0 ? 0.52 : 0.32,
      padMidis: subStep === 0 ? chord : null,
      percAccent: 0,
    };
  }

  if (mood === 'bandit') {
    const chord = BANDIT_CHORDS[barIdx];
    const mel = BANDIT_MELODY[step];
    const arpIdx = BANDIT_ARP_PATTERN[subStep];
    return {
      stepSec: 60 / 128 / 2, // ~0.234s per 8th note
      melodyMidi: mel,
      melodyVel: mel !== null ? (subStep % 2 === 0 ? 0.82 : 0.65) : 0,
      melodyBeats: 0.72,
      arpMidi: subStep % 2 === 1 ? chord[arpIdx] + 12 : null,
      arpVel: 0.32,
      bassMidi: subStep === 0 ? chord[0] - 12 : subStep === 2 || subStep === 4 || subStep === 6 ? chord[subStep === 4 ? 1 : 0] - 12 : null,
      bassVel: subStep === 0 ? 0.72 : 0.48,
      padMidis: subStep === 0 ? chord : null,
      percAccent: subStep === 0 || subStep === 4 ? 2 : subStep % 2 === 1 ? 1 : 0,
    };
  }

  // Default: joyful pastoral 'meadow' QQ Land theme
  const chord = MEADOW_CHORDS[barIdx];
  const mel = MEADOW_MELODY[step];
  const arpIdx = MEADOW_ARP_PATTERN[subStep];
  return {
    stepSec: 60 / 106 / 2, // ~0.283s per 8th note
    melodyMidi: mel,
    melodyVel: mel !== null ? (subStep === 0 || subStep === 4 ? 0.88 : 0.72) : 0,
    melodyBeats: mel !== null && MEADOW_MELODY[(step + 1) % MUSIC_CYCLE_STEPS] === null ? 1.9 : 0.95,
    arpMidi: subStep === 1 || subStep === 3 || subStep === 5 || subStep === 7 ? chord[arpIdx] + 12 : null,
    arpVel: subStep === 1 || subStep === 5 ? 0.36 : 0.26,
    bassMidi: subStep === 0 ? chord[0] - 12 : subStep === 4 ? chord[2] - 12 : null,
    bassVel: subStep === 0 ? 0.58 : 0.4,
    padMidis: subStep === 0 ? chord : null,
    percAccent: subStep === 2 || subStep === 6 ? 1 : 0,
  };
}
