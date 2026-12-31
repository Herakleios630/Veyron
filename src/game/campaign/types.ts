import type { Rgb } from '../constants';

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

