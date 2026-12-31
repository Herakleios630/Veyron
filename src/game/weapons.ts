import type { Rgb } from './constants';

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

function fan(count: number, spacing: number, spread: number): BoltSpec[] {
  const half = (count - 1) / 2;
  return Array.from({ length: count }, (_, index) => {
    const k = count === 1 ? 0 : (index - half) / half;
    return { x: k * spacing * half, vx: k * spread };
  });
}

function spec(partial: Partial<WeaponLevelSpec> & Pick<WeaponLevelSpec, 'interval' | 'damage' | 'speed' | 'pattern'>): WeaponLevelSpec {
  return {
    scale: 1,
    pierce: 0,
    splash: 0,
    life: 1.5,
    chain: 0,
    chainRange: 0,
    ...partial,
  };
}

function extendLevels(base: WeaponLevelSpec[], extend: (level: number) => WeaponLevelSpec): WeaponLevelSpec[] {
  const levels = [...base];
  for (let level = base.length + 1; level <= MAX_WEAPON_LEVEL; level++) levels.push(extend(level));
  return levels;
}

// --- Puls-Kanone -------------------------------------------------------------

function pulseBoltCount(level: number): number {
  if (level <= 4) return level;
  return 4;
}

function pulseExtend(level: number): WeaponLevelSpec {
  const k = level - 4;
  return spec({
    interval: Math.max(0.13, 0.145 * Math.pow(0.99, k)),
    damage: 11 * Math.pow(1.04, k),
    speed: 82 + k,
    scale: 0.98 + Math.min(0.1, k * 0.015),
    pierce: level >= 10 ? 1 : 0,
    splash: level >= 8 ? 0.8 : 0,
    pattern: fan(pulseBoltCount(level), 0.42, 0.14 + k * 0.008),
  });
}

// --- Streufeuer --------------------------------------------------------------

function scatterBoltCount(level: number): number {
  return level <= 4 ? [3, 5, 7, 9][level - 1] : Math.min(12, 9 + Math.floor((level - 4) / 2));
}

function scatterExtend(level: number): WeaponLevelSpec {
  const k = level - 4;
  return spec({
    interval: Math.max(0.18, 0.22 * Math.pow(0.99, k)),
    damage: 8 * Math.pow(1.035, k),
    speed: 74 + k * 0.6,
    scale: 0.86,
    life: Math.min(1.05, 0.96 + k * 0.008),
    pierce: level >= 9 ? 1 : 0,
    pattern: fan(scatterBoltCount(level), 0.26, 0.6 + k * 0.012),
  });
}

// --- Laser-Lanze -------------------------------------------------------------

function lanceBoltCount(level: number): number {
  return level <= 2 ? 1 : 2;
}

function lancePierce(level: number): number {
  return [1, 1, 2, 2, 2, 3, 3, 3, 4, 4][Math.max(1, Math.min(10, level)) - 1];
}

function lancePattern(level: number): BoltSpec[] {
  const count = lanceBoltCount(level);
  const spacing = count === 2 ? 0.68 : count === 3 ? 0.48 : 0.4;
  return fan(count, spacing, 0);
}

function lanceExtend(level: number): WeaponLevelSpec {
  const k = level - 4;
  return spec({
    interval: Math.max(0.24, 0.3 * Math.pow(0.992, k)),
    damage: 33 * Math.pow(1.035, k),
    speed: 114 + k * 1.2,
    scale: 1.35 + Math.min(0.15, k * 0.02),
    pierce: lancePierce(level),
    pattern: lancePattern(level),
  });
}

// --- Nova-Werfer -------------------------------------------------------------

function novaBoltCount(level: number): number {
  return level <= 4 ? [1, 1, 2, 2][level - 1] : 2;
}

function novaSplash(level: number): number {
  if (level <= 4) return [1.9, 2.2, 2.2, 2.4][level - 1];
  return Math.min(3.0, 2.4 + (level - 4) * 0.1);
}

function novaExtend(level: number): WeaponLevelSpec {
  const k = level - 4;
  return spec({
    interval: Math.max(0.28, 0.38 * Math.pow(0.99, k)),
    damage: 38 * Math.pow(1.04, k),
    speed: 64 + k * 0.8,
    scale: 1.6 + Math.min(0.18, k * 0.02),
    splash: novaSplash(level),
    pattern: fan(novaBoltCount(level), 0.8, 0.04 + k * 0.012),
  });
}

// --- Kettenblitz -------------------------------------------------------------

function arcBoltCount(level: number): number {
  return Math.min(3, 1 + Math.floor((level - 1) / 4));
}

function arcJumps(level: number): number {
  return Math.min(4, 1 + Math.floor((level - 1) / 3));
}

function arcSpec(level: number): WeaponLevelSpec {
  return spec({
    interval: Math.max(0.19, 0.24 * Math.pow(0.992, level - 1)),
    damage: 8.5 * Math.pow(1.03, level - 1),
    speed: 90 + level * 0.6,
    scale: 0.9 + Math.min(0.13, level * 0.012),
    life: 1.25,
    chain: arcJumps(level),
    chainRange: 4.7 + level * 0.08,
    pattern: fan(arcBoltCount(level), 0.5, 0.12 + level * 0.008),
  });
}

// --- Massentreiber -----------------------------------------------------------

function railBoltCount(level: number): number {
  return level <= 6 ? 1 : 2;
}

function railPierce(level: number): number {
  return Math.min(5, 2 + Math.floor((level - 1) / 3));
}

function railSpec(level: number): WeaponLevelSpec {
  const count = railBoltCount(level);
  return spec({
    interval: Math.max(0.48, 0.64 * Math.pow(0.99, level - 1)),
    damage: 82 * Math.pow(1.04, level - 1),
    speed: 154 + level * 1.2,
    scale: 1.75 + Math.min(0.25, level * 0.02),
    pierce: railPierce(level),
    life: 1.3,
    pattern: fan(count, 0.72, 0),
  });
}

export const WEAPONS: Record<WeaponId, WeaponMeta> = {
  pulse: {
    id: 'pulse',
    name: 'PULS-KANONE',
    short: 'PULS',
    glyph: '✦',
    accent: '#52f1ff',
    color: [0.32, 1.72, 2.5],
    description: 'Ausgewogene Hochgeschwindigkeits-Bolzen. Zuverlässig auf jede Distanz.',
    trait: (level) => {
      if (level <= 4) return ['Einzelbolzen', 'Zwillingssalve', 'Leichter Fächer', 'Vierfach-Salve'][level - 1];
      const extras: string[] = [];
      if (level >= 8) extras.push('Splash');
      if (level >= 10) extras.push('Durchschlag');
      return `${pulseBoltCount(level)}-Bolzen-Fächer${extras.length > 0 ? ` · ${extras.join(' + ')}` : ''}`;
    },
    levels: extendLevels(
      [
        spec({ interval: 0.16, damage: 15, speed: 80, scale: 1.15, pattern: [{ x: 0, vx: 0 }] }),
        spec({
          interval: 0.155,
          damage: 12,
          speed: 80,
          scale: 1.02,
          pattern: [
            { x: -0.42, vx: 0 },
            { x: 0.42, vx: 0 },
          ],
        }),
        spec({
          interval: 0.15,
          damage: 11,
          speed: 80,
          scale: 1.0,
          pattern: [
            { x: 0, vx: 0 },
            { x: -0.5, vx: -0.1 },
            { x: 0.5, vx: 0.1 },
          ],
        }),
        spec({
          interval: 0.145,
          damage: 11,
          speed: 82,
          scale: 0.98,
          pattern: [
            { x: -0.75, vx: -0.14 },
            { x: -0.28, vx: 0 },
            { x: 0.28, vx: 0 },
            { x: 0.75, vx: 0.14 },
          ],
        }),
      ],
      pulseExtend,
    ),
  },
  scatter: {
    id: 'scatter',
    name: 'STREUFEUER',
    short: 'STREU',
    glyph: '❯❮',
    accent: '#8dff6a',
    color: [0.58, 2.0, 0.66],
    description: 'Breiter Fächer aus Kurzstrecken-Bolzen – verschlingt Ziele auf kurze Distanz.',
    trait: (level) =>
      `${scatterBoltCount(level)} Bolzen · ${level >= 9 ? 'Durchschlag · ' : ''}kurze Reichweite`,
    levels: extendLevels(
      [
        spec({ interval: 0.25, damage: 9, speed: 70, scale: 0.92, life: 0.95, pattern: fan(3, 0.34, 0.18) }),
        spec({ interval: 0.24, damage: 8, speed: 70, scale: 0.9, life: 0.95, pattern: fan(5, 0.34, 0.36) }),
        spec({ interval: 0.23, damage: 8, speed: 72, scale: 0.88, life: 0.95, pattern: fan(7, 0.32, 0.48) }),
        spec({ interval: 0.22, damage: 8, speed: 74, scale: 0.86, life: 0.96, pattern: fan(9, 0.3, 0.6) }),
      ],
      scatterExtend,
    ),
  },
  lance: {
    id: 'lance',
    name: 'LASER-LANZE',
    short: 'LANZE',
    glyph: '⤳',
    accent: '#c9f4ff',
    color: [1.15, 2.2, 3.0],
    description: 'Durchschlagsstarke Präzisionsbolzen, die mehrere Ziele hintereinander durchbohren.',
    trait: (level) => `Durchschlag: ${lancePierce(level)} Ziele · ${lanceBoltCount(level)} Strahl${lanceBoltCount(level) > 1 ? 'en' : ''}`,
    levels: extendLevels(
      [
        spec({ interval: 0.34, damage: 27, speed: 112, scale: 1.35, pierce: 1, life: 1.05, pattern: [{ x: 0, vx: 0 }] }),
        spec({ interval: 0.32, damage: 32, speed: 112, scale: 1.4, pierce: 1, life: 1.05, pattern: [{ x: 0, vx: 0 }] }),
        spec({
          interval: 0.32,
          damage: 28,
          speed: 112,
          scale: 1.3,
          pierce: 2,
          life: 1.05,
          pattern: [
            { x: -0.34, vx: 0 },
            { x: 0.34, vx: 0 },
          ],
        }),
        spec({
          interval: 0.30,
          damage: 33,
          speed: 114,
          scale: 1.35,
          pierce: 2,
          life: 1.05,
          pattern: [
            { x: -0.34, vx: 0 },
            { x: 0.34, vx: 0 },
          ],
        }),
      ],
      lanceExtend,
    ),
  },
  nova: {
    id: 'nova',
    name: 'NOVA-WERFER',
    short: 'NOVA',
    glyph: '◉',
    accent: '#a99bff',
    color: [0.78, 0.9, 3.1],
    description: 'Langsame Plasma-Bolzen mit Flächenschaden. Perfekt gegen dichte Gruppen.',
    trait: (level) => `Flächenschaden: ${novaSplash(level).toFixed(1)} m · ${novaBoltCount(level)} Orb${novaBoltCount(level) > 1 ? 's' : ''}`,
    levels: extendLevels(
      [
        spec({ interval: 0.42, damage: 36, speed: 60, scale: 1.55, splash: 1.9, pattern: [{ x: 0, vx: 0 }] }),
        spec({ interval: 0.40, damage: 40, speed: 62, scale: 1.65, splash: 2.2, pattern: [{ x: 0, vx: 0 }] }),
        spec({
          interval: 0.40,
          damage: 36,
          speed: 62,
          scale: 1.6,
          splash: 2.2,
          pattern: [
            { x: -0.4, vx: 0 },
            { x: 0.4, vx: 0 },
          ],
        }),
        spec({
          interval: 0.38,
          damage: 38,
          speed: 64,
          scale: 1.6,
          splash: 2.4,
          pattern: [
            { x: -0.4, vx: 0 },
            { x: 0.4, vx: 0 },
          ],
        }),
      ],
      novaExtend,
    ),
  },
  arc: {
    id: 'arc',
    name: 'KETTENBLITZ',
    short: 'BLITZ',
    glyph: 'ϟ',
    accent: '#7fffe6',
    color: [0.85, 2.3, 2.15],
    description: 'Schnelle Energiebögen, die nach dem ersten Treffer auf weitere Ziele in der Nähe überspringen.',
    trait: (level) => `Kettenblitz: ${arcJumps(level)} Sprünge · ${arcBoltCount(level)} Bolzen`,
    levels: Array.from({ length: MAX_WEAPON_LEVEL }, (_, index) => arcSpec(index + 1)),
  },
  rail: {
    id: 'rail',
    name: 'MASSENTREIBER',
    short: 'RAIL',
    glyph: '⟶',
    accent: '#d9f3ff',
    color: [1.65, 2.35, 3.15],
    description: 'Schwere Railgun-Geschosse mit enormer Durchschlagskraft, hoher Reichweite und langsamer Feuerfolge.',
    trait: (level) =>
      `Durchschlag: ${railPierce(level)} Ziele · ${railBoltCount(level)} Schuss${railBoltCount(level) > 1 ? 'e' : ''}`,
    levels: Array.from({ length: MAX_WEAPON_LEVEL }, (_, index) => railSpec(index + 1)),
  },
};

export interface MissileLevelSpec {
  interval: number;
  salvo: number;
  damage: number;
  splash: number;
  speed: number;
  turnRate: number;
}

export const MISSILE_LEVELS: MissileLevelSpec[] = [
  { interval: 1.95, salvo: 1, damage: 26, splash: 2.0, speed: 42, turnRate: 5.2 },
  { interval: 1.7, salvo: 1, damage: 32, splash: 2.2, speed: 44, turnRate: 5.6 },
  { interval: 1.5, salvo: 2, damage: 32, splash: 2.4, speed: 46, turnRate: 6.0 },
  { interval: 1.3, salvo: 2, damage: 38, splash: 2.6, speed: 48, turnRate: 6.4 },
  { interval: 1.15, salvo: 3, damage: 38, splash: 2.8, speed: 50, turnRate: 6.9 },
  { interval: 1.1, salvo: 3, damage: 42, splash: 3.0, speed: 52, turnRate: 7.4 },
];

export const MISSILE_COLOR: Rgb = [2.6, 1.35, 0.5];
export const MISSILE_ACCENT = '#ffb84d';

export type SecondaryId = 'missile' | 'flak' | 'drone' | 'shield' | 'nano' | 'emp';
export const SECONDARY_IDS: readonly SecondaryId[] = ['missile', 'flak', 'drone', 'shield', 'nano', 'emp'];
export const MAX_SECONDARY_LEVELS: Record<SecondaryId, number> = { missile: 6, flak: 6, drone: 3, shield: 3, nano: 6, emp: 6 };

export interface SecondaryMeta {
  id: SecondaryId;
  name: string;
  short: string;
  glyph: string;
  accent: string;
  description: string;
}

export const SECONDARIES: Record<SecondaryId, SecondaryMeta> = {
  missile: {
    id: 'missile',
    name: 'ZIELRAKETEN',
    short: 'RAK',
    glyph: '➤',
    accent: MISSILE_ACCENT,
    description: 'Zielsuchende Raketen mit Flächenschaden. Feuern automatisch auf das nächste Ziel.',
  },
  flak: {
    id: 'flak',
    name: 'FLAK-GESCHÜTZ',
    short: 'FLAK',
    glyph: '✹',
    accent: '#ffd166',
    description: 'Automatisches Flakgeschütz: Granaten detonieren mit Flächenschaden über gegnerischen Formationen.',
  },
  drone: {
    id: 'drone',
    name: 'BEGLEITDROHNEN',
    short: 'DRN',
    glyph: '◈',
    accent: '#6ff4ff',
    description: 'Autonome Drohnen kreisen um den Interceptor und beschießen Ziele mit Cyan-Bolzen.',
  },
  shield: {
    id: 'shield',
    name: 'PHASENSCHILD',
    short: 'SCHILD',
    glyph: '◉',
    accent: '#70d8ff',
    description: 'Energetische Schildladungen absorbieren Treffer und laden sich nach einiger Zeit wieder auf.',
  },
  nano: {
    id: 'nano',
    name: 'NANO-REPARATUR',
    short: 'NANO',
    glyph: '✚',
    accent: '#72ffc4',
    description: 'Reparatur-Naniten flicken die Hülle kontinuierlich, solange der Interceptor lebt.',
  },
  emp: {
    id: 'emp',
    name: 'EMP-IMPULS',
    short: 'EMP',
    glyph: '◎',
    accent: '#9fe8ff',
    description: 'Periodischer elektromagnetischer Impuls: löscht feindliche Projektile im Umkreis und beschädigt nahe Gegner.',
  },
};

export const FLAK_LEVELS = [
  { interval: 1.5, count: 2, damage: 9, radius: 1.8 },
  { interval: 1.38, count: 2, damage: 11, radius: 1.95 },
  { interval: 1.28, count: 3, damage: 13, radius: 2.1 },
  { interval: 1.18, count: 3, damage: 15, radius: 2.25 },
  { interval: 1.08, count: 4, damage: 17, radius: 2.4 },
  { interval: 0.98, count: 4, damage: 20, radius: 2.55 },
];
export const DRONE_DAMAGE = [0, 4.5, 5.5, 7.0];
export const DRONE_INTERVAL = 0.55;
export const EMP_LEVELS = [
  { interval: 9.5, radius: 4.0, damage: 16 },
  { interval: 8.8, radius: 4.3, damage: 22 },
  { interval: 8.0, radius: 4.6, damage: 29 },
  { interval: 7.2, radius: 4.9, damage: 37 },
  { interval: 6.5, radius: 5.2, damage: 46 },
  { interval: 5.8, radius: 5.5, damage: 58 },
];
export const SHIELD_RECHARGE_TIMES = [16, 14, 12];
export const NANO_REGEN_PER_SECOND = [0, 0.5, 0.75, 1.0, 1.3, 1.6, 2.0];

export function secondaryLabel(_id: SecondaryId, level: number): string {
  return level > 0 ? `${roman(level)}` : '–';
}

export function secondaryTrait(id: SecondaryId, level: number): string {
  const lvl = Math.max(1, Math.min(MAX_SECONDARY_LEVELS[id], level));
  switch (id) {
    case 'missile': {
      const m = MISSILE_LEVELS[lvl - 1];
      return `Salve ${m.salvo} · ${m.damage} Schaden · Radius ${m.splash.toFixed(1)} m`;
    }
    case 'flak': {
      const f = FLAK_LEVELS[lvl - 1];
      return `${f.count} Granaten · ${f.damage} Schaden · Radius ${f.radius.toFixed(1)} m`;
    }
    case 'drone':
      return `${lvl} Drohne${lvl > 1 ? 'n' : ''} · ${DRONE_DAMAGE[lvl].toFixed(1)} Schaden pro Bolzen`;
    case 'shield':
      return `${lvl} Schildladung${lvl > 1 ? 'en' : ''} · Nachladen alle ${SHIELD_RECHARGE_TIMES[lvl - 1]} s`;
    case 'nano':
      return `+${NANO_REGEN_PER_SECOND[lvl].toFixed(1)} Hülle pro Sekunde`;
    case 'emp': {
      const e = EMP_LEVELS[lvl - 1];
      return `Alle ${e.interval.toFixed(1)} s · Radius ${e.radius.toFixed(1)} m · ${e.damage} Schaden`;
    }
  }
}

export type UpgradeKind = 'primary' | 'secondary' | 'overdrive' | 'armor' | 'repair' | 'bonus';

export interface UpgradeChoice {
  kind: UpgradeKind;
  primaryId?: WeaponId;
  secondaryId?: SecondaryId;
  level: number;
  title: string;
  category: string;
  description: string;
  stats: string[];
  accent: string;
  glyph: string;
  /** true = neue/zurückgeholte Waffe (füllt freien Slot oder startet bei 3/3 den Waffentausch). */
  acquire?: boolean;
}

export interface BuildSnapshot {
  activeWeapon: WeaponId;
  activeSlot: number;
  primarySlots: (WeaponId | null)[];
  weaponLevels: Record<WeaponId, number>;
  secondarySlots: (SecondaryId | null)[];
  secondaryLevels: Record<SecondaryId, number>;
  shieldCharges: number;
  overdriveLevel: number;
  armorLevel: number;
  hull: number;
  hullMax: number;
}

function primaryCard(id: WeaponId, level: number, slotIndex: number, mode: 'upgrade' | 'other'): UpgradeChoice {
  const meta = WEAPONS[id];
  const s = meta.levels[Math.min(level, MAX_WEAPON_LEVEL) - 1];
  const extras: string[] = [];
  if (s.pierce > 0) extras.push('Durchschlag');
  if (s.splash > 0) extras.push('Splash');
  if (s.chain > 0) extras.push('Kettenblitz');
  return {
    kind: 'primary',
    primaryId: id,
    level,
    title: `${meta.name} ${roman(level)}`,
    category: mode === 'upgrade' ? `PRIMÄRWAFFE ${slotIndex + 1} // UPGRADE` : `PRIMÄRWAFFE ${slotIndex + 1} // AUSBAU`,
    description: meta.description,
    stats: [
      `${s.pattern.length} Bolzen · ${Math.round(s.damage)} Schaden${extras.length > 0 ? ` · ${extras.join(' + ')}` : ''}`,
      `Feuerrate ${(1 / s.interval).toFixed(1)}/s · Tempo ${Math.round(s.speed)}`,
      `${meta.trait(level)} · Stufe ${level}/${MAX_WEAPON_LEVEL}`,
    ],
    accent: meta.accent,
    glyph: meta.glyph,
  };
}

function secondaryCard(id: SecondaryId, level: number): UpgradeChoice {
  const meta = SECONDARIES[id];
  return {
    kind: 'secondary',
    secondaryId: id,
    level,
    title: `${meta.name} ${roman(level)}`,
    category: `SEKUNDÄRWAFFE // ${meta.short}`,
    description: meta.description,
    stats: [secondaryTrait(id, level), `Stufe ${level} von ${MAX_SECONDARY_LEVELS[id]}`, 'Immer aktiv – belegt einen Sekundär-Slot'],
    accent: meta.accent,
    glyph: meta.glyph,
  };
}

function weaponStatLines(
  meta: (typeof WEAPONS)[WeaponId],
  level: number,
): [string, string] {
  const s = meta.levels[Math.min(level, MAX_WEAPON_LEVEL) - 1];
  const extras: string[] = [];
  if (s.pierce > 0) extras.push('Durchschlag');
  if (s.splash > 0) extras.push('Splash');
  if (s.chain > 0) extras.push('Kettenblitz');
  return [
    `${s.pattern.length} Bolzen · ${Math.round(s.damage)} Schaden${extras.length > 0 ? ` · ${extras.join(' + ')}` : ''}`,
    `Feuerrate ${(1 / s.interval).toFixed(1)}/s · Tempo ${Math.round(s.speed)}`,
  ];
}

function primaryAcquireCard(
  id: WeaponId,
  level: number,
  state: 'new' | 'return',
  swap: boolean,
  occupied: number,
): UpgradeChoice {
  const meta = WEAPONS[id];
  const [line1, line2] = weaponStatLines(meta, level);
  return {
    kind: 'primary',
    primaryId: id,
    level,
    acquire: true,
    title: `${meta.name} ${roman(level)}`,
    category: `${state === 'new' ? 'NEUE PRIMÄRWAFFE' : 'WAFFE ZURÜCKHOLEN'} // ${swap ? 'WAFFENTAUSCH' : 'FREIER SLOT'}`,
    description: meta.description,
    stats: [
      line1,
      line2,
      `${state === 'return' ? 'Übernimmt' : 'Startet auf'} Stufe ${level}/${MAX_WEAPON_LEVEL} · ${meta.trait(level)}`,
      swap
        ? 'Ersetzt danach eine deiner 3 Primärwaffen (Auswahl)'
        : `Belegt einen freien Primär-Slot (${occupied + 1}/3)`,
    ],
    accent: meta.accent,
    glyph: meta.glyph,
  };
}

function secondaryAcquireCard(
  id: SecondaryId,
  level: number,
  state: 'new' | 'return',
  swap: boolean,
  occupied: number,
): UpgradeChoice {
  const meta = SECONDARIES[id];
  return {
    kind: 'secondary',
    secondaryId: id,
    level,
    acquire: true,
    title: `${meta.name} ${roman(level)}`,
    category: `${state === 'new' ? 'NEUE SEKUNDÄRWAFFE' : 'SYSTEM ZURÜCKHOLEN'} // ${swap ? 'WAFFENTAUSCH' : 'FREIER SLOT'}`,
    description: meta.description,
    stats: [
      secondaryTrait(id, level),
      `${state === 'return' ? 'Übernimmt' : 'Startet auf'} Stufe ${level} von ${MAX_SECONDARY_LEVELS[id]}`,
      swap
        ? 'Ersetzt danach eines deiner 3 Sekundärsysteme (Auswahl)'
        : `Belegt einen freien Sekundär-Slot (${occupied + 1}/3)`,
      'Immer aktiv – belegt einen Sekundär-Slot',
    ],
    accent: meta.accent,
    glyph: meta.glyph,
  };
}

function overdriveCard(level: number): UpgradeChoice {
  const rate = Math.round((1 - Math.pow(OVERDRIVE_RATE_FACTOR, level)) * 100);
  return {
    kind: 'overdrive',
    level,
    title: `FEUERLEITUNG ${roman(level)}`,
    category: 'SYSTEM // OFFENSIVE',
    description: 'Verbessert Schaden und Feuerrate aller Primärwaffen dauerhaft.',
    stats: [
      `Schaden +${Math.round(level * OVERDRIVE_DAMAGE_STEP * 100)} % · Feuerrate +${rate} %`,
      'Gilt für Primärwaffen, Raketen, Flak, Drohnen und EMP',
      `Stufe ${level} von ${MAX_OVERDRIVE_LEVEL}`,
    ],
    accent: '#ffd36b',
    glyph: '»',
  };
}

function armorCard(level: number, hullMax: number): UpgradeChoice {
  return {
    kind: 'armor',
    level,
    title: `HÜLLENPANZERUNG ${roman(level)}`,
    category: 'DEFENSIVE // PANZERUNG',
    description: 'Erhöht die maximale Hülle und repariert den Interceptor sofort.',
    stats: [`Max. Hülle: ${hullMax} → ${hullMax + 20}`, 'Sofortreparatur +20 Hülle', `Stufe ${level} von ${MAX_ARMOR_LEVEL}`],
    accent: '#72ffc4',
    glyph: '⬢',
  };
}

function repairCard(): UpgradeChoice {
  return {
    kind: 'repair',
    level: 1,
    title: 'NOTREPARATUR',
    category: 'DEFENSIVE // REPARATUR',
    description: 'Repariert die Hülle sofort um 30 Punkte.',
    stats: ['Hülle +30', 'Sofort einsatzbereit'],
    accent: '#72ffc4',
    glyph: '✚',
  };
}

function bonusCard(): UpgradeChoice {
  return {
    kind: 'bonus',
    level: 1,
    title: 'SEKTOR-BONUS',
    category: 'BONUS',
    description: 'Sofortige Gutschrift auf das Punktekonto.',
    stats: ['+500 Punkte', 'Kein Modul verbaut'],
    accent: '#ffe08a',
    glyph: '◆',
  };
}

function shuffle<T>(items: readonly T[], random: () => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

interface WeightedChoice {
  choice: UpgradeChoice;
  weight: number;
}

function pickWeighted(items: WeightedChoice[], random: () => number): UpgradeChoice | null {
  if (items.length === 0) return null;
  const total = items.reduce((sum, item) => sum + item.weight, 0);
  let roll = random() * total;
  for (let i = 0; i < items.length; i++) {
    roll -= items[i].weight;
    if (roll <= 0) return items.splice(i, 1)[0].choice;
  }
  return items.pop()?.choice ?? null;
}

export interface UpgradeBaseline {
  primary?: number;
  secondary?: number;
}

/**
 * Rollt drei Upgrade-Karten für eine Kapsel:
 *  1. Primärwahl: Ausbau einer ausgerüsteten Primärwaffe ODER neue/zurückgeholte Primärwaffe
 *     (füllt einen freien Slot; bei 3/3 wird daraus ein Waffentausch mit Zielauswahl).
 *  2. Sekundärwahl: analog für Sekundärsysteme.
 *  3. Zufällig aus verbleibenden Waffenkarten, Feuerleitung, Panzerung, Reparatur oder Bonus.
 * Die Auswahl zwischen Ausbau und neuer Waffe ist randomgewichtet.
 */
export function rollUpgradeChoices(
  build: BuildSnapshot,
  random: () => number = Math.random,
  baseline: UpgradeBaseline = {},
): UpgradeChoice[] {
  const basePrimary = Math.max(1, Math.min(MAX_WEAPON_LEVEL, Math.round(baseline.primary ?? 1)));
  const baseSecondary = Math.max(1, Math.round(baseline.secondary ?? 1));

  const slots = build.primarySlots;
  const activeSlotRaw = Math.max(0, Math.min(slots.length - 1, build.activeSlot));
  const active = slots[activeSlotRaw] ?? slots.find((id): id is WeaponId => id !== null) ?? build.activeWeapon;
  const activeSlot = slots[activeSlotRaw] === active ? activeSlotRaw : slots.indexOf(active);
  const equippedPrimaries = slots.filter((id): id is WeaponId => id !== null);
  const primaryFull = equippedPrimaries.length >= 3;

  const primaryChoices: WeightedChoice[] = [];
  for (let i = 0; i < slots.length; i++) {
    const id = slots[i];
    if (!id) continue;
    const lvl = Math.max(1, build.weaponLevels[id] ?? 1);
    if (lvl < MAX_WEAPON_LEVEL) {
      primaryChoices.push({
        choice: primaryCard(id, lvl + 1, i, i === activeSlot ? 'upgrade' : 'other'),
        weight: i === activeSlot ? 2 : 1,
      });
    }
  }
  for (const id of WEAPON_IDS) {
    if (equippedPrimaries.includes(id)) continue;
    const stored = build.weaponLevels[id] ?? 0;
    const lvl = stored > 0 ? Math.min(MAX_WEAPON_LEVEL, stored) : basePrimary;
    primaryChoices.push({
      choice: primaryAcquireCard(id, lvl, stored > 0 ? 'return' : 'new', primaryFull, equippedPrimaries.length),
      weight: 1.5,
    });
  }

  const equippedSecondaries = build.secondarySlots.filter((id): id is SecondaryId => id !== null);
  const secondaryFull = equippedSecondaries.length >= 3;
  const secondaryChoices: WeightedChoice[] = [];
  for (let i = 0; i < build.secondarySlots.length; i++) {
    const id = build.secondarySlots[i];
    if (!id) continue;
    const lvl = build.secondaryLevels[id] ?? 0;
    if (lvl > 0 && lvl < MAX_SECONDARY_LEVELS[id]) {
      secondaryChoices.push({ choice: secondaryCard(id, lvl + 1), weight: 1 });
    }
  }
  for (const id of SECONDARY_IDS) {
    if (equippedSecondaries.includes(id)) continue;
    const stored = build.secondaryLevels[id] ?? 0;
    const max = MAX_SECONDARY_LEVELS[id];
    const lvl = stored > 0 ? Math.min(max, stored) : Math.min(max, baseSecondary);
    secondaryChoices.push({
      choice: secondaryAcquireCard(id, lvl, stored > 0 ? 'return' : 'new', secondaryFull, equippedSecondaries.length),
      weight: 1.5,
    });
  }

  const picks: UpgradeChoice[] = [];
  const first = pickWeighted(primaryChoices, random);
  if (first) picks.push(first);
  const second = pickWeighted(secondaryChoices, random);
  if (second) picks.push(second);

  const pool: UpgradeChoice[] = [
    ...primaryChoices.map((item) => item.choice),
    ...secondaryChoices.map((item) => item.choice),
  ];
  if (build.overdriveLevel < MAX_OVERDRIVE_LEVEL) pool.push(overdriveCard(build.overdriveLevel + 1));
  if (build.armorLevel < MAX_ARMOR_LEVEL) pool.push(armorCard(build.armorLevel + 1, build.hullMax));
  if (build.hull < build.hullMax) pool.push(repairCard());

  const shuffled = shuffle(pool, random);
  while (picks.length < 3 && shuffled.length > 0) picks.push(shuffled.shift() as UpgradeChoice);
  while (picks.length < 3) picks.push(bonusCard());
  return picks.slice(0, 3);
}

export function weaponLabel(id: WeaponId, level: number): string {
  return `${WEAPONS[id].short} ${roman(level)}`;
}

export function missileLabel(level: number): string {
  return level > 0 ? `MK ${roman(level)}` : '–';
}

export function overdriveLabel(level: number): string {
  return `+${Math.round(level * OVERDRIVE_DAMAGE_STEP * 100)} %`;
}

export function weaponRateBonusLabel(level: number): string {
  return `+${Math.round((1 - Math.pow(OVERDRIVE_RATE_FACTOR, level)) * 100)} %`;
}
