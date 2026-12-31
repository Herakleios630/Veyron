import type { Rgb } from './constants';

export type WeaponId = 'pulse' | 'scatter' | 'lance' | 'nova' | 'arc' | 'rail';

export const WEAPON_IDS: readonly WeaponId[] = ['pulse', 'scatter', 'lance', 'nova', 'arc', 'rail'];
export const WEAPON_ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'] as const;
export const MAX_WEAPON_LEVEL = WEAPON_ROMAN.length;
export const MAX_MISSILE_LEVEL = 8;
export const MAX_OVERDRIVE_LEVEL = 8;
export const MAX_ARMOR_LEVEL = 4;
export const MAX_WING_LEVEL = 3;
export const MAX_SHIELD_LEVEL = 3;
export const OVERDRIVE_DAMAGE_STEP = 0.08;
export const OVERDRIVE_RATE_FACTOR = 0.95;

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
  return Math.min(9, 4 + Math.floor((level - 3) / 2));
}

function pulseExtend(level: number): WeaponLevelSpec {
  const k = level - 4;
  return spec({
    interval: Math.max(0.08, 0.125 * Math.pow(0.97, k)),
    damage: 12.5 * Math.pow(1.065, k),
    speed: 82 + k * 1.6,
    scale: 0.98 + Math.min(0.16, k * 0.02),
    pierce: level >= 10 ? 1 : 0,
    splash: level >= 8 ? 0.7 : 0,
    pattern: fan(pulseBoltCount(level), 0.42, 0.14 + k * 0.012),
  });
}

// --- Streufeuer --------------------------------------------------------------

function scatterBoltCount(level: number): number {
  return level <= 4 ? [3, 5, 7, 9][level - 1] : 9 + (level - 4);
}

function scatterExtend(level: number): WeaponLevelSpec {
  const k = level - 4;
  return spec({
    interval: Math.max(0.12, 0.205 * Math.pow(0.97, k)),
    damage: 10.5 * Math.pow(1.06, k),
    speed: 74 + k,
    scale: 0.86,
    life: Math.min(1.12, 0.96 + k * 0.015),
    pierce: level >= 9 ? 1 : 0,
    pattern: fan(scatterBoltCount(level), 0.26, 0.6 + k * 0.025),
  });
}

// --- Laser-Lanze -------------------------------------------------------------

function lanceBoltCount(level: number): number {
  if (level <= 2) return 1;
  if (level <= 5) return 2;
  if (level <= 9) return 3;
  return 4;
}

function lancePierce(level: number): number {
  if (level === 1) return 1;
  if (level === 2) return 2;
  if (level === 3) return 2;
  if (level === 4) return 3;
  return Math.min(9, 3 + Math.floor((level - 3) / 2));
}

function lancePattern(level: number): BoltSpec[] {
  const count = lanceBoltCount(level);
  const spacing = count === 2 ? 0.68 : count === 3 ? 0.48 : 0.4;
  return fan(count, spacing, 0);
}

function lanceExtend(level: number): WeaponLevelSpec {
  const k = level - 4;
  return spec({
    interval: Math.max(0.13, 0.28 * Math.pow(0.97, k)),
    damage: 39 * Math.pow(1.07, k),
    speed: 114 + k * 2,
    scale: 1.35 + Math.min(0.24, k * 0.025),
    pierce: lancePierce(level),
    pattern: lancePattern(level),
  });
}

// --- Nova-Werfer -------------------------------------------------------------

function novaBoltCount(level: number): number {
  return level <= 4 ? [1, 1, 2, 3][level - 1] : Math.min(7, 3 + Math.ceil((level - 4) / 2));
}

function novaSplash(level: number): number {
  if (level <= 4) return [1.9, 2.2, 2.2, 2.4][level - 1];
  return Math.min(3.2, 2.4 + (level - 4) * 0.1);
}

function novaExtend(level: number): WeaponLevelSpec {
  const k = level - 4;
  return spec({
    interval: Math.max(0.17, 0.37 * Math.pow(0.975, k)),
    damage: 42 * Math.pow(1.065, k),
    speed: 64 + k * 1.2,
    scale: 1.6 + Math.min(0.25, k * 0.03),
    splash: novaSplash(level),
    pattern: fan(novaBoltCount(level), 0.46, 0.04 + k * 0.012),
  });
}

// --- Kettenblitz -------------------------------------------------------------

function arcBoltCount(level: number): number {
  return Math.min(6, 1 + Math.floor((level - 1) / 2));
}

function arcJumps(level: number): number {
  return 1 + Math.floor((level - 1) / 2);
}

function arcSpec(level: number): WeaponLevelSpec {
  return spec({
    interval: Math.max(0.11, 0.24 * Math.pow(0.975, level - 1)),
    damage: 8.5 * Math.pow(1.06, level - 1),
    speed: 90 + level,
    scale: 0.9 + Math.min(0.15, level * 0.012),
    life: 1.25,
    chain: arcJumps(level),
    chainRange: 4.7 + level * 0.12,
    pattern: fan(arcBoltCount(level), 0.5, 0.12 + level * 0.01),
  });
}

// --- Massentreiber -----------------------------------------------------------

function railBoltCount(level: number): number {
  if (level <= 4) return 1;
  if (level <= 8) return 2;
  return 3;
}

function railPierce(level: number): number {
  return Math.min(9, 2 + Math.floor((level - 1) / 2));
}

function railSpec(level: number): WeaponLevelSpec {
  const count = railBoltCount(level);
  return spec({
    interval: Math.max(0.3, 0.64 * Math.pow(0.97, level - 1)),
    damage: 82 * Math.pow(1.075, level - 1),
    speed: 154 + level * 2,
    scale: 1.75 + Math.min(0.35, level * 0.03),
    pierce: railPierce(level),
    life: 1.3,
    pattern: fan(count, count === 2 ? 0.72 : 0.52, 0),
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
          interval: 0.15,
          damage: 13,
          speed: 80,
          scale: 1.05,
          pattern: [
            { x: -0.42, vx: 0 },
            { x: 0.42, vx: 0 },
          ],
        }),
        spec({
          interval: 0.14,
          damage: 12,
          speed: 80,
          scale: 1.0,
          pattern: [
            { x: 0, vx: 0 },
            { x: -0.5, vx: -0.1 },
            { x: 0.5, vx: 0.1 },
          ],
        }),
        spec({
          interval: 0.125,
          damage: 12,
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
        spec({ interval: 0.24, damage: 9, speed: 70, scale: 0.9, life: 0.95, pattern: fan(5, 0.34, 0.36) }),
        spec({ interval: 0.225, damage: 10, speed: 72, scale: 0.88, life: 0.95, pattern: fan(7, 0.32, 0.48) }),
        spec({ interval: 0.205, damage: 10, speed: 74, scale: 0.86, life: 0.96, pattern: fan(9, 0.3, 0.6) }),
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
        spec({ interval: 0.3, damage: 35, speed: 112, scale: 1.4, pierce: 2, life: 1.05, pattern: [{ x: 0, vx: 0 }] }),
        spec({
          interval: 0.31,
          damage: 31,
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
          interval: 0.28,
          damage: 39,
          speed: 114,
          scale: 1.35,
          pierce: 3,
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
        spec({ interval: 0.38, damage: 44, speed: 62, scale: 1.65, splash: 2.2, pattern: [{ x: 0, vx: 0 }] }),
        spec({
          interval: 0.4,
          damage: 40,
          speed: 62,
          scale: 1.55,
          splash: 2.2,
          pattern: [
            { x: -0.4, vx: 0 },
            { x: 0.4, vx: 0 },
          ],
        }),
        spec({
          interval: 0.37,
          damage: 42,
          speed: 64,
          scale: 1.6,
          splash: 2.4,
          pattern: [
            { x: -0.55, vx: 0 },
            { x: 0, vx: 0 },
            { x: 0.55, vx: 0 },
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
  { interval: 1.7, salvo: 1, damage: 32, splash: 2.2, speed: 42, turnRate: 5.2 },
  { interval: 1.35, salvo: 1, damage: 40, splash: 2.5, speed: 44, turnRate: 5.6 },
  { interval: 1.35, salvo: 2, damage: 42, splash: 2.8, speed: 46, turnRate: 6.0 },
  { interval: 1.05, salvo: 2, damage: 50, splash: 3.1, speed: 50, turnRate: 6.6 },
  { interval: 0.95, salvo: 3, damage: 56, splash: 3.3, speed: 52, turnRate: 7.0 },
  { interval: 0.9, salvo: 3, damage: 64, splash: 3.5, speed: 54, turnRate: 7.4 },
  { interval: 0.8, salvo: 4, damage: 70, splash: 3.8, speed: 56, turnRate: 7.8 },
  { interval: 0.7, salvo: 4, damage: 82, splash: 4.1, speed: 60, turnRate: 8.4 },
];

export const MISSILE_COLOR: Rgb = [2.6, 1.35, 0.5];
export const MISSILE_ACCENT = '#ffb84d';

export type UpgradeKind = 'weapon' | 'missile' | 'wing' | 'shield' | 'overdrive' | 'armor' | 'repair' | 'bonus';

export interface UpgradeChoice {
  kind: UpgradeKind;
  weapon?: WeaponId;
  level: number;
  title: string;
  category: string;
  description: string;
  stats: string[];
  accent: string;
  glyph: string;
}

export interface BuildSnapshot {
  activeWeapon: WeaponId;
  weaponLevels: Record<WeaponId, number>;
  missileLevel: number;
  wingLevel: number;
  shieldLevel: number;
  shieldCharges: number;
  overdriveLevel: number;
  armorLevel: number;
  hull: number;
  hullMax: number;
}

function weaponCard(id: WeaponId, level: number, mode: 'upgrade' | 'switch'): UpgradeChoice {
  const meta = WEAPONS[id];
  const s = meta.levels[level - 1];
  const extras: string[] = [];
  if (s.pierce > 0) extras.push('Durchschlag');
  if (s.splash > 0) extras.push('Splash');
  if (s.chain > 0) extras.push('Kettenblitz');
  return {
    kind: 'weapon',
    weapon: id,
    level,
    title: `${meta.name} ${roman(level)}`,
    category: mode === 'upgrade' ? 'PRIMÄRWAFFE // UPGRADE' : 'PRIMÄRWAFFE // WECHSEL',
    description: meta.description,
    stats: [
      `${s.pattern.length} Bolzen · ${Math.round(s.damage)} Schaden${extras.length > 0 ? ` · ${extras.join(' + ')}` : ''}`,
      `Feuerrate ${(1 / s.interval).toFixed(1)}/s · Tempo ${Math.round(s.speed)}`,
      meta.trait(level),
    ],
    accent: meta.accent,
    glyph: meta.glyph,
  };
}

function missileCard(level: number): UpgradeChoice {
  const s = MISSILE_LEVELS[level - 1];
  return {
    kind: 'missile',
    level,
    title: `ZIELRAKETEN ${roman(level)}`,
    category: 'SEKUNDÄRWAFFE',
    description: 'Automatische, zielsuchende Raketen mit Flächenschaden. Feuern unabhängig von der Primärwaffe.',
    stats: [
      `Salve: ${s.salvo} Rakete${s.salvo > 1 ? 'n' : ''} · ${s.damage} Schaden`,
      `Flächenschaden ${Math.round(s.damage * 0.5)} · Radius ${s.splash.toFixed(1)} m`,
      `Nachladen alle ${s.interval.toFixed(2)} s · Stufe ${level}/${MAX_MISSILE_LEVEL}`,
    ],
    accent: MISSILE_ACCENT,
    glyph: '➤',
  };
}

function wingCard(level: number): UpgradeChoice {
  return {
    kind: 'wing',
    level,
    title: `BEGLEITDROHNEN ${roman(level)}`,
    category: 'SEKUNDÄRWAFFE // DROHNEN',
    description: 'Autonome Drohnen kreisen um den Interzeptor und beschießen Ziele mit Cyan-Bolzen.',
    stats: [
      `+1 Drohne · insgesamt ${level} im Orbit`,
      'Feuert autonom im 0,42-s-Takt',
      `Stufe ${level} von ${MAX_WING_LEVEL}`,
    ],
    accent: '#6ff4ff',
    glyph: '◈',
  };
}

function shieldCard(level: number, charges: number): UpgradeChoice {
  return {
    kind: 'shield',
    level,
    title: `PHASENSCHILD ${roman(level)}`,
    category: 'DEFENSIVE // SCHILD',
    description: 'Ein energetischer Schild absorbiert den nächsten Treffer und lädt sich danach wieder auf.',
    stats: [
      `Schildladungen: ${charges} → ${level} (max. ${level})`,
      'Absorbiert einen Treffer vollständig',
      `Lädt alle 9 s eine Ladung nach · Stufe ${level}/${MAX_SHIELD_LEVEL}`,
    ],
    accent: '#70d8ff',
    glyph: '◉',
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
      'Gilt für alle Primärwaffen und Drohnen',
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
    description: 'Erhöht die maximale Hülle und repariert den Interzeptor sofort.',
    stats: [`Max. Hülle: ${hullMax} → ${hullMax + 25}`, 'Sofortreparatur +25 Hülle', `Stufe ${level} von ${MAX_ARMOR_LEVEL}`],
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
    description: 'Repariert die Hülle sofort um 50 Punkte.',
    stats: ['Hülle +50', 'Sofort einsatzbereit'],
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
    stats: ['+750 Punkte', 'Kein Modul verbaut'],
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

/**
 * Rollt drei Upgrade-Karten für die Auswahl:
 *  - bevorzugt ein Primärwaffen-Upgrade (oder einen Waffenwechsel),
 *  - garantiert ein Nicht-Waffen-Modul (Raketen, Drohnen, Schild, Feuerleitung, Panzerung, Reparatur),
 *  - füllt die dritte Karte zufällig aus dem Restpool auf.
 */
export function rollUpgradeChoices(build: BuildSnapshot, random: () => number = Math.random): UpgradeChoice[] {
  const active = build.activeWeapon;
  const activeLevel = build.weaponLevels[active];

  const weaponCards: UpgradeChoice[] = [];
  if (activeLevel < MAX_WEAPON_LEVEL) {
    weaponCards.push(weaponCard(active, activeLevel + 1, 'upgrade'));
  }
  const switchable = shuffle(
    WEAPON_IDS.filter((id) => id !== active && build.weaponLevels[id] < MAX_WEAPON_LEVEL),
    random,
  );
  for (const id of switchable) weaponCards.push(weaponCard(id, build.weaponLevels[id] + 1, 'switch'));

  const nonWeapon: UpgradeChoice[] = [];
  if (build.missileLevel < MAX_MISSILE_LEVEL) nonWeapon.push(missileCard(build.missileLevel + 1));
  if (build.wingLevel < MAX_WING_LEVEL) nonWeapon.push(wingCard(build.wingLevel + 1));
  if (build.shieldLevel < MAX_SHIELD_LEVEL) nonWeapon.push(shieldCard(build.shieldLevel + 1, build.shieldCharges));
  if (build.overdriveLevel < MAX_OVERDRIVE_LEVEL) nonWeapon.push(overdriveCard(build.overdriveLevel + 1));
  if (build.armorLevel < MAX_ARMOR_LEVEL) nonWeapon.push(armorCard(build.armorLevel + 1, build.hullMax));
  if (build.hull < build.hullMax) nonWeapon.push(repairCard());

  const picks: UpgradeChoice[] = [];
  if (weaponCards.length > 0) picks.push(weaponCards[0]);
  if (nonWeapon.length > 0) picks.push(nonWeapon[0]);

  const pool = shuffle([...weaponCards.slice(1), ...nonWeapon.slice(1)], random);
  while (picks.length < 3 && pool.length > 0) picks.push(pool.shift() as UpgradeChoice);

  if (picks.length < 3) {
    const maxedOthers = shuffle(
      WEAPON_IDS.filter((id) => id !== active && build.weaponLevels[id] >= MAX_WEAPON_LEVEL),
      random,
    );
    for (const id of maxedOthers) {
      if (picks.length >= 3) break;
      picks.push(weaponCard(id, MAX_WEAPON_LEVEL, 'switch'));
    }
  }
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
