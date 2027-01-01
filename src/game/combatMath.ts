import type { EnemyKind } from './enemies/types';

/**
 * Zentrales Kampf-Mathematik-Modul (RPG-Stil):
 *  - Hyperbolische Schadensreduktion: DR = Ruestung / (Ruestung + K)
 *  - Nichtlineare Ruestungsskalierung mit Welt/Level und Ausruestungs-Vorsprung (Diminishing Returns)
 *  - Ruestungsdurchdringung (Armor Penetration), Effektive Lebenspunkte (EHP)
 * Alle Balancing-Parameter sind hier zentral konfigurierbar.
 */
export const COMBAT_CONFIG = {
  /** K in DR = armor / (armor + K); hoeher = flacherer Verlauf. */
  armorK: 100,
  /** Ruestung waechst pro Welt. */
  worldArmorScale: 0.06,
  /** Ruestung waechst pro Level innerhalb der Welt. */
  levelArmorScale: 0.025,
  /** Zusaetzliche Ruestung pro Ueberhang-Stufe (gedeckelt, damit Aufruesten Gegner nicht zaeher macht). */
  overTierArmorScale: 0.05,
  /** Maximaler Ruestungsbonus durch Ausruestungs-Ueberhang (1.20x statt unbegrenzt). */
  overTierArmorCap: 0.2,
  /** Erwartete Sekundaerstufe relativ zum Welten-Baseline (Baseline*0.75). */
  baselineSecondaryFactor: 0.75,
  /** Maximaler Ueberhang an Waffenstufen, der in Ruestung einfliesst. */
  maxOverTier: 9,
  /** HP-Wachstum pro Level innerhalb einer Welt (Muster statt Kugelschwamm). */
  hpPerLevel: 0.035,
  /** Ruestungsdurchdringung pro Overdrive-Stufe. */
  overdriveArmorPen: 0.06,
  /** Maximale Ruestungsdurchdringung aus Overdrive. */
  maxOverdriveArmorPen: 0.3,
  /** Ruestungsdurchdringung bei einem Schwachstellen-Treffer (ignoriert Ruestung). */
  weakPointArmorPen: 1,
} as const;

const BASE_ARMOR: Record<EnemyKind, number> = {
  wasp: 16,
  lancer: 22,
  saucer: 22,
  asteroid: 18,
  manta: 28,
  turret: 24,
  tank: 36,
  mortar: 30,
  strafer: 20,
  support: 18,
  boss: 46,
};

/**
 * Laufzeit-Tuning fuer Balancing-Simulationen (Variante 1/2):
 * Die Werte defaulten auf das normale Spiel und koennen ueber die Debug-API
 * (debugSetBalanceTuning) fuer Parameter-Sweeps ueberschrieben werden.
 */
export interface BalanceTuning {
  worldHpScale: number;
  worldFireScale: number;
  worldSpeedScale: number;
  bossHpScaleMini: number;
  bossHpScaleWorld: number;
  eliteHpScale: number;
  supportLinkFactor: number;
  armorK: number;
  worldArmorScale: number;
  levelArmorScale: number;
  overTierArmorScale: number;
  overTierArmorCap: number;
  hpPerLevel: number;
}

export const DEFAULT_BALANCE_TUNING: BalanceTuning = {
  worldHpScale: 1,
  worldFireScale: 1,
  worldSpeedScale: 1,
  bossHpScaleMini: 1,
  bossHpScaleWorld: 1,
  eliteHpScale: 1.35,
  supportLinkFactor: 0.65,
  armorK: COMBAT_CONFIG.armorK,
  worldArmorScale: COMBAT_CONFIG.worldArmorScale,
  levelArmorScale: COMBAT_CONFIG.levelArmorScale,
  overTierArmorScale: COMBAT_CONFIG.overTierArmorScale,
  overTierArmorCap: COMBAT_CONFIG.overTierArmorCap,
  hpPerLevel: COMBAT_CONFIG.hpPerLevel,
};

export const BALANCE_TUNING: BalanceTuning = { ...DEFAULT_BALANCE_TUNING };

export function resetBalanceTuning(): BalanceTuning {
  Object.assign(BALANCE_TUNING, DEFAULT_BALANCE_TUNING);
  return { ...BALANCE_TUNING };
}

export function setBalanceTuning(partial: Partial<BalanceTuning>): BalanceTuning {
  for (const key of Object.keys(DEFAULT_BALANCE_TUNING) as (keyof BalanceTuning)[]) {
    const value = partial[key];
    if (typeof value === 'number' && Number.isFinite(value)) BALANCE_TUNING[key] = value;
  }
  return { ...BALANCE_TUNING };
}

export function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

/** Schadensreduktion (0..1) fuer Ruestung nach Penetration: effArmor / (effArmor + K). */
export function damageMitigation(armor: number, armorPenetration = 0, armorK = BALANCE_TUNING.armorK): number {
  const effectiveArmor = Math.max(0, armor) * (1 - clamp01(armorPenetration));
  if (effectiveArmor <= 0) return 0;
  return effectiveArmor / (effectiveArmor + armorK);
}

export function mitigatedDamage(damage: number, armor: number, armorPenetration = 0): number {
  return Math.max(0, damage) * (1 - damageMitigation(armor, armorPenetration));
}

/** Effektive Lebenspunkte unter Beruecksichtigung der Ruestung (EHP). */
export function effectiveHealth(hp: number, armor: number, armorPenetration = 0, armorK = BALANCE_TUNING.armorK): number {
  const mitigation = damageMitigation(armor, armorPenetration, armorK);
  return hp / Math.max(0.05, 1 - mitigation);
}

export function baseArmorFor(kind: EnemyKind): number {
  return BASE_ARMOR[kind] ?? 16;
}

/** Durchschnittliches Ausruestungsniveau (Primaer + Sekundaer) der aktiven Slots. */
export function computePlayerPowerLevel(primaryLevels: readonly number[], secondaryLevels: readonly number[]): number {
  const avgPrimary = primaryLevels.length > 0 ? primaryLevels.reduce((a, b) => a + b, 0) / primaryLevels.length : 1;
  const avgSecondary = secondaryLevels.length > 0 ? secondaryLevels.reduce((a, b) => a + b, 0) / secondaryLevels.length : 1;
  return (avgPrimary + avgSecondary) / 2;
}

/** Wie weit die Ausruestung ueber dem Welten-Baseline liegt (0 = kein Vorsprung). */
export function overTierFor(worldIndex: number, powerLevel: number): number {
  const expected = 1 + worldIndex * ((1 + COMBAT_CONFIG.baselineSecondaryFactor) / 2);
  return Math.max(0, Math.min(COMBAT_CONFIG.maxOverTier, powerLevel - expected));
}

/** Multiplikator fuer alle Gegner-Ruestungswerte der aktuellen Welt/Stufe. */
export function computeArmorScale(worldIndex: number, levelIndex: number, powerLevel: number): number {
  const overTier = overTierFor(worldIndex, powerLevel);
  const overBonus = Math.min(BALANCE_TUNING.overTierArmorCap, overTier * BALANCE_TUNING.overTierArmorScale);
  return (
    1 +
    worldIndex * BALANCE_TUNING.worldArmorScale +
    (levelIndex - 1) * BALANCE_TUNING.levelArmorScale +
    overBonus
  );
}

export function computeEnemyArmor(kind: EnemyKind, armorScale: number, override?: number): number {
  return override !== undefined ? Math.max(0, override) : baseArmorFor(kind) * Math.max(0.2, armorScale);
}

export function computeOverdriveArmorPen(overdriveLevel: number): number {
  return Math.min(COMBAT_CONFIG.maxOverdriveArmorPen, Math.max(0, overdriveLevel) * COMBAT_CONFIG.overdriveArmorPen);
}
