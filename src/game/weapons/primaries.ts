import type { BulletPerks } from '../ProjectileSystem';
import { WeaponId, WEAPON_IDS, MAX_WEAPON_LEVEL, BoltSpec, WeaponLevelSpec, WeaponMeta, fan, spec, extendLevels } from './types';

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
  if (level >= 7) {
    const k = level - 7;
    return spec({
      interval: 0.66 - k * 0.02,
      damage: 66 + k * 4,
      speed: 154 + level * 1.2,
      scale: 1.75 + Math.min(0.25, level * 0.02),
      pierce: level >= 9 ? 5 : 4,
      life: 1.3,
      pattern: fan(count, 0.72, 0),
    });
  }
  return spec({
    interval: Math.max(0.55, 0.64 * Math.pow(0.99, level - 1)),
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

// --- Level-Perks: jede Waffe bekommt ab MK II echte Verhaltensänderungen ---

export const PERK_TABLES: Record<WeaponId, BulletPerks[]> = {
  pulse: [
    {},
    { crit: 0.08 },
    { crit: 0.1 },
    { crit: 0.12 },
    { crit: 0.16, mark: 1.6 },
    { crit: 0.2, mark: 2.0 },
    { crit: 0.2, mark: 2.0 },
    { crit: 0.22, mark: 2.2 },
    { crit: 0.24, mark: 2.4 },
    { crit: 0.28, mark: 2.8 },
  ],
  scatter: [
    {},
    { closeBonus: 0.3 },
    { closeBonus: 0.3 },
    { closeBonus: 0.4 },
    { closeBonus: 0.4, killRush: 1.5 },
    { closeBonus: 0.45, killRush: 1.5 },
    { closeBonus: 0.5, killRush: 1.5 },
    { closeBonus: 0.55, killRush: 1.8 },
    { closeBonus: 0.6, killRush: 1.8 },
    { closeBonus: 0.6, killRush: 2.2, crit: 0.15 },
  ],
  lance: [
    {},
    { pierceGain: 0.15 },
    { pierceGain: 0.15 },
    { pierceGain: 0.18, mark: 2.0 },
    { pierceGain: 0.2, mark: 2.2 },
    { pierceGain: 0.22, mark: 2.4, crit: 0.12 },
    { pierceGain: 0.24, mark: 2.6, crit: 0.15 },
    { pierceGain: 0.28, mark: 3.0, crit: 0.18 },
    { pierceGain: 0.3, mark: 3.2, crit: 0.2 },
    { pierceGain: 0.35, mark: 3.5, crit: 0.22 },
  ],
  nova: [
    {},
    { slow: 0.8 },
    { slow: 0.8 },
    { slow: 1.0, bulletClear: 0.45 },
    { slow: 1.0, bulletClear: 0.45 },
    { slow: 1.1, bulletClear: 0.5, cluster: 3, fragSplash: 1.0 },
    { slow: 1.2, bulletClear: 0.5, cluster: 4, fragSplash: 1.0 },
    { slow: 1.4, bulletClear: 0.6, cluster: 4, fragSplash: 1.2 },
    { slow: 1.4, bulletClear: 0.6, cluster: 5, fragSplash: 1.2 },
    { slow: 1.6, bulletClear: 0.7, cluster: 5, fragSplash: 1.3 },
  ],
  arc: [
    {},
    { slow: 0.35 },
    { slow: 0.35, chainFalloff: 0.75 },
    { slow: 0.35, chainFalloff: 0.78 },
    { slow: 0.4, chainFalloff: 0.82 },
    { slow: 0.45, chainFalloff: 0.85 },
    { slow: 0.5, chainFalloff: 0.85 },
    { slow: 0.55, chainFalloff: 0.88 },
    { slow: 0.6, chainFalloff: 0.9 },
    { slow: 0.7, mark: 2.0, chainFalloff: 0.92 },
  ],
  rail: [
    { crit: 0.1, critMul: 2.25 },
    { crit: 0.15, critMul: 2.25 },
    { crit: 0.15, bossBonus: 0.25 },
    { crit: 0.18, critMul: 2.5, bossBonus: 0.25, mark: 2.5 },
    { crit: 0.2, bossBonus: 0.3, execute: 0.4, mark: 2.5 },
    { crit: 0.22, bossBonus: 0.35, execute: 0.4, mark: 3.0 },
    { crit: 0.22, bossBonus: 0.35, execute: 0.4, mark: 3.0 },
    { crit: 0.24, bossBonus: 0.35, execute: 0.4, mark: 3.0 },
    { crit: 0.26, bossBonus: 0.4, execute: 0.4, mark: 3.2 },
    { crit: 0.26, critMul: 2.5, bossBonus: 0.4, execute: 0.5, mark: 3.5 },
  ],
};

function perkTags(perks: BulletPerks): string[] {
  const tags: string[] = [];
  if (perks.crit) tags.push(`Krit ${Math.round(perks.crit * 100)}%`);
  if (perks.mark) tags.push('Markierung');
  if (perks.slow) tags.push('Verlangsamung');
  if (perks.closeBonus) tags.push(`Nahkampf +${Math.round(perks.closeBonus * 100)}%`);
  if (perks.killRush) tags.push('Kill-Rush');
  if (perks.pierceGain) tags.push('Durchschlags-Rampe');
  if (perks.bossBonus) tags.push('Panzerbrecher');
  if (perks.execute) tags.push('Execute');
  if (perks.bulletClear) tags.push('Projektil-Druckwelle');
  if (perks.cluster) tags.push('Splitter');
  if (perks.chainFalloff) tags.push('Ketten-Fokus');
  return tags;
}

// Feinschliff der Level-Specs, die nicht allein über Perks abgebildet werden.
for (const id of WEAPON_IDS) {
  const meta = WEAPONS[id];
  for (let i = 0; i < meta.levels.length; i++) {
    meta.levels[i].perks = { ...(PERK_TABLES[id][i] ?? {}) };
  }
}
// Puls: Impuls-Splitter ab VII, feinerer Durchschlag ab IX, stärkerer Splash auf X
WEAPONS.pulse.levels[6].splash = 0.7;
WEAPONS.pulse.levels[7].splash = 0.8;
WEAPONS.pulse.levels[8].splash = 0.8;
WEAPONS.pulse.levels[8].pierce = 1;
WEAPONS.pulse.levels[9].splash = 0.9;
// Streufeuer: Splash ab VI
[0.6, 0.6, 0.7, 0.8, 0.9].forEach((splash, index) => {
  WEAPONS.scatter.levels[5 + index].splash = splash;
});
// Lanze: längere Lebensdauer, Prismen-Durchschlag auf X
[1.1, 1.2, 1.25, 1.3, 1.3, 1.3].forEach((life, index) => {
  WEAPONS.lance.levels[4 + index].life = life;
});
WEAPONS.lance.levels[9].pierce = 5;
// Kettenblitz: fünfter Sprung auf X
WEAPONS.arc.levels[9].chain = 5;

for (const id of WEAPON_IDS) {
  const meta = WEAPONS[id];
  const baseTrait = meta.trait;
  meta.trait = (level: number) => {
    const tags = perkTags(PERK_TABLES[id][Math.max(1, Math.min(MAX_WEAPON_LEVEL, level)) - 1] ?? {});
    const base = baseTrait(level);
    return tags.length > 0 ? `${base} · ${tags.slice(0, 2).join(' + ')}` : base;
  };
}

