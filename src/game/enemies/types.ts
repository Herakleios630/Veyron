import type * as THREE from 'three';
import type { Rgb } from '../constants';
import type { PickupKind } from '../PickupSystem';
import type { BossRefs, BossVariant } from '../../graphics/models';

export type EnemyKind = 'wasp' | 'lancer' | 'manta' | 'saucer' | 'asteroid' | 'turret' | 'tank' | 'mortar' | 'strafer' | 'support' | 'boss';
export type EnemyDomain = 'air' | 'surface' | 'any';
export type EliteAffix = 'armored' | 'regenerator' | 'shielded' | 'phased' | 'cryo';
export type MiniBossProtocol = 'standard' | 'rotating' | 'arena';
type SubState = 'enter' | 'hover' | 'dive';

export interface SpawnOptions {
  kind: EnemyKind;
  x: number;
  y?: number;
  z?: number;
  amplitude?: number;
  freq?: number;
  phase?: number;
  hoverZ?: number;
  hoverTime?: number;
  strafeAmp?: number;
  strafeFreq?: number;
  hpMul?: number;
  bulletSpeedMul?: number;
  scoreMul?: number;
  cycle?: number;
  drop?: PickupKind;
  scaleMul?: number;
  /** Boss-Variante: Mini-Boss (2 Phasen, kleiner) oder Welt-Endboss (3 Phasen). */
  mini?: boolean;
  bossName?: string;
  domain?: EnemyDomain;
  bossVariant?: BossVariant;
  armor?: number;
  /** Elite-Affix: sichtbar staerkerer Gegner mit Welt-Faehigkeit. */
  elite?: EliteAffix;
  /** Mini-Boss-Protokoll: Standard, rotierender Kern + Eskorte oder Arena/Enrage. */
  bossProtocol?: MiniBossProtocol;
}

export interface BossRuntime {
  refs: BossRefs;
  time: number;
  phase: number;
  entering: boolean;
  fanTimer: number;
  aimedTimer: number;
  spiralTimer: number;
  escortTimer: number;
  spiralAngle: number;
  fanIndex: number;
  dying: boolean;
  dyingTimer: number;
  explosionTimer: number;
  explosions: number;
  targetZ: number;
  maxPhases: number;
  name: string;
  mini: boolean;
  weakDomains: EnemyDomain[];
  variant: BossVariant;
  phaseGrace: number;
  wallTimer: number;
  sporeTimer: number;
  wallIndex: number;
  weakFlash: number;
  protocol: MiniBossProtocol;
  weakOffsetX: number;
  specialTimer: number;
  specialIndex: number;
  dashTimer: number;
  worldMod: string;
}

export interface Enemy {
  uid: number;
  kind: EnemyKind;
  group: THREE.Group;
  x: number;
  y: number;
  z: number;
  baseX: number;
  baseY: number;
  hp: number;
  maxHp: number;
  radius: number;
  scoreValue: number;
  state: 'active' | 'dying' | 'dead';
  hittable: boolean;
  age: number;
  phase: number;
  amplitude: number;
  freq: number;
  ownVz: number;
  hoverZ: number;
  hoverTime: number;
  strafeAmp: number;
  strafeFreq: number;
  substate: SubState;
  stateTimer: number;
  fireTimer: number;
  burstLeft: number;
  burstTimer: number;
  burstIndex: number;
  hitFlash: number;
  drop: PickupKind | null;
  bulletSpeedMul: number;
  baseScale: number;
  cycle: number;
  domain: EnemyDomain;
  armor: number;
  markTimer: number;
  slowTimer: number;
  slowFactor: number;
  aimTelegraph: boolean;
  boss: BossRuntime | null;
  elite: EliteAffix | null;
  eliteShield: number;
  /** true, solange dieser Gegner von einem Support-Gegner geschuetzt wird. */
  linked: boolean;
  supportTimer: number;
}

export interface EnemyEvents {
  onEnemyKilled: (enemy: Enemy) => void;
  onBossPhase: (enemy: Enemy, phase: number) => void;
  onBossDying: (enemy: Enemy) => void;
  onBossDefeated: (enemy: Enemy) => void;
  onWeakHit?: (enemy: Enemy, x: number, y: number, z: number) => void;
}

export const BULLET_ROSE: Rgb = [2.75, 1.15, 0.3];
export const BULLET_AMBER: Rgb = [2.55, 0.95, 0.2];
export const BULLET_PINK: Rgb = [2.9, 0.62, 0.16];
export const BULLET_CRIMSON: Rgb = [2.85, 0.34, 0.2];
export const WORLD_BOSS_CADENCE = [1.08, 1.0, 0.9, 0.96, 1.05, 0.97, 0.93, 1.0, 0.9, 0.86];
export const WORLD_BOSS_FAN_BONUS = [0, 0, 1, 0, 0, 0, 1, 1, 1, 1];
export const WORLD_BOSS_WALL_FACTOR = [1.1, 0.88, 0.96, 1, 1, 0.92, 0.95, 0.95, 0.9, 0.85];
export const WORLD_BOSS_SPORE_FACTOR = [1, 1, 1, 0.78, 1, 1, 0.85, 1, 1, 1];

export function normalizeRgb(c: Rgb | undefined): [number, number, number] {
  const src = c ?? [1, 0.7, 0.3];
  const max = Math.max(src[0], src[1], src[2], 1);
  const lift = (v: number): number => Math.min(1, Math.max(0.08, v / max));
  return [lift(src[0]), lift(src[1]), lift(src[2])];
}

export const DEFAULTS: Record<EnemyKind, { hp: number; y: number; radius: number; score: number; vz: number; scale: number }> = {
  wasp: { hp: 22, y: 5.3, radius: 0.85, score: 120, vz: 2.6, scale: 1.02 },
  lancer: { hp: 54, y: 6.1, radius: 1.15, score: 320, vz: 10.0, scale: 1.0 },
  manta: { hp: 92, y: 7.0, radius: 1.7, score: 520, vz: 2.2, scale: 1.0 },
  saucer: { hp: 74, y: 6.4, radius: 1.3, score: 390, vz: 10.0, scale: 1.0 },
  asteroid: { hp: 46, y: 5.6, radius: 1.2, score: 95, vz: 1.9, scale: 1.0 },
  turret: { hp: 70, y: 3.5, radius: 1.35, score: 300, vz: 6.0, scale: 1.0 },
  tank: { hp: 120, y: 3.7, radius: 1.7, score: 480, vz: 1.3, scale: 1.0 },
  mortar: { hp: 84, y: 3.6, radius: 1.35, score: 420, vz: 3.4, scale: 1.0 },
  strafer: { hp: 62, y: 3.9, radius: 1.2, score: 360, vz: 5.2, scale: 0.95 },
  support: { hp: 40, y: 6.4, radius: 0.95, score: 380, vz: 0.6, scale: 0.92 },
  boss: { hp: 12000, y: 7.2, radius: 4.25, score: 12000, vz: 0, scale: 1.08 },
};

export const DEATH_SCALE: Record<EnemyKind, number> = {
  wasp: 0.85,
  lancer: 1.2,
  manta: 1.55,
  saucer: 1.3,
  asteroid: 1.05,
  turret: 1.25,
  tank: 1.6,
  mortar: 1.35,
  strafer: 1.15,
  support: 1.05,
  boss: 2.0,
};

export const ELITE_COLORS: Record<EliteAffix, [number, number, number]> = {
  armored: [2.6, 1.5, 0.35],
  regenerator: [0.5, 2.4, 1.0],
  shielded: [0.5, 1.6, 2.8],
  phased: [2.2, 0.8, 2.8],
  cryo: [0.8, 2.2, 2.8],
};

/** Welt-Modifikator der Boss-Angriffe (jede Welt variiert Kadenz und Zusatzsalven). */
export const BOSS_WORLD_MODS: { name: string; cadence: number; sidePairs: number }[] = [
  { name: 'Scrapyard', cadence: 1.0, sidePairs: 0 },
  { name: 'Sandsturm', cadence: 1.04, sidePairs: 0 },
  { name: 'Neonzaun', cadence: 0.94, sidePairs: 1 },
  { name: 'Saeurebecken', cadence: 0.98, sidePairs: 1 },
  { name: 'Eissturm', cadence: 1.06, sidePairs: 0 },
  { name: 'Tiefenstrom', cadence: 0.96, sidePairs: 1 },
  { name: 'Bio-Masse', cadence: 0.95, sidePairs: 1 },
  { name: 'Void-Feld', cadence: 0.94, sidePairs: 1 },
  { name: 'Riss', cadence: 0.9, sidePairs: 2 },
  { name: 'Omega-Kern', cadence: 0.86, sidePairs: 2 },
];

/** Signaturgefahr pro Welt (HazardSystem-Kind). */
export const WORLD_HAZARD_KINDS: string[] = ['laser', 'sand', 'laser', 'acid', 'ice', 'current', 'bio', 'gravity', 'gravity', 'laser'];

