import type { GameMode } from './constants';
import type { WeaponId } from './weapons';
import {
  CORE_BANKS,
  DEFERRED_BANKS,
  VARIATIONS,
  buildClipBank,
  type ClipBank,
  type SfxName,
} from './audio/sampleBank';

const BASS_PATTERN = [73.42, 73.42, 146.83, 73.42, 87.31, 87.31, 130.81, 87.31, 65.41, 65.41, 130.81, 65.41, 58.27, 58.27, 116.54, 58.27];
const ARP_PATTERN = [293.66, 349.23, 440.0, 523.25, 587.33, 523.25, 440.0, 349.23, 293.66, 349.23, 440.0, 523.25, 698.46, 587.33, 523.25, 440.0];
const PAD_CHORDS = [
  [220.0, 261.63, 329.63],
  [174.61, 220.0, 261.63],
  [196.0, 246.94, 293.66],
  [164.81, 196.0, 246.94],
];
const ZONE_TRANSPOSE: Record<string, number> = { city: 1, asteroid: 0.9439, planet: 1.1225 };
const ZONE_EVENTS: Record<string, SfxName[]> = {
  city: ['cityClank', 'citySteam', 'citySpark', 'cityHorn'],
  asteroid: ['asteroidCreak', 'asteroidRumble', 'asteroidImpact', 'asteroidWind'],
  planet: ['planetChime', 'planetCall', 'planetPulse', 'planetFlutter'],
};

interface PlayOptions {
  gain?: number;
  pitch?: number;
  pan?: number;
  bus?: AudioNode | null;
  throttleKey?: string;
  throttle?: number;
  pitchJitter?: number;
  gainJitter?: number;
}

interface AmbienceBed {
  gain: GainNode;
  sources: Array<AudioBufferSourceNode | OscillatorNode>;
}

interface BusGraph {
  master: GainNode;
  sfxRoot: GainNode;
  weapons: GainNode;
  explosions: GainNode;
  ui: GainNode;
  player: GainNode;
  music: GainNode;
  ambience: GainNode;
  reverbSend: GainNode;
  reverb: ConvolverNode;
  reverbReturn: GainNode;
}

/**
 * Veyron-Audio-Engine:
 *
 *  - Offline gerenderte, mehrschichtige Sound-Bank (Transient, Körper, Textur,
 *    Tail) mit Round-Robin-Variationen, Pitch-/Gain-Jitter und Stereo-Panning.
 *  - Bus-Architektur (Waffen, Explosionen, UI, Spieler, Musik, Ambience) mit
 *    gemeinsamem Faltungshall, Bus-Kompression und Mastering-Limiter.
 *  - Adaptive Musik (Zonen-Transposition, Pad/Bass/Arp/Drums, Boss-Intensität),
 *    Zonen-Ambience mit zufälligen Umgebungsereignissen und Sidechain-Ducking.
 *  - Priorisierte Voice-Begrenzung (Shot-Throttles, Explosions-Cap), damit
 *    auch auf alten Geräten keine Audiospitzen entstehen.
 */
export class AudioSystem {
  private ctx: AudioContext | null = null;
  private graph: BusGraph | null = null;
  private readonly bank: ClipBank = {};
  private readonly buffers: Partial<Record<SfxName, AudioBuffer[]>> = {};
  private readonly cursors: Partial<Record<SfxName, number>> = {};
  private readonly lastPlayed = new Map<string, number>();
  private readonly beds: Partial<Record<string, AmbienceBed>> = {};
  private pinkLoop: AudioBuffer | null = null;
  private brownLoop: AudioBuffer | null = null;

  muted = false;
  private currentZone = 'city';
  private activeExplosions = 0;
  private maxExplosions = 8;
  private nextNote = 0;
  private step = 0;
  private lastUpdateTime = 0;
  private nextEventIn = 5;
  private duckMusicUntil = 0;
  private duckMusicAmount = 1;
  private duckAmbienceUntil = 0;
  private duckAmbienceAmount = 1;
  private lastMusicTarget = -1;
  private lastAmbienceTarget = -1;
  private deferredQueue: SfxName[] = [...DEFERRED_BANKS];
  private deferredTimer: number | null = null;

  ensure(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      this.scheduleDeferredBuild();
      return;
    }
    const Ctor: typeof AudioContext | undefined =
      window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;

    const ctx = new Ctor();
    this.ctx = ctx;
    this.buildGraph(ctx);
    this.buildLoops(ctx);
    this.buildAmbienceBeds(ctx);

    // Kern-Sounds sofort rendern; der Rest folgt gestaffelt in idle-Zeit.
    buildClipBank(ctx.sampleRate, CORE_BANKS, this.bank);
    for (const name of CORE_BANKS) this.ensureBuffers(name);

    this.nextNote = ctx.currentTime + 0.1;
    this.lastUpdateTime = ctx.currentTime;
    this.scheduleDeferredBuild();
    if (ctx.state === 'suspended') void ctx.resume();
  }

  private scheduleDeferredBuild(): void {
    if (this.deferredTimer !== null) return;
    const ctx = this.ctx;
    if (!ctx) return;
    const pump = (): void => {
      this.deferredTimer = null;
      const c = this.ctx;
      if (!c) return;
      let budget = 0;
      while (this.deferredQueue.length > 0 && budget < 2) {
        const name = this.deferredQueue.shift() as SfxName;
        if (!this.bank[name]) {
          buildClipBank(c.sampleRate, [name], this.bank);
          this.ensureBuffers(name);
        }
        budget++;
      }
      if (this.deferredQueue.length > 0) this.deferredTimer = window.setTimeout(pump, 35);
    };
    this.deferredTimer = window.setTimeout(pump, 45);
  }

  private buildGraph(ctx: AudioContext): void {
    const master = ctx.createGain();
    master.gain.value = this.muted ? 0 : 0.82;

    // Bus-Glue + Brickwall-Limiter vor dem Ausgang
    const glue = ctx.createDynamicsCompressor();
    glue.threshold.value = -13;
    glue.knee.value = 16;
    glue.ratio.value = 2.6;
    glue.attack.value = 0.006;
    glue.release.value = 0.22;

    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -2.5;
    limiter.knee.value = 0;
    limiter.ratio.value = 20;
    limiter.attack.value = 0.002;
    limiter.release.value = 0.11;

    master.connect(glue);
    glue.connect(limiter);
    limiter.connect(ctx.destination);

    const reverb = ctx.createConvolver();
    reverb.buffer = this.createImpulse(ctx, 1.9);
    const reverbReturn = ctx.createGain();
    reverbReturn.gain.value = 0.42;
    const reverbSend = ctx.createGain();
    reverbSend.gain.value = 1;
    reverbSend.connect(reverb);
    reverb.connect(reverbReturn);
    reverbReturn.connect(master);

    const makeBus = (gain: number, send: number, parent: AudioNode = master): GainNode => {
      const bus = ctx.createGain();
      bus.gain.value = gain;
      bus.connect(parent);
      if (send > 0) {
        const sendGain = ctx.createGain();
        sendGain.gain.value = send;
        bus.connect(sendGain);
        sendGain.connect(reverbSend);
      }
      return bus;
    };

    const sfxRoot = makeBus(0.92, 0);
    const weapons = makeBus(0.72, 0.1, sfxRoot);
    const explosions = makeBus(0.92, 0.24, sfxRoot);
    const ui = makeBus(0.7, 0.2, sfxRoot);
    const player = makeBus(0.86, 0.14, sfxRoot);
    const music = makeBus(0.0001, 0.24);
    const ambience = makeBus(0.0001, 0.32);

    this.graph = { master, sfxRoot, weapons, explosions, ui, player, music, ambience, reverbSend, reverb, reverbReturn };
  }

  private createImpulse(ctx: AudioContext, seconds: number): AudioBuffer {
    const sr = ctx.sampleRate;
    const len = Math.floor(seconds * sr);
    const buffer = ctx.createBuffer(2, len, sr);
    for (let ch = 0; ch < 2; ch++) {
      const data = buffer.getChannelData(ch);
      let lp = 0;
      const seed = ch === 0 ? 7331 : 9173;
      let state = seed;
      const rand = (): number => {
        state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
        return state / 4294967296;
      };
      for (let i = 0; i < len; i++) {
        const t = i / sr;
        const noise = rand() * 2 - 1;
        // Höhen in der Hallfahne schneller ausklingen lassen
        const a = 1 - Math.exp((-2 * Math.PI * (5200 * Math.exp(-t * 2.8) + 260)) / sr);
        lp += a * (noise - lp);
        const env = Math.pow(1 - i / len, 2.3) * Math.exp(-t * 1.6);
        data[i] = lp * env * 0.55;
      }
      // Frühe Reflexionen
      for (const [ms, gain] of [[23, 0.4], [47, 0.3], [83, 0.22], [131, 0.16]]) {
        const idx = Math.floor(((ms + ch * 7) / 1000) * sr);
        if (idx < len) data[idx] += (rand() > 0.5 ? 1 : -1) * gain;
      }
    }
    return buffer;
  }

  private buildLoops(ctx: AudioContext): void {
    const sr = Math.min(ctx.sampleRate, 48000);
    const len = Math.floor(sr * 2.6);
    const pink = ctx.createBuffer(1, len, sr);
    const brown = ctx.createBuffer(1, len, sr);
    const pd = pink.getChannelData(0);
    const bd = brown.getChannelData(0);
    let state = 424242;
    const rand = (): number => {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      return state / 4294967296;
    };
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    let br = 0;
    for (let i = 0; i < len; i++) {
      const w = rand() * 2 - 1;
      b0 = 0.99765 * b0 + w * 0.099;
      b1 = 0.963 * b1 + w * 0.2965;
      b2 = 0.57 * b2 + w * 1.0526;
      const p = (b0 + b1 + b2 + w * 0.1848) * 0.22;
      pd[i] = p;
      br = (br + 0.02 * w) / 1.02;
      bd[i] = br * 3.2;
      // Loop-Grenzen überblenden
      const fade = Math.min(1, i / (sr * 0.12), (len - i) / (sr * 0.12));
      pd[i] *= fade;
      bd[i] *= fade;
    }
    this.pinkLoop = pink;
    this.brownLoop = brown;
  }

  private buildAmbienceBeds(ctx: AudioContext): void {
    if (!this.graph || !this.pinkLoop || !this.brownLoop) return;
    const amb = this.graph.ambience;
    const makeLayer = (
      sources: Array<AudioBufferSourceNode | OscillatorNode>,
      chain: AudioNode[],
      _gain: number,
    ): AmbienceBed => {
      const bedGain = ctx.createGain();
      bedGain.gain.value = 0;
      for (const node of chain) node.connect(bedGain);
      bedGain.connect(amb);
      for (const src of sources) {
        if (src instanceof AudioBufferSourceNode) src.start();
        else src.start();
      }
      return { gain: bedGain, sources };
    };
    const noiseLayer = (buffer: AudioBuffer, type: BiquadFilterType, freq: number, q: number, level: number): { src: AudioBufferSourceNode; filter: BiquadFilterNode; gain: GainNode } => {
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = type;
      filter.frequency.value = freq;
      filter.Q.value = q;
      const gain = ctx.createGain();
      gain.gain.value = level;
      src.connect(filter);
      filter.connect(gain);
      return { src, filter, gain };
    };
    const drone = (freq: number, level: number): { osc: OscillatorNode; gain: GainNode } => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const gain = ctx.createGain();
      gain.gain.value = level;
      osc.connect(gain);
      return { osc, gain };
    };

    // Stadt: tiefer Maschinenbrumm + luftiges Rauschen + ferner Netzbrumm
    {
      const a = noiseLayer(this.brownLoop, 'lowpass', 210, 0.7, 0.5);
      const b = noiseLayer(this.pinkLoop, 'bandpass', 640, 0.55, 0.16);
      const c = noiseLayer(this.pinkLoop, 'highpass', 2400, 0.7, 0.035);
      const d = drone(55, 0.045);
      this.beds.city = makeLayer([a.src, b.src, c.src, d.osc], [a.gain, b.gain, c.gain, d.gain], 1);
    }
    // Asteroidengürtel: tiefes Grollen + Staubwind
    {
      const a = noiseLayer(this.brownLoop, 'lowpass', 125, 0.8, 0.56);
      const b = noiseLayer(this.pinkLoop, 'bandpass', 290, 0.65, 0.2);
      const c = noiseLayer(this.pinkLoop, 'highpass', 1700, 0.6, 0.045);
      const d = drone(41, 0.05);
      this.beds.asteroid = makeLayer([a.src, b.src, c.src, d.osc], [a.gain, b.gain, c.gain, d.gain], 1);
    }
    // XEN-7: fremdartiger Drone-Akkord + schimmernde Luft
    {
      const a = noiseLayer(this.brownLoop, 'lowpass', 160, 0.7, 0.3);
      const b = noiseLayer(this.pinkLoop, 'bandpass', 1150, 1.2, 0.15);
      const c = drone(82.41, 0.055);
      const d = drone(123.47, 0.034);
      const e = drone(164.81, 0.02);
      this.beds.planet = makeLayer([a.src, b.src, c.osc, d.osc, e.osc], [a.gain, b.gain, c.gain, d.gain, e.gain], 1);
    }
  }

  private ensureBuffers(name: SfxName): AudioBuffer[] | null {
    const ctx = this.ctx;
    if (!ctx) return null;
    const existing = this.buffers[name];
    if (existing) return existing;
    if (!this.bank[name]) buildClipBank(ctx.sampleRate, [name], this.bank);
    const clips = this.bank[name];
    if (!clips) return null;
    const buffers = clips.map((clip) => {
      const buffer = ctx.createBuffer(1, clip.samples.length, clip.sampleRate);
      buffer.getChannelData(0).set(clip.samples);
      return buffer;
    });
    this.buffers[name] = buffers;
    if (this.cursors[name] === undefined) this.cursors[name] = Math.floor(Math.random() * buffers.length);
    return buffers;
  }

  private play(name: SfxName, options: PlayOptions = {}): void {
    const ctx = this.ctx;
    const graph = this.graph;
    if (!ctx || !graph || this.muted) return;
    const {
      gain = 1,
      pitch = 1,
      pan = 0,
      bus = graph.sfxRoot,
      throttleKey,
      throttle = 0,
      pitchJitter = 0.03,
      gainJitter = 0.1,
    } = options;
    if (!bus) return;
    const now = ctx.currentTime;
    if (throttleKey && throttle > 0) {
      const last = this.lastPlayed.get(throttleKey) ?? -1;
      if (now - last < throttle) return;
      this.lastPlayed.set(throttleKey, now);
    }
    const buffers = this.ensureBuffers(name);
    if (!buffers || buffers.length === 0) return;
    const cursor = (this.cursors[name] ?? 0) % buffers.length;
    this.cursors[name] = (cursor + 1) % buffers.length;
    // Gelegentlich eine andere Variation ziehen, damit es nie mechanisch wirkt
    let index = cursor;
    if (buffers.length > 1 && Math.random() < 0.35) {
      index = (cursor + 1 + Math.floor(Math.random() * (buffers.length - 1))) % buffers.length;
    }

    const src = ctx.createBufferSource();
    src.buffer = buffers[index];
    const rate = Math.max(0.55, Math.min(1.8, pitch * (1 + (Math.random() * 2 - 1) * pitchJitter)));
    src.playbackRate.value = rate;
    const level = gain * (1 + (Math.random() * 2 - 1) * gainJitter);
    const amp = ctx.createGain();
    amp.gain.value = Math.max(0.0001, level);

    let tail: AudioNode = src;
    if (pan !== 0 && typeof ctx.createStereoPanner === 'function') {
      const panner = ctx.createStereoPanner();
      panner.pan.value = Math.max(-1, Math.min(1, pan));
      tail.connect(panner);
      tail = panner;
    }
    tail.connect(amp);
    amp.connect(bus);
    src.start(now);
    const name_ = name;
    if (name_ === 'explodeSmall' || name_ === 'explodeMedium' || name_ === 'explodeLarge') {
      this.activeExplosions++;
      src.onended = () => {
        this.activeExplosions = Math.max(0, this.activeExplosions - 1);
      };
    }
  }

  private shouldPlayExplosion(): boolean {
    if (this.activeExplosions >= this.maxExplosions) return false;
    return true;
  }

  private duck(musicAmount: number, ambienceAmount: number, holdSeconds: number): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const until = ctx.currentTime + holdSeconds;
    if (until > this.duckMusicUntil) {
      this.duckMusicUntil = until;
      this.duckMusicAmount = musicAmount;
    }
    if (until > this.duckAmbienceUntil) {
      this.duckAmbienceUntil = until;
      this.duckAmbienceAmount = ambienceAmount;
    }
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.ctx && this.graph) {
      this.graph.master.gain.setTargetAtTime(muted ? 0 : 0.82, this.ctx.currentTime, 0.035);
      if (!muted) this.nextNote = Math.max(this.nextNote, this.ctx.currentTime + 0.05);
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

  setZone(zone: string): void {
    this.currentZone = zone === 'asteroid' || zone === 'planet' ? zone : 'city';
  }

  // --- Sound-API (alle bisherigen Trigger bleiben erhalten) -----------------

  shoot(weapon: WeaponId = 'pulse', level = 1): void {
    const mapped: Record<WeaponId, { name: SfxName; gain: number; pitch: number; throttle: number }> = {
      pulse: { name: 'pulse', gain: 0.62, pitch: 0.97, throttle: 0.045 },
      scatter: { name: 'scatter', gain: 0.56, pitch: 0.96, throttle: 0.06 },
      lance: { name: 'lance', gain: 0.54, pitch: 0.97, throttle: 0.055 },
      nova: { name: 'nova', gain: 0.68, pitch: 0.97, throttle: 0.07 },
      arc: { name: 'arc', gain: 0.44, pitch: 1.0, throttle: 0.05 },
      rail: { name: 'rail', gain: 0.82, pitch: 0.97, throttle: 0.09 },
    };
    const cfg = mapped[weapon];
    const levelPitch = Math.min(1.16, 1 + Math.max(0, level - 1) * 0.012);
    this.play(cfg.name, {
      gain: cfg.gain,
      pitch: cfg.pitch * levelPitch,
      bus: this.graph?.weapons ?? null,
      throttleKey: `shoot:${weapon}`,
      throttle: cfg.throttle,
      pitchJitter: 0.035,
      gainJitter: 0.09,
    });
  }

  enemyShoot(pan = 0): void {
    this.play('enemyShoot', {
      gain: 0.3,
      pan: Math.max(-0.7, Math.min(0.7, pan)),
      bus: this.graph?.weapons ?? null,
      throttleKey: 'enemyShoot',
      throttle: 0.04,
      pitchJitter: 0.045,
      gainJitter: 0.12,
    });
  }

  saucerShoot(pan = 0): void {
    this.play('saucerShoot', {
      gain: 0.34,
      pan: Math.max(-0.7, Math.min(0.7, pan)),
      bus: this.graph?.weapons ?? null,
      throttleKey: 'saucerShoot',
      throttle: 0.06,
    });
  }

  hit(pan = 0): void {
    this.play('hit', {
      gain: 0.3,
      pan: Math.max(-0.7, Math.min(0.7, pan)),
      bus: this.graph?.weapons ?? null,
      throttleKey: 'hit',
      throttle: 0.032,
      pitchJitter: 0.07,
      gainJitter: 0.14,
    });
  }

  explosion(scale = 1, pan = 0): void {
    if (this.muted || !this.ctx) return;
    if (!this.shouldPlayExplosion()) return;
    const name: SfxName = scale <= 0.95 ? 'explodeSmall' : scale <= 1.6 ? 'explodeMedium' : 'explodeLarge';
    const gain = Math.min(1.0, 0.42 + scale * 0.26);
    const pitch = 1.06 - Math.min(0.24, scale * 0.075);
    this.play(name, {
      gain,
      pitch,
      pan: Math.max(-0.6, Math.min(0.6, pan)),
      bus: this.graph?.explosions ?? null,
      pitchJitter: 0.06,
      gainJitter: 0.12,
    });
    if (scale >= 1.7) this.duck(0.62, 0.72, 0.32);
  }

  asteroidBreak(scale = 1, pan = 0): void {
    if (this.muted || !this.ctx) return;
    if (!this.shouldPlayExplosion()) return;
    this.play('asteroidBreak', {
      gain: Math.min(1.0, 0.48 + scale * 0.24),
      pitch: 1.05 - Math.min(0.2, scale * 0.06),
      pan: Math.max(-0.65, Math.min(0.65, pan)),
      bus: this.graph?.explosions ?? null,
      pitchJitter: 0.07,
      gainJitter: 0.12,
    });
  }

  playerHit(): void {
    this.play('playerHit', { gain: 0.78, bus: this.graph?.player ?? null, pitchJitter: 0.035, gainJitter: 0.06 });
    this.duck(0.5, 0.6, 0.5);
  }

  powerup(): void {
    this.play('powerup', { gain: 0.52, bus: this.graph?.ui ?? null, pitchJitter: 0.012, gainJitter: 0.05 });
    this.duck(0.82, 0.9, 0.25);
  }

  upgradeOpen(): void {
    this.play('upgradeOpen', { gain: 0.56, bus: this.graph?.ui ?? null, pitchJitter: 0.015, gainJitter: 0.05 });
    this.duck(0.68, 0.75, 0.55);
  }

  missile(): void {
    this.play('missile', {
      gain: 0.4,
      bus: this.graph?.weapons ?? null,
      throttleKey: 'missile',
      throttle: 0.075,
      pitchJitter: 0.05,
    });
  }

  repair(): void {
    this.play('repair', { gain: 0.5, bus: this.graph?.ui ?? null, pitchJitter: 0.015, gainJitter: 0.05 });
  }

  shieldBreak(): void {
    this.play('shieldBreak', { gain: 0.65, bus: this.graph?.player ?? null, pitchJitter: 0.04 });
    this.duck(0.7, 0.8, 0.3);
  }

  shieldRestore(): void {
    this.play('shieldRestore', { gain: 0.34, bus: this.graph?.player ?? null, pitchJitter: 0.025, gainJitter: 0.06 });
  }

  alarm(): void {
    this.play('alarm', { gain: 0.58, bus: this.graph?.ui ?? null, pitchJitter: 0.012, gainJitter: 0.04 });
    this.duck(0.52, 0.62, 1.1);
  }

  bossPhase(): void {
    this.play('bossPhase', { gain: 0.8, bus: this.graph?.explosions ?? null, pitchJitter: 0.015, gainJitter: 0.04 });
    this.duck(0.42, 0.55, 1.6);
  }

  click(): void {
    this.play('click', {
      gain: 0.36,
      bus: this.graph?.ui ?? null,
      throttleKey: 'click',
      throttle: 0.025,
      pitchJitter: 0.04,
      gainJitter: 0.1,
    });
  }

  gameOver(): void {
    this.play('gameOver', { gain: 0.72, bus: this.graph?.sfxRoot ?? null, pitchJitter: 0.012, gainJitter: 0.04 });
    this.duck(0.32, 0.5, 2.8);
  }

  // --- Adaptive Musik & Umgebung -------------------------------------------

  private musicTone(
    freq: number,
    freqEnd: number,
    type: OscillatorType,
    duration: number,
    gain: number,
    when: number,
    filterFreq = 0,
    filterEnd = 0,
    bus: AudioNode | null = this.graph?.music ?? null,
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
    env.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t0 + Math.min(0.08, duration * 0.25));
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
    osc.stop(t0 + duration + 0.05);
  }

  private musicNoise(
    duration: number,
    gain: number,
    filterType: BiquadFilterType,
    freqStart: number,
    freqEnd: number,
    when: number,
    q = 0.8,
    bus: AudioNode | null = this.graph?.music ?? null,
  ): void {
    const ctx = this.ctx;
    if (!ctx || !bus || !this.pinkLoop) return;
    const t0 = ctx.currentTime + when;
    const src = ctx.createBufferSource();
    src.buffer = this.pinkLoop;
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
    src.start(t0, Math.random() * 1.2);
    src.stop(t0 + duration + 0.04);
  }

  update(mode: GameMode, bossActive: boolean): void {
    const ctx = this.ctx;
    const graph = this.graph;
    if (!ctx || !graph) return;
    const now = ctx.currentTime;
    const dt = Math.max(0, Math.min(0.1, now - this.lastUpdateTime));
    this.lastUpdateTime = now;

    // --- Gain-Staging & Ducking ---------------------------------------------
    const musicDuck = now < this.duckMusicUntil ? this.duckMusicAmount : 1;
    const ambDuck = now < this.duckAmbienceUntil ? this.duckAmbienceAmount : 1;
    let musicBase: number;
    if (mode === 'paused') musicBase = 0.08;
    else if (mode === 'title') musicBase = 0.19;
    else if (mode === 'gameover') musicBase = 0.12;
    else if (mode === 'upgrade') musicBase = 0.16;
    else musicBase = bossActive ? 0.32 : 0.25;
    const musicTarget = this.muted ? 0 : musicBase * musicDuck;
    if (Math.abs(musicTarget - this.lastMusicTarget) > 0.004) {
      this.lastMusicTarget = musicTarget;
      graph.music.gain.setTargetAtTime(musicTarget, now, 0.14);
    }

    const ambBase = mode === 'paused' ? 0.28 : mode === 'gameover' ? 0.5 : mode === 'upgrade' ? 0.55 : mode === 'title' ? 0.72 : 0.9;
    const ambTarget = this.muted ? 0 : ambBase * ambDuck;
    if (Math.abs(ambTarget - this.lastAmbienceTarget) > 0.004) {
      this.lastAmbienceTarget = ambTarget;
      graph.ambience.gain.setTargetAtTime(ambTarget, now, 0.35);
    }
    for (const key of Object.keys(this.beds)) {
      const bed = this.beds[key];
      if (!bed) continue;
      bed.gain.gain.setTargetAtTime(key === this.currentZone ? 1 : 0, now, 0.9);
    }

    if (this.muted) return;

    // --- Zufällige Umgebungsereignisse --------------------------------------
    const ambienceActive = mode === 'playing' || mode === 'title' || mode === 'upgrade';
    if (ambienceActive) {
      this.nextEventIn -= dt;
      if (this.nextEventIn <= 0) {
        const zone = this.currentZone === 'asteroid' || this.currentZone === 'planet' ? this.currentZone : 'city';
        const list = ZONE_EVENTS[zone];
        const name = list[Math.floor(Math.random() * list.length)];
        // ensure buffers for ambient event if deferred build fell behind
        if (!this.buffers[name]) {
          buildClipBank(ctx.sampleRate, [name], this.bank);
          this.ensureBuffers(name);
        }
        this.play(name, {
          gain: 0.42 + Math.random() * 0.16,
          pitch: 0.94 + Math.random() * 0.12,
          pan: (Math.random() * 2 - 1) * 0.65,
          bus: graph.ambience,
          pitchJitter: 0.015,
          gainJitter: 0.08,
        });
        const range: [number, number] = zone === 'asteroid' ? [4.5, 9.5] : zone === 'planet' ? [5, 10.5] : [5.5, 11];
        this.nextEventIn = range[0] + Math.random() * (range[1] - range[0]);
      }
    }

    // --- Adaptive Musik ------------------------------------------------------
    if (this.nextNote < now - 0.3) this.nextNote = now + 0.06;
    const stepDur = bossActive ? 0.128 : 0.15;
    const active = mode === 'playing' || bossActive;
    const bus = graph.music;
    const transpose = ZONE_TRANSPOSE[this.currentZone] ?? 1;
    let guard = 0;
    while (this.nextNote < now + 0.16 && guard < 4) {
      guard++;
      const when = Math.max(0, this.nextNote - now);
      const s = this.step % 16;

      // Bass: gefiltertes Sägezahn-Fundament + Sub-Sinus
      const bass = BASS_PATTERN[s] * transpose;
      this.musicTone(bass, bass * 0.97, 'sawtooth', stepDur * 1.7, 0.105, when, 360, 150, bus);
      this.musicTone(bass * 0.5, bass * 0.49, 'sine', stepDur * 1.6, 0.1, when, 0, 0, bus);

      // Pad-Akkord alle 8 Schritte
      if (s % 8 === 0) {
        const chord = PAD_CHORDS[(Math.floor(this.step / 8) + (bossActive ? 1 : 0)) % PAD_CHORDS.length];
        chord.forEach((note, i) => {
          const f = note * transpose * (bossActive ? 0.75 : 1);
          this.musicTone(f, f, 'sawtooth', stepDur * 7.4, 0.035, when + i * 0.012, 820, 520, bus);
          this.musicTone(f * 1.003, f * 1.003, 'triangle', stepDur * 7.2, 0.032, when + 0.02 + i * 0.01, 1600, 900, bus);
        });
      }

      // Arpeggiator (Boss: dichter + Oktav-Layer)
      if (s % 2 === 0 || bossActive || mode === 'playing') {
        const arp = ARP_PATTERN[s] * transpose * (bossActive && s % 4 === 2 ? 2 : 1);
        const arpGain = active ? 0.036 : 0.024;
        this.musicTone(arp, arp, 'triangle', stepDur * 1.3, arpGain, when, 2400, 1500, bus);
        this.musicTone(arp * 2, arp * 2, 'sine', stepDur * 0.95, arpGain * 0.42, when + stepDur * 0.5, 0, 0, bus);
      }

      if (active) {
        // Kick auf Vierteln, Snare auf 2 & 4, Hats off-beat
        if (s % 4 === 0 || (bossActive && s % 8 === 6)) {
          this.musicTone(128, 43, 'sine', 0.2, 0.21, when, 0, 0, bus);
          this.musicNoise(0.035, 0.05, 'highpass', 3600, 2200, when, 0.7, bus);
        }
        if (s % 8 === 4 || (bossActive && s === 14)) {
          this.musicNoise(0.13, 0.055, 'bandpass', 1800, 700, when, 1.0, bus);
          this.musicTone(210, 150, 'triangle', 0.09, 0.035, when, 1200, 600, bus);
        }
        if (s % 2 === 1 || bossActive) {
          this.musicNoise(0.035, 0.024, 'highpass', 7600, 6200, when, 0.7, bus);
        }
        if (bossActive) {
          // Treibende Lead-Linie im Bosskampf
          if (s % 2 === 0) {
            const lead = [440, 523.25, 659.25, 587.33, 523.25, 440, 392, 440][(s / 2) % 8] * transpose;
            this.musicTone(lead, lead, 'sawtooth', stepDur * 2.2, 0.036, when, 1800, 900, bus);
            this.musicTone(lead * 0.5, lead * 0.5, 'triangle', stepDur * 2.0, 0.038, when, 900, 500, bus);
          }
          if (s === 12) {
            this.musicNoise(stepDur * 3.2, 0.04, 'bandpass', 700, 2600, when, 0.9, bus);
          }
        }
      }

      this.nextNote += stepDur;
      this.step++;
    }
  }

  /** Kurzinfo für Debug-API und Smoke-Tests. */
  debugInfo(): Record<string, unknown> {
    const ctx = this.ctx;
    return {
      ready: Boolean(ctx),
      state: ctx?.state ?? 'none',
      master: this.graph?.master.gain.value ?? 0,
      banksLoaded: Object.keys(this.buffers).length,
      totalClips: Object.values(this.buffers).reduce((sum, list) => sum + (list?.length ?? 0), 0),
      variations: VARIATIONS,
      zone: this.currentZone,
      activeExplosions: this.activeExplosions,
      musicGain: this.lastMusicTarget,
      ambienceGain: this.lastAmbienceTarget,
      ducking: Boolean(ctx && (ctx.currentTime < this.duckMusicUntil || ctx.currentTime < this.duckAmbienceUntil)),
      deferredRemaining: this.deferredQueue.length,
      beds: Object.keys(this.beds),
    };
  }
}
