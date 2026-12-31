/**
 * Kompatibilitätsmodul: Die Sektor-/Zonen-Daten liegen inzwischen in
 * `campaign.ts` (10 Welten mit eigenen Paletten, Gegnern und Bossen).
 */
import { WORLDS_LIST, LEVELS_PER_WORLD, TOTAL_LEVELS, getWorld } from './campaign';
import type { WorldDef } from './campaign';

export type { WorldDef, WorldDef as ZoneDef, SceneryFamily, BackdropKind, MusicZone, StageKind } from './campaign';
export {
  WORLDS_LIST,
  WORLDS_LIST as ZONES,
  TOTAL_WORLDS,
  LEVELS_PER_WORLD,
  TOTAL_LEVELS,
  getWorld,
  stageKind,
  levelNumber,
  clampStage,
  worldForLevel,
} from './campaign';

export function zoneForCycle(cycle: number): WorldDef {
  return getWorld(Math.max(0, Math.floor(cycle)));
}

export function zoneForWave(wave: number): WorldDef {
  const absolute = Math.max(1, Math.min(TOTAL_LEVELS, Math.floor(wave)));
  return WORLDS_LIST[Math.min(WORLDS_LIST.length - 1, Math.floor((absolute - 1) / LEVELS_PER_WORLD))];
}
