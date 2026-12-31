import type { Rgb } from '../constants';
import type { BulletPerks } from '../ProjectileSystem';

export type WeaponId = 'pulse' | 'scatter' | 'lance' | 'nova' | 'arc' | 'rail';

export const WEAPON_IDS: readonly WeaponId[] = ['pulse', 'scatter', 'lance', 'nova', 'arc', 'rail'];
export const WEAPON_ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'] as const;
export const MAX_WEAPON_LEVEL = 10;
export const MAX_MISSILE_LEVEL = 6;
export const MAX_OVERDRIVE_LEVEL = 5;
export const MAX_ARMOR_LEVEL = 4;
export const MAX_WING_LEVEL = 3;
export const MAX_SHIELD_LEVEL = 3;
export const OVERDRIVE_DAMAGE_STEP = 0.06;
export const OVERDRIVE_RATE_FACTOR = 0.96;

export function roman(level: number): string {
  return WEAPON_ROMAN[Math.max(1, Math.round(level)) - 1] ?? String(level);
}

export interface BoltSpec {
  x: number;
  vx: number;
}

export interface WeaponLevelSpec {
  interval: number;
  damage: number;
  speed: number;
  scale: number;
  pierce: number;
  splash: number;
  life: number;
  chain: number;
  chainRange: number;
  pattern: BoltSpec[];
  perks: BulletPerks;
}

export interface WeaponMeta {
  id: WeaponId;
  name: string;
  short: string;
  glyph: string;
  accent: string;
  color: Rgb;
  description: string;
  trait: (level: number) => string;
  levels: WeaponLevelSpec[];
}

export function fan(count: number, spacing: number, spread: number): BoltSpec[] {
  const half = (count - 1) / 2;
  return Array.from({ length: count }, (_, index) => {
    const k = count === 1 ? 0 : (index - half) / half;
    return { x: k * spacing * half, vx: k * spread };
  });
}

export function spec(partial: Partial<WeaponLevelSpec> & Pick<WeaponLevelSpec, 'interval' | 'damage' | 'speed' | 'pattern'>): WeaponLevelSpec {
  return {
    scale: 1,
    pierce: 0,
    splash: 0,
    life: 1.5,
    chain: 0,
    chainRange: 0,
    perks: {},
    ...partial,
  };
}

export function extendLevels(base: WeaponLevelSpec[], extend: (level: number) => WeaponLevelSpec): WeaponLevelSpec[] {
  const levels = [...base];
  for (let level = base.length + 1; level <= MAX_WEAPON_LEVEL; level++) levels.push(extend(level));
  return levels;
}

