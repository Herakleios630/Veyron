/**
 * Offline-Synthese-Bank für Veyron.
 *
 * Alle Sounds werden aus mehreren komplementären Layern gerendert
 * (Transient, Körper, Textur, Tail), gefiltert, gesättigt und normalisiert.
 * Die entstehenden Float32-Clips werden von AudioSystem als AudioBuffer
 * abgespielt – das hält die Laufzeit-CPU auch auf alten Geräten niedrig,
 * während Klangdesign und Variationen deutlich über einfachen Oszillator-Beeps
 * liegen.
 */

export type SfxName =
  | 'pulse'
  | 'scatter'
  | 'lance'
  | 'nova'
  | 'arc'
  | 'rail'
  | 'enemyShoot'
  | 'saucerShoot'
  | 'hit'
  | 'missile'
  | 'explodeSmall'
  | 'explodeMedium'
  | 'explodeLarge'
  | 'asteroidBreak'
  | 'playerHit'
  | 'shieldBreak'
  | 'shieldRestore'
  | 'powerup'
  | 'upgradeOpen'
  | 'repair'
  | 'alarm'
  | 'bossPhase'
  | 'gameOver'
  | 'click'
  | 'cityClank'
  | 'citySteam'
  | 'citySpark'
  | 'cityHorn'
  | 'asteroidCreak'
  | 'asteroidRumble'
  | 'asteroidImpact'
  | 'asteroidWind'
  | 'planetChime'
  | 'planetCall'
  | 'planetPulse'
  | 'planetFlutter';

export interface RenderedClip {
  sampleRate: number;
  samples: Float32Array;
}

export type ClipBank = Partial<Record<SfxName, RenderedClip[]>>;

export const VARIATIONS: Record<SfxName, number> = {
  pulse: 3,
  scatter: 3,
  lance: 3,
  nova: 3,
  arc: 3,
  rail: 3,
  enemyShoot: 3,
  saucerShoot: 3,
  hit: 4,
  missile: 3,
  explodeSmall: 3,
  explodeMedium: 3,
  explodeLarge: 3,
  asteroidBreak: 3,
  playerHit: 2,
  shieldBreak: 2,
  shieldRestore: 2,
  powerup: 2,
  upgradeOpen: 2,
  repair: 2,
  alarm: 2,
  bossPhase: 2,
  gameOver: 2,
  click: 3,
  cityClank: 3,
  citySteam: 2,
  citySpark: 3,
  cityHorn: 2,
  asteroidCreak: 2,
  asteroidRumble: 2,
  asteroidImpact: 3,
  asteroidWind: 2,
  planetChime: 3,
  planetCall: 3,
  planetPulse: 2,
  planetFlutter: 3,
};

/**
 * Nur die absolut startkritischen Sounds werden beim ersten Unlock synchron
 * gerendert, damit der Start-Klick sofort reagiert. Alles andere wird kurze
 * Zeit später gestaffelt (idle) oder bei Bedarf on-demand erzeugt.
 */
export const CORE_BANKS: SfxName[] = ['pulse', 'click', 'enemyShoot', 'hit'];

/** Banken, die kurz danach oder bei Bedarf nachgeladen werden. */
export const DEFERRED_BANKS: SfxName[] = [
  'explodeSmall',
  'explodeMedium',
  'powerup',
  'missile',
  'scatter',
  'lance',
  'nova',
  'arc',
  'rail',
  'saucerShoot',
  'explodeLarge',
  'asteroidBreak',
  'upgradeOpen',
  'playerHit',
  'shieldBreak',
  'shieldRestore',
  'repair',
  'alarm',
  'bossPhase',
  'gameOver',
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
];

const TAU = Math.PI * 2;

type Rng = () => number;

function makeRng(seed: number): Rng {
  let state = seed >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashName(name: string): number {
  let h = 2166136261;
  for (let i = 0; i < name.length; i++) {
    h ^= name.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

type Wave = 'sine' | 'saw' | 'triangle' | 'square';

function waveSample(wave: Wave, phase: number): number {
  const p = phase % TAU;
  switch (wave) {
    case 'sine':
      return Math.sin(p);
    case 'saw':
      return (p / Math.PI) - 1;
    case 'square':
      return p < Math.PI ? 0.8 : -0.8;
    case 'triangle':
      return (2 / Math.PI) * Math.asin(Math.sin(p));
  }
}

interface ToneOptions {
  wave?: Wave;
  freq: number;
  freqEnd?: number;
  dur: number;
  start?: number;
  gain?: number;
  attack?: number;
  tau?: number;
  unison?: number;
  spread?: number;
  fmRatio?: number;
  fmDepth?: number;
  drive?: number;
  lp?: number;
  lpEnd?: number;
  phase?: number;
}

function addTone(out: Float32Array, sr: number, rng: Rng, opts: ToneOptions): void {
  const {
    wave = 'saw',
    freq,
    freqEnd = freq,
    dur,
    start = 0,
    gain = 1,
    attack = 0.003,
    tau = dur * 0.3,
    unison = 1,
    spread = 0,
    fmRatio = 0,
    fmDepth = 0,
    drive = 0,
    lp = 0,
    lpEnd = lp,
  } = opts;
  const startI = Math.max(0, Math.floor(start * sr));
  const n = Math.min(out.length - startI, Math.max(1, Math.floor(dur * sr)));
  if (n <= 0) return;
  const attackSamples = Math.max(1, Math.floor(attack * sr));
  const fadeSamples = Math.max(1, Math.floor(Math.min(0.012, dur * 0.2) * sr));
  const rootPhase = opts.phase ?? rng() * TAU;
  const uni = Math.max(1, unison);
  const norm = gain / Math.sqrt(uni);

  for (let u = 0; u < uni; u++) {
    const detune = uni > 1 ? (u / (uni - 1) - 0.5) * 2 * spread : 0;
    const mul = Math.pow(2, detune / 1200);
    let phase = rootPhase + u * 1.37;
    let fmPhase = rng() * TAU;
    let z = 0;
    for (let i = 0; i < n; i++) {
      const t = i / sr;
      const ut = i / (n - 1);
      const f = Math.max(12, freq * mul * Math.pow(Math.max(1, freqEnd) / Math.max(1, freq), ut));
      phase += (TAU * f) / sr;
      let s: number;
      if (fmDepth > 0) {
        fmPhase += (TAU * f * fmRatio) / sr;
        s = Math.sin(phase + Math.sin(fmPhase) * fmDepth);
      } else {
        s = waveSample(wave, phase);
      }
      if (lp > 0) {
        const cutoff = lp + (lpEnd - lp) * ut;
        const a = 1 - Math.exp((-TAU * Math.min(cutoff, sr * 0.45)) / sr);
        z += a * (s - z);
        s = z;
      }
      if (drive > 0) s = Math.tanh(s * (1 + drive * 2)) / Math.tanh(1 + drive * 2);
      let env: number;
      if (i < attackSamples) env = i / attackSamples;
      else env = Math.exp(-(t - attack) / Math.max(0.008, tau));
      const fade = Math.min(1, (n - i) / fadeSamples);
      out[startI + i] += s * env * norm * fade;
    }
  }
}

interface NoiseOptions {
  dur: number;
  start?: number;
  gain?: number;
  color?: 'white' | 'pink' | 'brown';
  mode?: 'low' | 'high' | 'band';
  freq: number;
  freqEnd?: number;
  q?: number;
  attack?: number;
  tau?: number;
  drive?: number;
}

function addNoise(out: Float32Array, sr: number, rng: Rng, opts: NoiseOptions): void {
  const {
    dur,
    start = 0,
    gain = 1,
    color = 'white',
    mode = 'band',
    freq,
    freqEnd = freq,
    q = 1,
    attack = 0.002,
    tau = dur * 0.3,
    drive = 0,
  } = opts;
  const startI = Math.max(0, Math.floor(start * sr));
  const n = Math.min(out.length - startI, Math.max(1, Math.floor(dur * sr)));
  if (n <= 0) return;
  const attackSamples = Math.max(1, Math.floor(attack * sr));
  const fadeSamples = Math.max(1, Math.floor(Math.min(0.014, dur * 0.2) * sr));

  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  let b3 = 0;
  let b4 = 0;
  let b5 = 0;
  let b6 = 0;
  let brown = 0;
  let low = 0;
  let band = 0;
  let onePole = 0;
  const damp = 1 / Math.max(0.35, q);
  const maxCut = sr * 0.21;

  for (let i = 0; i < n; i++) {
    const t = i / sr;
    const ut = i / (n - 1);
    const white = rng() * 2 - 1;
    let s: number;
    if (color === 'pink') {
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.969 * b2 + white * 0.153852;
      b3 = 0.8665 * b3 + white * 0.3104856;
      b4 = 0.55 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.016898;
      s = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
      b6 = white * 0.115926;
    } else if (color === 'brown') {
      brown = (brown + 0.02 * white) / 1.02;
      s = brown * 3.4;
    } else {
      s = white;
    }

    const cutoff = Math.min(maxCut, Math.max(20, freq + (freqEnd - freq) * ut));
    if (mode === 'low' || mode === 'high') {
      const a = 1 - Math.exp((-TAU * cutoff) / sr);
      onePole += a * (s - onePole);
      s = mode === 'low' ? onePole : s - onePole;
    } else {
      const f = 2 * Math.sin((Math.PI * cutoff) / sr);
      low += f * band;
      const high = s - low - damp * band;
      band += f * high;
      s = band;
    }

    if (drive > 0) s = Math.tanh(s * (1 + drive * 2));
    const env = i < attackSamples ? i / attackSamples : Math.exp(-(t - attack) / Math.max(0.006, tau));
    const fade = Math.min(1, (n - i) / fadeSamples);
    out[startI + i] += s * env * gain * fade;
  }
}

interface CrackleOptions {
  dur: number;
  start?: number;
  gain?: number;
  count?: number;
  grain?: number;
  freq?: number;
  q?: number;
  color?: 'white' | 'pink' | 'brown';
}

function addCrackle(out: Float32Array, sr: number, rng: Rng, opts: CrackleOptions): void {
  const { dur, start = 0, gain = 1, count = 12, grain = 0.01, freq = 1800, q = 1.2, color = 'white' } = opts;
  for (let k = 0; k < count; k++) {
    const t = start + Math.pow(rng(), 1.6) * dur;
    const g = grain * (0.5 + rng() * 1.2);
    const f = freq * (0.5 + rng() * 1.6);
    addNoise(out, sr, rng, {
      dur: g,
      start: t,
      gain: gain * (0.35 + rng() * 0.9),
      color,
      mode: 'band',
      freq: f,
      freqEnd: f * (0.6 + rng() * 0.5),
      q,
      attack: 0.0006,
      tau: g * 0.32,
      drive: 0.4,
    });
  }
}

function finishClip(sr: number, seconds: number, fn: (out: Float32Array, sr: number, rng: Rng) => void, seed: number): RenderedClip {
  const len = Math.max(1, Math.floor(seconds * sr));
  const out = new Float32Array(len);
  const rng = makeRng(seed);
  fn(out, sr, rng);
  let peak = 0;
  for (let i = 0; i < len; i++) {
    const v = Math.abs(out[i]);
    if (v > peak) peak = v;
  }
  const scale = peak > 0.0001 ? 0.9 / peak : 0;
  const fade = Math.min(len, Math.floor(sr * 0.005));
  for (let i = 0; i < len; i++) {
    let v = out[i] * scale;
    v = Math.tanh(v * 1.08) / Math.tanh(1.08);
    if (i < fade) v *= i / fade;
    if (i > len - fade) v *= (len - i) / fade;
    out[i] = v;
  }
  return { sampleRate: sr, samples: out };
}

// --- Waffen -----------------------------------------------------------------

function buildPulse(sr: number, v: number, _rng: Rng): RenderedClip {
  const p = 1 + (v - 1) * 0.035;
  return finishClip(sr, 0.28, (out, s, r) => {
    addNoise(out, s, r, { dur: 0.045, gain: 0.5, mode: 'high', freq: 5600, freqEnd: 2400, attack: 0.0008, tau: 0.01 });
    addTone(out, s, r, { wave: 'triangle', freq: 560 * p, freqEnd: 132, dur: 0.12, gain: 0.95, attack: 0.0015, tau: 0.036, drive: 1.1 });
    addTone(out, s, r, { wave: 'saw', freq: 196 * p, freqEnd: 72, dur: 0.16, gain: 0.36, attack: 0.002, tau: 0.055, lp: 1800, lpEnd: 480 });
    addTone(out, s, r, { wave: 'sine', freq: 1120 * p, freqEnd: 640, dur: 0.075, gain: 0.14, attack: 0.001, tau: 0.026 });
    addNoise(out, s, r, { dur: 0.18, gain: 0.17, color: 'pink', mode: 'band', freq: 2600 * p, freqEnd: 900, q: 0.8, attack: 0.004, tau: 0.06 });
  }, 101 + v * 17);
}

function buildScatter(sr: number, v: number, _rng: Rng): RenderedClip {
  const p = 1 + (v - 1) * 0.04;
  return finishClip(sr, 0.36, (out, s, r) => {
    addNoise(out, s, r, { dur: 0.3, gain: 0.62, mode: 'band', freq: 2300 * p, freqEnd: 520, q: 0.65, attack: 0.001, tau: 0.052, drive: 1.3 });
    addNoise(out, s, r, { dur: 0.26, gain: 0.34, color: 'pink', mode: 'low', freq: 1400, freqEnd: 200, attack: 0.002, tau: 0.085 });
    addTone(out, s, r, { wave: 'saw', freq: 152 * p, freqEnd: 54, dur: 0.24, gain: 0.55, attack: 0.002, tau: 0.065, lp: 950, lpEnd: 260, drive: 1.0 });
    addTone(out, s, r, { wave: 'triangle', freq: 76, freqEnd: 42, dur: 0.22, gain: 0.48, attack: 0.003, tau: 0.075 });
    addCrackle(out, s, r, { dur: 0.12, gain: 0.28, count: 8, grain: 0.008, freq: 1900, q: 0.9 });
  }, 211 + v * 19);
}

function buildLance(sr: number, v: number, _rng: Rng): RenderedClip {
  const p = 1 + (v - 1) * 0.03;
  return finishClip(sr, 0.44, (out, s, r) => {
    addNoise(out, s, r, { dur: 0.05, gain: 0.55, mode: 'high', freq: 7600, freqEnd: 3200, attack: 0.0006, tau: 0.009, drive: 0.8 });
    addTone(out, s, r, { freq: 1860 * p, freqEnd: 620, dur: 0.28, gain: 0.3, attack: 0.0015, tau: 0.07, fmRatio: 1.5, fmDepth: 1.15, drive: 0.7 });
    addTone(out, s, r, { wave: 'triangle', freq: 940 * p, freqEnd: 390, dur: 0.22, gain: 0.36, attack: 0.002, tau: 0.06, drive: 0.4 });
    addTone(out, s, r, { wave: 'sine', freq: 112, freqEnd: 64, dur: 0.3, gain: 0.5, attack: 0.003, tau: 0.105 });
    addNoise(out, s, r, { dur: 0.32, gain: 0.2, mode: 'band', freq: 4600, freqEnd: 1300, q: 1.2, attack: 0.003, tau: 0.11 });
  }, 307 + v * 23);
}

function buildNova(sr: number, v: number, _rng: Rng): RenderedClip {
  const p = 1 + (v - 1) * 0.035;
  return finishClip(sr, 0.58, (out, s, r) => {
    addTone(out, s, r, { wave: 'sine', freq: 122 * p, freqEnd: 36, dur: 0.52, gain: 1.0, attack: 0.004, tau: 0.17, drive: 0.9 });
    addTone(out, s, r, { wave: 'saw', freq: 214 * p, freqEnd: 66, dur: 0.36, gain: 0.38, attack: 0.004, tau: 0.12, lp: 820, lpEnd: 170 });
    addNoise(out, s, r, { dur: 0.46, gain: 0.48, color: 'pink', mode: 'band', freq: 180, freqEnd: 1100, q: 0.9, attack: 0.035, tau: 0.14, drive: 0.5 });
    addNoise(out, s, r, { dur: 0.5, gain: 0.18, color: 'pink', mode: 'band', freq: 950, freqEnd: 240, q: 0.7, attack: 0.02, tau: 0.2 });
    addCrackle(out, s, r, { dur: 0.25, start: 0.04, gain: 0.18, count: 7, grain: 0.012, freq: 700, q: 0.8, color: 'pink' });
  }, 401 + v * 29);
}

function buildArc(sr: number, v: number, _rng: Rng): RenderedClip {
  const p = 1 + (v - 1) * 0.05;
  return finishClip(sr, 0.32, (out, s, r) => {
    addNoise(out, s, r, { dur: 0.09, gain: 0.5, mode: 'high', freq: 4700, freqEnd: 2300, attack: 0.0008, tau: 0.018, drive: 1.1 });
    addCrackle(out, s, r, { dur: 0.2, gain: 0.5, count: 16, grain: 0.007, freq: 3200, q: 1.4 });
    addTone(out, s, r, { wave: 'saw', freq: 168 * p, freqEnd: 138, dur: 0.22, gain: 0.36, attack: 0.002, tau: 0.07, fmRatio: 7.3, fmDepth: 3.1, lp: 2800, lpEnd: 1400 });
    addTone(out, s, r, { wave: 'sine', freq: 920 * p, freqEnd: 2300, dur: 0.1, gain: 0.25, attack: 0.001, tau: 0.03, fmRatio: 2.1, fmDepth: 1.4 });
    addTone(out, s, r, { wave: 'triangle', freq: 2400 * p, freqEnd: 1250, dur: 0.09, gain: 0.2, attack: 0.001, tau: 0.026 });
    addNoise(out, s, r, { dur: 0.26, gain: 0.2, mode: 'band', freq: 3600, freqEnd: 1700, q: 1.1, attack: 0.006, tau: 0.08 });
  }, 503 + v * 31);
}

function buildRail(sr: number, v: number, _rng: Rng): RenderedClip {
  const p = 1 + (v - 1) * 0.025;
  return finishClip(sr, 0.9, (out, s, r) => {
    addNoise(out, s, r, { dur: 0.075, gain: 0.8, mode: 'high', freq: 6400, freqEnd: 1600, attack: 0.0006, tau: 0.012, drive: 1.3 });
    addNoise(out, s, r, { dur: 0.14, gain: 0.55, mode: 'band', freq: 1700, freqEnd: 4300, q: 0.8, attack: 0.001, tau: 0.026, drive: 1.0 });
    addTone(out, s, r, { wave: 'sine', freq: 90 * p, freqEnd: 26, dur: 0.82, gain: 1.0, attack: 0.003, tau: 0.22, drive: 1.1 });
    addTone(out, s, r, { wave: 'saw', freq: 172 * p, freqEnd: 47, dur: 0.46, gain: 0.42, attack: 0.003, tau: 0.15, lp: 1050, lpEnd: 140 });
    addTone(out, s, r, { wave: 'triangle', freq: 328 * p, freqEnd: 88, dur: 0.32, gain: 0.32, attack: 0.002, tau: 0.08, drive: 1.5 });
    addTone(out, s, r, { wave: 'triangle', freq: 730, freqEnd: 690, dur: 0.3, gain: 0.06, attack: 0.002, tau: 0.09 });
    addNoise(out, s, r, { dur: 0.72, gain: 0.34, color: 'pink', mode: 'band', freq: 3000, freqEnd: 280, q: 0.7, attack: 0.03, tau: 0.22, drive: 0.4 });
  }, 607 + v * 37);
}

// --- Treffer, Explosionen, Gegner ------------------------------------------

function buildHit(sr: number, v: number, _rng: Rng): RenderedClip {
  const p = 1 + (v - 1) * 0.08;
  return finishClip(sr, 0.15, (out, s, r) => {
    addNoise(out, s, r, { dur: 0.035, gain: 0.4, mode: 'high', freq: 4000 * p, freqEnd: 1900, attack: 0.0006, tau: 0.008 });
    addTone(out, s, r, { wave: 'triangle', freq: 540 * p, freqEnd: 300, dur: 0.1, gain: 0.34, attack: 0.001, tau: 0.026 });
    addTone(out, s, r, { wave: 'sine', freq: 124, freqEnd: 68, dur: 0.095, gain: 0.38, attack: 0.002, tau: 0.032 });
    addNoise(out, s, r, { dur: 0.07, gain: 0.14, mode: 'band', freq: 1700 * p, q: 1.6, attack: 0.001, tau: 0.02 });
  }, 701 + v * 41);
}

function buildEnemyShoot(sr: number, v: number, _rng: Rng): RenderedClip {
  const p = 1 + (v - 1) * 0.06;
  return finishClip(sr, 0.26, (out, s, r) => {
    addTone(out, s, r, { wave: 'saw', freq: 372 * p, freqEnd: 168, dur: 0.21, gain: 0.58, attack: 0.002, tau: 0.06, lp: 1500, lpEnd: 420, drive: 1.2 });
    addTone(out, s, r, { wave: 'sine', freq: 122 * p, freqEnd: 58, dur: 0.19, gain: 0.42, attack: 0.002, tau: 0.07 });
    addNoise(out, s, r, { dur: 0.13, gain: 0.2, mode: 'band', freq: 950 * p, freqEnd: 380, q: 1.1, attack: 0.001, tau: 0.04 });
    addTone(out, s, r, { wave: 'triangle', freq: 740 * p, freqEnd: 460, dur: 0.08, gain: 0.12, attack: 0.001, tau: 0.02 });
  }, 809 + v * 43);
}

function buildSaucerShoot(sr: number, v: number, _rng: Rng): RenderedClip {
  const p = 1 + (v - 1) * 0.06;
  return finishClip(sr, 0.42, (out, s, r) => {
    addTone(out, s, r, { wave: 'sine', freq: 620 * p, freqEnd: 300, dur: 0.36, gain: 0.46, attack: 0.004, tau: 0.12, fmRatio: 2.8, fmDepth: 2.3, drive: 0.6 });
    addTone(out, s, r, { wave: 'triangle', freq: 144 * p, freqEnd: 98, dur: 0.32, gain: 0.36, attack: 0.004, tau: 0.11 });
    addNoise(out, s, r, { dur: 0.3, gain: 0.2, mode: 'band', freq: 1640 * p, freqEnd: 580, q: 1.4, attack: 0.005, tau: 0.1 });
  }, 907 + v * 47);
}

function buildMissile(sr: number, v: number, _rng: Rng): RenderedClip {
  const p = 1 + (v - 1) * 0.05;
  return finishClip(sr, 0.78, (out, s, r) => {
    addNoise(out, s, r, { dur: 0.1, gain: 0.48, mode: 'band', freq: 1100, freqEnd: 2500, q: 0.8, attack: 0.004, tau: 0.032, drive: 1.1 });
    addTone(out, s, r, { wave: 'saw', freq: 124 * p, freqEnd: 56, dur: 0.36, gain: 0.45, attack: 0.004, tau: 0.13, lp: 900, lpEnd: 210 });
    addNoise(out, s, r, { dur: 0.68, gain: 0.56, color: 'pink', mode: 'band', freq: 340, freqEnd: 1750, q: 0.8, attack: 0.05, tau: 0.24, drive: 0.4 });
    addNoise(out, s, r, { dur: 0.7, gain: 0.26, color: 'brown', mode: 'low', freq: 520, freqEnd: 160, attack: 0.04, tau: 0.26 });
    addTone(out, s, r, { wave: 'sine', freq: 64, freqEnd: 40, dur: 0.56, gain: 0.36, attack: 0.01, tau: 0.21 });
  }, 1009 + v * 53);
}

function buildExplosion(sr: number, v: number, size: 1 | 1.6 | 2.6): RenderedClip {
  const base = size === 1 ? 0.82 : size === 1.6 ? 1.35 : 2.35;
  const p = 1 + (v - 1) * 0.045;
  return finishClip(sr, base, (out, s, r) => {
    addNoise(out, s, r, { dur: 0.055 * size, gain: 0.65, mode: 'high', freq: 5200 * p, freqEnd: 1400, attack: 0.0008, tau: 0.012 * size, drive: 1.25 });
    addNoise(out, s, r, { dur: 0.52 * size, gain: 0.82, color: 'pink', mode: 'band', freq: 1900 * p, freqEnd: 170, q: 0.62, attack: 0.003, tau: 0.17 * size, drive: 1.15 });
    addTone(out, s, r, { wave: 'sine', freq: 96 / Math.pow(size, 0.4) * p, freqEnd: 28, dur: 0.5 * size, gain: 1.0, attack: 0.004, tau: 0.18 * size, drive: 1.2 });
    addTone(out, s, r, { wave: 'saw', freq: 138 * p, freqEnd: 40, dur: 0.3 * size, gain: 0.36, attack: 0.004, tau: 0.1 * size, lp: 720, lpEnd: 120 });
    addCrackle(out, s, r, { dur: 0.42 * size, start: 0.02, gain: 0.42, count: Math.round(7 * size), grain: 0.014, freq: 900, q: 0.8, color: 'pink' });
    addNoise(out, s, r, { dur: base * 0.86, gain: 0.34, color: 'brown', mode: 'low', freq: 330, freqEnd: 72, attack: 0.045, tau: 0.38 * size });
    if (size > 1.2) {
      addTone(out, s, r, { wave: 'sine', freq: 64, freqEnd: 30, dur: 0.55 * size, start: 0.13 * size, gain: 0.55, attack: 0.006, tau: 0.22 * size, drive: 1.1 });
      addCrackle(out, s, r, { dur: 0.6 * size, start: 0.12 * size, gain: 0.28, count: Math.round(5 * size), grain: 0.02, freq: 560, q: 0.7, color: 'brown' });
    }
  }, 1103 + v * 59 + Math.round(size * 10));
}

function buildAsteroidBreak(sr: number, v: number, _rng: Rng): RenderedClip {
  const p = 1 + (v - 1) * 0.07;
  return finishClip(sr, 0.92, (out, s, r) => {
    addNoise(out, s, r, { dur: 0.36, gain: 0.76, color: 'pink', mode: 'band', freq: 340 * p, freqEnd: 150, q: 1.1, attack: 0.002, tau: 0.1, drive: 1.7 });
    addCrackle(out, s, r, { dur: 0.42, gain: 0.62, count: 14, grain: 0.02, freq: 760, q: 1.0, color: 'pink' });
    addTone(out, s, r, { wave: 'sine', freq: 88 * p, freqEnd: 36, dur: 0.54, gain: 0.82, attack: 0.004, tau: 0.17, drive: 1.3 });
    addNoise(out, s, r, { dur: 0.74, gain: 0.3, color: 'pink', mode: 'band', freq: 1500, freqEnd: 280, q: 0.7, attack: 0.02, tau: 0.27 });
  }, 1201 + v * 61);
}

function buildPlayerHit(sr: number, v: number, _rng: Rng): RenderedClip {
  const p = 1 + (v - 1) * 0.05;
  return finishClip(sr, 0.85, (out, s, r) => {
    addTone(out, s, r, { wave: 'saw', freq: 246 * p, freqEnd: 54, dur: 0.56, gain: 0.72, attack: 0.003, tau: 0.17, lp: 1250, lpEnd: 170, drive: 2.1 });
    addTone(out, s, r, { wave: 'sine', freq: 88, freqEnd: 36, dur: 0.74, gain: 1.0, attack: 0.004, tau: 0.23, drive: 1.2 });
    addNoise(out, s, r, { dur: 0.46, gain: 0.68, color: 'white', mode: 'band', freq: 1450, freqEnd: 240, q: 0.8, attack: 0.002, tau: 0.12, drive: 1.55 });
    addNoise(out, s, r, { dur: 0.32, gain: 0.22, mode: 'high', freq: 4800, freqEnd: 1500, attack: 0.002, tau: 0.1 });
    addCrackle(out, s, r, { dur: 0.28, gain: 0.32, count: 11, grain: 0.011, freq: 3000, q: 1.3 });
  }, 1303 + v * 67);
}

function buildShieldBreak(sr: number, v: number, _rng: Rng): RenderedClip {
  const p = 1 + (v - 1) * 0.06;
  return finishClip(sr, 0.95, (out, s, r) => {
    addTone(out, s, r, { wave: 'sine', freq: 1240 * p, freqEnd: 420, dur: 0.36, gain: 0.36, attack: 0.001, tau: 0.09, fmRatio: 1.41, fmDepth: 1.8, drive: 0.5 });
    addTone(out, s, r, { wave: 'triangle', freq: 1860 * p, freqEnd: 740, dur: 0.28, gain: 0.22, attack: 0.001, tau: 0.07 });
    addNoise(out, s, r, { dur: 0.24, gain: 0.5, mode: 'high', freq: 5400, freqEnd: 2700, attack: 0.001, tau: 0.06, drive: 0.8 });
    addTone(out, s, r, { wave: 'sine', freq: 124 * p, freqEnd: 42, dur: 0.52, gain: 0.6, attack: 0.003, tau: 0.17 });
    addCrackle(out, s, r, { dur: 0.34, gain: 0.35, count: 18, grain: 0.008, freq: 4300, q: 1.5 });
  }, 1409 + v * 71);
}

function buildShieldRestore(sr: number, v: number, _rng: Rng): RenderedClip {
  const p = 1 + (v - 1) * 0.04;
  return finishClip(sr, 0.86, (out, s, r) => {
    addTone(out, s, r, { wave: 'sine', freq: 300 * p, freqEnd: 640, dur: 0.74, gain: 0.36, attack: 0.12, tau: 0.36 });
    addTone(out, s, r, { wave: 'saw', freq: 440 * p, freqEnd: 880, dur: 0.52, gain: 0.18, attack: 0.1, tau: 0.25, lp: 2200, lpEnd: 800 });
    addTone(out, s, r, { wave: 'sine', freq: 880 * p, freqEnd: 1318.5 * p, dur: 0.32, start: 0.26, gain: 0.24, attack: 0.006, tau: 0.18 });
    addNoise(out, s, r, { dur: 0.72, gain: 0.14, mode: 'band', freq: 3300, freqEnd: 1800, q: 1.2, attack: 0.16, tau: 0.26 });
  }, 1511 + v * 73);
}

// --- Pickups, UI, Alarm, Boss, Game Over ------------------------------------

function buildPowerup(sr: number, v: number, _rng: Rng): RenderedClip {
  const p = 1 + (v - 1) * 0.02;
  const notes = [523.25, 659.25, 783.99, 1046.5];
  return finishClip(sr, 1.0, (out, s, r) => {
    notes.forEach((f, i) => {
      addTone(out, s, r, { wave: 'triangle', freq: f * p, dur: 0.38, start: i * 0.065, gain: 0.36, attack: 0.004, tau: 0.16, fmRatio: 2, fmDepth: 0.5 });
      addTone(out, s, r, { wave: 'sine', freq: (f * 2) * p, dur: 0.28, start: i * 0.065 + 0.008, gain: 0.12, attack: 0.003, tau: 0.12 });
    });
    addNoise(out, s, r, { dur: 0.72, gain: 0.13, mode: 'band', freq: 2300, freqEnd: 950, q: 1.0, attack: 0.1, tau: 0.28, color: 'pink' });
    addTone(out, s, r, { wave: 'sine', freq: 130.81 * p, dur: 0.6, gain: 0.22, attack: 0.05, tau: 0.28 });
    addCrackle(out, s, r, { dur: 0.55, start: 0.08, gain: 0.14, count: 8, grain: 0.02, freq: 4200, q: 2.2 });
  }, 1601 + v * 79);
}

function buildUpgradeOpen(sr: number, v: number, _rng: Rng): RenderedClip {
  const p = 1 + (v - 1) * 0.03;
  return finishClip(sr, 0.8, (out, s, r) => {
    addNoise(out, s, r, { dur: 0.05, gain: 0.34, mode: 'high', freq: 4600, freqEnd: 2200, attack: 0.0008, tau: 0.012 });
    addTone(out, s, r, { wave: 'triangle', freq: 240 * p, freqEnd: 170, dur: 0.12, gain: 0.3, attack: 0.002, tau: 0.04 });
    addNoise(out, s, r, { dur: 0.46, gain: 0.3, color: 'pink', mode: 'band', freq: 480, freqEnd: 3200, q: 0.9, attack: 0.08, tau: 0.2, drive: 0.4 });
    [392, 587.33, 783.99].forEach((f, i) => {
      addTone(out, s, r, { wave: 'sine', freq: f * p, dur: 0.44, start: 0.12 + i * 0.025, gain: 0.22, attack: 0.008, tau: 0.22, fmRatio: 2, fmDepth: 0.35 });
    });
    addNoise(out, s, r, { dur: 0.55, gain: 0.1, mode: 'band', freq: 3000, freqEnd: 1600, q: 1.3, attack: 0.16, tau: 0.24 });
  }, 1709 + v * 83);
}

function buildRepair(sr: number, v: number, _rng: Rng): RenderedClip {
  const p = 1 + (v - 1) * 0.03;
  return finishClip(sr, 0.95, (out, s, r) => {
    [261.63, 392, 523.25].forEach((f, i) => {
      addTone(out, s, r, { wave: 'sine', freq: f * p, dur: 0.55, start: i * 0.075, gain: 0.32, attack: 0.02, tau: 0.28 });
      addTone(out, s, r, { wave: 'triangle', freq: f * 2 * p, dur: 0.32, start: i * 0.075 + 0.01, gain: 0.1, attack: 0.01, tau: 0.16 });
    });
    addNoise(out, s, r, { dur: 0.72, gain: 0.16, color: 'pink', mode: 'band', freq: 900, freqEnd: 1900, q: 1.0, attack: 0.12, tau: 0.3 });
    addCrackle(out, s, r, { dur: 0.55, start: 0.06, gain: 0.16, count: 9, grain: 0.018, freq: 2400, q: 2.0 });
  }, 1811 + v * 89);
}

function buildAlarm(sr: number, v: number, _rng: Rng): RenderedClip {
  const base = v === 1 ? 174 : 185;
  return finishClip(sr, 1.85, (out, s, r) => {
    for (const start of [0, 0.58]) {
      addTone(out, s, r, { wave: 'saw', freq: base, freqEnd: base * 0.94, dur: 0.5, start, gain: 0.52, attack: 0.025, tau: 0.36, unison: 3, spread: 11, lp: 760, lpEnd: 520, drive: 1.1 });
      addTone(out, s, r, { wave: 'sine', freq: base * 0.5, freqEnd: base * 0.47, dur: 0.5, start, gain: 0.46, attack: 0.02, tau: 0.36 });
      addTone(out, s, r, { wave: 'triangle', freq: base * 2, dur: 0.4, start: start + 0.01, gain: 0.1, attack: 0.03, tau: 0.28, lp: 1500, lpEnd: 800 });
    }
    addNoise(out, s, r, { dur: 1.5, gain: 0.16, color: 'pink', mode: 'band', freq: 620, freqEnd: 180, q: 0.8, attack: 0.08, tau: 0.7 });
    addTone(out, s, r, { wave: 'sine', freq: base * 0.25, dur: 1.6, gain: 0.28, attack: 0.1, tau: 0.7 });
  }, 1901 + v * 97);
}

function buildBossPhase(sr: number, v: number, _rng: Rng): RenderedClip {
  const root = v === 1 ? 55 : 49;
  return finishClip(sr, 2.5, (out, s, r) => {
    addNoise(out, s, r, { dur: 0.95, gain: 0.42, color: 'pink', mode: 'band', freq: 260, freqEnd: 2700, q: 0.9, attack: 0.55, tau: 0.22, drive: 0.5 });
    addNoise(out, s, r, { dur: 0.07, gain: 0.6, mode: 'high', freq: 5400, freqEnd: 1500, attack: 0.0008, tau: 0.015, drive: 1.2 });
    addTone(out, s, r, { wave: 'sine', freq: 74, freqEnd: 25, dur: 1.9, gain: 1.0, attack: 0.004, tau: 0.52, drive: 1.1 });
    addTone(out, s, r, { wave: 'saw', freq: root, dur: 2.35, gain: 0.5, attack: 0.12, tau: 1.05, unison: 4, spread: 16, lp: 880, lpEnd: 380, drive: 0.8 });
    addTone(out, s, r, { wave: 'saw', freq: root * 1.5, dur: 2.2, gain: 0.32, attack: 0.16, tau: 1.0, unison: 3, spread: 12, lp: 1100, lpEnd: 420 });
    addTone(out, s, r, { wave: 'sine', freq: root * 4, dur: 1.8, gain: 0.14, attack: 0.2, tau: 0.8, fmRatio: 1.5, fmDepth: 0.7 });
    addNoise(out, s, r, { dur: 2.1, gain: 0.3, color: 'brown', mode: 'low', freq: 300, freqEnd: 80, attack: 0.06, tau: 0.8 });
    addCrackle(out, s, r, { dur: 0.65, start: 0.04, gain: 0.3, count: 10, grain: 0.02, freq: 520, q: 0.8, color: 'pink' });
  }, 2003 + v * 101);
}

function buildGameOver(sr: number, v: number, _rng: Rng): RenderedClip {
  const notes = v === 1 ? [220, 174.61, 146.83, 110, 73.42] : [196, 155.56, 130.81, 98, 65.41];
  return finishClip(sr, 3.0, (out, s, r) => {
    notes.forEach((f, i) => {
      addTone(out, s, r, { wave: 'saw', freq: f, dur: 1.7, start: i * 0.3, gain: 0.32, attack: 0.03, tau: 0.65, unison: 2, spread: 8, lp: 900, lpEnd: 260, drive: 0.35 });
      addTone(out, s, r, { wave: 'triangle', freq: f * 0.5, dur: 1.8, start: i * 0.3, gain: 0.24, attack: 0.04, tau: 0.72, lp: 500, lpEnd: 180 });
    });
    addTone(out, s, r, { wave: 'sine', freq: 68, freqEnd: 30, dur: 2.5, gain: 0.55, attack: 0.015, tau: 0.8 });
    addNoise(out, s, r, { dur: 2.6, gain: 0.22, color: 'pink', mode: 'band', freq: 700, freqEnd: 190, q: 0.7, attack: 0.25, tau: 0.9 });
  }, 2111 + v * 103);
}

function buildClick(sr: number, v: number, _rng: Rng): RenderedClip {
  const p = 1 + (v - 1) * 0.05;
  return finishClip(sr, 0.13, (out, s, r) => {
    addNoise(out, s, r, { dur: 0.028, gain: 0.34, mode: 'high', freq: 4500 * p, freqEnd: 2000, attack: 0.0006, tau: 0.006 });
    addTone(out, s, r, { wave: 'triangle', freq: 760 * p, freqEnd: 420, dur: 0.085, gain: 0.34, attack: 0.001, tau: 0.02 });
    addTone(out, s, r, { wave: 'sine', freq: 182, freqEnd: 110, dur: 0.075, gain: 0.28, attack: 0.001, tau: 0.022 });
  }, 2203 + v * 107);
}

// --- Umgebungsereignisse ----------------------------------------------------

function buildCityClank(sr: number, v: number, _rng: Rng): RenderedClip {
  const p = 1 + (v - 1) * 0.06;
  return finishClip(sr, 1.25, (out, s, r) => {
    addNoise(out, s, r, { dur: 0.09, gain: 0.5, mode: 'band', freq: 1280 * p, freqEnd: 800, q: 2.6, attack: 0.001, tau: 0.03, drive: 0.8 });
    [382, 618, 944, 1390].forEach((f, i) => {
      addTone(out, s, r, { wave: 'triangle', freq: f * p, dur: 0.55 - i * 0.07, gain: 0.16 / (1 + i * 0.2), attack: 0.002, tau: 0.13, lp: 2600, lpEnd: 900 });
    });
    addTone(out, s, r, { wave: 'sine', freq: 96, freqEnd: 52, dur: 0.6, gain: 0.48, attack: 0.003, tau: 0.16, drive: 0.6 });
    addNoise(out, s, r, { dur: 0.95, gain: 0.12, color: 'pink', mode: 'band', freq: 650, freqEnd: 300, q: 0.7, attack: 0.03, tau: 0.35 });
  }, 2309 + v * 109);
}

function buildCitySteam(sr: number, v: number, _rng: Rng): RenderedClip {
  return finishClip(sr, 1.5, (out, s, r) => {
    addNoise(out, s, r, { dur: 1.35, gain: 0.4, mode: 'high', freq: 3800, freqEnd: 1500, attack: 0.2, tau: 0.42, color: 'white' });
    addNoise(out, s, r, { dur: 1.2, gain: 0.28, color: 'pink', mode: 'band', freq: 1700, freqEnd: 900, q: 0.7, attack: 0.16, tau: 0.4 });
    addTone(out, s, r, { wave: 'sine', freq: 210 + v * 20, freqEnd: 150, dur: 0.8, gain: 0.08, attack: 0.2, tau: 0.3 });
  }, 2407 + v * 113);
}

function buildCitySpark(sr: number, v: number, _rng: Rng): RenderedClip {
  return finishClip(sr, 0.8, (out, s, r) => {
    addNoise(out, s, r, { dur: 0.05, gain: 0.42, mode: 'high', freq: 5200, freqEnd: 2400, attack: 0.0008, tau: 0.01 });
    addCrackle(out, s, r, { dur: 0.5, gain: 0.48, count: 14, grain: 0.012, freq: 3600, q: 1.4 });
    addTone(out, s, r, { wave: 'saw', freq: 142, freqEnd: 122, dur: 0.42, gain: 0.16, attack: 0.01, tau: 0.2, fmRatio: 7.4, fmDepth: 2.8, lp: 2400, lpEnd: 1000 });
    addNoise(out, s, r, { dur: 0.6, gain: 0.12, color: 'pink', mode: 'band', freq: 1200, freqEnd: 420, q: 0.8, attack: 0.04, tau: 0.24 });
  }, 2503 + v * 127);
}

function buildCityHorn(sr: number, v: number, _rng: Rng): RenderedClip {
  const base = v === 1 ? 110 : 98;
  return finishClip(sr, 1.9, (out, s, r) => {
    addTone(out, s, r, { wave: 'saw', freq: base, freqEnd: base * 0.95, dur: 1.65, gain: 0.4, attack: 0.18, tau: 0.72, unison: 3, spread: 9, lp: 480, lpEnd: 260, drive: 0.5 });
    addTone(out, s, r, { wave: 'triangle', freq: base * 2, dur: 1.4, gain: 0.16, attack: 0.2, tau: 0.6, lp: 800, lpEnd: 400 });
    addTone(out, s, r, { wave: 'sine', freq: base * 0.5, dur: 1.7, gain: 0.28, attack: 0.16, tau: 0.7 });
    addNoise(out, s, r, { dur: 1.7, gain: 0.14, color: 'pink', mode: 'low', freq: 500, freqEnd: 180, attack: 0.22, tau: 0.6 });
  }, 2609 + v * 131);
}

function buildAsteroidCreak(sr: number, v: number, _rng: Rng): RenderedClip {
  return finishClip(sr, 1.35, (out, s, r) => {
    addTone(out, s, r, { wave: 'saw', freq: 82, freqEnd: 48, dur: 1.15, gain: 0.32, attack: 0.12, tau: 0.45, fmRatio: 1.32, fmDepth: 2.4, lp: 520, lpEnd: 180, drive: 0.8 });
    addNoise(out, s, r, { dur: 0.75, gain: 0.3, color: 'pink', mode: 'band', freq: 480, freqEnd: 300, q: 3.2, attack: 0.08, tau: 0.28 });
    addTone(out, s, r, { wave: 'sine', freq: 48, freqEnd: 36, dur: 1.2, gain: 0.35, attack: 0.1, tau: 0.5 });
  }, 2707 + v * 137);
}

function buildAsteroidRumble(sr: number, v: number, _rng: Rng): RenderedClip {
  return finishClip(sr, 2.1, (out, s, r) => {
    addNoise(out, s, r, { dur: 2.0, gain: 0.55, color: 'brown', mode: 'low', freq: 110, freqEnd: 62, attack: 0.45, tau: 0.85 });
    addTone(out, s, r, { wave: 'sine', freq: 44, freqEnd: 33, dur: 1.9, gain: 0.42, attack: 0.3, tau: 0.8 });
    addNoise(out, s, r, { dur: 1.7, gain: 0.22, color: 'pink', mode: 'band', freq: 320, freqEnd: 160, q: 0.6, attack: 0.4, tau: 0.7 });
  }, 2803 + v * 139);
}

function buildAsteroidImpact(sr: number, v: number, _rng: Rng): RenderedClip {
  const p = 1 + (v - 1) * 0.07;
  return finishClip(sr, 1.45, (out, s, r) => {
    addNoise(out, s, r, { dur: 0.34, gain: 0.5, color: 'pink', mode: 'band', freq: 380 * p, freqEnd: 140, q: 0.9, attack: 0.004, tau: 0.1, drive: 1.2 });
    addTone(out, s, r, { wave: 'sine', freq: 66 / Math.pow(p, 0.2), freqEnd: 30, dur: 1.15, gain: 0.75, attack: 0.006, tau: 0.36, drive: 0.9 });
    addCrackle(out, s, r, { dur: 0.5, start: 0.03, gain: 0.24, count: 7, grain: 0.02, freq: 480, q: 0.9, color: 'pink' });
    addNoise(out, s, r, { dur: 1.25, gain: 0.26, color: 'brown', mode: 'low', freq: 220, freqEnd: 70, attack: 0.05, tau: 0.5 });
  }, 2909 + v * 149);
}

function buildAsteroidWind(sr: number, v: number, _rng: Rng): RenderedClip {
  return finishClip(sr, 2.2, (out, s, r) => {
    addNoise(out, s, r, { dur: 2.1, gain: 0.42, color: 'pink', mode: 'band', freq: 320 + v * 50, freqEnd: 170, q: 0.55, attack: 0.6, tau: 0.86 });
    addNoise(out, s, r, { dur: 1.8, gain: 0.18, mode: 'high', freq: 2600, freqEnd: 1400, attack: 0.55, tau: 0.7 });
    addTone(out, s, r, { wave: 'sine', freq: 52, freqEnd: 41, dur: 2.0, gain: 0.2, attack: 0.5, tau: 0.8 });
  }, 3001 + v * 151);
}

function buildPlanetChime(sr: number, v: number, _rng: Rng): RenderedClip {
  const root = [1, 1.122, 0.891][v - 1] ?? 1;
  const notes = [659.25, 987.77, 1318.51, 1975.53];
  return finishClip(sr, 1.8, (out, s, r) => {
    notes.forEach((f, i) => {
      addTone(out, s, r, { wave: 'sine', freq: f * root, dur: 1.3 - i * 0.18, start: i * 0.13 + r() * 0.04, gain: 0.26 / (1 + i * 0.18), attack: 0.004, tau: 0.36, fmRatio: 3.01, fmDepth: 0.5 });
      addTone(out, s, r, { wave: 'sine', freq: f * 2.005 * root, dur: 0.8, start: i * 0.13, gain: 0.07, attack: 0.003, tau: 0.22 });
    });
    addNoise(out, s, r, { dur: 1.5, gain: 0.09, mode: 'band', freq: 3600, freqEnd: 2200, q: 1.6, attack: 0.2, tau: 0.6 });
  }, 3109 + v * 157);
}

function buildPlanetCall(sr: number, v: number, _rng: Rng): RenderedClip {
  const base = [580, 690, 500][v - 1] ?? 600;
  return finishClip(sr, 1.55, (out, s, r) => {
    addTone(out, s, r, { wave: 'sine', freq: base, freqEnd: base * 1.55, dur: 0.5, gain: 0.36, attack: 0.06, tau: 0.2, fmRatio: 1.5, fmDepth: 1.1 });
    addTone(out, s, r, { wave: 'sine', freq: base * 1.55, freqEnd: base * 0.82, dur: 0.75, start: 0.38, gain: 0.3, attack: 0.05, tau: 0.28, fmRatio: 2, fmDepth: 0.8 });
    addTone(out, s, r, { wave: 'triangle', freq: base * 0.5, freqEnd: base * 0.62, dur: 0.9, start: 0.1, gain: 0.16, attack: 0.12, tau: 0.3 });
    addNoise(out, s, r, { dur: 1.3, gain: 0.12, color: 'pink', mode: 'band', freq: base * 1.8, freqEnd: base * 0.9, q: 2.2, attack: 0.15, tau: 0.45 });
  }, 3203 + v * 163);
}

function buildPlanetPulse(sr: number, v: number, _rng: Rng): RenderedClip {
  const root = v === 1 ? 82.41 : 73.42;
  return finishClip(sr, 2.3, (out, s, r) => {
    addTone(out, s, r, { wave: 'saw', freq: root, dur: 2.15, gain: 0.34, attack: 0.4, tau: 1.0, unison: 3, spread: 12, lp: 320, lpEnd: 160, drive: 0.3 });
    addTone(out, s, r, { wave: 'sine', freq: root * 1.5, dur: 2.0, gain: 0.28, attack: 0.35, tau: 0.9 });
    addTone(out, s, r, { wave: 'sine', freq: root * 4, dur: 1.8, gain: 0.08, attack: 0.4, tau: 0.8, fmRatio: 1.5, fmDepth: 0.8 });
    addNoise(out, s, r, { dur: 2.05, gain: 0.16, color: 'pink', mode: 'band', freq: 1500, freqEnd: 700, q: 1.2, attack: 0.5, tau: 0.8 });
  }, 3307 + v * 167);
}

function buildPlanetFlutter(sr: number, v: number, _rng: Rng): RenderedClip {
  const p = 1 + (v - 1) * 0.12;
  return finishClip(sr, 1.05, (out, s, r) => {
    addTone(out, s, r, { wave: 'sine', freq: 880 * p, freqEnd: 1320 * p, dur: 0.3, gain: 0.26, attack: 0.02, tau: 0.12, fmRatio: 3.5, fmDepth: 1.6 });
    addTone(out, s, r, { wave: 'sine', freq: 1320 * p, freqEnd: 990 * p, dur: 0.3, start: 0.22, gain: 0.22, attack: 0.02, tau: 0.12, fmRatio: 2.5, fmDepth: 1.2 });
    addNoise(out, s, r, { dur: 0.8, gain: 0.16, mode: 'band', freq: 1600 * p, freqEnd: 1100, q: 2.4, attack: 0.08, tau: 0.3 });
    addCrackle(out, s, r, { dur: 0.7, start: 0.05, gain: 0.12, count: 6, grain: 0.018, freq: 3200, q: 2.2 });
  }, 3407 + v * 173);
}

const BUILDERS: Record<SfxName, (sr: number, variant: number, rng: Rng) => RenderedClip> = {
  pulse: buildPulse,
  scatter: buildScatter,
  lance: buildLance,
  nova: buildNova,
  arc: buildArc,
  rail: buildRail,
  enemyShoot: buildEnemyShoot,
  saucerShoot: buildSaucerShoot,
  hit: buildHit,
  missile: buildMissile,
  explodeSmall: (sr, v) => buildExplosion(sr, v, 1),
  explodeMedium: (sr, v) => buildExplosion(sr, v, 1.6),
  explodeLarge: (sr, v) => buildExplosion(sr, v, 2.6),
  asteroidBreak: buildAsteroidBreak,
  playerHit: buildPlayerHit,
  shieldBreak: buildShieldBreak,
  shieldRestore: buildShieldRestore,
  powerup: buildPowerup,
  upgradeOpen: buildUpgradeOpen,
  repair: buildRepair,
  alarm: buildAlarm,
  bossPhase: buildBossPhase,
  gameOver: buildGameOver,
  click: buildClick,
  cityClank: buildCityClank,
  citySteam: buildCitySteam,
  citySpark: buildCitySpark,
  cityHorn: buildCityHorn,
  asteroidCreak: buildAsteroidCreak,
  asteroidRumble: buildAsteroidRumble,
  asteroidImpact: buildAsteroidImpact,
  asteroidWind: buildAsteroidWind,
  planetChime: buildPlanetChime,
  planetCall: buildPlanetCall,
  planetPulse: buildPlanetPulse,
  planetFlutter: buildPlanetFlutter,
};

/** Rendert die gewünschten Sound-Banken (jeweils mit allen Round-Robin-Variationen). */
export function buildClipBank(sampleRate: number, names: readonly SfxName[], existing?: ClipBank): ClipBank {
  const bank: ClipBank = existing ?? {};
  for (const name of names) {
    if (bank[name]) continue;
    const builder = BUILDERS[name];
    if (!builder) continue;
    const count = VARIATIONS[name] ?? 2;
    const clips: RenderedClip[] = [];
    for (let v = 1; v <= count; v++) {
      const rng = makeRng(hashName(name) + v * 7919);
      clips.push(builder(sampleRate, v, rng));
    }
    bank[name] = clips;
  }
  return bank;
}
