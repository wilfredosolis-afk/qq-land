import type { HazardKind, Rarity, TimeOfDay } from '../game/types';
import {
  BANDIT_CHASE_TRACK_PATH,
  MENU_MUSIC_TRACK_PATH,
  PARTY_MUSIC_TRACK_PATH,
  WATER_AMBIENCE_TRACK_PATH,
  WATER_SPLASH_TRACK_PATH,
  WINTER_WIND_TRACK_PATH,
  computeBanditChaseIntensity,
  getMusicStepEvents,
  midiToFreq,
  type QQMusicMood,
} from '../game/qqMusicScore';
import {
  WATERFALL_AUDIO_COORDS,
  frostglenSnowWeightAt,
  sampleWaterAudioProximity,
} from '../game/terrain';

function resolvePublicAudioUrl(trackPath: string): string {
  const base =
    (import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/';
  return `${base.endsWith('/') ? base : `${base}/`}${trackPath}`;
}

/**
 * 3D Spatial Audio Engine using Web Audio API (HRTF PannerNodes + procedural synthesis).
 * Features adaptive procedural QQ Land soundtrack (Golden Meadow harp/kalimba, Starlit Dusk celesta,
 * sneaky Bandit pizzicato chase), real MP3 end-game celebration music
 * ("Teaser Background Music" by Migfus20, https://freesound.org/s/560738/, CC BY 4.0)
 * with graceful procedural fallback, layered woodland breeze, spatialized Campfire crackling,
 * spatialized Crystal Creek water, eerie Bandit Jail wind drone, songbirds/owls, and SFX.
 */
export class SpatialAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicFilter: BiquadFilterNode | null = null;
  private musicGain: GainNode | null = null;
  private partyTrackGain: GainNode | null = null;
  private partyTrackSource: AudioBufferSourceNode | null = null;
  private partyTrackBuffer: AudioBuffer | null = null;
  private partyTrackStatus: 'idle' | 'loading' | 'ready' | 'failed' = 'idle';
  private partyTrackStartedAt = 0;
  private partyTrackOffsetSec = 0;
  private lastPartyTrackGainTarget = -1;

  // Main menu / title screen background MP3 track ("Calm Happy RPG Town Background" by SciCodeDev, CC0)
  private menuTrackGain: GainNode | null = null;
  private menuTrackSource: AudioBufferSourceNode | null = null;
  private menuTrackBuffer: AudioBuffer | null = null;
  private menuTrackStatus: 'idle' | 'loading' | 'ready' | 'failed' = 'idle';
  private menuTrackStartedAt = 0;
  private menuTrackOffsetSec = 0;
  private lastMenuTrackGainTarget = -1;
  private lastIsTitle = false;

  // Bandit QQ proximity-scaled chase loop ("Horror Chase Music loop" by PearceWilsonKing, CC0)
  private banditTrackFilter: BiquadFilterNode | null = null;
  private banditTrackGain: GainNode | null = null;
  private banditTrackSource: AudioBufferSourceNode | null = null;
  private banditTrackBuffer: AudioBuffer | null = null;
  private banditTrackStatus: 'idle' | 'loading' | 'ready' | 'failed' = 'idle';
  private banditTrackStartedAt = 0;
  private banditTrackOffsetSec = 0;
  private banditDistanceMeters = 24;
  private lastBanditTrackGainTarget = -1;
  private lastBanditFilterTarget = -1;

  private audioSessionId = 0;

  // Adaptive procedural QQ music sequencer state
  private musicEnabled = true;
  private musicMood: QQMusicMood = 'meadow';
  private musicStep = 0;
  private nextMusicTime = 0;
  private musicDuckUntil = 0;
  private musicActive = false;

  // Continuous ambient & spatialized audio layers
  private windSource: AudioBufferSourceNode | null = null;
  private windGain: GainNode | null = null;
  private windLfo: OscillatorNode | null = null;

  private fireSource: AudioBufferSourceNode | null = null;
  private fireGain: GainNode | null = null;
  private firePanner: PannerNode | null = null;

  private creekSource: AudioBufferSourceNode | null = null;
  private creekGain: GainNode | null = null;
  private creekPanner: PannerNode | null = null;

  // Real InspectorJ stream water ambience shared across meandering Crystal Creek + Rainbow Waterfall Cove
  private waterBuffer: AudioBuffer | null = null;
  private waterStatus: 'idle' | 'loading' | 'ready' | 'failed' = 'idle';
  private creekWaterSource: AudioBufferSourceNode | null = null;
  private creekWaterFilter: BiquadFilterNode | null = null;
  private creekWaterGain: GainNode | null = null;
  private lastCreekWaterGainTarget = -1;
  private lastCreekFallbackGainTarget = -1;
  private lastCreekPannerX = NaN;
  private lastCreekPannerZ = NaN;
  private creekQuietSec = 0;

  private waterfallWaterSource: AudioBufferSourceNode | null = null;
  private waterfallWaterFilter: BiquadFilterNode | null = null;
  private waterfallLowShelf: BiquadFilterNode | null = null;
  private waterfallWaterGain: GainNode | null = null;
  private waterfallPanner: PannerNode | null = null;
  private lastWaterfallGainTarget = -1;
  private waterfallQuietSec = 0;

  // Frostglen Snowfields stereo winter wind ambience ("Winter Wind Mash-Up fast 2" by a23spyro, CC0)
  private winterWindBuffer: AudioBuffer | null = null;
  private winterWindStatus: 'idle' | 'loading' | 'ready' | 'failed' = 'idle';
  private winterWindSource: AudioBufferSourceNode | null = null;
  private winterWindGain: GainNode | null = null;
  private lastWinterWindGainTarget = -1;
  private lastMeadowWindGainTarget = -1;
  private winterWindQuietSec = 0;

  // Water-entry splash SFX ("Waboba Moon Ball Water Splash 4" by qubodup, CC0)
  private waterSplashBuffer: AudioBuffer | null = null;
  private waterSplashStatus: 'idle' | 'loading' | 'ready' | 'failed' = 'idle';

  private jailSource: AudioBufferSourceNode | null = null;
  private jailGain: GainNode | null = null;
  private jailPanner: PannerNode | null = null;
  private jailCoords = { x: 102, y: 2, z: -98 };
  private lastJailGainTarget = -1;
  private lastJailHasPrisoners = false;

  // Subterranean Prism Grotto acoustic bed + lightweight feedback echo delay bus
  private sharedNoiseBuf: AudioBuffer | null = null;
  private inCavern = false;
  private cavernDroneSource: AudioBufferSourceNode | null = null;
  private cavernDroneFilter: BiquadFilterNode | null = null;
  private cavernDroneLfo: OscillatorNode | null = null;
  private cavernDroneGain: GainNode | null = null;
  private lastCavernDroneGainTarget = -1;
  private cavernEchoIn: GainNode | null = null;
  private cavernEchoDelay: DelayNode | null = null;
  private cavernEchoFilter: BiquadFilterNode | null = null;
  private cavernEchoFeedback: GainNode | null = null;
  private cavernEchoOut: GainNode | null = null;
  private lastCavernEchoOutTarget = -1;
  private cavernDripTimer = 0.85;
  private cavernShimmerTimer = 4.5;

  private wildlifeTimer = 2.8;
  private crackleTimer = 0.5;
  private campfireLevel = 1.0;
  private lastMusicGainTarget = -1;
  private lastFireGainTarget = -1;
  private listenerUpInitialized = false;
  private lastListenerX = NaN;
  private lastListenerY = NaN;
  private lastListenerZ = NaN;
  private lastListenerFx = NaN;
  private lastListenerFy = NaN;
  private lastListenerFz = NaN;

  private muted = false;
  private paused = false;
  private unlocked = false;

  public isMuted(): boolean {
    return this.muted;
  }

  public isMusicEnabled(): boolean {
    return this.musicEnabled;
  }

  public setMusicEnabled(enabled: boolean): void {
    this.musicEnabled = enabled;
    if (!enabled) {
      this.musicActive = false;
      this.nextMusicTime = 0;
      this.stopPartyTrack(true);
      this.stopMenuTrack(true, false);
      this.stopBanditTrack(true);
    }
    this.applyMusicGain(this.lastIsTitle);
    this.applyPartyTrackGain(this.lastIsTitle);
    this.applyMenuTrackGain(this.lastIsTitle);
    this.applyBanditTrackDynamics(this.lastIsTitle);
  }

  public getMusicState(): {
    enabled: boolean;
    mood: QQMusicMood;
    step: number;
    active: boolean;
    partyTrackStatus: 'idle' | 'loading' | 'ready' | 'failed';
    partyTrackPlaying: boolean;
    banditTrackStatus: 'idle' | 'loading' | 'ready' | 'failed';
    banditTrackPlaying: boolean;
  } {
    return {
      enabled: this.musicEnabled,
      mood: this.musicMood,
      step: this.musicStep,
      active: this.musicActive,
      partyTrackStatus: this.partyTrackStatus,
      partyTrackPlaying: this.partyTrackSource !== null,
      banditTrackStatus: this.banditTrackStatus,
      banditTrackPlaying: this.banditTrackSource !== null,
    };
  }

  /** Restarts the current music phrase cleanly from bar 1 (used by the Grand Party Encore button). */
  public resetMusicStep(): void {
    this.musicStep = 0;
    this.partyTrackOffsetSec = 0;
    if (this.ctx) {
      this.nextMusicTime = this.ctx.currentTime + 0.03;
    }
    if (this.partyTrackSource) {
      this.stopPartyTrack(false);
    }
    if (
      this.musicMood === 'party' &&
      this.partyTrackStatus === 'ready' &&
      this.musicEnabled &&
      !this.muted &&
      !this.paused
    ) {
      this.startPartyTrackSource();
    }
  }

  private duckMusic(durationSec = 1.0): void {
    if (!this.ctx) return;
    this.musicDuckUntil = Math.max(this.musicDuckUntil, this.ctx.currentTime + durationSec);
  }

  private applyMusicGain(isTitle: boolean): void {
    if (!this.ctx || !this.musicGain) return;
    const now = this.ctx.currentTime;
    const ducked = now < this.musicDuckUntil;
    const customMenuOwnsMusic = isTitle && this.menuTrackStatus !== 'failed';
    const customPartyOwnsMusic =
      !isTitle && this.musicMood === 'party' && this.partyTrackStatus !== 'failed';
    const customBanditOwnsMusic =
      !isTitle && this.musicMood === 'bandit' && this.banditTrackStatus !== 'failed';
    let target = 0.0001;
    if (
      this.musicEnabled &&
      !this.muted &&
      !this.paused &&
      !customMenuOwnsMusic &&
      !customPartyOwnsMusic &&
      !customBanditOwnsMusic
    ) {
      const base = this.musicMood === 'dusk' ? 0.36 : this.musicMood === 'bandit' ? 0.38 : 0.4;
      const cavernDuck = this.inCavern && !isTitle ? 0.34 : 1.0;
      target = base * (isTitle ? 0.76 : 1.0) * (ducked ? 0.52 : 1.0) * cavernDuck;
    }
    if (Math.abs(target - this.lastMusicGainTarget) < 0.003) return;
    this.lastMusicGainTarget = target;
    this.musicGain.gain.cancelScheduledValues(now);
    this.musicGain.gain.setTargetAtTime(target, now, 0.09);
  }

  private applyMenuTrackGain(isTitle: boolean): void {
    if (!this.ctx || !this.menuTrackGain) return;
    const now = this.ctx.currentTime;
    let target = 0.0001;
    if (
      isTitle &&
      this.menuTrackSource !== null &&
      this.musicEnabled &&
      !this.muted &&
      !this.paused
    ) {
      target = 0.46;
    }
    if (Math.abs(target - this.lastMenuTrackGainTarget) < 0.003) return;
    const fadingIn = target > this.lastMenuTrackGainTarget;
    this.lastMenuTrackGainTarget = target;
    this.menuTrackGain.gain.cancelScheduledValues(now);
    this.menuTrackGain.gain.setTargetAtTime(target, now, fadingIn ? 0.2 : 0.08);
  }

  private ensureMenuTrackLoaded(): void {
    if (!this.ctx || this.menuTrackStatus !== 'idle') return;
    if (typeof fetch !== 'function') {
      this.menuTrackStatus = 'failed';
      return;
    }
    this.menuTrackStatus = 'loading';
    const sessionId = this.audioSessionId;
    const ctx = this.ctx;
    const url = resolvePublicAudioUrl(MENU_MUSIC_TRACK_PATH);

    void fetch(url)
      .then((res) => {
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        return res.arrayBuffer();
      })
      .then((arr) => {
        if (sessionId !== this.audioSessionId || this.ctx !== ctx) {
          return null;
        }
        return this.decodeAudioBuffer(ctx, arr);
      })
      .then((buffer) => {
        if (!buffer || sessionId !== this.audioSessionId || this.ctx !== ctx) {
          return;
        }
        // If player already entered the game while menu MP3 was decoding, release buffer to save iPad RAM
        if (!this.lastIsTitle) {
          this.menuTrackBuffer = null;
          this.menuTrackStatus = 'idle';
          return;
        }
        this.menuTrackBuffer = buffer;
        this.menuTrackStatus = 'ready';
        if (
          this.lastIsTitle &&
          this.unlocked &&
          this.musicEnabled &&
          !this.muted &&
          !this.paused
        ) {
          this.startMenuTrackSource();
        }
      })
      .catch(() => {
        if (sessionId !== this.audioSessionId) return;
        this.menuTrackStatus = 'failed';
      });
  }

  private startMenuTrackSource(): void {
    if (!this.ctx || !this.menuTrackGain || !this.menuTrackBuffer || this.menuTrackSource) {
      return;
    }
    try {
      const now = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = this.menuTrackBuffer;
      src.loop = true;
      src.connect(this.menuTrackGain);

      const dur = this.menuTrackBuffer.duration;
      const offset = dur > 0 ? ((this.menuTrackOffsetSec % dur) + dur) % dur : 0;
      this.menuTrackGain.gain.cancelScheduledValues(now);
      this.menuTrackGain.gain.setValueAtTime(0.0001, now);
      this.lastMenuTrackGainTarget = 0.0001;

      src.start(now, offset);
      this.menuTrackStartedAt = now;
      this.menuTrackSource = src;
      this.applyMenuTrackGain(true);
    } catch {
      this.menuTrackSource = null;
      this.menuTrackStatus = 'failed';
    }
  }

  private stopMenuTrack(preserveOffset: boolean, releaseBuffer: boolean): void {
    if (this.menuTrackSource) {
      if (preserveOffset && this.ctx && this.menuTrackBuffer && this.menuTrackBuffer.duration > 0) {
        const elapsed = Math.max(0, this.ctx.currentTime - this.menuTrackStartedAt);
        this.menuTrackOffsetSec =
          (this.menuTrackOffsetSec + elapsed) % this.menuTrackBuffer.duration;
      } else if (!preserveOffset) {
        this.menuTrackOffsetSec = 0;
      }
      const prev = this.menuTrackSource;
      this.menuTrackSource = null;
      try {
        prev.stop();
      } catch {
        // Ignore if already stopped
      }
      try {
        prev.disconnect();
      } catch {
        // Ignore disconnect error
      }
    } else if (!preserveOffset) {
      this.menuTrackOffsetSec = 0;
    }

    if (releaseBuffer && this.menuTrackBuffer) {
      this.menuTrackBuffer = null;
      if (this.menuTrackStatus === 'ready') {
        this.menuTrackStatus = 'idle';
      }
    }

    if (this.ctx && this.menuTrackGain && this.lastMenuTrackGainTarget !== 0.0001) {
      const now = this.ctx.currentTime;
      this.lastMenuTrackGainTarget = 0.0001;
      this.menuTrackGain.gain.cancelScheduledValues(now);
      this.menuTrackGain.gain.setTargetAtTime(0.0001, now, 0.05);
    }
  }

  private applyBanditTrackDynamics(isTitle: boolean): void {
    if (!this.ctx || !this.banditTrackGain || !this.banditTrackFilter) return;
    const now = this.ctx.currentTime;
    const ducked = now < this.musicDuckUntil;
    const intensity = computeBanditChaseIntensity(this.banditDistanceMeters);

    let gainTarget = 0.0001;
    if (
      !isTitle &&
      this.musicMood === 'bandit' &&
      this.banditTrackSource !== null &&
      this.musicEnabled &&
      !this.muted &&
      !this.paused
    ) {
      // Smoothly scales from quiet ominous distant pulse (~0.052) up to balanced close-up chase (~0.62, reduced another 10%)
      gainTarget = (0.05184 + 0.57024 * intensity) * (ducked ? 0.5 : 1.0);
    }
    if (Math.abs(gainTarget - this.lastBanditTrackGainTarget) >= 0.004) {
      const rising = gainTarget > this.lastBanditTrackGainTarget;
      this.lastBanditTrackGainTarget = gainTarget;
      this.banditTrackGain.gain.cancelScheduledValues(now);
      this.banditTrackGain.gain.setTargetAtTime(gainTarget, now, rising ? 0.11 : 0.14);
    }

    // Open lowpass cutoff as Bandit closes in: muffled sneaky bass far away -> bright crisp groove nearby!
    const cutoffTarget = 850 + Math.pow(intensity, 1.5) * 15150;
    if (Math.abs(cutoffTarget - this.lastBanditFilterTarget) >= 45) {
      this.lastBanditFilterTarget = cutoffTarget;
      this.banditTrackFilter.frequency.cancelScheduledValues(now);
      this.banditTrackFilter.frequency.setTargetAtTime(cutoffTarget, now, 0.12);
    }
  }

  private ensureBanditTrackLoaded(): void {
    if (!this.ctx || this.banditTrackStatus !== 'idle') return;
    if (typeof fetch !== 'function') {
      this.banditTrackStatus = 'failed';
      return;
    }
    this.banditTrackStatus = 'loading';
    const sessionId = this.audioSessionId;
    const ctx = this.ctx;
    const url = resolvePublicAudioUrl(BANDIT_CHASE_TRACK_PATH);

    void fetch(url)
      .then((res) => {
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        return res.arrayBuffer();
      })
      .then((arr) => {
        if (sessionId !== this.audioSessionId || this.ctx !== ctx) {
          return null;
        }
        return this.decodeAudioBuffer(ctx, arr);
      })
      .then((buffer) => {
        if (!buffer || sessionId !== this.audioSessionId || this.ctx !== ctx) {
          return;
        }
        this.banditTrackBuffer = buffer;
        this.banditTrackStatus = 'ready';
        if (
          !this.lastIsTitle &&
          this.musicMood === 'bandit' &&
          this.unlocked &&
          this.musicEnabled &&
          !this.muted &&
          !this.paused
        ) {
          this.startBanditTrackSource();
        }
      })
      .catch(() => {
        if (sessionId !== this.audioSessionId) return;
        this.banditTrackStatus = 'failed';
      });
  }

  private startBanditTrackSource(): void {
    if (
      !this.ctx ||
      !this.banditTrackFilter ||
      !this.banditTrackGain ||
      !this.banditTrackBuffer ||
      this.banditTrackSource
    ) {
      return;
    }
    try {
      const now = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = this.banditTrackBuffer;
      src.loop = true;
      src.connect(this.banditTrackFilter);

      const dur = this.banditTrackBuffer.duration;
      const offset = dur > 0 ? ((this.banditTrackOffsetSec % dur) + dur) % dur : 0;
      this.banditTrackGain.gain.cancelScheduledValues(now);
      this.banditTrackGain.gain.setValueAtTime(0.0001, now);
      this.lastBanditTrackGainTarget = 0.0001;

      src.start(now, offset);
      this.banditTrackStartedAt = now;
      this.banditTrackSource = src;
      this.applyBanditTrackDynamics(false);
    } catch {
      this.banditTrackSource = null;
      this.banditTrackStatus = 'failed';
    }
  }

  private stopBanditTrack(preserveOffset: boolean): void {
    if (this.banditTrackSource) {
      if (
        preserveOffset &&
        this.ctx &&
        this.banditTrackBuffer &&
        this.banditTrackBuffer.duration > 0
      ) {
        const elapsed = Math.max(0, this.ctx.currentTime - this.banditTrackStartedAt);
        this.banditTrackOffsetSec =
          (this.banditTrackOffsetSec + elapsed) % this.banditTrackBuffer.duration;
      } else if (!preserveOffset) {
        this.banditTrackOffsetSec = 0;
      }
      const prev = this.banditTrackSource;
      this.banditTrackSource = null;
      try {
        prev.stop();
      } catch {
        // Ignore if already stopped
      }
      try {
        prev.disconnect();
      } catch {
        // Ignore disconnect error
      }
    } else if (!preserveOffset) {
      this.banditTrackOffsetSec = 0;
    }

    if (this.ctx && this.banditTrackGain && this.lastBanditTrackGainTarget !== 0.0001) {
      const now = this.ctx.currentTime;
      this.lastBanditTrackGainTarget = 0.0001;
      this.banditTrackGain.gain.cancelScheduledValues(now);
      this.banditTrackGain.gain.setTargetAtTime(0.0001, now, 0.08);
    }
  }

  private applyPartyTrackGain(isTitle: boolean): void {
    if (!this.ctx || !this.partyTrackGain) return;
    const now = this.ctx.currentTime;
    const ducked = now < this.musicDuckUntil;
    let target = 0.0001;
    if (
      this.musicMood === 'party' &&
      this.partyTrackSource !== null &&
      this.musicEnabled &&
      !this.muted &&
      !this.paused &&
      !isTitle
    ) {
      target = 0.58 * (ducked ? 0.48 : 1.0);
    }
    if (Math.abs(target - this.lastPartyTrackGainTarget) < 0.003) return;
    const fadingIn = target > this.lastPartyTrackGainTarget;
    this.lastPartyTrackGainTarget = target;
    this.partyTrackGain.gain.cancelScheduledValues(now);
    this.partyTrackGain.gain.setTargetAtTime(target, now, fadingIn ? 0.14 : 0.06);
  }

  private decodeAudioBuffer(ctx: AudioContext, data: ArrayBuffer): Promise<AudioBuffer> {
    return new Promise((resolve, reject) => {
      let settled = false;
      const doneResolve = (buf: AudioBuffer) => {
        if (settled) return;
        settled = true;
        resolve(buf);
      };
      const doneReject = (err: unknown) => {
        if (settled) return;
        settled = true;
        reject(err ?? new Error('Audio decode failed'));
      };
      try {
        const maybePromise = ctx.decodeAudioData(data, doneResolve, doneReject);
        if (maybePromise && typeof (maybePromise as Promise<AudioBuffer>).then === 'function') {
          (maybePromise as Promise<AudioBuffer>).then(doneResolve, doneReject);
        }
      } catch (err) {
        doneReject(err);
      }
    });
  }

  private ensurePartyTrackLoaded(): void {
    if (!this.ctx || this.partyTrackStatus !== 'idle') return;
    if (typeof fetch !== 'function') {
      this.partyTrackStatus = 'failed';
      return;
    }
    this.partyTrackStatus = 'loading';
    const sessionId = this.audioSessionId;
    const ctx = this.ctx;
    const url = resolvePublicAudioUrl(PARTY_MUSIC_TRACK_PATH);

    void fetch(url)
      .then((res) => {
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        return res.arrayBuffer();
      })
      .then((arr) => {
        if (sessionId !== this.audioSessionId || this.ctx !== ctx) {
          return null;
        }
        return this.decodeAudioBuffer(ctx, arr);
      })
      .then((buffer) => {
        if (!buffer || sessionId !== this.audioSessionId || this.ctx !== ctx) {
          return;
        }
        this.partyTrackBuffer = buffer;
        this.partyTrackStatus = 'ready';
        if (
          this.musicMood === 'party' &&
          this.unlocked &&
          this.musicEnabled &&
          !this.muted &&
          !this.paused
        ) {
          this.startPartyTrackSource();
        }
      })
      .catch(() => {
        if (sessionId !== this.audioSessionId) return;
        this.partyTrackStatus = 'failed';
      });
  }

  private startPartyTrackSource(): void {
    if (!this.ctx || !this.partyTrackGain || !this.partyTrackBuffer || this.partyTrackSource) {
      return;
    }
    try {
      const now = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = this.partyTrackBuffer;
      src.loop = true;
      src.connect(this.partyTrackGain);

      const dur = this.partyTrackBuffer.duration;
      const offset = dur > 0 ? ((this.partyTrackOffsetSec % dur) + dur) % dur : 0;
      this.partyTrackGain.gain.cancelScheduledValues(now);
      this.partyTrackGain.gain.setValueAtTime(0.0001, now);
      this.lastPartyTrackGainTarget = 0.0001;

      src.start(now, offset);
      this.partyTrackStartedAt = now;
      this.partyTrackSource = src;
      this.applyPartyTrackGain(false);
    } catch {
      this.partyTrackSource = null;
      this.partyTrackStatus = 'failed';
    }
  }

  private stopPartyTrack(preserveOffset: boolean): void {
    if (this.partyTrackSource) {
      if (preserveOffset && this.ctx && this.partyTrackBuffer && this.partyTrackBuffer.duration > 0) {
        const elapsed = Math.max(0, this.ctx.currentTime - this.partyTrackStartedAt);
        this.partyTrackOffsetSec =
          (this.partyTrackOffsetSec + elapsed) % this.partyTrackBuffer.duration;
      } else if (!preserveOffset) {
        this.partyTrackOffsetSec = 0;
      }
      const prev = this.partyTrackSource;
      this.partyTrackSource = null;
      try {
        prev.stop();
      } catch {
        // Ignore if already stopped
      }
      try {
        prev.disconnect();
      } catch {
        // Ignore disconnect error
      }
    } else if (!preserveOffset) {
      this.partyTrackOffsetSec = 0;
    }

    if (this.ctx && this.partyTrackGain && this.lastPartyTrackGainTarget !== 0.0001) {
      const now = this.ctx.currentTime;
      this.lastPartyTrackGainTarget = 0.0001;
      this.partyTrackGain.gain.cancelScheduledValues(now);
      this.partyTrackGain.gain.setTargetAtTime(0.0001, now, 0.04);
    }
  }

  public setJailPosition(x: number, y: number, z: number): void {
    this.jailCoords = { x, y, z };
    if (this.jailPanner) {
      if (this.jailPanner.positionX) {
        this.jailPanner.positionX.value = x;
        this.jailPanner.positionY.value = y + 2.2;
        this.jailPanner.positionZ.value = z;
      } else {
        this.jailPanner.setPosition(x, y + 2.2, z);
      }
    }
  }

  /** Swells the Bandit Hideout's hollow eerie spatial wind when QQs are locked inside the cage. */
  public setJailPresence(hasPrisoners: boolean): void {
    this.lastJailHasPrisoners = hasPrisoners;
    if (!this.ctx || !this.jailGain) return;
    const target = this.inCavern ? 0.0001 : hasPrisoners ? 0.44 : 0.28;
    if (Math.abs(target - this.lastJailGainTarget) < 0.005) return;
    this.lastJailGainTarget = target;
    const now = this.ctx.currentTime;
    this.jailGain.gain.cancelScheduledValues(now);
    this.jailGain.gain.setTargetAtTime(target, now, 0.25);
  }

  /**
   * Switches acoustic routing cleanly between the sunlit overworld valley and the echoing
   * underground Prism Grotto cavern (ducks outdoor music, silences wind/fire/jail/creek loops,
   * and fades in the deep subterranean resonance drone + feedback echo bus).
   */
  public setCavernMode(inCavern: boolean): void {
    if (this.inCavern === inCavern) return;
    this.inCavern = inCavern;
    this.lastMusicGainTarget = -1;
    this.lastJailGainTarget = -1;
    this.lastMeadowWindGainTarget = -1;
    this.lastFireGainTarget = -1;
    this.lastCavernDroneGainTarget = -1;
    this.lastCavernEchoOutTarget = -1;
    this.applyCavernAudioRouting();
    this.applyMusicGain(this.lastIsTitle);
    this.setJailPresence(this.lastJailHasPrisoners);
    if (inCavern) {
      this.cavernDripTimer = 0.55;
      this.cavernShimmerTimer = 3.8;
    }
  }

  private applyCavernAudioRouting(): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const droneTarget = this.inCavern ? 0.11 : 0.0001;
    if (this.cavernDroneGain && Math.abs(droneTarget - this.lastCavernDroneGainTarget) >= 0.002) {
      this.lastCavernDroneGainTarget = droneTarget;
      this.cavernDroneGain.gain.cancelScheduledValues(now);
      this.cavernDroneGain.gain.setTargetAtTime(droneTarget, now, 0.35);
    }
    const echoTarget = this.inCavern ? 0.42 : 0.0001;
    if (this.cavernEchoOut && Math.abs(echoTarget - this.lastCavernEchoOutTarget) >= 0.002) {
      this.lastCavernEchoOutTarget = echoTarget;
      this.cavernEchoOut.gain.cancelScheduledValues(now);
      this.cavernEchoOut.gain.setTargetAtTime(echoTarget, now, 0.25);
    }
    if (this.musicFilter) {
      this.musicFilter.frequency.cancelScheduledValues(now);
      this.musicFilter.frequency.setTargetAtTime(this.inCavern ? 1180 : 3400, now, 0.3);
    }
    if (this.inCavern) {
      if (this.windGain) {
        this.lastMeadowWindGainTarget = 0.0001;
        this.windGain.gain.cancelScheduledValues(now);
        this.windGain.gain.setTargetAtTime(0.0001, now, 0.18);
      }
      if (this.winterWindGain) {
        this.lastWinterWindGainTarget = 0.0001;
        this.winterWindGain.gain.cancelScheduledValues(now);
        this.winterWindGain.gain.setTargetAtTime(0.0001, now, 0.18);
      }
      if (this.fireGain) {
        this.lastFireGainTarget = 0.0001;
        this.fireGain.gain.cancelScheduledValues(now);
        this.fireGain.gain.setTargetAtTime(0.0001, now, 0.18);
      }
      if (this.creekWaterGain) {
        this.lastCreekWaterGainTarget = 0.0001;
        this.creekWaterGain.gain.cancelScheduledValues(now);
        this.creekWaterGain.gain.setTargetAtTime(0.0001, now, 0.18);
      }
      if (this.waterfallWaterGain) {
        this.lastWaterfallGainTarget = 0.0001;
        this.waterfallWaterGain.gain.cancelScheduledValues(now);
        this.waterfallWaterGain.gain.setTargetAtTime(0.0001, now, 0.18);
      }
      if (this.creekGain) {
        this.lastCreekFallbackGainTarget = 0.0001;
        this.creekGain.gain.cancelScheduledValues(now);
        this.creekGain.gain.setTargetAtTime(0.0001, now, 0.18);
      }
    }
  }

  public setCampfireLevel(fuelRatio: number): void {
    this.campfireLevel = Math.max(0, Math.min(1, fuelRatio));
    if (!this.ctx || !this.fireGain) return;
    const target = this.campfireLevel > 0.01 ? 0.08 + this.campfireLevel * 0.16 : 0.0001;
    if (Math.abs(target - this.lastFireGainTarget) < 0.004) return;
    this.lastFireGainTarget = target;
    const now = this.ctx.currentTime;
    this.fireGain.gain.cancelScheduledValues(now);
    this.fireGain.gain.setTargetAtTime(target, now, 0.12);
  }

  public unlock(): void {
    if (this.unlocked && this.ctx) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }
      return;
    }

    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;

      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.45;
      this.masterGain.connect(this.ctx.destination);

      // Dedicated warm lowpass-filtered bus for procedural QQ Land music
      this.musicFilter = this.ctx.createBiquadFilter();
      this.musicFilter.type = 'lowpass';
      this.musicFilter.frequency.value = 3400;
      this.musicFilter.Q.value = 0.65;
      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = this.musicEnabled && !this.muted ? 0.38 : 0.0001;
      this.musicFilter.connect(this.musicGain);
      this.musicGain.connect(this.masterGain);

      // Full-spectrum dedicated bus for the Grand Sanctuary Celebration MP3 track
      this.partyTrackGain = this.ctx.createGain();
      this.partyTrackGain.gain.value = 0.0001;
      this.partyTrackGain.connect(this.masterGain);
      this.lastPartyTrackGainTarget = 0.0001;

      // Full-spectrum dedicated bus for the Main Menu / Title Screen MP3 track
      this.menuTrackGain = this.ctx.createGain();
      this.menuTrackGain.gain.value = 0.0001;
      this.menuTrackGain.connect(this.masterGain);
      this.lastMenuTrackGainTarget = 0.0001;

      // Proximity-reactive lowpass + gain bus for Umbra Snatch's Bandit chase bass-line track
      this.banditTrackFilter = this.ctx.createBiquadFilter();
      this.banditTrackFilter.type = 'lowpass';
      this.banditTrackFilter.frequency.value = 2400;
      this.banditTrackFilter.Q.value = 0.7;
      this.banditTrackGain = this.ctx.createGain();
      this.banditTrackGain.gain.value = 0.0001;
      this.banditTrackFilter.connect(this.banditTrackGain);
      this.banditTrackGain.connect(this.masterGain);
      this.lastBanditTrackGainTarget = 0.0001;
      this.lastBanditFilterTarget = 2400;

      this.unlocked = true;
      this.startAmbientLayers();
      this.ensureWaterSplashLoaded();
    } catch {
      // Audio unavailable in restricted headless context
    }
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
    this.applyMasterGain();
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
    this.applyMasterGain();
  }

  private applyMasterGain(): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const target = this.muted || this.paused ? 0 : 0.45;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setTargetAtTime(target, now, 0.04);
    if (this.muted || this.paused) {
      this.musicActive = false;
      this.nextMusicTime = 0;
      this.stopPartyTrack(true);
      this.stopMenuTrack(true, false);
      this.stopBanditTrack(true);
      this.stopWaterLoops();
      this.stopWinterWindLoop();
    }
  }

  private ensureWaterAmbienceLoaded(): void {
    if (!this.ctx || this.waterStatus !== 'idle') return;
    if (typeof fetch !== 'function') {
      this.waterStatus = 'failed';
      return;
    }
    this.waterStatus = 'loading';
    const sessionId = this.audioSessionId;
    const ctx = this.ctx;
    const url = resolvePublicAudioUrl(WATER_AMBIENCE_TRACK_PATH);

    void fetch(url)
      .then((res) => {
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        return res.arrayBuffer();
      })
      .then((arr) => {
        if (sessionId !== this.audioSessionId || this.ctx !== ctx) {
          return null;
        }
        return this.decodeAudioBuffer(ctx, arr);
      })
      .then((buffer) => {
        if (!buffer || sessionId !== this.audioSessionId || this.ctx !== ctx) {
          return;
        }
        this.waterBuffer = buffer;
        this.waterStatus = 'ready';
        // Silence the pink-noise creek placeholder once real InspectorJ water audio is ready
        if (this.creekGain && this.ctx) {
          const now = this.ctx.currentTime;
          this.lastCreekFallbackGainTarget = 0.0001;
          this.creekGain.gain.cancelScheduledValues(now);
          this.creekGain.gain.setTargetAtTime(0.0001, now, 0.14);
        }
      })
      .catch(() => {
        if (sessionId !== this.audioSessionId) return;
        this.waterStatus = 'failed';
      });
  }

  private startCreekWaterLoop(): void {
    if (!this.ctx || !this.waterBuffer || !this.creekWaterFilter || this.creekWaterSource) return;
    try {
      const src = this.ctx.createBufferSource();
      src.buffer = this.waterBuffer;
      src.loop = true;
      src.playbackRate.value = 1.0;
      src.connect(this.creekWaterFilter);
      src.start(this.ctx.currentTime, 0);
      this.creekWaterSource = src;
      this.creekQuietSec = 0;
    } catch {
      this.creekWaterSource = null;
    }
  }

  private startWaterfallWaterLoop(): void {
    if (
      !this.ctx ||
      !this.waterBuffer ||
      !this.waterfallLowShelf ||
      this.waterfallWaterSource
    ) {
      return;
    }
    try {
      const src = this.ctx.createBufferSource();
      src.buffer = this.waterBuffer;
      src.loop = true;
      // Deeper pitch + phase offset gives Rainbow Waterfall Cove a fuller cascade roar with zero comb-filtering
      src.playbackRate.value = 0.82;
      src.connect(this.waterfallLowShelf);
      const offset = this.waterBuffer.duration > 6 ? 5.7 : 0;
      src.start(this.ctx.currentTime, offset);
      this.waterfallWaterSource = src;
      this.waterfallQuietSec = 0;
    } catch {
      this.waterfallWaterSource = null;
    }
  }

  private stopCreekWaterLoop(): void {
    if (!this.creekWaterSource) return;
    const prev = this.creekWaterSource;
    this.creekWaterSource = null;
    try {
      prev.stop();
    } catch {
      // Ignore if already stopped
    }
    try {
      prev.disconnect();
    } catch {
      // Ignore disconnect error
    }
  }

  private stopWaterfallWaterLoop(): void {
    if (!this.waterfallWaterSource) return;
    const prev = this.waterfallWaterSource;
    this.waterfallWaterSource = null;
    try {
      prev.stop();
    } catch {
      // Ignore if already stopped
    }
    try {
      prev.disconnect();
    } catch {
      // Ignore disconnect error
    }
  }

  private stopWaterLoops(): void {
    this.stopCreekWaterLoop();
    this.stopWaterfallWaterLoop();
    if (this.ctx && this.creekWaterGain && this.lastCreekWaterGainTarget !== 0.0001) {
      const now = this.ctx.currentTime;
      this.lastCreekWaterGainTarget = 0.0001;
      this.creekWaterGain.gain.cancelScheduledValues(now);
      this.creekWaterGain.gain.setTargetAtTime(0.0001, now, 0.05);
    }
    if (this.ctx && this.waterfallWaterGain && this.lastWaterfallGainTarget !== 0.0001) {
      const now = this.ctx.currentTime;
      this.lastWaterfallGainTarget = 0.0001;
      this.waterfallWaterGain.gain.cancelScheduledValues(now);
      this.waterfallWaterGain.gain.setTargetAtTime(0.0001, now, 0.05);
    }
  }

  private updateSpatialWaterAmbience(dt: number, playerX: number, playerZ: number): void {
    if (!this.ctx || !this.creekPanner || !this.waterfallPanner) return;
    const prox = sampleWaterAudioProximity(playerX, playerZ);
    const now = this.ctx.currentTime;

    // Glide the Crystal Creek panner smoothly along the closest point of the meandering creek bed
    if (
      Number.isNaN(this.lastCreekPannerX) ||
      Math.abs(prox.creekX - this.lastCreekPannerX) > 0.35 ||
      Math.abs(prox.creekZ - this.lastCreekPannerZ) > 0.35
    ) {
      this.lastCreekPannerX = prox.creekX;
      this.lastCreekPannerZ = prox.creekZ;
      if (this.creekPanner.positionX) {
        this.creekPanner.positionX.value = prox.creekX;
        this.creekPanner.positionY.value = prox.creekY;
        this.creekPanner.positionZ.value = prox.creekZ;
      } else {
        this.creekPanner.setPosition(prox.creekX, prox.creekY, prox.creekZ);
      }
    }

    // Lazy-load the InspectorJ stream WAV the first time the player approaches either water area
    if (
      this.waterStatus === 'idle' &&
      (prox.creekDist < 62 || prox.waterfallDist < 68)
    ) {
      this.ensureWaterAmbienceLoaded();
    }

    const partyScale = this.musicMood === 'party' ? 0.45 : 1.0;

    if (this.waterStatus === 'ready' && this.waterBuffer) {
      // Layer 1: Sparkling meandering Crystal Creek stream (distance rolloff handled cleanly by creekIntensity)
      const creekTarget =
        prox.creekIntensity > 0.003 ? prox.creekIntensity * 0.25 * partyScale : 0.0001;
      if (creekTarget > 0.002) {
        this.creekQuietSec = 0;
        if (!this.creekWaterSource) {
          this.startCreekWaterLoop();
        }
      } else if (this.creekWaterSource) {
        this.creekQuietSec += dt;
        if (this.creekQuietSec > 0.75) {
          this.stopCreekWaterLoop();
        }
      }
      if (
        this.creekWaterGain &&
        Math.abs(creekTarget - this.lastCreekWaterGainTarget) >= 0.004
      ) {
        this.lastCreekWaterGainTarget = creekTarget;
        this.creekWaterGain.gain.cancelScheduledValues(now);
        this.creekWaterGain.gain.setTargetAtTime(creekTarget, now, 0.16);
      }

      // Layer 2: Richer cascading Rainbow Waterfall Cove plunge pool
      const wfTarget =
        prox.waterfallIntensity > 0.003 ? prox.waterfallIntensity * 0.5 * partyScale : 0.0001;
      if (wfTarget > 0.002) {
        this.waterfallQuietSec = 0;
        if (!this.waterfallWaterSource) {
          this.startWaterfallWaterLoop();
        }
      } else if (this.waterfallWaterSource) {
        this.waterfallQuietSec += dt;
        if (this.waterfallQuietSec > 0.75) {
          this.stopWaterfallWaterLoop();
        }
      }
      if (
        this.waterfallWaterGain &&
        Math.abs(wfTarget - this.lastWaterfallGainTarget) >= 0.004
      ) {
        this.lastWaterfallGainTarget = wfTarget;
        this.waterfallWaterGain.gain.cancelScheduledValues(now);
        this.waterfallWaterGain.gain.setTargetAtTime(wfTarget, now, 0.18);
      }
      return;
    }

    // Fallback: modulate pink-noise creek placeholder cleanly while loading or if WAV unavailable
    if (this.creekGain) {
      const fallbackIntensity = Math.max(prox.creekIntensity, prox.waterfallIntensity * 0.95);
      const fallbackTarget =
        fallbackIntensity > 0.003 ? fallbackIntensity * 0.24 * partyScale : 0.0001;
      if (Math.abs(fallbackTarget - this.lastCreekFallbackGainTarget) >= 0.004) {
        this.lastCreekFallbackGainTarget = fallbackTarget;
        this.creekGain.gain.cancelScheduledValues(now);
        this.creekGain.gain.setTargetAtTime(fallbackTarget, now, 0.16);
      }
    }
  }

  private ensureWinterWindLoaded(): void {
    if (!this.ctx || this.winterWindStatus !== 'idle') return;
    if (typeof fetch !== 'function') {
      this.winterWindStatus = 'failed';
      return;
    }
    this.winterWindStatus = 'loading';
    const sessionId = this.audioSessionId;
    const ctx = this.ctx;
    const url = resolvePublicAudioUrl(WINTER_WIND_TRACK_PATH);

    void fetch(url)
      .then((res) => {
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        return res.arrayBuffer();
      })
      .then((arr) => {
        if (sessionId !== this.audioSessionId || this.ctx !== ctx) {
          return null;
        }
        return this.decodeAudioBuffer(ctx, arr);
      })
      .then((buffer) => {
        if (!buffer || sessionId !== this.audioSessionId || this.ctx !== ctx) {
          return;
        }
        this.winterWindBuffer = buffer;
        this.winterWindStatus = 'ready';
      })
      .catch(() => {
        if (sessionId !== this.audioSessionId) return;
        this.winterWindStatus = 'failed';
      });
  }

  private startWinterWindLoop(): void {
    if (!this.ctx || !this.winterWindBuffer || !this.winterWindGain || this.winterWindSource) {
      return;
    }
    try {
      const src = this.ctx.createBufferSource();
      src.buffer = this.winterWindBuffer;
      src.loop = true;
      src.connect(this.winterWindGain);
      src.start(this.ctx.currentTime, 0);
      this.winterWindSource = src;
      this.winterWindQuietSec = 0;
    } catch {
      this.winterWindSource = null;
    }
  }

  private stopWinterWindLoop(): void {
    if (this.winterWindSource) {
      const prev = this.winterWindSource;
      this.winterWindSource = null;
      try {
        prev.stop();
      } catch {
        // Ignore if already stopped
      }
      try {
        prev.disconnect();
      } catch {
        // Ignore disconnect error
      }
    }
    if (this.ctx && this.winterWindGain && this.lastWinterWindGainTarget !== 0.0001) {
      const now = this.ctx.currentTime;
      this.lastWinterWindGainTarget = 0.0001;
      this.winterWindGain.gain.cancelScheduledValues(now);
      this.winterWindGain.gain.setTargetAtTime(0.0001, now, 0.08);
    }
  }

  private updateFrostglenWinterWind(dt: number, snowWeight: number): void {
    if (!this.ctx || !this.winterWindGain) return;
    const now = this.ctx.currentTime;

    // Crossfade warm meadow breeze down gently as player steps into snowy Frostglen
    if (this.windGain) {
      const meadowTarget = 0.065 * (1 - snowWeight * 0.72);
      if (Math.abs(meadowTarget - this.lastMeadowWindGainTarget) >= 0.003) {
        this.lastMeadowWindGainTarget = meadowTarget;
        this.windGain.gain.cancelScheduledValues(now);
        this.windGain.gain.setTargetAtTime(meadowTarget, now, 0.24);
      }
    }

    // Lazy-load a23spyro's CC0 winter wind WAV loop the first time player approaches Frostglen Snowfields
    if (this.winterWindStatus === 'idle' && snowWeight > 0.01) {
      this.ensureWinterWindLoaded();
    }

    if (this.winterWindStatus !== 'ready' || !this.winterWindBuffer) return;

    const partyScale = this.musicMood === 'party' ? 0.45 : 1.0;
    const winterTarget = snowWeight > 0.005 ? snowWeight * 0.27 * partyScale : 0.0001;

    if (winterTarget > 0.002) {
      this.winterWindQuietSec = 0;
      if (!this.winterWindSource) {
        this.startWinterWindLoop();
      }
    } else if (this.winterWindSource) {
      this.winterWindQuietSec += dt;
      if (this.winterWindQuietSec > 0.85) {
        this.stopWinterWindLoop();
      }
    }

    if (Math.abs(winterTarget - this.lastWinterWindGainTarget) >= 0.004) {
      this.lastWinterWindGainTarget = winterTarget;
      this.winterWindGain.gain.cancelScheduledValues(now);
      this.winterWindGain.gain.setTargetAtTime(winterTarget, now, 0.24);
    }
  }

  private createPinkNoiseBuffer(seconds = 3): AudioBuffer {
    const bufferSize = this.ctx!.sampleRate * seconds;
    const noiseBuffer = this.ctx!.createBuffer(1, bufferSize, this.ctx!.sampleRate);
    const output = noiseBuffer.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    let b3 = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.95 * b2 + white * 0.048;
      b3 = 0.78 * b3 + white * 0.095;
      output[i] = (b0 + b1 + b2 + b3 * 0.4 + white * 0.015) * 0.45;
    }
    return noiseBuffer;
  }

  private startAmbientLayers(): void {
    if (!this.ctx || !this.masterGain) return;
    try {
      const noiseBuf = this.createPinkNoiseBuffer(3);
      this.sharedNoiseBuf = noiseBuf;

      // 1. Soft breathing woodland breeze & rustling leaves (non-spatial stereo bed)
      const windSrc = this.ctx.createBufferSource();
      windSrc.buffer = noiseBuf;
      windSrc.loop = true;

      const windFilter = this.ctx.createBiquadFilter();
      windFilter.type = 'bandpass';
      windFilter.frequency.value = 460;
      windFilter.Q.value = 1.1;

      const windLfo = this.ctx.createOscillator();
      const windLfoGain = this.ctx.createGain();
      windLfo.type = 'sine';
      windLfo.frequency.value = 0.14;
      windLfoGain.gain.value = 180;
      windLfo.connect(windLfoGain);
      windLfoGain.connect(windFilter.frequency);

      const windGain = this.ctx.createGain();
      windGain.gain.value = 0.065;

      windSrc.connect(windFilter);
      windFilter.connect(windGain);
      windGain.connect(this.masterGain);
      windSrc.start();
      windLfo.start();
      this.windSource = windSrc;
      this.windGain = windGain;
      this.windLfo = windLfo;
      this.lastMeadowWindGainTarget = 0.065;

      // 1b. Frostglen Snowfields stereo winter wind bus (lazy-loaded a23spyro CC0 winter wind WAV)
      const winterWindGain = this.ctx.createGain();
      winterWindGain.gain.value = 0.0001;
      winterWindGain.connect(this.masterGain);
      this.winterWindGain = winterWindGain;
      this.lastWinterWindGainTarget = 0.0001;

      // 2. Warm crackling Campfire hearth localized at Sanctuary (0, 1.2, 0)
      const fireSrc = this.ctx.createBufferSource();
      fireSrc.buffer = noiseBuf;
      fireSrc.loop = true;
      const fireFilter = this.ctx.createBiquadFilter();
      fireFilter.type = 'lowpass';
      fireFilter.frequency.value = 340;
      const fireGain = this.ctx.createGain();
      fireGain.gain.value = 0.18;
      const firePanner = this.createPanner(0, 1.2, 0, 3.8, 28);
      fireSrc.connect(fireFilter);
      fireFilter.connect(fireGain);
      fireGain.connect(firePanner);
      firePanner.connect(this.masterGain);
      fireSrc.start();
      this.fireSource = fireSrc;
      this.fireGain = fireGain;
      this.firePanner = firePanner;

      // 3. Flowing Crystal Creek water (dynamic shoreline panner + InspectorJ real stream WAV with pink-noise fallback)
      const creekSrc = this.ctx.createBufferSource();
      creekSrc.buffer = noiseBuf;
      creekSrc.loop = true;
      const creekFilter = this.ctx.createBiquadFilter();
      creekFilter.type = 'bandpass';
      creekFilter.frequency.value = 1050;
      creekFilter.Q.value = 0.72;
      const creekGain = this.ctx.createGain();
      creekGain.gain.value = 0.0001;
      // Use bright equal-power stereo panning with light rolloff because sampleWaterAudioProximity()
      // already drives the exact smooth distance curve (avoiding double distance attenuation!).
      const creekPanner = this.createWaterPanner(0, -0.1, 82);
      creekSrc.connect(creekFilter);
      creekFilter.connect(creekGain);
      creekGain.connect(creekPanner);
      creekPanner.connect(this.masterGain);
      creekSrc.start();
      this.creekSource = creekSrc;
      this.creekGain = creekGain;
      this.creekPanner = creekPanner;
      this.lastCreekFallbackGainTarget = 0.0001;

      // Dedicated real-water chain for Crystal Creek (airy babbling stream)
      const creekWaterFilter = this.ctx.createBiquadFilter();
      creekWaterFilter.type = 'highpass';
      creekWaterFilter.frequency.value = 100;
      const creekWaterGain = this.ctx.createGain();
      creekWaterGain.gain.value = 0.0001;
      creekWaterFilter.connect(creekWaterGain);
      creekWaterGain.connect(creekPanner);
      this.creekWaterFilter = creekWaterFilter;
      this.creekWaterGain = creekWaterGain;
      this.lastCreekWaterGainTarget = 0.0001;

      // 3b. Dedicated Rainbow Waterfall Cove cascade chain sharing the same water AudioBuffer
      const waterfallLowShelf = this.ctx.createBiquadFilter();
      waterfallLowShelf.type = 'lowshelf';
      waterfallLowShelf.frequency.value = 260;
      waterfallLowShelf.gain.value = 4.0;
      const waterfallWaterFilter = this.ctx.createBiquadFilter();
      waterfallWaterFilter.type = 'lowpass';
      waterfallWaterFilter.frequency.value = 6500;
      const waterfallWaterGain = this.ctx.createGain();
      waterfallWaterGain.gain.value = 0.0001;
      const waterfallPanner = this.createWaterPanner(
        WATERFALL_AUDIO_COORDS.x,
        WATERFALL_AUDIO_COORDS.y,
        WATERFALL_AUDIO_COORDS.z,
      );
      waterfallLowShelf.connect(waterfallWaterFilter);
      waterfallWaterFilter.connect(waterfallWaterGain);
      waterfallWaterGain.connect(waterfallPanner);
      waterfallPanner.connect(this.masterGain);
      this.waterfallLowShelf = waterfallLowShelf;
      this.waterfallWaterFilter = waterfallWaterFilter;
      this.waterfallWaterGain = waterfallWaterGain;
      this.waterfallPanner = waterfallPanner;
      this.lastWaterfallGainTarget = 0.0001;

      // 4. Eerie hollow howling wind localized at the distant Spooky Bandit Jail
      const jailSrc = this.ctx.createBufferSource();
      jailSrc.buffer = noiseBuf;
      jailSrc.loop = true;
      const jailFilter = this.ctx.createBiquadFilter();
      jailFilter.type = 'bandpass';
      jailFilter.frequency.value = 210;
      jailFilter.Q.value = 5.5;
      const jailGain = this.ctx.createGain();
      jailGain.gain.value = 0.28;
      const jailPanner = this.createPanner(
        this.jailCoords.x,
        this.jailCoords.y + 2.2,
        this.jailCoords.z,
        6.5,
        44,
      );
      jailSrc.connect(jailFilter);
      jailFilter.connect(jailGain);
      jailGain.connect(jailPanner);
      jailPanner.connect(this.masterGain);
      jailSrc.start();
      this.jailSource = jailSrc;
      this.jailGain = jailGain;
      this.jailPanner = jailPanner;

      // 5. Subterranean Prism Grotto resonant air drone (100% procedural, commercial-safe)
      const cavernSrc = this.ctx.createBufferSource();
      cavernSrc.buffer = noiseBuf;
      cavernSrc.loop = true;
      const cavernFilter = this.ctx.createBiquadFilter();
      cavernFilter.type = 'bandpass';
      cavernFilter.frequency.value = 128;
      cavernFilter.Q.value = 3.2;
      const cavernLfo = this.ctx.createOscillator();
      const cavernLfoGain = this.ctx.createGain();
      cavernLfo.type = 'sine';
      cavernLfo.frequency.value = 0.09;
      cavernLfoGain.gain.value = 34;
      cavernLfo.connect(cavernLfoGain);
      cavernLfoGain.connect(cavernFilter.frequency);
      const cavernGain = this.ctx.createGain();
      cavernGain.gain.value = this.inCavern ? 0.11 : 0.0001;
      cavernSrc.connect(cavernFilter);
      cavernFilter.connect(cavernGain);
      cavernGain.connect(this.masterGain);
      cavernSrc.start();
      cavernLfo.start();
      this.cavernDroneSource = cavernSrc;
      this.cavernDroneFilter = cavernFilter;
      this.cavernDroneLfo = cavernLfo;
      this.cavernDroneGain = cavernGain;
      this.lastCavernDroneGainTarget = this.inCavern ? 0.11 : 0.0001;

      // 5b. Lightweight 4-node cavern echo delay bus for water drips, crystal sighs & wet stone footsteps
      const echoIn = this.ctx.createGain();
      echoIn.gain.value = 1.0;
      const echoDelay = this.ctx.createDelay(0.6);
      echoDelay.delayTime.value = 0.26;
      const echoFilter = this.ctx.createBiquadFilter();
      echoFilter.type = 'lowpass';
      echoFilter.frequency.value = 1750;
      const echoFeedback = this.ctx.createGain();
      echoFeedback.gain.value = 0.42;
      const echoOut = this.ctx.createGain();
      echoOut.gain.value = this.inCavern ? 0.42 : 0.0001;
      echoIn.connect(echoDelay);
      echoDelay.connect(echoFilter);
      echoFilter.connect(echoFeedback);
      echoFeedback.connect(echoDelay);
      echoFilter.connect(echoOut);
      echoOut.connect(this.masterGain);
      this.cavernEchoIn = echoIn;
      this.cavernEchoDelay = echoDelay;
      this.cavernEchoFilter = echoFilter;
      this.cavernEchoFeedback = echoFeedback;
      this.cavernEchoOut = echoOut;
      this.lastCavernEchoOutTarget = this.inCavern ? 0.42 : 0.0001;

      if (this.inCavern) {
        this.applyCavernAudioRouting();
        this.setJailPresence(this.lastJailHasPrisoners);
      }
    } catch {
      // Ignore if audio context blocked
    }
  }

  /**
   * Lookahead Web Audio music sequencer driving QQ Land's adaptive soundtrack.
   * Transitions seamlessly between cozy Golden Meadow harp/kalimba, dreamy Starlit Dusk celesta,
   * and playful sneaky Bandit pizzicato chase music.
   */
  public tickMusic(mood: QQMusicMood, isTitle = false, banditDistanceMeters = 24): void {
    this.lastIsTitle = isTitle;
    this.banditDistanceMeters = banditDistanceMeters;
    if (mood !== this.musicMood) {
      const prevMood = this.musicMood;
      this.musicMood = mood;
      if (prevMood === 'party' && mood !== 'party') {
        this.stopPartyTrack(false);
      }
      if (prevMood === 'bandit' && mood !== 'bandit') {
        this.stopBanditTrack(false);
      }
      if (this.ctx && this.musicFilter) {
        const cutoff =
          mood === 'party' ? 4800 : mood === 'dusk' ? 2700 : mood === 'bandit' ? 3900 : 3400;
        this.musicFilter.frequency.setTargetAtTime(cutoff, this.ctx.currentTime, 0.25);
      }
    }

    if (
      !this.ctx ||
      !this.musicFilter ||
      !this.musicGain ||
      !this.unlocked ||
      this.muted ||
      this.paused ||
      !this.musicEnabled
    ) {
      this.musicActive = false;
      this.nextMusicTime = 0;
      this.stopPartyTrack(true);
      this.stopMenuTrack(true, false);
      this.stopBanditTrack(true);
      this.applyMusicGain(isTitle);
      this.applyPartyTrackGain(isTitle);
      this.applyMenuTrackGain(isTitle);
      this.applyBanditTrackDynamics(isTitle);
      return;
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }

    // Main Menu / Title Screen plays SciCodeDev's cozy RPG town theme (CC0) and releases decoded
    // PCM RAM upon entering gameplay to keep iPad Safari memory lean.
    if (isTitle) {
      if (this.partyTrackSource) {
        this.stopPartyTrack(false);
      }
      if (this.banditTrackSource) {
        this.stopBanditTrack(false);
      }
      if (this.menuTrackStatus === 'idle') {
        this.ensureMenuTrackLoaded();
      }
      if (this.menuTrackStatus === 'ready') {
        if (!this.menuTrackSource) {
          this.startMenuTrackSource();
        }
        this.applyMusicGain(true);
        this.applyPartyTrackGain(true);
        this.applyMenuTrackGain(true);
        this.applyBanditTrackDynamics(true);
        this.musicActive = true;
        return;
      }
      if (this.menuTrackStatus === 'loading') {
        this.applyMusicGain(true);
        this.applyPartyTrackGain(true);
        this.applyMenuTrackGain(true);
        this.applyBanditTrackDynamics(true);
        this.musicActive = true;
        return;
      }
    } else if (this.menuTrackSource || this.menuTrackBuffer) {
      this.stopMenuTrack(false, true);
    }

    // End-game celebration plays the real MP3 track ("Teaser Background Music" by Migfus20, CC BY 4.0)
    // and only falls back to procedural party synth if the MP3 cannot load or decode.
    if (this.musicMood === 'party' && !isTitle) {
      if (this.banditTrackSource) {
        this.stopBanditTrack(false);
      }
      if (this.partyTrackStatus === 'idle') {
        this.ensurePartyTrackLoaded();
      }
      if (this.partyTrackStatus === 'ready') {
        if (!this.partyTrackSource) {
          this.startPartyTrackSource();
        }
        this.applyMusicGain(isTitle);
        this.applyPartyTrackGain(isTitle);
        this.applyMenuTrackGain(isTitle);
        this.applyBanditTrackDynamics(isTitle);
        this.musicActive = true;
        return;
      }
      if (this.partyTrackStatus === 'loading') {
        this.applyMusicGain(isTitle);
        this.applyPartyTrackGain(isTitle);
        this.applyMenuTrackGain(isTitle);
        this.applyBanditTrackDynamics(isTitle);
        this.musicActive = true;
        return;
      }
    } else if (this.partyTrackSource) {
      this.stopPartyTrack(false);
    }

    // Preload the Bandit chase bass-line loop in Classic Mode once Umbra Snatch prowls within 55m
    // so the bass line kicks in instantly with zero latency the moment a chase starts (0 RAM in Cozy Mode).
    if (
      !isTitle &&
      this.banditTrackStatus === 'idle' &&
      Number.isFinite(banditDistanceMeters) &&
      banditDistanceMeters < 55
    ) {
      this.ensureBanditTrackLoaded();
    }

    // Bandit chase plays PearceWilsonKing's CC0 chase loop, swelling louder & brighter as Bandit closes in!
    if (this.musicMood === 'bandit' && !isTitle) {
      if (this.banditTrackStatus === 'idle') {
        this.ensureBanditTrackLoaded();
      }
      if (this.banditTrackStatus === 'ready') {
        if (!this.banditTrackSource) {
          this.startBanditTrackSource();
        }
        this.applyMusicGain(isTitle);
        this.applyPartyTrackGain(isTitle);
        this.applyMenuTrackGain(isTitle);
        this.applyBanditTrackDynamics(isTitle);
        this.musicActive = true;
        return;
      }
      if (this.banditTrackStatus === 'loading') {
        this.applyMusicGain(isTitle);
        this.applyPartyTrackGain(isTitle);
        this.applyMenuTrackGain(isTitle);
        this.applyBanditTrackDynamics(isTitle);
        this.musicActive = true;
        return;
      }
    } else if (this.banditTrackSource) {
      this.stopBanditTrack(false);
    }

    this.applyMusicGain(isTitle);
    this.applyPartyTrackGain(isTitle);
    this.applyMenuTrackGain(isTitle);
    this.applyBanditTrackDynamics(isTitle);
    const now = this.ctx.currentTime;

    if (this.nextMusicTime <= 0 || this.nextMusicTime < now - 0.35) {
      this.nextMusicTime = now + 0.04;
    }

    this.musicActive = true;
    const lookaheadEnd = now + 0.14;
    let scheduled = 0;

    while (this.nextMusicTime < lookaheadEnd && scheduled < 4) {
      const frame = getMusicStepEvents(this.musicMood, this.musicStep);
      const t = this.nextMusicTime;

      if (frame.melodyMidi !== null) {
        this.playMusicMelodyNote(
          frame.melodyMidi,
          frame.melodyVel,
          frame.melodyBeats * frame.stepSec,
          t,
          this.musicMood,
        );
      }
      if (frame.arpMidi !== null) {
        this.playMusicArpNote(frame.arpMidi, frame.arpVel, t, this.musicMood);
      }
      if (frame.bassMidi !== null) {
        this.playMusicBassNote(
          frame.bassMidi,
          frame.bassVel,
          frame.stepSec * 2.2,
          t,
          this.musicMood,
        );
      }
      if (frame.padMidis && frame.padMidis.length > 0) {
        this.playMusicPadChord(frame.padMidis, frame.stepSec * 7.6, t, this.musicMood);
      }
      if (frame.percAccent > 0) {
        this.playMusicPerc(frame.percAccent === 2 ? 'wood' : 'soft', t, this.musicMood);
      }

      this.nextMusicTime += frame.stepSec;
      this.musicStep = (this.musicStep + 1) % 64;
      scheduled++;
    }
  }

  private playMusicMelodyNote(
    midi: number,
    velocity: number,
    durSec: number,
    t0: number,
    mood: QQMusicMood,
  ): void {
    if (!this.ctx || !this.musicFilter) return;
    const freq = midiToFreq(midi);
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const harmonicGain = this.ctx.createGain();

    if (mood === 'party') {
      // Bright festival brass-marimba + sparkling glockenspiel harmonic lead!
      osc1.type = 'triangle';
      osc2.type = 'sawtooth';
      osc1.frequency.setValueAtTime(freq, t0);
      osc2.frequency.setValueAtTime(freq * 2, t0);
      harmonicGain.gain.value = 0.22;
    } else if (mood === 'dusk') {
      // Crystalline music-box celesta tone
      osc1.type = 'sine';
      osc2.type = 'sine';
      osc1.frequency.setValueAtTime(freq, t0);
      osc2.frequency.setValueAtTime(freq * 2, t0);
      harmonicGain.gain.value = 0.22;
    } else if (mood === 'bandit') {
      // Cheeky staccato pizzicato woodwind pluck
      osc1.type = 'triangle';
      osc2.type = 'sawtooth';
      osc1.frequency.setValueAtTime(freq, t0);
      osc2.frequency.setValueAtTime(freq * 1.003, t0);
      harmonicGain.gain.value = 0.11;
    } else {
      // Warm pastoral harp + wooden marimba-celesta lead
      osc1.type = 'triangle';
      osc2.type = 'sine';
      osc1.frequency.setValueAtTime(freq, t0);
      osc2.frequency.setValueAtTime(freq * 2, t0);
      harmonicGain.gain.value = 0.24;
    }

    const peak = velocity * (mood === 'party' ? 0.24 : mood === 'dusk' ? 0.18 : 0.2);
    const attack = mood === 'bandit' || mood === 'party' ? 0.008 : 0.015;
    const release = Math.max(0.16, durSec * (mood === 'bandit' ? 0.72 : mood === 'party' ? 0.92 : 1.08));

    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(peak, t0 + attack);
    gain.gain.exponentialRampToValueAtTime(peak * 0.42, t0 + Math.min(release * 0.45, 0.24));
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + release);

    osc1.connect(gain);
    osc2.connect(harmonicGain);
    harmonicGain.connect(gain);
    gain.connect(this.musicFilter);

    osc1.start(t0);
    osc2.start(t0);
    osc1.stop(t0 + release + 0.04);
    osc2.stop(t0 + release + 0.04);
  }

  private playMusicArpNote(midi: number, velocity: number, t0: number, mood: QQMusicMood): void {
    if (!this.ctx || !this.musicFilter) return;
    const freq = midiToFreq(midi);
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = mood === 'bandit' || mood === 'party' ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(freq, t0);

    const peak = velocity * (mood === 'party' ? 0.16 : 0.13);
    const decay = mood === 'dusk' ? 0.34 : mood === 'bandit' ? 0.14 : mood === 'party' ? 0.18 : 0.24;
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(peak, t0 + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + decay);

    osc.connect(gain);
    gain.connect(this.musicFilter);
    osc.start(t0);
    osc.stop(t0 + decay + 0.03);
  }

  private playMusicBassNote(
    midi: number,
    velocity: number,
    durSec: number,
    t0: number,
    mood: QQMusicMood,
  ): void {
    if (!this.ctx || !this.musicFilter) return;
    const freq = midiToFreq(midi);
    const osc = this.ctx.createOscillator();
    const sub = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const subGain = this.ctx.createGain();

    osc.type = 'triangle';
    sub.type = 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    sub.frequency.setValueAtTime(freq * 0.5, t0);
    subGain.gain.value = mood === 'party' ? 0.34 : 0.25;

    const peak = velocity * (mood === 'party' ? 0.24 : mood === 'bandit' ? 0.2 : 0.18);
    const release = Math.max(0.16, durSec * (mood === 'bandit' || mood === 'party' ? 0.78 : 0.96));
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(peak, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + release);

    osc.connect(gain);
    sub.connect(subGain);
    subGain.connect(gain);
    gain.connect(this.musicFilter);

    osc.start(t0);
    sub.start(t0);
    osc.stop(t0 + release + 0.04);
    sub.stop(t0 + release + 0.04);
  }

  private playMusicPadChord(midis: readonly number[], durSec: number, t0: number, mood: QQMusicMood): void {
    if (!this.ctx || !this.musicFilter) return;
    const chordGain = this.ctx.createGain();
    const peak = mood === 'party' ? 0.078 : mood === 'dusk' ? 0.068 : mood === 'bandit' ? 0.048 : 0.062;
    chordGain.gain.setValueAtTime(0.0001, t0);
    chordGain.gain.linearRampToValueAtTime(peak, t0 + Math.min(0.45, durSec * 0.25));
    chordGain.gain.setValueAtTime(peak * 0.88, t0 + durSec * 0.7);
    chordGain.gain.exponentialRampToValueAtTime(0.0001, t0 + durSec + 0.25);
    chordGain.connect(this.musicFilter);

    midis.forEach((m, idx) => {
      const osc = this.ctx!.createOscillator();
      osc.type = idx === 0 ? 'sine' : 'triangle';
      const detune = (idx - 1) * 3.5;
      osc.frequency.setValueAtTime(midiToFreq(m), t0);
      osc.detune.setValueAtTime(detune, t0);
      osc.connect(chordGain);
      osc.start(t0);
      osc.stop(t0 + durSec + 0.3);
    });
  }

  private playMusicPerc(accent: 'soft' | 'wood', t0: number, mood: QQMusicMood): void {
    if (!this.ctx || !this.musicFilter) return;
    if (mood === 'party') {
      // Festival dance groove: punchy warm kick + crisp tambourine/clap snap!
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      if (accent === 'wood') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(145, t0);
        osc.frequency.exponentialRampToValueAtTime(46, t0 + 0.085);
        gain.gain.setValueAtTime(0.0001, t0);
        gain.gain.linearRampToValueAtTime(0.22, t0 + 0.005);
        gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.11);
      } else {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(1480, t0);
        osc.frequency.exponentialRampToValueAtTime(640, t0 + 0.038);
        gain.gain.setValueAtTime(0.0001, t0);
        gain.gain.linearRampToValueAtTime(0.068, t0 + 0.003);
        gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.048);
      }
      osc.connect(gain);
      gain.connect(this.musicFilter);
      osc.start(t0);
      osc.stop(t0 + 0.12);
      return;
    }

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const baseFreq = accent === 'wood' ? (mood === 'bandit' ? 680 : 540) : 290;
    osc.type = accent === 'wood' ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(baseFreq, t0);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.42, t0 + 0.045);

    const peak = accent === 'wood' ? (mood === 'bandit' ? 0.075 : 0.042) : 0.032;
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(peak, t0 + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.052);

    osc.connect(gain);
    gain.connect(this.musicFilter);
    osc.start(t0);
    osc.stop(t0 + 0.06);
  }

  /**
   * Joyful sparkling sky firework pop + rising shimmer chime for the Grand Sanctuary Party!
   */
  public playFireworkPop(x: number, y: number, z: number): void {
    if (!this.ctx || !this.masterGain || this.muted || this.paused) return;
    const now = this.ctx.currentTime;
    const panner = this.createPanner(x, y, z, 8, 52);
    panner.connect(this.masterGain);

    // Warm hollow firework thump
    const thump = this.ctx.createOscillator();
    const thumpGain = this.ctx.createGain();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(190, now);
    thump.frequency.exponentialRampToValueAtTime(52, now + 0.14);
    thumpGain.gain.setValueAtTime(0.001, now);
    thumpGain.gain.linearRampToValueAtTime(0.18, now + 0.008);
    thumpGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
    thump.connect(thumpGain);
    thumpGain.connect(panner);
    thump.start(now);
    thump.stop(now + 0.2);

    // Sparkling starburst shimmer notes
    const sparkleNotes = [1046.5, 1318.5, 1568.0, 2093.0];
    sparkleNotes.forEach((freq, idx) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      const t0 = now + 0.03 + idx * 0.045;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq * (0.97 + Math.random() * 0.06), t0);
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(0.065, t0 + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.26);
      osc.connect(gain);
      gain.connect(panner);
      osc.start(t0);
      osc.stop(t0 + 0.28);
    });
    window.setTimeout(() => panner.disconnect(), 600);
  }

  /**
   * Drives periodic atmospheric sounds: campfire ember crackles near the hearth,
   * melodic woodland songbirds during daytime, and distant owl hoots / crickets at dusk.
   */
  public tickAtmosphere(
    dt: number,
    timeOfDay: TimeOfDay,
    playerX: number,
    playerZ: number,
    fireFuelRatio: number,
    inCavern = false,
  ): void {
    if (!this.ctx || !this.masterGain || !this.unlocked || this.muted || this.paused) return;

    if (inCavern !== this.inCavern) {
      this.setCavernMode(inCavern);
    }

    if (inCavern) {
      // Stop idle surface water/winter loops cleanly once hushed underground
      if (this.creekWaterSource || this.waterfallWaterSource) {
        this.creekQuietSec += dt;
        if (this.creekQuietSec > 0.7) {
          this.stopWaterLoops();
          this.creekQuietSec = 0;
        }
      }
      if (this.winterWindSource) {
        this.winterWindQuietSec += dt;
        if (this.winterWindQuietSec > 0.7) {
          this.stopWinterWindLoop();
          this.winterWindQuietSec = 0;
        }
      }

      // Spatialized Minnaert-bubble water drips echoing off the cave walls (livelier near Central Echo Pool!)
      const poolDist = Math.hypot(playerX, playerZ - 2.5);
      const nearPool = poolDist < 14;
      this.cavernDripTimer -= dt;
      if (this.cavernDripTimer <= 0) {
        this.cavernDripTimer = nearPool
          ? 0.75 + Math.random() * 1.45
          : 1.35 + Math.random() * 2.1;
        const a = Math.random() * Math.PI * 2;
        const rad = nearPool ? 1.5 + Math.random() * 6.5 : 4.5 + Math.random() * 11.0;
        const dx = nearPool ? Math.cos(a) * rad : playerX + Math.cos(a) * rad;
        const dz = nearPool ? 2.5 + Math.sin(a) * rad : playerZ + Math.sin(a) * rad;
        this.playCavernWaterDrip(dx, 0.1, dz);
      }

      // Occasional soft crystalline harmonic resonance sigh in the Deep Vault & Echo Pool
      this.cavernShimmerTimer -= dt;
      if (this.cavernShimmerTimer <= 0) {
        this.cavernShimmerTimer = playerZ < -12 ? 5.5 + Math.random() * 5.0 : 8.5 + Math.random() * 6.5;
        this.playCavernCrystalSigh(playerZ < -12);
      }
      return;
    }

    const snowWeight = frostglenSnowWeightAt(playerX, playerZ);
    this.setCampfireLevel(fireFuelRatio);
    this.updateSpatialWaterAmbience(dt, playerX, playerZ);
    this.updateFrostglenWinterWind(dt, snowWeight);

    // Subtle spatial campfire wood crackle pops when close to lit hearth
    if (fireFuelRatio > 0.05 && Math.hypot(playerX, playerZ) < 24) {
      this.crackleTimer -= dt;
      if (this.crackleTimer <= 0) {
        this.crackleTimer = 0.22 + Math.random() * 0.65;
        this.playCampfireCrackle(fireFuelRatio);
      }
    }

    // Periodic ambient wildlife calls spatialized in the surrounding trees (hushed in wintry Frostglen)
    this.wildlifeTimer -= dt;
    if (this.wildlifeTimer <= 0) {
      this.wildlifeTimer = timeOfDay === 'starlit_dusk' ? 5.5 + Math.random() * 5.0 : 4.2 + Math.random() * 4.8;
      if (snowWeight < 0.45) {
        const angle = Math.random() * Math.PI * 2;
        const dist = 16 + Math.random() * 18;
        const wx = playerX + Math.cos(angle) * dist;
        const wz = playerZ + Math.sin(angle) * dist;
        if (timeOfDay === 'starlit_dusk') {
          if (Math.random() < 0.55) {
            this.playDistantOwlHoot(wx, 6, wz);
          } else {
            this.playCricketChirp(wx, 0.5, wz);
          }
        } else {
          this.playWoodlandSongbird(wx, 5.5, wz);
        }
      }
    }
  }

  private playCampfireCrackle(fuelRatio: number): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const panner = this.createPanner(
      (Math.random() - 0.5) * 1.1,
      0.9,
      (Math.random() - 0.5) * 1.1,
      3.5,
      24,
    );
    panner.connect(this.masterGain);

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    const base = 900 + Math.random() * 1600;
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 0.25, now + 0.032);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.055 * (0.4 + fuelRatio * 0.6), now + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.036);

    osc.connect(gain);
    gain.connect(panner);
    osc.start(now);
    osc.stop(now + 0.042);
    window.setTimeout(() => panner.disconnect(), 120);
  }

  private playWoodlandSongbird(x: number, y: number, z: number): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const panner = this.createPanner(x, y, z, 6, 48);
    panner.connect(this.masterGain);

    const motifs = [
      [1760, 2093, 2349],
      [1568, 1975, 1760],
      [2093, 2637, 2349, 2093],
    ];
    const motif = motifs[Math.floor(Math.random() * motifs.length)];
    motif.forEach((f, idx) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = 'sine';
      const t0 = now + idx * 0.11;
      const pitch = f * (0.94 + Math.random() * 0.12);
      osc.frequency.setValueAtTime(pitch, t0);
      osc.frequency.exponentialRampToValueAtTime(pitch * (idx % 2 === 0 ? 1.14 : 0.92), t0 + 0.08);
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(0.048, t0 + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.095);
      osc.connect(gain);
      gain.connect(panner);
      osc.start(t0);
      osc.stop(t0 + 0.11);
    });
    window.setTimeout(() => panner.disconnect(), 700);
  }

  private playDistantOwlHoot(x: number, y: number, z: number): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const panner = this.createPanner(x, y, z, 8, 54);
    panner.connect(this.masterGain);

    const hoots = [
      { offset: 0, dur: 0.34, freq: 392 },
      { offset: 0.44, dur: 0.22, freq: 370 },
      { offset: 0.74, dur: 0.42, freq: 349 },
    ];
    for (const h of hoots) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      const t0 = now + h.offset;
      osc.frequency.setValueAtTime(h.freq, t0);
      osc.frequency.exponentialRampToValueAtTime(h.freq * 0.93, t0 + h.dur);
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(0.07, t0 + 0.06);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + h.dur);
      osc.connect(gain);
      gain.connect(panner);
      osc.start(t0);
      osc.stop(t0 + h.dur + 0.03);
    }
    window.setTimeout(() => panner.disconnect(), 1450);
  }

  private playCricketChirp(x: number, y: number, z: number): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const panner = this.createPanner(x, y, z, 5, 36);
    panner.connect(this.masterGain);

    for (let i = 0; i < 4; i++) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      const t0 = now + i * 0.065;
      osc.frequency.setValueAtTime(4150 + (i % 2) * 140, t0);
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(0.025, t0 + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.05);
      osc.connect(gain);
      gain.connect(panner);
      osc.start(t0);
      osc.stop(t0 + 0.055);
    }
    window.setTimeout(() => panner.disconnect(), 500);
  }

  /**
   * Sudden tense jump-scare ambush stinger when the Bandit QQ leaps out from behind cover!
   */
  public playBanditAmbushStinger(x: number, y: number, z: number): void {
    if (!this.ctx || !this.masterGain || this.muted || this.paused) return;
    this.duckMusic(0.95);
    const now = this.ctx.currentTime;
    const panner = this.createPanner(x, y + 0.8, z, 5, 38);
    panner.connect(this.masterGain);

    // Sharp minor-second dissonance chord + deep sub-bass thump
    const freqs = [110, 233.08, 246.94, 493.88];
    freqs.forEach((f, idx) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = idx === 0 ? 'sine' : 'sawtooth';
      const filter = this.ctx!.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(idx === 0 ? 180 : 1400, now);
      filter.frequency.exponentialRampToValueAtTime(220, now + 0.52);

      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * (idx === 0 ? 0.55 : 0.94), now + 0.48);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(idx === 0 ? 0.32 : 0.14, now + 0.022);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.54);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(panner);
      osc.start(now);
      osc.stop(now + 0.58);
    });

    window.setTimeout(() => panner.disconnect(), 700);
  }

  private createWaterPanner(x: number, y: number, z: number): PannerNode {
    const panner = this.ctx!.createPanner();
    panner.panningModel = 'equalpower';
    panner.distanceModel = 'inverse';
    panner.refDistance = 18;
    panner.maxDistance = 80;
    panner.rolloffFactor = 0.12;
    if (panner.positionX) {
      panner.positionX.value = x;
      panner.positionY.value = y;
      panner.positionZ.value = z;
    } else {
      panner.setPosition(x, y, z);
    }
    return panner;
  }

  private createPanner(x: number, y: number, z: number, refDist = 2.5, maxDist = 34): PannerNode {
    const panner = this.ctx!.createPanner();
    panner.panningModel = 'HRTF';
    panner.distanceModel = 'inverse';
    panner.refDistance = refDist;
    panner.maxDistance = maxDist;
    panner.rolloffFactor = 1.35;
    if (panner.positionX) {
      panner.positionX.value = x;
      panner.positionY.value = y;
      panner.positionZ.value = z;
    } else {
      panner.setPosition(x, y, z);
    }
    return panner;
  }

  public updateListener(
    posX: number,
    posY: number,
    posZ: number,
    fwdX: number,
    fwdY: number,
    fwdZ: number,
  ): void {
    if (!this.ctx || !this.unlocked || this.muted || this.paused) return;
    // Skip redundant Web Audio updates when camera/player barely moved & write `.value` directly
    // instead of queuing 540 AudioParam timeline events per second!
    if (
      Math.abs(posX - this.lastListenerX) < 0.03 &&
      Math.abs(posY - this.lastListenerY) < 0.03 &&
      Math.abs(posZ - this.lastListenerZ) < 0.03 &&
      Math.abs(fwdX - this.lastListenerFx) < 0.015 &&
      Math.abs(fwdY - this.lastListenerFy) < 0.015 &&
      Math.abs(fwdZ - this.lastListenerFz) < 0.015
    ) {
      return;
    }
    this.lastListenerX = posX;
    this.lastListenerY = posY;
    this.lastListenerZ = posZ;
    this.lastListenerFx = fwdX;
    this.lastListenerFy = fwdY;
    this.lastListenerFz = fwdZ;

    const listener = this.ctx.listener;
    try {
      if (listener.positionX) {
        listener.positionX.value = posX;
        listener.positionY.value = posY;
        listener.positionZ.value = posZ;
        listener.forwardX.value = fwdX;
        listener.forwardY.value = fwdY;
        listener.forwardZ.value = fwdZ;
        if (!this.listenerUpInitialized) {
          this.listenerUpInitialized = true;
          listener.upX.value = 0;
          listener.upY.value = 1;
          listener.upZ.value = 0;
        }
      } else {
        listener.setPosition(posX, posY, posZ);
        listener.setOrientation(fwdX, fwdY, fwdZ, 0, 1, 0);
      }
    } catch {
      // Some minimal browser environments throw on listener orientation updates
    }
  }

  /** Spatialized adorable chirp emitted by a nearby hidden or revealed QQ in 3D space! */
  public playSpatialQQChirp(x: number, y: number, z: number, rarity: Rarity): void {
    if (!this.ctx || !this.masterGain || this.muted || this.paused) return;
    const now = this.ctx.currentTime;
    const panner = this.createPanner(x, y, z, 2.8, 28);
    panner.connect(this.masterGain);

    const baseFreqs: Record<Rarity, number[]> = {
      common: [587.3, 783.9],
      uncommon: [659.3, 880.0],
      rare: [783.9, 1046.5, 1174.7],
      legendary: [880.0, 1108.7, 1318.5],
      divine: [987.8, 1318.5, 1568.0, 1975.5],
    };
    const notes = baseFreqs[rarity];

    notes.forEach((freq, idx) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = rarity === 'divine' || rarity === 'rare' ? 'sine' : 'triangle';
      const t0 = now + idx * 0.085;
      const jitter = 0.97 + Math.random() * 0.06;
      osc.frequency.setValueAtTime(freq * jitter, t0);
      osc.frequency.exponentialRampToValueAtTime(freq * jitter * 1.12, t0 + 0.11);

      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(0.16, t0 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.22);

      osc.connect(gain);
      gain.connect(panner);
      osc.start(t0);
      osc.stop(t0 + 0.24);
    });

    window.setTimeout(() => panner.disconnect(), 700);
  }

  /** Spatialized hazard telegraph & eruption sound in 3D space. */
  public playSpatialHazard(x: number, y: number, z: number, kind: HazardKind, isTelegraph: boolean): void {
    if (!this.ctx || !this.masterGain || this.muted || this.paused) return;
    const now = this.ctx.currentTime;
    const panner = this.createPanner(x, y, z, 3.2, 30);
    panner.connect(this.masterGain);

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    if (kind === 'steam_geyser') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(isTelegraph ? 140 : 280, now);
      osc.frequency.exponentialRampToValueAtTime(isTelegraph ? 260 : 85, now + 0.35);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(isTelegraph ? 0.09 : 0.22, now + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    } else if (kind === 'spore_bloom') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(isTelegraph ? 180 : 120, now);
      osc.frequency.exponentialRampToValueAtTime(isTelegraph ? 320 : 68, now + 0.4);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(isTelegraph ? 0.1 : 0.2, now + 0.06);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
    } else {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(isTelegraph ? 420 : 880, now);
      osc.frequency.exponentialRampToValueAtTime(isTelegraph ? 760 : 220, now + 0.32);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(isTelegraph ? 0.1 : 0.24, now + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
    }

    osc.connect(gain);
    gain.connect(panner);
    osc.start(now);
    osc.stop(now + 0.45);
    window.setTimeout(() => panner.disconnect(), 550);
  }

  /** Spatialized procedural cavern water-drip "bloop" (upward Minnaert bubble chirp + echo send). */
  private playCavernWaterDrip(x: number, y: number, z: number): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const panner = this.createPanner(x, y, z, 4.0, 32);
    panner.connect(this.masterGain);
    if (this.cavernEchoIn) {
      panner.connect(this.cavernEchoIn);
    }

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    const startFreq = 640 + Math.random() * 680;
    const dur = 0.048 + Math.random() * 0.028;
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(startFreq * (2.05 + Math.random() * 0.45), now + dur);

    const peak = 0.055 + Math.random() * 0.045;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peak, now + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur + 0.025);

    osc.connect(gain);
    gain.connect(panner);
    osc.onended = () => {
      osc.disconnect();
      gain.disconnect();
      panner.disconnect();
    };
    osc.start(now);
    osc.stop(now + dur + 0.035);
  }

  /** Soft shimmering crystalline chord sigh echoing subtly inside Prism Grotto. */
  private playCavernCrystalSigh(inVault: boolean): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const roots = inVault ? [523.25, 587.33, 659.25] : [440, 493.88, 523.25];
    const root = roots[Math.floor(Math.random() * roots.length)];
    [root, root * 1.498].forEach((freq, idx) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.linearRampToValueAtTime(freq * (idx === 0 ? 1.004 : 0.996), now + 2.4);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(inVault ? 0.022 : 0.014, now + 0.85);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.55);
      osc.connect(gain);
      gain.connect(this.masterGain!);
      if (this.cavernEchoIn) gain.connect(this.cavernEchoIn);
      osc.onended = () => {
        osc.disconnect();
        gain.disconnect();
      };
      osc.start(now);
      osc.stop(now + 2.6);
    });
  }

  public playFootstep(
    isStone: boolean,
    surface: 'default' | 'cavern_rock' | 'puddle' = 'default',
  ): void {
    if (!this.ctx || !this.masterGain || this.muted || this.paused) return;
    const now = this.ctx.currentTime;
    const jitter = 0.9 + Math.random() * 0.2;

    if (surface === 'puddle') {
      // Soft wet splashy puddle step (bandpass-filtered noise + tiny bubble pop)
      if (this.sharedNoiseBuf) {
        const src = this.ctx.createBufferSource();
        src.buffer = this.sharedNoiseBuf;
        const filt = this.ctx.createBiquadFilter();
        filt.type = 'bandpass';
        filt.frequency.setValueAtTime(1150 * jitter, now);
        filt.frequency.exponentialRampToValueAtTime(520 * jitter, now + 0.095);
        filt.Q.value = 1.6;
        const ng = this.ctx.createGain();
        ng.gain.setValueAtTime(0.0001, now);
        ng.gain.linearRampToValueAtTime(0.09, now + 0.008);
        ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
        src.connect(filt);
        filt.connect(ng);
        ng.connect(this.masterGain);
        if (this.inCavern && this.cavernEchoIn) ng.connect(this.cavernEchoIn);
        src.onended = () => {
          src.disconnect();
          filt.disconnect();
          ng.disconnect();
        };
        src.start(now, Math.random() * 1.5, 0.12);
      }
      const pop = this.ctx.createOscillator();
      const pg = this.ctx.createGain();
      pop.type = 'sine';
      pop.frequency.setValueAtTime(380 * jitter, now);
      pop.frequency.exponentialRampToValueAtTime(860 * jitter, now + 0.042);
      pg.gain.setValueAtTime(0.0001, now);
      pg.gain.linearRampToValueAtTime(0.032, now + 0.005);
      pg.gain.exponentialRampToValueAtTime(0.0001, now + 0.05);
      pop.connect(pg);
      pg.connect(this.masterGain);
      if (this.inCavern && this.cavernEchoIn) pg.connect(this.cavernEchoIn);
      pop.onended = () => {
        pop.disconnect();
        pg.disconnect();
      };
      pop.start(now);
      pop.stop(now + 0.055);
      return;
    }

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const isCavernRock = surface === 'cavern_rock';
    const pitch = (isCavernRock ? 235 : isStone ? 165 : 108) * jitter;
    osc.type = isStone || isCavernRock ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(pitch, now);
    osc.frequency.exponentialRampToValueAtTime(pitch * (isCavernRock ? 0.38 : 0.45), now + 0.055);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(isCavernRock ? 0.068 : 0.075, now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (isCavernRock ? 0.06 : 0.07));

    osc.connect(gain);
    gain.connect(this.masterGain);
    if (isCavernRock && this.cavernEchoIn) {
      const send = this.ctx.createGain();
      send.gain.value = 0.28;
      gain.connect(send);
      send.connect(this.cavernEchoIn);
      osc.onended = () => {
        osc.disconnect();
        gain.disconnect();
        send.disconnect();
      };
    } else {
      osc.onended = () => {
        osc.disconnect();
        gain.disconnect();
      };
    }
    osc.start(now);
    osc.stop(now + 0.08);
  }

  /** Crisp, airy ice-skate blade glide & edge-carve scrape on Frostglen's frozen skating pond. */
  public playIceSkateGlide(intensity = 0.7, isCarve = false): void {
    if (!this.ctx || !this.masterGain || this.muted || this.paused) return;
    const now = this.ctx.currentTime;
    const dur = isCarve ? 0.22 : 0.14;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const t = i / len;
      const env = Math.sin(t * Math.PI) * (1 - t * 0.35);
      ch[i] = (Math.random() * 2 - 1) * env;
    }

    const src = this.ctx.createBufferSource();
    src.buffer = buf;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    const startFreq = isCarve ? 3900 : 2850 + Math.random() * 450;
    const endFreq = isCarve ? 1850 : 2300;
    filter.frequency.setValueAtTime(startFreq, now);
    filter.frequency.exponentialRampToValueAtTime(endFreq, now + dur);
    filter.Q.value = isCarve ? 2.4 : 3.2;

    const gain = this.ctx.createGain();
    const peak = (isCarve ? 0.14 : 0.075) * Math.max(0.35, Math.min(1.15, intensity));
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peak, now + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(now);
    src.stop(now + dur + 0.01);

    // Subtle crystalline ice chime glint on hard edge carves
    if (isCarve) {
      const chime = this.ctx.createOscillator();
      const cGain = this.ctx.createGain();
      chime.type = 'sine';
      chime.frequency.setValueAtTime(2550 + Math.random() * 350, now);
      chime.frequency.exponentialRampToValueAtTime(1950, now + 0.14);
      cGain.gain.setValueAtTime(0.0001, now);
      cGain.gain.linearRampToValueAtTime(0.028 * Math.min(1, intensity), now + 0.015);
      cGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.15);
      chime.connect(cGain);
      cGain.connect(this.masterGain);
      chime.start(now);
      chime.stop(now + 0.16);
    }
  }

  public playJump(boosted: boolean): void {
    if (!this.ctx || !this.masterGain || this.muted || this.paused) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(boosted ? 280 : 210, now);
    osc.frequency.exponentialRampToValueAtTime(boosted ? 660 : 410, now + 0.16);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.14, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.19);
  }

  public playPropRustle(): void {
    if (!this.ctx || !this.masterGain || this.muted || this.paused) return;
    const now = this.ctx.currentTime;
    const freqs = [240, 310, 390];
    freqs.forEach((f, idx) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = 'triangle';
      const t0 = now + idx * 0.04;
      osc.frequency.setValueAtTime(f, t0);
      osc.frequency.exponentialRampToValueAtTime(f * 1.25, t0 + 0.09);
      gain.gain.setValueAtTime(0.001, t0);
      gain.gain.linearRampToValueAtTime(0.11, t0 + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.11);
      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(t0);
      osc.stop(t0 + 0.12);
    });
  }

  public playCaptureFanfare(rarity: Rarity): void {
    if (!this.ctx || !this.masterGain || this.muted || this.paused) return;
    this.duckMusic(1.15);
    const now = this.ctx.currentTime;
    const chords: Record<Rarity, number[]> = {
      common: [523.25, 659.25, 783.99],
      uncommon: [523.25, 659.25, 783.99, 1046.5],
      rare: [587.33, 739.99, 880.0, 1174.66],
      legendary: [523.25, 659.25, 783.99, 987.77, 1318.51],
      divine: [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98],
    };
    const notes = chords[rarity];
    notes.forEach((freq, i) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = i >= 3 ? 'sine' : 'triangle';
      const t0 = now + i * 0.075;
      osc.frequency.setValueAtTime(freq, t0);
      gain.gain.setValueAtTime(0.001, t0);
      gain.gain.linearRampToValueAtTime(0.18, t0 + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.45);
      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(t0);
      osc.stop(t0 + 0.48);
    });
  }

  public playAbilityCast(): void {
    if (!this.ctx || !this.masterGain || this.muted || this.paused) return;
    const now = this.ctx.currentTime;
    [440, 659.25, 880].forEach((f, i) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = 'sine';
      const t0 = now + i * 0.055;
      osc.frequency.setValueAtTime(f, t0);
      osc.frequency.exponentialRampToValueAtTime(f * 1.15, t0 + 0.22);
      gain.gain.setValueAtTime(0.001, t0);
      gain.gain.linearRampToValueAtTime(0.14, t0 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.28);
      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(t0);
      osc.stop(t0 + 0.3);
    });
  }

  public playDamage(): void {
    if (!this.ctx || !this.masterGain || this.muted || this.paused) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.25);
    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.3);
  }

  public playHeal(): void {
    if (!this.ctx || !this.masterGain || this.muted || this.paused) return;
    const now = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = 'sine';
      const t0 = now + idx * 0.06;
      osc.frequency.setValueAtTime(f, t0);
      gain.gain.setValueAtTime(0.001, t0);
      gain.gain.linearRampToValueAtTime(0.12, t0 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.3);
      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(t0);
      osc.stop(t0 + 0.32);
    });
  }

  /** Cheerful springy trampoline boing + sparkle chime when bouncing off a giant mushroom cap! */
  public playMushroomBounce(): void {
    if (!this.ctx || !this.masterGain || this.muted || this.paused) return;
    const now = this.ctx.currentTime;

    // Elastic spring boing pitch sweep
    const boing = this.ctx.createOscillator();
    const boingGain = this.ctx.createGain();
    boing.type = 'sine';
    boing.frequency.setValueAtTime(175, now);
    boing.frequency.exponentialRampToValueAtTime(590, now + 0.14);
    boing.frequency.exponentialRampToValueAtTime(420, now + 0.22);
    boing.frequency.exponentialRampToValueAtTime(720, now + 0.3);
    boingGain.gain.setValueAtTime(0.001, now);
    boingGain.gain.linearRampToValueAtTime(0.22, now + 0.018);
    boingGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.34);
    boing.connect(boingGain);
    boingGain.connect(this.masterGain);
    boing.start(now);
    boing.stop(now + 0.36);

    // Bright spore shimmer sparkle notes
    [880, 1174.66, 1567.98].forEach((freq, idx) => {
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = 'triangle';
      const t0 = now + 0.04 + idx * 0.045;
      osc.frequency.setValueAtTime(freq, t0);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(0.08, t0 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.22);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(t0);
      osc.stop(t0 + 0.24);
    });
  }

  /** Joyful upbeat celebratory chime arpeggio for the 5-second mini-celebration dance on Campfire banking! */
  public playMiniCelebrationChime(): void {
    if (!this.ctx || !this.masterGain || this.muted || this.paused) return;
    this.duckMusic(1.3);
    const now = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5, 987.77, 1318.51];
    notes.forEach((freq, idx) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = idx % 2 === 0 ? 'triangle' : 'sine';
      const t0 = now + idx * 0.082;
      osc.frequency.setValueAtTime(freq, t0);
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(0.16, t0 + 0.018);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.42);
      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(t0);
      osc.stop(t0 + 0.45);
    });
  }

  /** Bright festival fanfare played when triggering "Encore Dance!" during the Grand Sanctuary Party. */
  public playEncoreFanfare(): void {
    if (!this.ctx || !this.masterGain || this.muted || this.paused) return;
    this.duckMusic(0.75);
    const now = this.ctx.currentTime;
    const fanfare = [587.33, 739.99, 880.0, 1174.66, 1479.98];
    fanfare.forEach((freq, idx) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = 'triangle';
      const t0 = now + idx * 0.068;
      osc.frequency.setValueAtTime(freq, t0);
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(0.17, t0 + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.36);
      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(t0);
      osc.stop(t0 + 0.39);
    });
  }

  /** Cozy playful chirps & happy dinner-table chatter from the little otter family inside their cottage. */
  public playOtterFamilyChatter(x: number, y: number, z: number): void {
    if (!this.ctx || !this.masterGain || this.muted || this.paused) return;
    const now = this.ctx.currentTime;
    const panner = this.createPanner(x, y + 1.3, z, 2.2, 22);
    panner.connect(this.masterGain);

    const chirps = [
      { t: 0.0, f0: 520, f1: 680, dur: 0.09, vol: 0.09 },
      { t: 0.14, f0: 780, f1: 990, dur: 0.08, vol: 0.085 },
      { t: 0.27, f0: 620, f1: 540, dur: 0.1, vol: 0.075 },
      { t: 0.42, f0: 920, f1: 1180, dur: 0.07, vol: 0.08 },
    ];
    for (const c of chirps) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      const t0 = now + c.t;
      osc.frequency.setValueAtTime(c.f0, t0);
      osc.frequency.exponentialRampToValueAtTime(c.f1, t0 + c.dur);
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(c.vol, t0 + 0.014);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + c.dur + 0.02);
      osc.connect(gain);
      gain.connect(panner);
      osc.start(t0);
      osc.stop(t0 + c.dur + 0.03);
    }
    window.setTimeout(() => panner.disconnect(), 750);
  }

  private ensureWaterSplashLoaded(): void {
    if (!this.ctx || this.waterSplashStatus !== 'idle') return;
    if (typeof fetch !== 'function') {
      this.waterSplashStatus = 'failed';
      return;
    }
    this.waterSplashStatus = 'loading';
    const sessionId = this.audioSessionId;
    const ctx = this.ctx;
    const url = resolvePublicAudioUrl(WATER_SPLASH_TRACK_PATH);

    void fetch(url)
      .then((res) => {
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        return res.arrayBuffer();
      })
      .then((arr) => {
        if (sessionId !== this.audioSessionId || this.ctx !== ctx) {
          return null;
        }
        return this.decodeAudioBuffer(ctx, arr);
      })
      .then((buffer) => {
        if (!buffer || sessionId !== this.audioSessionId || this.ctx !== ctx) {
          return;
        }
        this.waterSplashBuffer = buffer;
        this.waterSplashStatus = 'ready';
      })
      .catch(() => {
        if (sessionId !== this.audioSessionId) return;
        this.waterSplashStatus = 'failed';
      });
  }

  /**
   * Plays the real CC0 water splash SFX when stepping or jumping into Crystal Creek,
   * Rainbow Waterfall Cove, or the Sunspire Desert Oasis pool (with procedural fallback).
   */
  public playWaterEntrySplash(intensity = 0.7): void {
    if (!this.ctx || !this.masterGain || this.muted || this.paused) return;
    const now = this.ctx.currentTime;
    const clamped = Math.max(0.35, Math.min(1.0, intensity));

    if (this.waterSplashBuffer) {
      try {
        const src = this.ctx.createBufferSource();
        src.buffer = this.waterSplashBuffer;
        src.playbackRate.value = 0.94 + Math.random() * 0.13;
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.24 + 0.22 * clamped, now);
        src.connect(g);
        g.connect(this.masterGain);
        src.onended = () => {
          try {
            src.disconnect();
            g.disconnect();
          } catch {
            // Ignore cleanup errors
          }
        };
        src.start(now);
        return;
      } catch {
        // Fall through to procedural fallback
      }
    } else if (this.waterSplashStatus === 'idle') {
      this.ensureWaterSplashLoaded();
    }

    // Procedural water splash fallback while WAV finishes loading
    const len = Math.floor(this.ctx.sampleRate * 0.28);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const env = Math.pow(1 - i / len, 1.8);
      ch[i] = (Math.random() * 2 - 1) * env;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1350, now);
    filter.frequency.exponentialRampToValueAtTime(480, now + 0.26);
    filter.Q.value = 1.1;
    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(0.18 + 0.12 * clamped, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    src.connect(filter);
    filter.connect(nGain);
    nGain.connect(this.masterGain);
    src.start(now);
  }

  /** Crisp sparkling water-splash sound when scooping the Silver King Salmon out of Crystal Creek! */
  public playWaterSplash(): void {
    if (!this.ctx || !this.masterGain || this.muted || this.paused) return;
    const now = this.ctx.currentTime;
    this.playWaterEntrySplash(0.9);

    // Sparkling aqua droplet arpeggio celebrating the hero fish catch
    [659.25, 880, 1174.66, 1567.98].forEach((freq, i) => {
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = 'sine';
      const t0 = now + 0.04 + i * 0.055;
      osc.frequency.setValueAtTime(freq, t0);
      g.gain.setValueAtTime(0.001, t0);
      g.gain.linearRampToValueAtTime(0.14, t0 + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.26);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(t0);
      osc.stop(t0 + 0.28);
    });
  }

  /** Joyful flute-like QQ Parade Whistle trill (ascending to call QQs out, descending to send them home). */
  public playParadeWhistle(callingOut: boolean): void {
    if (!this.ctx || !this.masterGain || this.muted || this.paused) return;
    const now = this.ctx.currentTime;
    const notes = callingOut ? [987.77, 1318.51, 1567.98] : [1318.51, 987.77];
    notes.forEach((freq, i) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = 'sine';
      const t0 = now + i * 0.095;
      osc.frequency.setValueAtTime(freq * (callingOut ? 0.96 : 1.03), t0);
      osc.frequency.exponentialRampToValueAtTime(freq, t0 + 0.04);
      osc.frequency.exponentialRampToValueAtTime(freq * (callingOut ? 1.04 : 0.94), t0 + 0.14);
      gain.gain.setValueAtTime(0.001, t0);
      gain.gain.linearRampToValueAtTime(0.16, t0 + 0.018);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.18);
      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(t0);
      osc.stop(t0 + 0.2);
    });
  }

  /** Heavy forged-iron padlock clank and creaking dungeon hinge sweep when unlocking the Bandit Jail. */
  public playJailGateUnlock(): void {
    if (!this.ctx || !this.masterGain || this.muted || this.paused) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    // Dual metallic padlock snap pings
    for (const [offset, freq] of [
      [0, 620],
      [0.085, 890],
      [0.14, 410],
    ]) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      const t0 = now + offset;
      osc.frequency.setValueAtTime(freq, t0);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.48, t0 + 0.14);
      g.gain.setValueAtTime(0.001, t0);
      g.gain.linearRampToValueAtTime(0.18, t0 + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.16);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.onended = () => {
        osc.disconnect();
        g.disconnect();
      };
      osc.start(t0);
      osc.stop(t0 + 0.17);
    }
    // Low creaking iron gate hinge sweep
    const creak = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const cg = ctx.createGain();
    creak.type = 'sawtooth';
    const tc = now + 0.18;
    creak.frequency.setValueAtTime(118, tc);
    creak.frequency.linearRampToValueAtTime(192, tc + 0.34);
    creak.frequency.linearRampToValueAtTime(144, tc + 0.62);
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(340, tc);
    filter.Q.value = 6.5;
    cg.gain.setValueAtTime(0.001, tc);
    cg.gain.linearRampToValueAtTime(0.095, tc + 0.09);
    cg.gain.exponentialRampToValueAtTime(0.001, tc + 0.66);
    creak.connect(filter);
    filter.connect(cg);
    cg.connect(this.masterGain);
    creak.onended = () => {
      creak.disconnect();
      filter.disconnect();
      cg.disconnect();
    };
    creak.start(tc);
    creak.stop(tc + 0.68);
  }

  /** Ethereal shimmering crystal-portal warp sweep when crossing behind the Rainbow Waterfall. */
  public playPortalWarp(entering: boolean): void {
    if (!this.ctx || !this.masterGain || this.muted || this.paused) return;
    const now = this.ctx.currentTime;
    const notes = entering
      ? [392.0, 523.25, 659.25, 783.99, 1046.5, 1318.51]
      : [1046.5, 783.99, 659.25, 523.25, 659.25];
    notes.forEach((freq, i) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = i % 2 === 0 ? 'triangle' : 'sine';
      const t0 = now + i * 0.052;
      osc.frequency.setValueAtTime(freq * (entering ? 0.94 : 1.04), t0);
      osc.frequency.exponentialRampToValueAtTime(freq, t0 + 0.14);
      gain.gain.setValueAtTime(0.001, t0);
      gain.gain.linearRampToValueAtTime(0.125, t0 + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.44);
      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(t0);
      osc.stop(t0 + 0.46);
    });
  }

  public dispose(): void {
    this.audioSessionId++;
    this.stopPartyTrack(false);
    this.stopMenuTrack(false, true);
    this.stopBanditTrack(false);
    this.stopWaterLoops();
    this.stopWinterWindLoop();
    try {
      this.windSource?.stop();
      this.windLfo?.stop();
      this.fireSource?.stop();
      this.creekSource?.stop();
      this.jailSource?.stop();
      this.cavernDroneSource?.stop();
      this.cavernDroneLfo?.stop();
      this.windSource?.disconnect();
      this.windGain?.disconnect();
      this.winterWindGain?.disconnect();
      this.fireSource?.disconnect();
      this.fireGain?.disconnect();
      this.firePanner?.disconnect();
      this.creekSource?.disconnect();
      this.creekGain?.disconnect();
      this.creekWaterFilter?.disconnect();
      this.creekWaterGain?.disconnect();
      this.creekPanner?.disconnect();
      this.waterfallLowShelf?.disconnect();
      this.waterfallWaterFilter?.disconnect();
      this.waterfallWaterGain?.disconnect();
      this.waterfallPanner?.disconnect();
      this.jailSource?.disconnect();
      this.jailGain?.disconnect();
      this.jailPanner?.disconnect();
      this.cavernDroneSource?.disconnect();
      this.cavernDroneFilter?.disconnect();
      this.cavernDroneLfo?.disconnect();
      this.cavernDroneGain?.disconnect();
      this.cavernEchoIn?.disconnect();
      this.cavernEchoDelay?.disconnect();
      this.cavernEchoFilter?.disconnect();
      this.cavernEchoFeedback?.disconnect();
      this.cavernEchoOut?.disconnect();
      this.musicFilter?.disconnect();
      this.musicGain?.disconnect();
      this.partyTrackGain?.disconnect();
      this.menuTrackGain?.disconnect();
      this.banditTrackFilter?.disconnect();
      this.banditTrackGain?.disconnect();
      void this.ctx?.close();
    } catch {
      // Ignore cleanup errors
    }
    this.ctx = null;
    this.musicFilter = null;
    this.musicGain = null;
    this.partyTrackGain = null;
    this.partyTrackBuffer = null;
    this.partyTrackStatus = 'idle';
    this.menuTrackGain = null;
    this.menuTrackBuffer = null;
    this.menuTrackStatus = 'idle';
    this.banditTrackFilter = null;
    this.banditTrackGain = null;
    this.banditTrackBuffer = null;
    this.banditTrackStatus = 'idle';
    this.waterBuffer = null;
    this.waterStatus = 'idle';
    this.winterWindBuffer = null;
    this.winterWindStatus = 'idle';
    this.winterWindGain = null;
    this.waterSplashBuffer = null;
    this.waterSplashStatus = 'idle';
    this.creekWaterFilter = null;
    this.creekWaterGain = null;
    this.waterfallLowShelf = null;
    this.waterfallWaterFilter = null;
    this.waterfallWaterGain = null;
    this.waterfallPanner = null;
    this.sharedNoiseBuf = null;
    this.cavernDroneSource = null;
    this.cavernDroneFilter = null;
    this.cavernDroneLfo = null;
    this.cavernDroneGain = null;
    this.cavernEchoIn = null;
    this.cavernEchoDelay = null;
    this.cavernEchoFilter = null;
    this.cavernEchoFeedback = null;
    this.cavernEchoOut = null;
    this.musicActive = false;
    this.unlocked = false;
  }
}
