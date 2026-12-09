import type { HazardKind, Rarity, TimeOfDay } from '../game/types';
import { getMusicStepEvents, midiToFreq, type QQMusicMood } from '../game/qqMusicScore';

/**
 * 3D Spatial Audio Engine using Web Audio API (HRTF PannerNodes + procedural synthesis).
 * Features adaptive procedural QQ Land soundtrack (Golden Meadow harp/kalimba, Starlit Dusk celesta,
 * sneaky Bandit pizzicato chase), layered woodland breeze, spatialized Campfire crackling,
 * spatialized Crystal Creek water, eerie Bandit Jail wind drone, songbirds/owls, and SFX.
 */
export class SpatialAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicFilter: BiquadFilterNode | null = null;
  private musicGain: GainNode | null = null;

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

  private jailSource: AudioBufferSourceNode | null = null;
  private jailGain: GainNode | null = null;
  private jailPanner: PannerNode | null = null;
  private jailCoords = { x: 102, y: 2, z: -98 };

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
    }
    this.applyMusicGain(false);
  }

  public getMusicState(): { enabled: boolean; mood: QQMusicMood; step: number; active: boolean } {
    return {
      enabled: this.musicEnabled,
      mood: this.musicMood,
      step: this.musicStep,
      active: this.musicActive,
    };
  }

  /** Restarts the current music phrase cleanly from bar 1 (used by the Grand Party Encore button). */
  public resetMusicStep(): void {
    this.musicStep = 0;
    if (this.ctx) {
      this.nextMusicTime = this.ctx.currentTime + 0.03;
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
    let target = 0.0001;
    if (this.musicEnabled && !this.muted && !this.paused) {
      const base = this.musicMood === 'dusk' ? 0.36 : this.musicMood === 'bandit' ? 0.38 : 0.4;
      target = base * (isTitle ? 0.76 : 1.0) * (ducked ? 0.52 : 1.0);
    }
    if (Math.abs(target - this.lastMusicGainTarget) < 0.003) return;
    this.lastMusicGainTarget = target;
    this.musicGain.gain.cancelScheduledValues(now);
    this.musicGain.gain.setTargetAtTime(target, now, 0.09);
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

      this.unlocked = true;
      this.startAmbientLayers();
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

      // 3. Flowing Crystal Creek water localized in expanded South valley (0, -0.1, 82)
      const creekSrc = this.ctx.createBufferSource();
      creekSrc.buffer = noiseBuf;
      creekSrc.loop = true;
      const creekFilter = this.ctx.createBiquadFilter();
      creekFilter.type = 'bandpass';
      creekFilter.frequency.value = 1050;
      creekFilter.Q.value = 0.72;
      const creekGain = this.ctx.createGain();
      creekGain.gain.value = 0.24;
      const creekPanner = this.createPanner(0, -0.1, 82, 11.0, 68);
      creekSrc.connect(creekFilter);
      creekFilter.connect(creekGain);
      creekGain.connect(creekPanner);
      creekPanner.connect(this.masterGain);
      creekSrc.start();
      this.creekSource = creekSrc;
      this.creekGain = creekGain;
      this.creekPanner = creekPanner;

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
    } catch {
      // Ignore if audio context blocked
    }
  }

  /**
   * Lookahead Web Audio music sequencer driving QQ Land's adaptive soundtrack.
   * Transitions seamlessly between cozy Golden Meadow harp/kalimba, dreamy Starlit Dusk celesta,
   * and playful sneaky Bandit pizzicato chase music.
   */
  public tickMusic(mood: QQMusicMood, isTitle = false): void {
    if (mood !== this.musicMood) {
      this.musicMood = mood;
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
      this.applyMusicGain(isTitle);
      return;
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }

    this.applyMusicGain(isTitle);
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
  ): void {
    if (!this.ctx || !this.masterGain || !this.unlocked || this.muted || this.paused) return;

    this.setCampfireLevel(fireFuelRatio);

    // Subtle spatial campfire wood crackle pops when close to lit hearth
    if (fireFuelRatio > 0.05 && Math.hypot(playerX, playerZ) < 24) {
      this.crackleTimer -= dt;
      if (this.crackleTimer <= 0) {
        this.crackleTimer = 0.22 + Math.random() * 0.65;
        this.playCampfireCrackle(fireFuelRatio);
      }
    }

    // Periodic ambient wildlife calls spatialized in the surrounding trees
    this.wildlifeTimer -= dt;
    if (this.wildlifeTimer <= 0) {
      this.wildlifeTimer = timeOfDay === 'starlit_dusk' ? 5.5 + Math.random() * 5.0 : 4.2 + Math.random() * 4.8;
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

  public playFootstep(isStone: boolean): void {
    if (!this.ctx || !this.masterGain || this.muted || this.paused) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const pitch = (isStone ? 165 : 108) * (0.92 + Math.random() * 0.16);
    osc.type = isStone ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(pitch, now);
    osc.frequency.exponentialRampToValueAtTime(pitch * 0.45, now + 0.06);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.075, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.08);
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

  /** Crisp sparkling water-splash sound when scooping the Silver King Salmon out of Crystal Creek! */
  public playWaterSplash(): void {
    if (!this.ctx || !this.masterGain || this.muted || this.paused) return;
    const now = this.ctx.currentTime;

    // Short filtered noise splash burst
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
    filter.frequency.setValueAtTime(1400, now);
    filter.frequency.exponentialRampToValueAtTime(520, now + 0.26);
    filter.Q.value = 1.2;
    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(0.24, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    src.connect(filter);
    filter.connect(nGain);
    nGain.connect(this.masterGain);
    src.start(now);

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

  public dispose(): void {
    try {
      this.windSource?.stop();
      this.windLfo?.stop();
      this.fireSource?.stop();
      this.creekSource?.stop();
      this.jailSource?.stop();
      this.windSource?.disconnect();
      this.windGain?.disconnect();
      this.fireSource?.disconnect();
      this.fireGain?.disconnect();
      this.firePanner?.disconnect();
      this.creekSource?.disconnect();
      this.creekGain?.disconnect();
      this.creekPanner?.disconnect();
      this.jailSource?.disconnect();
      this.jailGain?.disconnect();
      this.jailPanner?.disconnect();
      this.musicFilter?.disconnect();
      this.musicGain?.disconnect();
      void this.ctx?.close();
    } catch {
      // Ignore cleanup errors
    }
    this.ctx = null;
    this.musicFilter = null;
    this.musicGain = null;
    this.musicActive = false;
    this.unlocked = false;
  }
}
