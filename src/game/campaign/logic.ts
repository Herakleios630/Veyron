import { WORLDS, ROMAN } from './worlds';
import type { WorldDef } from './types';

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
