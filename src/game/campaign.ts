import type { Rgb } from './constants';

export type SceneryFamily = 'city' | 'asteroid' | 'planet';
export type BackdropKind = 'none' | 'moon' | 'planet';
export type MusicZone = 'city' | 'asteroid' | 'planet';

export interface WorldRoster {
  dart: number;
  lancer: number;
  manta: number;
  saucer: number;
  asteroid: number;
}

export interface WorldDef {
  id: string;
  index: number;
  name: string;
  short: string;
  subtitle: string;
  levels: string[];
  miniBossName: string;
  bossName: string;
  audioZone: MusicZone;
  sceneryFamily: SceneryFamily;
  backdrop: BackdropKind;
  roster: WorldRoster;
  hpMul: number;
  speedMul: number;
  fireMul: number;
  skyColor: number;
  fogColor: number;
  fogDensity: number;
  water: { deep: Rgb; lane: Rgb; accent: Rgb };
  city: { tileA: Rgb; tileB: Rgb; seam: Rgb; highlight: Rgb };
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

const CITY = {
  deckTints: [
    [0.66, 0.76, 0.94],
    [0.56, 0.64, 0.9],
    [0.66, 0.68, 0.82],
    [0.54, 0.72, 0.88],
    [0.62, 0.68, 0.8],
  ] as Rgb[],
  blockTints: [
    [0.62, 0.72, 0.92],
    [0.5, 0.57, 0.86],
    [0.58, 0.62, 0.78],
    [0.48, 0.66, 0.84],
    [0.56, 0.62, 0.74],
  ] as Rgb[],
};

const ROCK = {
  deckTints: [
    [0.62, 0.56, 0.6],
    [0.56, 0.49, 0.48],
    [0.52, 0.55, 0.64],
    [0.64, 0.57, 0.52],
    [0.46, 0.48, 0.58],
  ] as Rgb[],
  blockTints: [
    [0.58, 0.52, 0.54],
    [0.48, 0.43, 0.45],
    [0.5, 0.52, 0.62],
    [0.58, 0.5, 0.46],
    [0.42, 0.44, 0.54],
  ] as Rgb[],
  rockTints: [
    [0.55, 0.45, 0.4],
    [0.44, 0.41, 0.46],
    [0.62, 0.52, 0.44],
    [0.38, 0.4, 0.48],
    [0.5, 0.46, 0.5],
  ] as Rgb[],
};

const ALIEN = {
  deckTints: [
    [0.48, 0.66, 0.8],
    [0.46, 0.58, 0.78],
    [0.58, 0.54, 0.86],
    [0.4, 0.7, 0.72],
    [0.52, 0.6, 0.78],
  ] as Rgb[],
  blockTints: [
    [0.42, 0.58, 0.74],
    [0.42, 0.5, 0.74],
    [0.52, 0.46, 0.8],
    [0.36, 0.62, 0.62],
    [0.46, 0.52, 0.7],
  ] as Rgb[],
  crystalColors: [
    [0.22, 1.55, 1.35],
    [0.72, 0.5, 1.9],
    [0.3, 1.65, 0.85],
    [0.35, 1.05, 1.85],
  ] as Rgb[],
};

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];

function makeWorld(input: Omit<WorldDef, 'index' | 'id' | 'short' | 'waveTitles' | 'waveSubtitles' | 'bossTitle' | 'bossSubtitle'> & { id?: string; short?: string }): WorldDef {
  const index = WORLDS.length;
  const short = input.short ?? input.name.split(/\s+/).slice(0, 2).join(' ');
  return {
    ...input,
    id: input.id ?? input.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
    index,
    short,
    waveTitles: ['ANGRIFF', 'PATROUILLE', 'SCHWADRON'],
    waveSubtitles: ['Feindkontakt', 'Zielerfassung aktiv', 'Breite Formation'],
    bossTitle: input.bossName,
    bossSubtitle: `${input.name} // Endgegner`,
  };
}

const WORLDS: WorldDef[] = [];

// 1 — Iron Frontier / Xenon-Stadt (Retro-Hommage, Basis-Balancing)
WORLDS.push(
  makeWorld({
    name: 'IRON FRONTIER',
    short: 'XENON-STADT',
    subtitle: 'Industrieller Militärplanet · Xenon-Stadt',
    levels: ['ERSTKONTAKT', 'STAHLSTRASSE', 'FABRIKDISTRIKT', 'LUFTÜBERLEGENHEIT', 'DIE GIESSEREI', 'VERTEIDIGUNGSNETZ', 'PANZERANGRIFF', 'INDUSTRIEKERN', 'LETZTER ANFLUG', 'STAHLTYRANN'],
    miniBossName: 'IRON CRUSHER',
    bossName: 'STEEL TYRANT',
    audioZone: 'city',
    sceneryFamily: 'city',
    backdrop: 'none',
    roster: { dart: 5.5, lancer: 3, manta: 1.4, saucer: 0.15, asteroid: 0.4 },
    hpMul: 1.0,
    speedMul: 1.0,
    fireMul: 1.0,
    skyColor: 0x050b1c,
    fogColor: 0x0a1a3c,
    fogDensity: 0.0085,
    water: { deep: [0.004, 0.021, 0.045], lane: [0.05, 0.3, 0.42], accent: [0.16, 0.03, 0.14] },
    city: { tileA: [0.026, 0.125, 0.42], tileB: [0.07, 0.285, 0.82], seam: [0.006, 0.018, 0.055], highlight: [0.46, 0.72, 1.0] },
    lights: { hemiSky: 0x9fc8ff, hemiGround: 0x14203c, key: 0xd8ecff, rim: 0xffa04a, fill: 0x4f8dff },
    orbitalColor: [0.62, 0.82, 1.0],
    deckTints: CITY.deckTints,
    blockTints: CITY.blockTints,
    neonPalette: [[0.14, 1.05, 1.65], [1.55, 0.82, 0.22], [0.22, 0.62, 1.9], [0.12, 1.05, 0.95]],
    beamColors: [[0.14, 1.05, 1.65], [1.55, 0.82, 0.22]],
    searchlightColors: [[0.14, 1.05, 1.65], [1.55, 0.82, 0.22]],
    rockTints: [[0.46, 0.42, 0.46], [0.38, 0.4, 0.48]],
    crystalColors: [[0.2, 1.4, 1.45], [0.45, 0.6, 1.7]],
  }),
);

// 2 — Crimson Dunes
WORLDS.push(
  makeWorld({
    name: 'CRIMSON DUNES',
    short: 'CRIMSON DUNES',
    subtitle: 'Roter Wüstenplanet · Sandstürme',
    levels: ['ROTER HORIZONT', 'VERSCHÜTTETE MASCHINEN', 'CANYON-RENNEN', 'STAUBSTURM', 'WURMREVIER', 'VERLORENER AUSSENPOSTEN', 'SANDMEER', 'URALTES RUINENFELD', 'DER GROSSE KRATER', 'WÜSTENLEVIATHAN'],
    miniBossName: 'DUNE DEVOURER',
    bossName: 'DESERT LEVIATHAN',
    audioZone: 'asteroid',
    sceneryFamily: 'asteroid',
    backdrop: 'moon',
    roster: { dart: 3, lancer: 3, manta: 2, saucer: 0.6, asteroid: 3.2 },
    hpMul: 1.3,
    speedMul: 1.03,
    fireMul: 1.03,
    skyColor: 0x1a0806,
    fogColor: 0x3a150b,
    fogDensity: 0.0115,
    water: { deep: [0.09, 0.022, 0.012], lane: [0.42, 0.16, 0.05], accent: [0.25, 0.05, 0.02] },
    city: { tileA: [0.12, 0.04, 0.02], tileB: [0.34, 0.13, 0.05], seam: [0.04, 0.012, 0.006], highlight: [1.0, 0.55, 0.28] },
    lights: { hemiSky: 0xffb37a, hemiGround: 0x2a0d08, key: 0xffd2a8, rim: 0xff5a2a, fill: 0x9a4a22 },
    orbitalColor: [1.0, 0.55, 0.3],
    deckTints: ROCK.deckTints.map((c) => [c[0] * 1.08, c[1] * 0.86, c[2] * 0.74] as Rgb),
    blockTints: ROCK.blockTints.map((c) => [c[0] * 1.08, c[1] * 0.82, c[2] * 0.72] as Rgb),
    neonPalette: [[1.6, 0.78, 0.25], [1.2, 0.35, 0.12], [0.4, 0.7, 1.1], [1.45, 0.55, 0.2]],
    beamColors: [[1.5, 0.72, 0.25], [1.2, 0.3, 0.12]],
    searchlightColors: [[1.55, 0.85, 0.35], [1.4, 0.45, 0.18]],
    rockTints: ROCK.rockTints.map((c) => [c[0] * 1.25, c[1] * 0.82, c[2] * 0.62] as Rgb),
    crystalColors: [[0.95, 0.42, 0.18], [0.7, 0.3, 0.15]],
  }),
);

// 3 — Neon Megacity
WORLDS.push(
  makeWorld({
    name: 'NEON MEGACITY',
    short: 'NEON CITY',
    subtitle: 'Cyberpunk-Metropole · Drohnenschwärme',
    levels: ['NEON-EINFALL', 'HIGHWAY-JAGD', 'KONZERNSEKTOR', 'DROHNENVIERTEL', 'SICHERHEITSPROTOKOLL', 'SKYLINE-SCHLACHT', 'STROMNETZ', 'ZENTRALNETZWERK', 'TURMANGRIFF', 'CYBER OVERLORD'],
    miniBossName: 'SENTINEL X',
    bossName: 'CYBER OVERLORD',
    audioZone: 'city',
    sceneryFamily: 'city',
    backdrop: 'none',
    roster: { dart: 4, lancer: 2, manta: 2, saucer: 2.6, asteroid: 0.15 },
    hpMul: 1.65,
    speedMul: 1.06,
    fireMul: 1.06,
    skyColor: 0x07041a,
    fogColor: 0x160d3a,
    fogDensity: 0.0095,
    water: { deep: [0.03, 0.012, 0.06], lane: [0.28, 0.08, 0.4], accent: [0.36, 0.1, 0.42] },
    city: { tileA: [0.12, 0.035, 0.3], tileB: [0.42, 0.1, 0.78], seam: [0.035, 0.008, 0.09], highlight: [0.88, 0.52, 1.0] },
    lights: { hemiSky: 0xc8a8ff, hemiGround: 0x1a0a30, key: 0xf0d8ff, rim: 0xff4fb8, fill: 0x5a5dff },
    orbitalColor: [0.85, 0.55, 1.0],
    deckTints: CITY.deckTints.map((c) => [c[0] * 0.95, c[1] * 0.82, c[2] * 1.12] as Rgb),
    blockTints: CITY.blockTints.map((c) => [c[0] * 0.95, c[1] * 0.78, c[2] * 1.12] as Rgb),
    neonPalette: [[1.7, 0.3, 1.35], [0.25, 0.95, 1.9], [0.9, 0.35, 1.8], [1.5, 0.55, 0.9]],
    beamColors: [[1.7, 0.32, 1.4], [0.25, 0.95, 1.9]],
    searchlightColors: [[1.7, 0.35, 1.4], [0.95, 0.45, 1.85]],
    rockTints: [[0.4, 0.36, 0.55], [0.32, 0.3, 0.5]],
    crystalColors: [[0.8, 0.35, 1.8], [0.3, 1.1, 1.9]],
  }),
);

// 4 — Toxic Abyss
WORLDS.push(
  makeWorld({
    name: 'TOXIC ABYSS',
    short: 'TOXIC ABYSS',
    subtitle: 'Verseuchte Sumpfwelt · Säure & Sporen',
    levels: ['KONTAMINATIONSZONE', 'GIFTSUMPF', 'MUTANTENWALD', 'CHEMISCHER FLUSS', 'LABOR NULL', 'SPORENFELDER', 'MUTATIONSKAMMER', 'SÄURESEE', 'INFEKTIONSKERN', 'PLAGUE MOTHER'],
    miniBossName: 'BIO EXPERIMENT 7',
    bossName: 'PLAGUE MOTHER',
    audioZone: 'planet',
    sceneryFamily: 'planet',
    backdrop: 'none',
    roster: { dart: 3, lancer: 2, manta: 3, saucer: 1.5, asteroid: 1.6 },
    hpMul: 2.05,
    speedMul: 1.09,
    fireMul: 1.09,
    skyColor: 0x04120a,
    fogColor: 0x0d2a12,
    fogDensity: 0.0115,
    water: { deep: [0.015, 0.075, 0.025], lane: [0.12, 0.38, 0.1], accent: [0.25, 0.08, 0.32] },
    city: { tileA: [0.05, 0.12, 0.04], tileB: [0.14, 0.32, 0.08], seam: [0.015, 0.04, 0.01], highlight: [0.55, 0.95, 0.35] },
    lights: { hemiSky: 0x8dffa0, hemiGround: 0x1a0f2a, key: 0xc8ffb0, rim: 0xb04dff, fill: 0x3f8f4f },
    orbitalColor: [0.45, 1.0, 0.5],
    deckTints: ALIEN.deckTints.map((c) => [c[0] * 0.72, c[1] * 0.95, c[2] * 0.62] as Rgb),
    blockTints: ALIEN.blockTints.map((c) => [c[0] * 0.72, c[1] * 0.95, c[2] * 0.7] as Rgb),
    neonPalette: [[0.35, 1.65, 0.35], [0.75, 0.35, 1.5], [0.75, 1.5, 0.3], [0.3, 1.2, 0.85]],
    beamColors: [[0.35, 1.65, 0.35], [0.75, 0.38, 1.5]],
    searchlightColors: [[0.45, 1.7, 0.4], [0.75, 0.4, 1.5]],
    rockTints: [[0.35, 0.42, 0.3], [0.42, 0.34, 0.48]],
    crystalColors: [[0.35, 1.65, 0.4], [0.75, 0.4, 1.6], [0.55, 1.3, 0.25], [0.55, 0.35, 1.4]],
  }),
);

// 5 — Frozen Dominion
WORLDS.push(
  makeWorld({
    name: 'FROZEN DOMINION',
    short: 'FROZEN DOMINION',
    subtitle: 'Eisplanet · Schneestürme & Kryo-Türme',
    levels: ['FROSTIGE ANKUNFT', 'SCHNEEESTURM', 'GLETSCHERPASS', 'EISFESTUNG', 'CRYO-WÄCHTER', 'GEFRORENE STADT', 'EISHÖHLEN', 'BLIZZARD-ZONE', 'POLARREAKTOR', 'FROST TITAN'],
    miniBossName: 'FROST SENTINEL',
    bossName: 'FROST TITAN',
    audioZone: 'planet',
    sceneryFamily: 'planet',
    backdrop: 'planet',
    roster: { dart: 3, lancer: 3.5, manta: 2, saucer: 2.4, asteroid: 1.1 },
    hpMul: 2.5,
    speedMul: 1.11,
    fireMul: 1.11,
    skyColor: 0x061426,
    fogColor: 0x12304c,
    fogDensity: 0.0115,
    water: { deep: [0.02, 0.075, 0.13], lane: [0.16, 0.42, 0.6], accent: [0.12, 0.22, 0.38] },
    city: { tileA: [0.08, 0.2, 0.34], tileB: [0.22, 0.48, 0.78], seam: [0.02, 0.06, 0.1], highlight: [0.8, 0.95, 1.0] },
    lights: { hemiSky: 0xbfe8ff, hemiGround: 0x10203c, key: 0xf0faff, rim: 0x7fb8ff, fill: 0x6f9dff },
    orbitalColor: [0.72, 0.9, 1.0],
    deckTints: ALIEN.deckTints.map((c) => [c[0] * 0.85, c[1] * 0.98, c[2] * 1.12] as Rgb),
    blockTints: ALIEN.blockTints.map((c) => [c[0] * 0.85, c[1] * 0.95, c[2] * 1.12] as Rgb),
    neonPalette: [[0.5, 1.3, 1.9], [0.75, 0.95, 1.8], [0.4, 1.75, 1.7], [0.9, 0.85, 1.9]],
    beamColors: [[0.55, 1.35, 1.9], [0.75, 0.95, 1.8]],
    searchlightColors: [[0.65, 1.45, 1.95], [0.55, 1.1, 1.9]],
    rockTints: [[0.42, 0.48, 0.58], [0.36, 0.42, 0.56]],
    crystalColors: [[0.45, 1.55, 1.95], [0.65, 0.8, 2.0], [0.35, 1.35, 1.7], [0.55, 0.65, 1.9]],
  }),
);

// 6 — Oceanic Depths
WORLDS.push(
  makeWorld({
    name: 'OCEANIC DEPTHS',
    short: 'OCEANIC DEPTHS',
    subtitle: 'Ozeanplanet · Tiefseebasen & Meeresmaschinen',
    levels: ['MEERESOBERFLÄCHE', 'KORALLENFELDER', 'U-BOOT-ANGRIFF', 'TIEFENSTRÖMUNG', 'DER GRABEN', 'VERSUNKENE STADT', 'ABGRUNDFINSTERNIS', 'UNTERWASSERBASIS', 'LEVIATHAN-TOR', 'MECHANISCHER KRAKEN'],
    miniBossName: 'DEEP HUNTER',
    bossName: 'MECHANICAL KRAKEN',
    audioZone: 'planet',
    sceneryFamily: 'planet',
    backdrop: 'moon',
    roster: { dart: 2.5, lancer: 3, manta: 3, saucer: 3, asteroid: 0.9 },
    hpMul: 3.0,
    speedMul: 1.13,
    fireMul: 1.13,
    skyColor: 0x03101a,
    fogColor: 0x0a2a3c,
    fogDensity: 0.0125,
    water: { deep: [0.01, 0.06, 0.09], lane: [0.08, 0.45, 0.5], accent: [0.05, 0.25, 0.3] },
    city: { tileA: [0.03, 0.14, 0.18], tileB: [0.08, 0.38, 0.44], seam: [0.01, 0.04, 0.05], highlight: [0.45, 0.95, 1.0] },
    lights: { hemiSky: 0x7fe8f0, hemiGround: 0x07182a, key: 0xc0fff8, rim: 0x39b8ff, fill: 0x2f7f9f },
    orbitalColor: [0.35, 0.9, 1.0],
    deckTints: ALIEN.deckTints.map((c) => [c[0] * 0.7, c[1] * 1.02, c[2] * 1.05] as Rgb),
    blockTints: ALIEN.blockTints.map((c) => [c[0] * 0.7, c[1] * 1.0, c[2] * 1.05] as Rgb),
    neonPalette: [[0.2, 1.55, 1.5], [0.25, 0.9, 1.85], [0.35, 1.65, 0.8], [0.2, 1.25, 1.75]],
    beamColors: [[0.2, 1.55, 1.5], [0.25, 0.9, 1.85]],
    searchlightColors: [[0.3, 1.65, 1.6], [0.25, 0.95, 1.85]],
    rockTints: [[0.28, 0.44, 0.5], [0.36, 0.36, 0.52]],
    crystalColors: [[0.25, 1.55, 1.5], [0.3, 1.3, 0.9], [0.3, 1.1, 1.85], [0.55, 1.5, 1.35]],
  }),
);

// 7 — Bioforge
WORLDS.push(
  makeWorld({
    name: 'BIOFORGE',
    short: 'BIOFORGE',
    subtitle: 'Organischer Maschinenplanet · Regeneration',
    levels: ['LEBENDE OBERFLÄCHE', 'PARASITENNEST', 'FLEISCHFABRIK', 'BIOTUNNEL', 'HIVE-VERTEIDIGER', 'MUTATIONSFELDER', 'LEBENDE MASCHINEN', 'HERZKAMMER', 'HIVE-KERN', 'DIE LEBENDE MASCHINE'],
    miniBossName: 'BIO COLOSSUS',
    bossName: 'THE LIVING MACHINE',
    audioZone: 'planet',
    sceneryFamily: 'planet',
    backdrop: 'none',
    roster: { dart: 4, lancer: 3, manta: 3, saucer: 1.5, asteroid: 0.6 },
    hpMul: 3.55,
    speedMul: 1.15,
    fireMul: 1.15,
    skyColor: 0x140408,
    fogColor: 0x32101a,
    fogDensity: 0.0125,
    water: { deep: [0.07, 0.015, 0.03], lane: [0.36, 0.08, 0.16], accent: [0.22, 0.04, 0.16] },
    city: { tileA: [0.14, 0.035, 0.05], tileB: [0.38, 0.1, 0.13], seam: [0.04, 0.01, 0.015], highlight: [1.0, 0.42, 0.48] },
    lights: { hemiSky: 0xff9aa8, hemiGround: 0x1e0714, key: 0xffc0b8, rim: 0xff3f6f, fill: 0x8a2a44 },
    orbitalColor: [1.0, 0.45, 0.5],
    deckTints: ALIEN.deckTints.map((c) => [c[0] * 1.05, c[1] * 0.68, c[2] * 0.78] as Rgb),
    blockTints: ALIEN.blockTints.map((c) => [c[0] * 1.05, c[1] * 0.64, c[2] * 0.78] as Rgb),
    neonPalette: [[1.7, 0.35, 0.5], [1.45, 0.55, 0.28], [0.8, 0.32, 1.5], [1.3, 0.25, 0.75]],
    beamColors: [[1.7, 0.35, 0.5], [1.45, 0.55, 0.28]],
    searchlightColors: [[1.7, 0.4, 0.55], [0.8, 0.35, 1.5]],
    rockTints: [[0.45, 0.28, 0.32], [0.38, 0.25, 0.42]],
    crystalColors: [[1.6, 0.35, 0.45], [0.85, 0.35, 1.5], [1.45, 0.5, 0.3], [1.15, 0.25, 0.7]],
  }),
);

// 8 — Void Armada
WORLDS.push(
  makeWorld({
    name: 'VOID ARMADA',
    short: 'VOID ARMADA',
    subtitle: 'Feindliche Raumflotte · Asteroiden & Schlachtschiffe',
    levels: ['IN DIE LEERE', 'ASTEROIDENGÜRTEL', 'JÄGERSTAFFEL', 'VERTEIDIGUNGSSATELLITEN', 'KREUZERANGRIFF', 'FLOTTENSCHLACHT', 'TRÄGER-STURM', 'STATIONSVERTEIDIGUNG', 'ARMADA-KERN', 'VOID DREADNOUGHT'],
    miniBossName: 'WAR CRUISER',
    bossName: 'VOID DREADNOUGHT',
    audioZone: 'asteroid',
    sceneryFamily: 'asteroid',
    backdrop: 'moon',
    roster: { dart: 2.5, lancer: 3, manta: 3, saucer: 3.4, asteroid: 2.6 },
    hpMul: 4.15,
    speedMul: 1.17,
    fireMul: 1.17,
    skyColor: 0x02040f,
    fogColor: 0x0a1028,
    fogDensity: 0.0095,
    water: { deep: [0.008, 0.015, 0.04], lane: [0.12, 0.24, 0.48], accent: [0.08, 0.1, 0.3] },
    city: { tileA: [0.04, 0.07, 0.16], tileB: [0.12, 0.22, 0.46], seam: [0.01, 0.02, 0.05], highlight: [0.65, 0.82, 1.0] },
    lights: { hemiSky: 0x9fb8ff, hemiGround: 0x0a1024, key: 0xe0ecff, rim: 0x6f9dff, fill: 0x4f5fbf },
    orbitalColor: [0.6, 0.75, 1.0],
    deckTints: ROCK.deckTints.map((c) => [c[0] * 0.8, c[1] * 0.88, c[2] * 1.05] as Rgb),
    blockTints: ROCK.blockTints.map((c) => [c[0] * 0.8, c[1] * 0.86, c[2] * 1.05] as Rgb),
    neonPalette: [[0.35, 1.05, 1.9], [0.8, 0.85, 1.9], [0.4, 1.45, 1.65], [0.95, 0.95, 1.8]],
    beamColors: [[0.4, 1.05, 1.9], [0.8, 0.85, 1.9]],
    searchlightColors: [[0.45, 1.1, 1.95], [0.8, 0.9, 1.9]],
    rockTints: [[0.38, 0.42, 0.54], [0.32, 0.36, 0.5], [0.45, 0.46, 0.56]],
    crystalColors: [[0.45, 1.05, 1.9], [0.75, 0.75, 1.9]],
  }),
);

// 9 — Quantum Rift
WORLDS.push(
  makeWorld({
    name: 'QUANTUM RIFT',
    short: 'QUANTUM RIFT',
    subtitle: 'Instabile Dimension · Teleportation & Raumverzerrung',
    levels: ['DIMENSIONALER EINTRITT', 'PHASENVERSCHIEBUNG', 'GRAVITATIONSTIEFE', 'SPIEGELREALITÄT', 'RIFT-WÄCHTER', 'GEBROCHENER RAUM', 'ZEITSTURM', 'QUANTENLABYRINTH', 'REALITÄTSKOLLAPS', 'QUANTUM ENTITY'],
    miniBossName: 'PHASE GUARDIAN',
    bossName: 'QUANTUM ENTITY',
    audioZone: 'city',
    sceneryFamily: 'city',
    backdrop: 'planet',
    roster: { dart: 4, lancer: 3, manta: 3, saucer: 3.4, asteroid: 0.8 },
    hpMul: 4.8,
    speedMul: 1.19,
    fireMul: 1.19,
    skyColor: 0x0a0420,
    fogColor: 0x1c0a40,
    fogDensity: 0.0105,
    water: { deep: [0.03, 0.02, 0.08], lane: [0.2, 0.2, 0.6], accent: [0.25, 0.1, 0.42] },
    city: { tileA: [0.08, 0.05, 0.32], tileB: [0.2, 0.22, 0.76], seam: [0.02, 0.015, 0.08], highlight: [0.55, 0.9, 1.0] },
    lights: { hemiSky: 0xa9c8ff, hemiGround: 0x1a0a3a, key: 0xe8e8ff, rim: 0xc36bff, fill: 0x4f6fff },
    orbitalColor: [0.68, 0.62, 1.0],
    deckTints: CITY.deckTints.map((c) => [c[0] * 0.88, c[1] * 0.8, c[2] * 1.14] as Rgb),
    blockTints: CITY.blockTints.map((c) => [c[0] * 0.88, c[1] * 0.76, c[2] * 1.14] as Rgb),
    neonPalette: [[0.5, 0.55, 2.0], [0.35, 1.65, 1.8], [0.85, 0.45, 1.9], [0.55, 1.35, 1.4]],
    beamColors: [[0.5, 0.55, 2.0], [0.35, 1.65, 1.8]],
    searchlightColors: [[0.55, 0.6, 2.0], [0.85, 0.5, 1.9]],
    rockTints: [[0.36, 0.36, 0.56], [0.42, 0.34, 0.58]],
    crystalColors: [[0.5, 1.5, 1.9], [0.9, 0.55, 1.95], [0.45, 1.65, 1.4], [0.6, 0.75, 2.0]],
  }),
);

// 10 — Omega Prime
WORLDS.push(
  makeWorld({
    name: 'OMEGA PRIME',
    short: 'OMEGA PRIME',
    subtitle: 'Heimatwelt der Maschinen · Alle Gegnertypen',
    levels: ['LETZTER ABSTIEG', 'PLANETARE VERTEIDIGUNG', 'OMEGA-FABRIK', 'KRIEGSMASCHINEN-KOMPLEX', 'WÄCHTERPROTOKOLL', 'KERNVERTEIDIGUNG', 'DIE MASCHINENSTADT', 'LETZTE FESTUNG', 'OMEGA-KERN', 'DIE LETZTE MASCHINE'],
    miniBossName: 'OMEGA GUARDIAN',
    bossName: 'OMEGA PRIME',
    audioZone: 'city',
    sceneryFamily: 'city',
    backdrop: 'planet',
    roster: { dart: 5, lancer: 4, manta: 4, saucer: 4, asteroid: 2 },
    hpMul: 5.5,
    speedMul: 1.22,
    fireMul: 1.22,
    skyColor: 0x090604,
    fogColor: 0x22140a,
    fogDensity: 0.0105,
    water: { deep: [0.055, 0.025, 0.01], lane: [0.38, 0.2, 0.06], accent: [0.22, 0.07, 0.04] },
    city: { tileA: [0.1, 0.065, 0.03], tileB: [0.42, 0.27, 0.07], seam: [0.03, 0.02, 0.01], highlight: [1.0, 0.75, 0.3] },
    lights: { hemiSky: 0xffcf9a, hemiGround: 0x1c0c08, key: 0xffe8c8, rim: 0xff5a2f, fill: 0xb07a3a },
    orbitalColor: [1.0, 0.72, 0.35],
    deckTints: CITY.deckTints.map((c) => [c[0] * 1.1, c[1] * 0.88, c[2] * 0.62] as Rgb),
    blockTints: CITY.blockTints.map((c) => [c[0] * 1.1, c[1] * 0.84, c[2] * 0.6] as Rgb),
    neonPalette: [[1.75, 0.95, 0.3], [1.6, 0.35, 0.2], [1.2, 0.75, 0.35], [1.4, 0.55, 0.2]],
    beamColors: [[1.75, 0.95, 0.3], [1.6, 0.35, 0.2]],
    searchlightColors: [[1.75, 1.0, 0.35], [1.6, 0.45, 0.22]],
    rockTints: [[0.5, 0.38, 0.26], [0.38, 0.3, 0.26]],
    crystalColors: [[1.6, 0.95, 0.3], [1.5, 0.45, 0.2], [1.35, 0.8, 0.35]],
  }),
);

export const TOTAL_WORLDS = WORLDS.length;
export const LEVELS_PER_WORLD = 10;
export const TOTAL_LEVELS = TOTAL_WORLDS * LEVELS_PER_WORLD;

export type StageKind = 'normal' | 'miniboss' | 'boss';

export function getWorld(index: number): WorldDef {
  return WORLDS[Math.max(0, Math.min(TOTAL_WORLDS - 1, Math.floor(index)))];
}

export function stageKind(levelIndex: number): StageKind {
  // Jedes Level endet mit einem Boss: Level 1–9 mit dem Welt-Mini-Boss, Level 10 mit dem Welt-Endboss.
  if (levelIndex === 10) return 'boss';
  return 'miniboss';
}

export function levelNumber(worldIndex: number, levelIndex: number): number {
  return Math.max(0, Math.min(TOTAL_WORLDS - 1, Math.floor(worldIndex))) * LEVELS_PER_WORLD + Math.max(1, Math.min(LEVELS_PER_WORLD, Math.floor(levelIndex)));
}

export function clampStage(worldIndex: number, levelIndex: number): { world: number; level: number } {
  const world = Math.max(0, Math.min(TOTAL_WORLDS - 1, Math.floor(Number.isFinite(worldIndex) ? worldIndex : 0)));
  const level = Math.max(1, Math.min(LEVELS_PER_WORLD, Math.floor(Number.isFinite(levelIndex) ? levelIndex : 1)));
  return { world, level };
}

/** Liefert die Welt für einen globalen Level-Index (1..100). */
export function worldForLevel(levelNumberValue: number): { world: WorldDef; level: number; absolute: number } {
  const absolute = Math.max(1, Math.min(TOTAL_LEVELS, Math.floor(levelNumberValue)));
  const zero = absolute - 1;
  return { world: getWorld(Math.floor(zero / LEVELS_PER_WORLD)), level: (zero % LEVELS_PER_WORLD) + 1, absolute };
}

export const WORLDS_LIST: readonly WorldDef[] = WORLDS;
export const ROMAN_LEVELS = ROMAN;
