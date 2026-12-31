import type { GameMode } from './constants';

type Bus = GainNode;

const BASS_PATTERN = [73.42, 73.42, 146.83, 73.42, 87.31, 87.31, 130.81, 87.31, 65.41, 65.41, 130.81, 65.41, 58.27, 58.27, 116.54, 58.27];
const ARP_PATTERN = [293.66, 349.23, 440.0, 523.25, 587.33, 523.25, 440.0, 349.23, 293.66, 349.23, 440.0, 523.25, 698.46, 587.33, 523.25, 440.0];

/**
 * Vollständig prozedurale Audio-Engine (WebAudio):
 * Synthetisierte SFX (Schüsse, Treffer, Explosionen, Pickups, Alarm) und ein
 * dunkler Synth-Sequencer, der im Bosskampf schneller und dichter wird.
 */
export class AudioSystem {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  muted = false;
  private lastShot = 0;
  private nextNote = 0;
  private step = 0;

  ensure(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    const Ctor: typeof AudioContext | undefined =
      window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;

    const ctx = new Ctor();
    this.ctx = ctx;

    const master = ctx.createGain();
    master.gain.value = this.muted ? 0 : 0.82;
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -16;
    compressor.knee.value = 18;
    compressor.ratio.value = 5;
    compressor.attack.value = 0.003;
    compressor.release.value = 0.22;
    master.connect(compressor);
    compressor.connect(ctx.destination);
    this.master = master;

    const sfx = ctx.createGain();
    sfx.gain.value = 0.72;
    sfx.connect(master);
    this.sfxBus = sfx;

    const music = ctx.createGain();
    music.gain.value = 0.28;
    music.connect(master);
    this.musicBus = music;

    const length = Math.floor(ctx.sampleRate * 1.2);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    this.noiseBuffer = buffer;

    this.nextNote = ctx.currentTime + 0.08;
    if (ctx.state === 'suspended') void ctx.resume();
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.ctx && this.master) {
      this.master.gain.setTargetAtTime(muted ? 0 : 0.82, this.ctx.currentTime, 0.03);
      if (!muted) this.nextNote = this.ctx.currentTime + 0.05;
    }
  }

  suspendContext(): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    void ctx.suspend().catch(() => {});
  }

  resumeContext(): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'suspended') return;
    void ctx.resume().catch(() => {});
  }

  private tone(
    freq: number,
    freqEnd: number,
    type: OscillatorType,
    duration: number,
    gain: number,
    when = 0,
    filterFreq = 0,
    filterEnd = 0,
    bus: Bus | null = this.sfxBus,
  ): void {
    const ctx = this.ctx;
    if (!ctx || !bus) return;
    const t0 = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freq), t0);
    if (freqEnd !== freq) osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t0 + duration);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, t0);
    env.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t0 + 0.008);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);

    let last: AudioNode = osc;
    if (filterFreq > 0) {
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.Q.value = 0.9;
      filter.frequency.setValueAtTime(filterFreq, t0);
      if (filterEnd > 0) filter.frequency.exponentialRampToValueAtTime(Math.max(40, filterEnd), t0 + duration);
      osc.connect(filter);
      last = filter;
    }
    last.connect(env);
    env.connect(bus);
    osc.start(t0);
    osc.stop(t0 + duration + 0.04);
  }

  private noise(
    duration: number,
    gain: number,
    filterType: BiquadFilterType,
    freqStart: number,
    freqEnd: number,
    when = 0,
    bus: Bus | null = this.sfxBus,
    q = 0.8,
  ): void {
    const ctx = this.ctx;
    if (!ctx || !bus || !this.noiseBuffer) return;
    const t0 = ctx.currentTime + when;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.Q.value = q;
    filter.frequency.setValueAtTime(freqStart, t0);
    filter.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), t0 + duration);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, t0);
    env.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t0 + 0.006);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);

    src.connect(filter);
    filter.connect(env);
    env.connect(bus);
    src.start(t0, Math.random() * 0.5);
    src.stop(t0 + duration + 0.03);
  }

  shoot(power: number): void {
    const ctx = this.ctx;
    if (!ctx || this.muted || ctx.currentTime - this.lastShot < 0.045) return;
    this.lastShot = ctx.currentTime;
    const base = 760 + power * 60;
    this.tone(base, base * 0.38, 'sawtooth', 0.075, 0.034, 0, 3200, 700);
    this.noise(0.035, 0.018, 'highpass', 1800, 900);
  }

  hit(): void {
    if (this.muted) return;
    this.tone(280, 130, 'triangle', 0.06, 0.05);
  }

  explosion(scale = 1): void {
    if (this.muted) return;
    const s = Math.min(2.4, scale);
    this.noise(0.34 + 0.1 * s, 0.16 * s, 'lowpass', 1900, 90);
    this.tone(105, 34, 'sine', 0.38, 0.2 * s, 0, 0, 0);
    this.tone(180, 55, 'square', 0.16, 0.04 * s, 0, 900, 200);
  }

  playerHit(): void {
    if (this.muted) return;
    this.noise(0.32, 0.2, 'lowpass', 2200, 160);
    this.tone(220, 48, 'sawtooth', 0.34, 0.12, 0, 1400, 220);
    this.tone(80, 42, 'sine', 0.42, 0.2);
  }

  powerup(): void {
    if (this.muted) return;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => this.tone(n, n, 'triangle', 0.11, 0.07, i * 0.055, 0, 0));
  }

  upgradeOpen(): void {
    if (this.muted) return;
    this.tone(392.0, 523.25, 'triangle', 0.16, 0.06, 0, 1800, 900);
    this.tone(587.33, 783.99, 'sine', 0.2, 0.05, 0.07, 0, 0);
  }

  missile(): void {
    if (this.muted) return;
    this.tone(190, 65, 'sawtooth', 0.3, 0.055, 0, 1100, 240);
    this.noise(0.24, 0.055, 'bandpass', 1300, 280);
  }

  repair(): void {
    if (this.muted) return;
    const notes = [392.0, 523.25, 659.25];
    notes.forEach((n, i) => this.tone(n, n, 'sine', 0.15, 0.08, i * 0.07, 0, 0));
  }

  shieldBreak(): void {
    if (this.muted) return;
    this.tone(920, 240, 'triangle', 0.3, 0.09, 0, 2600, 420);
    this.noise(0.22, 0.055, 'bandpass', 2400, 600);
  }

  shieldRestore(): void {
    if (this.muted) return;
    this.tone(440, 880, 'sine', 0.22, 0.045, 0, 1800, 2600);
  }

  alarm(): void {
    if (this.muted) return;
    this.tone(118, 110, 'sawtooth', 0.32, 0.09, 0, 520, 380);
    this.tone(118, 110, 'sawtooth', 0.32, 0.09, 0.42, 520, 380);
    this.tone(59, 55, 'square', 0.32, 0.08, 0.21, 260, 190);
  }

  bossPhase(): void {
    if (this.muted) return;
    this.tone(146.83, 73.42, 'sawtooth', 0.55, 0.1, 0, 900, 180);
    this.noise(0.45, 0.11, 'bandpass', 500, 140);
  }

  click(): void {
    if (this.muted) return;
    this.tone(640, 840, 'triangle', 0.06, 0.045);
  }

  gameOver(): void {
    if (this.muted) return;
    const notes = [440, 349.23, 293.66, 220, 146.83];
    notes.forEach((n, i) => this.tone(n, n * 0.96, 'sawtooth', 0.32, 0.07, i * 0.17, 900, 260));
  }

  update(mode: GameMode, bossActive: boolean): void {
    const ctx = this.ctx;
    if (!ctx || !this.musicBus || !this.master) return;
    const targetMusic = mode === 'paused' ? 0.1 : mode === 'playing' || bossActive ? 0.3 : 0.24;
    this.musicBus.gain.setTargetAtTime(this.muted ? 0 : targetMusic, ctx.currentTime, 0.18);
    if (this.muted) return;

    if (this.nextNote < ctx.currentTime - 0.25) this.nextNote = ctx.currentTime + 0.05;
    const stepDur = bossActive ? 0.128 : 0.15;
    const active = mode === 'playing' || bossActive;
    const bus = this.musicBus;

    let guard = 0;
    while (this.nextNote < ctx.currentTime + 0.14 && guard < 4) {
      guard++;
      const when = Math.max(0, this.nextNote - ctx.currentTime);
      const s = this.step % 16;

      const bass = BASS_PATTERN[s];
      this.tone(bass, bass * 0.98, 'sawtooth', stepDur * 1.65, 0.12, when, 340, 160, bus);

      if (s % 2 === 0 || bossActive) {
        const arp = ARP_PATTERN[s] * (bossActive && s % 4 === 2 ? 2 : 1);
        this.tone(arp, arp, 'triangle', stepDur * 1.25, 0.038, when, 2200, 1400, bus);
        if (bossActive) this.tone(arp * 2, arp * 2, 'sine', stepDur * 0.9, 0.018, when + stepDur * 0.5, 0, 0, bus);
      }

      if (active) {
        if (s % 4 === 0) {
          this.tone(125, 44, 'sine', 0.2, 0.2, when, 0, 0, bus);
        }
        if (bossActive && (s === 6 || s === 14)) {
          this.noise(0.12, 0.07, 'bandpass', 1400, 500, when, bus, 1.2);
        }
        if (s % 2 === 1) {
          this.noise(0.035, 0.022, 'highpass', 7200, 6000, when, bus, 0.7);
        }
      }

      this.nextNote += stepDur;
      this.step++;
    }
  }
}
