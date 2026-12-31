import { BOSS_EVERY, type Rgb } from './constants';

export type ZoneId = 'city' | 'asteroid' | 'planet';

export interface ZoneDef {
  id: ZoneId;
  name: string;
  short: string;
  skyColor: number;
  fogColor: number;
  fogDensity: number;
  water: { deep: Rgb; lane: Rgb; accent: Rgb };
  lights: { hemiSky: number; hemiGround: number; key: number; rim: number; fill: number };
  orbitalColor: Rgb;
  deckTints: Rgb[];
  blockTints: Rgb[];
  neonPalette: Rgb[];
  beamColors: [Rgb, Rgb];
  searchlightColors: [Rgb, Rgb];
  rockTints: Rgb[];
  crystalColors: Rgb[];
  waveTitles: [string, string, string];
  waveSubtitles: [string, string, string];
  bossTitle: string;
  bossSubtitle: string;
}

const ION_BLUE: Rgb = [0.14, 1.05, 1.65];
const ION_AMBER: Rgb = [1.55, 0.82, 0.22];
const ION_INDIGO: Rgb = [0.22, 0.62, 1.9];
const ION_TEAL: Rgb = [0.12, 1.05, 0.95];

const ROCK_BLUE: Rgb = [0.16, 0.95, 1.5];
const ROCK_AMBER: Rgb = [1.5, 0.8, 0.28];
const ROCK_PALE: Rgb = [0.38, 0.8, 1.25];
const ROCK_TEAL: Rgb = [0.12, 0.82, 0.72];

const ALIEN_TEAL: Rgb = [0.1, 1.35, 1.25];
const ALIEN_BLUE: Rgb = [0.18, 0.85, 1.85];
const ALIEN_VIOLET: Rgb = [0.55, 0.5, 1.85];
const ALIEN_GREEN: Rgb = [0.18, 1.25, 0.72];

export const ZONES: readonly ZoneDef[] = [
  {
    id: 'city',
    name: 'XENON-STADT',
    short: 'STADT',
    skyColor: 0x050b1c,
    fogColor: 0x0a1a3c,
    fogDensity: 0.0085,
    water: { deep: [0.004, 0.021, 0.045], lane: [0.05, 0.3, 0.42], accent: [0.16, 0.03, 0.14] },
    lights: { hemiSky: 0x9fc8ff, hemiGround: 0x14203c, key: 0xd8ecff, rim: 0xffa04a, fill: 0x4f8dff },
    orbitalColor: [0.62, 0.82, 1.0],
    deckTints: [
      [0.66, 0.76, 0.94],
      [0.56, 0.64, 0.9],
      [0.66, 0.68, 0.82],
      [0.54, 0.72, 0.88],
      [0.62, 0.68, 0.8],
    ],
    blockTints: [
      [0.62, 0.72, 0.92],
      [0.5, 0.57, 0.86],
      [0.58, 0.62, 0.78],
      [0.48, 0.66, 0.84],
      [0.56, 0.62, 0.74],
    ],
    neonPalette: [ION_BLUE, ION_AMBER, ION_INDIGO, ION_TEAL],
    beamColors: [ION_BLUE, ION_AMBER],
    searchlightColors: [ION_BLUE, ION_AMBER],
    rockTints: [
      [0.46, 0.42, 0.46],
      [0.38, 0.4, 0.48],
    ],
    crystalColors: [[0.2, 1.4, 1.45], [0.45, 0.6, 1.7]],
    waveTitles: ['SCHWARMANGRIFF', 'LANZENSPERRE', 'MANTA-SCHWADRON'],
    waveSubtitles: ['Rotte in Anflug', 'Zielerfassung aktiv', 'Breitseite erwartet'],
    bossTitle: 'VEYRON-KERN',
    bossSubtitle: 'Der Kern erwacht – halte Abstand',
  },
  {
    id: 'asteroid',
    name: 'ASTEROIDENGÜRTEL',
    short: 'ASTEROIDEN',
    skyColor: 0x090915,
    fogColor: 0x13121f,
    fogDensity: 0.0112,
    water: { deep: [0.035, 0.024, 0.022], lane: [0.3, 0.15, 0.055], accent: [0.16, 0.06, 0.035] },
    lights: { hemiSky: 0x9aa3cc, hemiGround: 0x1d1518, key: 0xffe2c2, rim: 0x8d86ff, fill: 0x8f735c },
    orbitalColor: [0.62, 0.58, 0.72],
    deckTints: [
      [0.62, 0.56, 0.6],
      [0.56, 0.49, 0.48],
      [0.52, 0.55, 0.64],
      [0.64, 0.57, 0.52],
      [0.46, 0.48, 0.58],
    ],
    blockTints: [
      [0.58, 0.52, 0.54],
      [0.48, 0.43, 0.45],
      [0.5, 0.52, 0.62],
      [0.58, 0.5, 0.46],
      [0.42, 0.44, 0.54],
    ],
    neonPalette: [ROCK_BLUE, ROCK_AMBER, ROCK_PALE, ROCK_TEAL],
    beamColors: [ROCK_BLUE, ROCK_AMBER],
    searchlightColors: [ROCK_PALE, ROCK_AMBER],
    rockTints: [
      [0.55, 0.45, 0.4],
      [0.44, 0.41, 0.46],
      [0.62, 0.52, 0.44],
      [0.38, 0.4, 0.48],
      [0.5, 0.46, 0.5],
    ],
    crystalColors: [[0.5, 0.35, 0.28], [0.35, 0.35, 0.45]],
    waveTitles: ['METEORSCHWARM', 'PLÜNDERER-PATROUILLE', 'TRÜMMERFELD'],
    waveSubtitles: ['Gesteinsbrocken im Anflug', 'Lancer zwischen den Felsen', 'Splitter überall – Augen auf'],
    bossTitle: 'VEYRON-KERN // BERGBAU-SEKTOR',
    bossSubtitle: 'Zwischen den Trümmern erwacht der Kern',
  },
  {
    id: 'planet',
    name: 'XEN-7 // ALIENWELT',
    short: 'XEN-7',
    skyColor: 0x051421,
    fogColor: 0x0b2230,
    fogDensity: 0.0102,
    water: { deep: [0.006, 0.045, 0.05], lane: [0.05, 0.34, 0.3], accent: [0.14, 0.07, 0.28] },
    lights: { hemiSky: 0x77e8d8, hemiGround: 0x1a1435, key: 0x9ffff0, rim: 0xc57cff, fill: 0x4f87ff },
    orbitalColor: [0.28, 0.95, 0.86],
    deckTints: [
      [0.48, 0.66, 0.8],
      [0.46, 0.58, 0.78],
      [0.58, 0.54, 0.86],
      [0.4, 0.7, 0.72],
      [0.52, 0.6, 0.78],
    ],
    blockTints: [
      [0.42, 0.58, 0.74],
      [0.42, 0.5, 0.74],
      [0.52, 0.46, 0.8],
      [0.36, 0.62, 0.62],
      [0.46, 0.52, 0.7],
    ],
    neonPalette: [ALIEN_TEAL, ALIEN_BLUE, ALIEN_VIOLET, ALIEN_GREEN],
    beamColors: [ALIEN_TEAL, ALIEN_BLUE],
    searchlightColors: [ALIEN_TEAL, ALIEN_VIOLET],
    rockTints: [
      [0.34, 0.44, 0.5],
      [0.42, 0.36, 0.55],
    ],
    crystalColors: [
      [0.22, 1.55, 1.35],
      [0.72, 0.5, 1.9],
      [0.3, 1.65, 0.85],
      [0.35, 1.05, 1.85],
    ],
    waveTitles: ['SAUCER-PATROUILLE', 'KOLONIE-WACHE', 'XENO-GESCHWADER'],
    waveSubtitles: ['Untertassen über XEN-7', 'Die Kolonie verteidigt sich', 'Leuchtspuren über dem Alaunmeer'],
    bossTitle: 'VEYRON-KERN // KOLONIE',
    bossSubtitle: 'Über dem fremden Planeten beginnt der Endkampf',
  },
];

export function zoneForCycle(cycle: number): ZoneDef {
  return ZONES[Math.max(0, Math.floor(cycle)) % ZONES.length];
}

export function zoneForWave(wave: number): ZoneDef {
  return zoneForCycle(Math.floor((Math.max(1, wave) - 1) / BOSS_EVERY));
}
