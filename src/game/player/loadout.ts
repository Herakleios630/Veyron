import type { SecondaryId, WeaponId } from '../weapons';
import { SECONDARY_IDS, WEAPON_IDS } from '../weapons';

export interface PlayerControl {
  moveX: number;
  moveZ: number;
  pointerTarget: { x: number; z: number } | null;
  fire: boolean;
  focus: boolean;
}

export type DamageResult = 'ignored' | 'hit' | 'destroyed';

export type PrimarySlot = WeaponId | null;
export type SecondarySlot = SecondaryId | null;
export type PrimarySlots = [PrimarySlot, PrimarySlot, PrimarySlot];
export type SecondarySlots = [SecondarySlot, SecondarySlot, SecondarySlot];
export const DEFAULT_PRIMARY_SLOTS: PrimarySlots = ['pulse', null, null];
export const DEFAULT_SECONDARY_SLOTS: SecondarySlots = ['missile', null, null];


export function emptyWeaponLevels(): Record<WeaponId, number> {
  return { pulse: 0, scatter: 0, lance: 0, nova: 0, arc: 0, rail: 0 };
}

export function emptySecondaryLevels(): Record<SecondaryId, number> {
  return { missile: 0, flak: 0, drone: 0, shield: 0, nano: 0, emp: 0 };
}

export function normalizePrimaries(input: readonly (WeaponId | null | undefined)[] | undefined): PrimarySlots {
  const result: WeaponId[] = [];
  for (const id of input ?? []) {
    if (id && WEAPON_IDS.includes(id) && !result.includes(id)) result.push(id);
    if (result.length === 3) break;
  }
  if (result.length === 0) result.push('pulse');
  return [result[0] ?? null, result[1] ?? null, result[2] ?? null];
}

export function normalizeSecondaries(input: readonly (SecondaryId | null | undefined)[] | undefined): SecondarySlots {
  const result: SecondaryId[] = [];
  for (const id of input ?? []) {
    if (id && SECONDARY_IDS.includes(id) && !result.includes(id)) result.push(id);
    if (result.length === 3) break;
  }
  if (result.length === 0) result.push('missile');
  return [result[0] ?? null, result[1] ?? null, result[2] ?? null];
}

