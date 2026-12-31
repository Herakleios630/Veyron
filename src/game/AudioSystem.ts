import type { GameMode } from './constants';
import type { WeaponId } from './weapons';

/**
 * Veyron-Audio-Engine (Runtime):
 *
 * Die komplette Sound-Bibliothek (112 SFX-Clips, 5 Musik-Loops, 3 Ambience-
 * Betten, 3 Engine-Layer, Hull-Warning) wird offline mit Python/SciPy
 * gerendert (tools/audio/) und als OGG Vorbis gebündelt. Zur Laufzeit wird
 * nichts mehr synthetisiert: AudioSystem lädt und dekodiert die Assets,
 * verwaltet Busse, Ducking, Round-Robin, Panning, Voice-Limits und die
 * adaptiven Loop-Ebenen (Musik, Ambience, Engine, Warnung).
 */

type SfxName =
  | 'pulse' | 'scatter' | 'lance' | 'nova' | 'arc' | 'rail'
  | 'enemyShoot' | 'saucerShoot' | 'bossShoot'
  | 'hit' | 'shieldImpact' | 'shieldBreak' | 'shieldRestore' | 'playerHit' | 'hullCritical'
  | 'asteroidBreak'
  | 'explodeSmall' | 'explodeMedium' | 'explodeLarge' | 'explodeBoss' | 'playerDeath'
  | 'powerup' | 'upgradeOpen' | 'repair' | 'click' | 'alarm' | 'bossPhase' | 'gameOver'
  | 'flak' | 'empPulse'
  | 'cityClank' | 'citySteam' | 'citySpark' | 'cityHorn'
  | 'asteroidCreak' | 'asteroidRumble' | 'asteroidImpact' | 'asteroidWind'
  | 'planetChime' | 'planetCall' | 'planetPulse' | 'planetFlutter';

type LoopName =
  | 'music_title' | 'music_city' | 'music_asteroid' | 'music_planet' | 'music_boss'
  | 'amb_city' | 'amb_asteroid' | 'amb_planet'
  | 'engine_idle' | 'engine_thrust' | 'engine_boost' | 'hull_warning';

interface Manifest {
  version?: number;
  sfx?: Record<string, string[]>;
  loops?: Record<string, string>;
}

interface PlayOptions {
  gain?: number;
  pitch?: number;
  pan?: number;
  bus?: AudioNode | null;
  throttleKey?: string;
  throttle?: number;
  pitchJitter?: number;
  gainJitter?: number;
  distance?: number;
}

interface BusGraph {
  master: GainNode;
  sfx: GainNode;
  weapons: GainNode;
  explosions: GainNode;
  ui: GainNode;
  player: GainNode;
  music: GainNode;
  ambience: GainNode;
  engine: GainNode;
  warning: GainNode;
}

const AUDIO_BASE = `${import.meta.env.BASE_URL}audio/`;

const CORE_SFX: SfxName[] = ['click', 'pulse', 'hit', 'enemyShoot', 'shieldImpact', 'explodeSmall', 'explodeMedium', 'powerup'];



/** Grundpegel der Loops, bereits auf die gebackene Lautheit abgestimmt. */
const MUSIC_BASE: Record<'music_title' | 'music_city' | 'music_asteroid' | 'music_planet' | 'music_boss', number> = {
  music_title: 0.56,
  music_city: 0.34,
  music_asteroid: 0.46,
  music_planet: 0.4,
  music_boss: 0.5,
};
const AMBIENCE_BASE: Record<'amb_city' | 'amb_asteroid' | 'amb_planet', number> = {
  amb_city: 0.5,
  amb_asteroid: 0.55,
  amb_planet: 0.5,
};

const ZONE_EVENTS: Record<string, SfxName[]> = {
  city: ['cityClank', 'citySteam', 'citySpark', 'cityHorn'],
  asteroid: ['asteroidCreak', 'asteroidRumble', 'asteroidImpact', 'asteroidWind'],
  planet: ['planetChime', 'planetCall', 'planetPulse', 'planetFlutter'],
};

const WEAPON_CONFIG: Record<WeaponId, { name: SfxName; gain: number; pitch: number; throttle: number }> = {
  pulse: { name: 'pulse', gain: 0.78, pitch: 0.97, throttle: 0.045 },
  scatter: { name: 'scatter', gain: 0.72, pitch: 0.96, throttle: 0.06 },
  lance: { name: 'lance', gain: 0.7, pitch: 0.97, throttle: 0.055 },
  nova: { name: 'nova', gain: 0.82, pitch: 0.97, throttle: 0.07 },
  arc: { name: 'arc', gain: 0.66, pitch: 1.0, throttle: 0.05 },
  rail: { name: 'rail', gain: 0.9, pitch: 0.97, throttle: 0.09 },
};

/**
 * Nahtloser Loop über zwei sich kurz überblendende BufferSources.
 * Verdeckt Sample-Grenzen-Artefakte (OGG-Framing) und ermöglicht saubere
 * Gain-Übergänge zwischen Musik-/Ambience-/Engine-Zuständen.
 */
class LoopVoice {
  readonly output: GainNode;
  private readonly ctx: AudioContext;
  private readonly buffer: AudioBuffer;
  private readonly xfade: number;
  private readonly duration: number;
  private running = false;
  private current: { src: AudioBufferSourceNode; gain: GainNode } | null = null;
  private timer: number | null = null;
  private nextSwap = 0;
  private target = 0;
  private rate = 1;

  constructor(ctx: AudioContext, destination: AudioNode, buffer: AudioBuffer, xfade = 0.03) {
    this.ctx = ctx;
    this.buffer = buffer;
    this.xfade = Math.min(xfade, buffer.duration * 0.25);
    this.duration = buffer.duration;
    this.output = ctx.createGain();
    this.output.gain.value = 0;
    this.output.connect(destination);
  }

  setGain(value: number, timeConstant = 0.25): void {
    if (Math.abs(value - this.target) < 0.008) return;
    this.target = value;
    this.output.gain.setTargetAtTime(value, this.ctx.currentTime, timeConstant);
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    const t0 = this.ctx.currentTime + 0.05;
    this.current = this.spawn(t0, 0.012);
    this.nextSwap = t0 + this.duration / this.rate - this.xfade;
    this.scheduleNext();
  }

  private spawn(when: number, fadeIn: number): { src: AudioBufferSourceNode; gain: GainNode } {
    const src = this.ctx.createBufferSource();
    src.buffer = this.buffer;
    src.playbackRate.value = this.rate;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0, when);
    gain.gain.linearRampToValueAtTime(1, when + Math.max(0.002, fadeIn));
    src.connect(gain);
    gain.connect(this.output);
    src.start(when);
    return { src, gain };
  }

  private scheduleNext(): void {
    const delayMs = Math.max(0, (this.nextSwap - this.ctx.currentTime - this.xfade - 0.18) * 1000);
    this.timer = window.setTimeout(() => {
      this.timer = null;
      if (!this.running) return;
      const at = Math.max(this.ctx.currentTime + 0.005, this.nextSwap);
      const old = this.current;
      const next = this.spawn(at, this.xfade);
      if (old) {
        old.gain.gain.setValueAtTime(1, at);
        old.gain.gain.linearRampToValueAtTime(0, at + this.xfade);
        old.src.stop(at + this.xfade + 0.03);
        const cleanupMs = Math.max(30, (at + this.xfade - this.ctx.currentTime + 0.1) * 1000);
        window.setTimeout(() => {
          try {
            old.src.disconnect();
            old.gain.disconnect();
          } catch {
            // bereits getrennt
          }
        }, cleanupMs);
      }
      this.current = next;
      this.nextSwap = at + this.duration / this.rate - this.xfade;
      this.scheduleNext();
    }, delayMs);
  }

  setPlaybackRate(rate: number): void {
    const next = Math.max(0.6, Math.min(1.6, rate));
    if (Math.abs(next - this.rate) < 0.004) return;
    this.rate = next;
    this.current?.src.playbackRate.setTargetAtTime(next, this.ctx.currentTime, 0.12);
  }

  dispose(): void {
    this.running = false;
    if (this.timer !== null) window.clearTimeout(this.timer);
    this.timer = null;
    try {
      this.current?.src.stop();
      this.current?.src.disconnect();
      this.current?.gain.disconnect();
    } catch {
      // ignore
    }
    this.output.disconnect();
  }
}

export class AudioSystem {
  muted = false;

  private ctx: AudioContext | null = null;
  private graph: BusGraph | null = null;
  private unlocked = false;
  private initPromise: Promise<void> | null = null;
  private ready = false;
  private failed = 0;
  private manifestVersion = 0;

  private readonly sfxBuffers: Partial<Record<SfxName, AudioBuffer[]>> = {};
  private readonly cursors: Partial<Record<SfxName, number>> = {};
  private readonly loopBuffers: Partial<Record<LoopName, AudioBuffer>> = {};
  private readonly loopVoices: Partial<Record<LoopName, LoopVoice>> = {};
  private readonly loopTargets: Partial<Record<LoopName, number>> = {};
  private readonly lastPlayed = new Map<string, number>();

  private currentZone = 'city';
  private activeExplosions = 0;
  private readonly maxExplosions = 8;

  private engineSpeed = 0;
  private engineFocus = false;
  private engineActive = false;
  private engineTimer = 0;
  private hullRatio = 1;

  private nextEventIn = 4.0;
  private lastUpdate = 0;
  private duckMusicUntil = 0;
  private duckMusicAmount = 1;
  private duckAmbienceUntil = 0;
  private duckAmbienceAmount = 1;
  private lastMusicDuck = 1;
  private lastAmbienceDuck = 1;

  private lastMusicLoop: LoopName = 'music_title';
  private lastAmbienceLoop: LoopName = 'amb_city';
  private lastCriticalAt = -10;

  constructor() {
    void this.init();
  }

  private async init(): Promise<void> {
    if (this.initPromise) return this.initPromise;
    this.initPromise = this.doInit();
    return this.initPromise;
  }

  private async doInit(): Promise<void> {
    const Ctor: typeof AudioContext | undefined =
      window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;

    let ctx: AudioContext;
    try {
      ctx = new Ctor({ latencyHint: 'interactive' });
    } catch {
      ctx = new Ctor();
    }
    this.ctx = ctx;
    this.buildGraph(ctx);

    let manifest: Manifest;
    try {
      const response = await fetch(`${AUDIO_BASE}manifest.json`, { cache: 'force-cache' });
      if (!response.ok) throw new Error(`manifest HTTP ${response.status}`);
      manifest = (await response.json()) as Manifest;
    } catch (error) {
      this.failed++;
      console.warn('[VeyronAudio] manifest failed', error);
      return;
    }
    this.manifestVersion = manifest.version ?? 0;

    const sfxEntries = Object.entries(manifest.sfx ?? {}) as Array<[SfxName, string[]]>;
    const loopEntries = Object.entries(manifest.loops ?? {}) as Array<[LoopName, string]>;
    const coreOrder = new Map<string, number>(CORE_SFX.map((n, i) => [n, i]));
    sfxEntries.sort((a, b) => {
      const ca = coreOrder.get(a[0]);
      const cb = coreOrder.get(b[0]);
      if (ca !== undefined || cb !== undefined) return (ca ?? 999) - (cb ?? 999);
      return a[0].localeCompare(b[0]);
    });
    // Musik & Engine zuerst, dann Ambience, dann restliche SFX
    const loopPriority: string[] = [
      'music_city',
      'music_title',
      'engine_idle',
      'engine_thrust',
      'engine_boost',
      'hull_warning',
      'amb_city',
      'music_boss',
      'explodeLarge',
      'explodeBoss',
      'bossPhase',
      'playerHit',
      'hullCritical',
      'bossShoot',
      'alarm',
      'upgradeOpen',
      'repair',
      'shieldBreak',
      'shieldRestore',
      'gameOver',
      'flak',
      'empPulse',
      'scatter',
      'lance',
      'nova',
      'arc',
      'rail',
      'saucerShoot',
      'asteroidBreak',
      'playerDeath',
      'cityClank',
      'citySteam',
      'citySpark',
      'cityHorn',
      'asteroidCreak',
      'asteroidRumble',
      'asteroidImpact',
      'asteroidWind',
      'planetChime',
      'planetCall',
      'planetPulse',
      'planetFlutter',
      'amb_asteroid',
      'amb_planet',
      'music_asteroid',
      'music_planet',
    ];
    const loopOrder = [...loopEntries].sort((a, b) => {
      const ia = loopPriority.indexOf(a[0]);
      const ib = loopPriority.indexOf(b[0]);
      return (ia === -1 ? 999 : ia) - (ib === -1 ? 999 : ib);
    });

    const jobs: Array<() => Promise<void>> = [];
    // Loops zuerst (nur 12), damit Musik/Ambience früh starten können
    for (const [name, path] of loopOrder) {
      jobs.push(async () => {
        try {
          const buffer = await this.loadBuffer(ctx, path);
          if (buffer) {
            this.loopBuffers[name] = buffer;
            this.startLoop(name);
          }
        } catch (error) {
          this.failed++;
          console.warn('[VeyronAudio] loop failed', name, error);
        }
      });
    }
    for (const [name, paths] of sfxEntries) {
      jobs.push(async () => {
        try {
          const buffers: AudioBuffer[] = [];
          for (const path of paths) {
            const buffer = await this.loadBuffer(ctx, path);
            if (buffer) buffers.push(buffer);
          }
          if (buffers.length > 0) {
            this.sfxBuffers[name] = buffers;
            if (this.cursors[name] === undefined) this.cursors[name] = Math.floor(Math.random() * buffers.length);
          }
        } catch (error) {
          this.failed++;
          console.warn('[VeyronAudio] sfx failed', name, error);
        }
      });
    }

    // Begrenzte Parallelität: schont alte Geräte und den lokalen Asset-Server
    let next = 0;
    const worker = async (): Promise<void> => {
      while (next < jobs.length) {
        const index = next++;
        await jobs[index]();
      }
    };
    await Promise.all(Array.from({ length: 6 }, () => worker()));

    this.ready = true;
    if (this.ctx && this.lastUpdate === 0) this.lastUpdate = this.ctx.currentTime;
  }

  private async loadBuffer(ctx: AudioContext, path: string): Promise<AudioBuffer | null> {
    const url = `${import.meta.env.BASE_URL}${path.replace(/^\//, '')}`;
    const response = await fetch(url, { cache: 'force-cache' });
    if (!response.ok) throw new Error(`${url} HTTP ${response.status}`);
    const data = await response.arrayBuffer();
    return await new Promise<AudioBuffer>((resolve, reject) => {
      let settled = false;
      const maybe = ctx.decodeAudioData(
        data,
        (buffer) => {
          if (!settled) {
            settled = true;
            resolve(buffer);
          }
        },
        (error) => {
          if (!settled) {
            settled = true;
            reject(error ?? new Error('decodeAudioData failed'));
          }
        },
      );
      if (maybe && typeof maybe.then === 'function') {
        maybe.then(
          (buffer) => {
            if (!settled) {
              settled = true;
              resolve(buffer);
            }
          },
          (error) => {
            if (!settled) {
              settled = true;
              reject(error);
            }
          },
        );
      }
    });
  }

  private buildGraph(ctx: AudioContext): void {
    const master = ctx.createGain();
    master.gain.value = this.muted ? 0 : 0.82;

    const glue = ctx.createDynamicsCompressor();
    glue.threshold.value = -10;
    glue.knee.value = 14;
    glue.ratio.value = 2.0;
    glue.attack.value = 0.008;
    glue.release.value = 0.2;

    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -1.8;
    limiter.knee.value = 0;
    limiter.ratio.value = 20;
    limiter.attack.value = 0.002;
    limiter.release.value = 0.1;

    master.connect(glue);
    glue.connect(limiter);
    limiter.connect(ctx.destination);

    const bus = (gain = 1): GainNode => {
      const g = ctx.createGain();
      g.gain.value = gain;
      g.connect(master);
      return g;
    };
    const sfx = bus(1.0);
    const weapons = ctx.createGain();
    weapons.gain.value = 0.85;
    weapons.connect(sfx);
    const explosions = ctx.createGain();
    explosions.gain.value = 0.95;
    explosions.connect(sfx);
    const ui = ctx.createGain();
    ui.gain.value = 0.9;
    ui.connect(sfx);
    const player = ctx.createGain();
    player.gain.value = 0.95;
    player.connect(sfx);

    this.graph = {
      master,
      sfx,
      weapons,
      explosions,
      ui,
      player,
      music: bus(1.0),
      ambience: bus(1.0),
      engine: bus(1.0),
      warning: bus(1.0),
    };
  }

  private startLoop(name: LoopName): void {
    const ctx = this.ctx;
    const graph = this.graph;
    const buffer = this.loopBuffers[name];
    if (!ctx || !graph || !buffer || this.loopVoices[name]) return;
    const busName = name.startsWith('music_')
      ? 'music'
      : name.startsWith('amb_')
        ? 'ambience'
        : name.startsWith('engine_')
          ? 'engine'
          : 'warning';
    const xfade = name.startsWith('engine_') ? 0.04 : name.startsWith('amb_') ? 0.06 : 0.018;
    const voice = new LoopVoice(ctx, graph[busName], buffer, xfade);
    this.loopVoices[name] = voice;
    voice.start();
  }

  ensure(): void {
    this.unlocked = true;
    void this.init();
    const ctx = this.ctx;
    if (ctx && ctx.state === 'suspended') void ctx.resume().catch(() => {});
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.ctx && this.graph) {
      this.graph.master.gain.setTargetAtTime(muted ? 0 : 0.82, this.ctx.currentTime, 0.04);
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

  setEngine(vx: number, vz: number, focusing: boolean, alive: boolean): void {
    const speed = Math.min(1.5, Math.hypot(vx, vz) / 19.5);
    this.engineSpeed = speed;
    this.engineFocus = focusing;
    this.engineActive = alive;
  }

  setVitals(hullRatio: number): void {
    this.hullRatio = Math.max(0, Math.min(1, hullRatio));
  }

  // --- Mixer / Ducking -------------------------------------------------------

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

  private setLoopTarget(name: LoopName, target: number): void {
    const rounded = Math.round(target * 1000) / 1000;
    if (this.loopTargets[name] !== undefined && Math.abs((this.loopTargets[name] as number) - rounded) < 0.006) return;
    this.loopTargets[name] = rounded;
    this.loopVoices[name]?.setGain(rounded, 0.28);
  }

  update(mode: GameMode, bossActive: boolean): void {
    const ctx = this.ctx;
    const graph = this.graph;
    if (!ctx || !graph) return;
    const now = ctx.currentTime;
    const dt = Math.max(0, Math.min(0.1, now - this.lastUpdate));
    this.lastUpdate = now;

    const canSound = this.unlocked && !this.muted;
    const musicDuck = now < this.duckMusicUntil ? this.duckMusicAmount : 1;
    const ambDuck = now < this.duckAmbienceUntil ? this.duckAmbienceAmount : 1;
    if (Math.abs(musicDuck - this.lastMusicDuck) > 0.003) {
      this.lastMusicDuck = musicDuck;
      graph.music.gain.setTargetAtTime(musicDuck, now, 0.12);
    }
    if (Math.abs(ambDuck - this.lastAmbienceDuck) > 0.003) {
      this.lastAmbienceDuck = ambDuck;
      graph.ambience.gain.setTargetAtTime(ambDuck, now, 0.15);
    }

    // --- Musik-Ziele ---------------------------------------------------------
    const zoneMusic: Record<string, LoopName> = { city: 'music_city', asteroid: 'music_asteroid', planet: 'music_planet' };
    const zoneAmbience: Record<string, LoopName> = { city: 'amb_city', asteroid: 'amb_asteroid', planet: 'amb_planet' };
    const targetMusic = zoneMusic[this.currentZone] ?? 'music_city';
    const targetAmb = zoneAmbience[this.currentZone] ?? 'amb_city';
    for (const name of Object.keys(MUSIC_BASE) as Array<keyof typeof MUSIC_BASE>) {
      let target = 0;
      if (canSound) {
        const pausedMul = mode === 'paused' ? 0.34 : mode === 'upgrade' ? 0.55 : mode === 'gameover' ? 0 : 1;
        if (mode === 'title' && name === 'music_title') target = MUSIC_BASE[name] * pausedMul;
        else if (mode === 'playing') target = (bossActive ? name === 'music_boss' : name === targetMusic) ? MUSIC_BASE[name] * pausedMul : 0;
      }
      this.setLoopTarget(name, target);
    }
    if (canSound && (mode === 'playing' || mode === 'title')) {
      const active = mode === 'title' ? 'music_title' : bossActive ? 'music_boss' : targetMusic;
      this.lastMusicLoop = active as LoopName;
    }

    // --- Ambience-Ziele ------------------------------------------------------
    for (const name of ['amb_city', 'amb_asteroid', 'amb_planet'] as Array<keyof typeof AMBIENCE_BASE>) {
      let target = 0;
      if (canSound) {
        const base = mode === 'paused' ? 0.3 : mode === 'upgrade' ? 0.55 : mode === 'gameover' ? 0.5 : mode === 'title' ? 0.72 : 1.0;
        if (name === targetAmb && mode !== 'gameover') target = AMBIENCE_BASE[name] * base;
      }
      this.setLoopTarget(name, target);
      if (canSound && name === targetAmb) this.lastAmbienceLoop = name;
    }

    // --- Engine --------------------------------------------------------------
    if (canSound && mode === 'playing' && this.engineActive) {
      this.engineTimer += dt;
      if (this.engineTimer >= 0.09) {
        this.engineTimer = 0;
        const s = this.engineSpeed;
        const idle = 0.34 + 0.12 * (1 - Math.min(1, s));
        const thrust = 0.08 + 0.56 * Math.min(1, s);
        const boost = this.engineFocus ? 0.3 : Math.max(0, s - 0.62) * 0.75;
        this.setLoopTarget('engine_idle', idle);
        this.setLoopTarget('engine_thrust', thrust);
        this.setLoopTarget('engine_boost', boost);
        const voices = this.loopVoices;
        voices.engine_thrust?.setPlaybackRate(0.82 + 0.5 * Math.min(1.3, s) + (this.engineFocus ? -0.08 : 0.05));
        voices.engine_boost?.setPlaybackRate(0.95 + 0.3 * Math.min(1.3, s));
        voices.engine_idle?.setPlaybackRate(0.94 + 0.12 * Math.min(1, s));
      }
    } else {
      this.engineTimer = 0;
      this.setLoopTarget('engine_idle', 0);
      this.setLoopTarget('engine_thrust', 0);
      this.setLoopTarget('engine_boost', 0);
    }

    // --- Low-Hull-Warnung ----------------------------------------------------
    let warning = 0;
    if (canSound && mode === 'playing' && this.hullRatio > 0 && this.hullRatio < 0.32) {
      warning = 0.2 + (0.32 - this.hullRatio) / 0.32 * 0.4;
    }
    this.setLoopTarget('hull_warning', warning);

    // --- Zufällige Umgebungsereignisse --------------------------------------
    if (canSound && (mode === 'playing' || mode === 'title' || mode === 'upgrade')) {
      this.nextEventIn -= dt;
      if (this.nextEventIn <= 0) {
        const list = ZONE_EVENTS[this.currentZone] ?? ZONE_EVENTS.city;
        const name = list[Math.floor(Math.random() * list.length)];
        this.playSfx(name, {
          gain: 0.58 + Math.random() * 0.2,
          pitch: 0.94 + Math.random() * 0.12,
          pan: (Math.random() * 2 - 1) * 0.65,
          bus: graph.ambience,
          pitchJitter: 0.015,
          gainJitter: 0.08,
        });
        const range: [number, number] = this.currentZone === 'asteroid' ? [4.5, 9.5] : this.currentZone === 'planet' ? [5, 10.5] : [5.5, 11];
        this.nextEventIn = range[0] + Math.random() * (range[1] - range[0]);
      }
    }
  }

  // --- SFX-Wiedergabe -------------------------------------------------------

  private playSfx(name: SfxName, options: PlayOptions = {}): void {
    const ctx = this.ctx;
    const graph = this.graph;
    if (!ctx || !graph || !this.unlocked || this.muted) return;
    const {
      gain = 1,
      pitch = 1,
      pan = 0,
      bus = graph.sfx,
      throttleKey,
      throttle = 0,
      pitchJitter = 0.03,
      gainJitter = 0.1,
      distance = 0,
    } = options;
    if (!bus) return;
    const now = ctx.currentTime;
    if (throttleKey && throttle > 0) {
      const last = this.lastPlayed.get(throttleKey) ?? -10;
      if (now - last < throttle) return;
      this.lastPlayed.set(throttleKey, now);
    }
    const buffers = this.sfxBuffers[name];
    if (!buffers || buffers.length === 0) return;

    const cursor = (this.cursors[name] ?? 0) % buffers.length;
    this.cursors[name] = (cursor + 1) % buffers.length;
    let index = cursor;
    if (buffers.length > 1 && Math.random() < 0.38) {
      index = (cursor + 1 + Math.floor(Math.random() * (buffers.length - 1))) % buffers.length;
    }
    const src = ctx.createBufferSource();
    src.buffer = buffers[index];
    src.playbackRate.value = Math.max(0.6, Math.min(1.7, pitch * (1 + (Math.random() * 2 - 1) * pitchJitter)));

    const amp = ctx.createGain();
    const distGain = distance > 0.05 ? 1 / (1 + distance * 0.85) : 1;
    amp.gain.value = Math.max(0.0001, gain * distGain * (1 + (Math.random() * 2 - 1) * gainJitter));

    let node: AudioNode = src;
    if (distance > 0.15) {
      const lowpass = ctx.createBiquadFilter();
      lowpass.type = 'lowpass';
      lowpass.frequency.value = Math.max(1800, 16000 / (1 + distance * 1.6));
      node.connect(lowpass);
      node = lowpass;
    }
    if (pan !== 0 && typeof ctx.createStereoPanner === 'function') {
      const panner = ctx.createStereoPanner();
      panner.pan.value = Math.max(-1, Math.min(1, pan));
      node.connect(panner);
      node = panner;
    }
    node.connect(amp);
    amp.connect(bus);
    const counted = name === 'explodeSmall' || name === 'explodeMedium' || name === 'explodeLarge' || name === 'explodeBoss' || name === 'playerDeath';
    if (counted) this.activeExplosions++;
    src.onended = () => {
      if (counted) this.activeExplosions = Math.max(0, this.activeExplosions - 1);
      try {
        src.disconnect();
        amp.disconnect();
        if (node !== src) node.disconnect();
      } catch {
        // bereits getrennt
      }
    };
    src.start(now);
  }

  shoot(weapon: WeaponId = 'pulse', level = 1): void {
    const cfg = WEAPON_CONFIG[weapon] ?? WEAPON_CONFIG.pulse;
    const levelPitch = Math.min(1.12, 1 + Math.max(0, level - 1) * 0.009);
    this.playSfx(cfg.name, {
      gain: cfg.gain,
      pitch: cfg.pitch * levelPitch,
      bus: this.graph?.weapons ?? null,
      throttleKey: `shoot:${weapon}`,
      throttle: cfg.throttle,
      pitchJitter: 0.035,
      gainJitter: 0.08,
    });
  }

  enemyShoot(pan = 0): void {
    this.playSfx('enemyShoot', {
      gain: 0.42,
      pan: Math.max(-0.7, Math.min(0.7, pan)),
      bus: this.graph?.weapons ?? null,
      throttleKey: 'enemyShoot',
      throttle: 0.04,
      pitchJitter: 0.045,
      gainJitter: 0.12,
    });
  }

  saucerShoot(pan = 0): void {
    this.playSfx('saucerShoot', {
      gain: 0.46,
      pan: Math.max(-0.7, Math.min(0.7, pan)),
      bus: this.graph?.weapons ?? null,
      throttleKey: 'saucerShoot',
      throttle: 0.06,
    });
  }

  bossShoot(pan = 0): void {
    this.playSfx('bossShoot', {
      gain: 0.56,
      pan: Math.max(-0.6, Math.min(0.6, pan)),
      bus: this.graph?.weapons ?? null,
      throttleKey: 'bossShoot',
      throttle: 0.1,
    });
  }

  hit(pan = 0): void {
    this.playSfx('hit', {
      gain: 0.42,
      pan: Math.max(-0.7, Math.min(0.7, pan)),
      bus: this.graph?.weapons ?? null,
      throttleKey: 'hit',
      throttle: 0.022,
      pitchJitter: 0.07,
      gainJitter: 0.14,
    });
  }

  explosion(scale = 1, pan = 0): void {
    if (!this.ctx || !this.unlocked || this.muted) return;
    const critical = scale >= 2.0;
    if (!critical && this.activeExplosions >= this.maxExplosions) return;
    if (critical && this.activeExplosions >= this.maxExplosions + 3) return;
    const name: SfxName = scale >= 2.0 ? 'explodeBoss' : scale >= 1.3 ? 'explodeLarge' : scale >= 0.95 ? 'explodeMedium' : 'explodeSmall';
    const gain = scale >= 2.0 ? 0.95 : scale >= 1.3 ? 0.88 : scale >= 0.95 ? 0.82 : 0.78;
    const pitch = 1.05 - Math.min(0.2, scale * 0.055);
    const distance = Math.max(0, Math.min(1, Math.abs(pan) * 0.35));
    this.playSfx(name, {
      gain,
      pitch,
      pan: Math.max(-0.6, Math.min(0.6, pan)),
      bus: this.graph?.explosions ?? null,
      pitchJitter: 0.055,
      gainJitter: 0.1,
      distance,
    });
    if (scale >= 1.7) this.duck(0.62, 0.72, 0.35);
  }

  asteroidBreak(scale = 1, pan = 0): void {
    if (!this.ctx || !this.unlocked || this.muted) return;
    if (this.activeExplosions >= this.maxExplosions + 1) return;
    this.playSfx('asteroidBreak', {
      gain: Math.min(0.95, 0.62 + scale * 0.15),
      pitch: 1.04 - Math.min(0.18, scale * 0.055),
      pan: Math.max(-0.65, Math.min(0.65, pan)),
      bus: this.graph?.explosions ?? null,
      pitchJitter: 0.07,
      gainJitter: 0.1,
    });
  }

  playerHit(): void {
    this.playSfx('playerHit', { gain: 0.86, bus: this.graph?.player ?? null, pitchJitter: 0.035, gainJitter: 0.05 });
    this.duck(0.48, 0.58, 0.55);
  }

  playerDeath(): void {
    this.playSfx('playerDeath', { gain: 0.92, bus: this.graph?.explosions ?? null, pitchJitter: 0.02, gainJitter: 0.03 });
    this.duck(0.3, 0.45, 2.2);
  }

  powerup(): void {
    this.playSfx('powerup', { gain: 0.64, bus: this.graph?.ui ?? null, pitchJitter: 0.012, gainJitter: 0.04 });
    this.duck(0.82, 0.9, 0.25);
  }

  upgradeOpen(): void {
    this.playSfx('upgradeOpen', { gain: 0.7, bus: this.graph?.ui ?? null, pitchJitter: 0.015, gainJitter: 0.04 });
    this.duck(0.68, 0.75, 0.55);
  }

  missile(): void {
    this.playSfx('upgradeOpen', { gain: 0.28, pitch: 0.8, bus: this.graph?.weapons ?? null, throttleKey: 'missile', throttle: 0.16, pitchJitter: 0.08 });
  }

  repair(): void {
    this.playSfx('repair', { gain: 0.64, bus: this.graph?.ui ?? null, pitchJitter: 0.015, gainJitter: 0.04 });
  }

  shieldImpact(collapsed = false): void {
    if (collapsed) {
      this.playSfx('shieldBreak', { gain: 0.74, bus: this.graph?.player ?? null, pitchJitter: 0.035, gainJitter: 0.05 });
      this.duck(0.68, 0.78, 0.35);
    } else {
      this.playSfx('shieldImpact', {
        gain: 0.62,
        bus: this.graph?.player ?? null,
        throttleKey: 'shieldImpact',
        throttle: 0.07,
        pitchJitter: 0.04,
        gainJitter: 0.07,
      });
      this.duck(0.82, 0.88, 0.2);
    }
  }

  shieldBreak(): void {
    this.shieldImpact(true);
  }

  shieldRestore(): void {
    this.playSfx('shieldRestore', { gain: 0.42, bus: this.graph?.player ?? null, pitchJitter: 0.02, gainJitter: 0.05 });
  }

  flak(): void {
    this.playSfx('flak', {
      gain: 0.62,
      bus: this.graph?.weapons ?? null,
      throttleKey: 'flak',
      throttle: 0.12,
      pitchJitter: 0.05,
      gainJitter: 0.08,
    });
  }

  empPulse(): void {
    this.playSfx('empPulse', { gain: 0.78, bus: this.graph?.weapons ?? null, pitchJitter: 0.02, gainJitter: 0.04 });
    this.duck(0.66, 0.74, 0.45);
  }

  alarm(): void {
    this.playSfx('alarm', { gain: 0.72, bus: this.graph?.ui ?? null, pitchJitter: 0.012, gainJitter: 0.03 });
    this.duck(0.5, 0.6, 1.1);
  }

  bossPhase(): void {
    this.playSfx('bossPhase', { gain: 0.86, bus: this.graph?.explosions ?? null, pitchJitter: 0.015, gainJitter: 0.03 });
    this.duck(0.42, 0.55, 1.6);
  }

  hullCritical(): void {
    const ctx = this.ctx;
    if (!ctx) return;
    if (ctx.currentTime - this.lastCriticalAt < 1.4) return;
    this.lastCriticalAt = ctx.currentTime;
    this.playSfx('hullCritical', { gain: 0.72, bus: this.graph?.warning ?? null, pitchJitter: 0.02, gainJitter: 0.04 });
    this.duck(0.7, 0.8, 0.5);
  }

  click(): void {
    this.playSfx('click', {
      gain: 0.75,
      bus: this.graph?.ui ?? null,
      throttleKey: 'click',
      throttle: 0.025,
      pitchJitter: 0.04,
      gainJitter: 0.08,
    });
  }

  gameOver(): void {
    this.playSfx('gameOver', { gain: 0.8, bus: this.graph?.ui ?? null, pitchJitter: 0.012, gainJitter: 0.03 });
    this.duck(0.32, 0.5, 2.8);
  }

  debugInfo(): Record<string, unknown> {
    const ctx = this.ctx;
    const sfxBanks = Object.keys(this.sfxBuffers).length;
    const clips = Object.values(this.sfxBuffers).reduce((sum, list) => sum + (list?.length ?? 0), 0);
    const loopNames = Object.keys(this.loopBuffers);
    return {
      engine: 'baked-ogg',
      manifestVersion: this.manifestVersion,
      ready: this.ready,
      state: ctx?.state ?? 'none',
      unlocked: this.unlocked,
      sfxBanks,
      totalClips: clips,
      loops: loopNames.length,
      loopNames,
      failed: this.failed,
      zone: this.currentZone,
      activeExplosions: this.activeExplosions,
      engineSpeed: this.engineSpeed,
      engineActive: this.engineActive,
      hullRatio: this.hullRatio,
      ducking: Boolean(ctx && (ctx.currentTime < this.duckMusicUntil || ctx.currentTime < this.duckAmbienceUntil)),
      musicLoop: this.lastMusicLoop,
      ambienceLoop: this.lastAmbienceLoop,
      musicGain: this.loopTargets[this.lastMusicLoop] ?? 0,
      ambienceGain: this.loopTargets[this.lastAmbienceLoop] ?? 0,
      voices: Object.keys(this.loopVoices).length,
    };
  }
}
