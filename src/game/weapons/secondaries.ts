import type { Rgb } from '../constants';
import { roman } from './types';

export interface MissileLevelSpec {
  interval: number;
  salvo: number;
  damage: number;
  splash: number;
  speed: number;
  turnRate: number;
  multiTarget?: boolean;
  mark?: number;
}

export const MISSILE_LEVELS: MissileLevelSpec[] = [
  { interval: 1.95, salvo: 1, damage: 26, splash: 2.0, speed: 44, turnRate: 5.5 },
  { interval: 1.85, salvo: 2, damage: 24, splash: 2.0, speed: 46, turnRate: 6.0 },
  { interval: 1.65, salvo: 2, damage: 25, splash: 2.2, speed: 48, turnRate: 6.4, multiTarget: true },
  { interval: 1.5, salvo: 2, damage: 27, splash: 2.5, speed: 50, turnRate: 6.8, multiTarget: true, mark: 2.5 },
  { interval: 1.3, salvo: 3, damage: 28, splash: 2.7, speed: 52, turnRate: 7.2, multiTarget: true, mark: 2.5 },
  { interval: 1.15, salvo: 4, damage: 29, splash: 3.0, speed: 54, turnRate: 7.8, multiTarget: true, mark: 3.0 },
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

export interface FlakLevelSpec {
  interval: number;
  count: number;
  damage: number;
  radius: number;
  clearRadius: number;
  mark: number;
  ciwsInterval: number;
  ciwsRadius: number;
  envelope: number;
  threatTime: number;
  fuse: boolean;
  ciwsShots: number;
  /** Dauer eines Vulcan-/CIWS-Dauerfeuerbursts in Sekunden (2–5 s). */
  burstDuration: number;
  /** Pause zwischen zwei Bursts in Sekunden. */
  burstCooldown: number;
  /** Schaden pro 10-Hz-Spiel-Tick im Strom (auf das Hauptziel, 50 % Splash). */
  tickDamage: number;
  /** Radius des Abfangkorridors entlang der Leuchtspurlinie. */
  streamRadius: number;
}

/** Flak: MK I–VI wird vom Anti-Schiff-Geschütz zum CIWS-Abwehrschirm gegen Projektile. */
export const FLAK_LEVELS: FlakLevelSpec[] = [
  { interval: 1.5, count: 2, damage: 9, radius: 1.8, clearRadius: 1.25, mark: 0, ciwsInterval: 0, ciwsRadius: 0, envelope: 11.0, threatTime: 0.75, fuse: false, ciwsShots: 0, burstDuration: 2.0, burstCooldown: 2.4, tickDamage: 4.2, streamRadius: 0.55 },
  { interval: 1.38, count: 2, damage: 11, radius: 1.95, clearRadius: 1.65, mark: 0, ciwsInterval: 0.7, ciwsRadius: 1.35, envelope: 12.5, threatTime: 0.85, fuse: true, ciwsShots: 1, burstDuration: 2.5, burstCooldown: 2.3, tickDamage: 5.2, streamRadius: 0.62 },
  { interval: 1.28, count: 3, damage: 13, radius: 2.1, clearRadius: 1.95, mark: 0, ciwsInterval: 0.55, ciwsRadius: 1.55, envelope: 14.0, threatTime: 0.95, fuse: true, ciwsShots: 1, burstDuration: 3.0, burstCooldown: 2.2, tickDamage: 6.4, streamRadius: 0.7 },
  { interval: 1.18, count: 3, damage: 15, radius: 2.25, clearRadius: 2.2, mark: 2.0, ciwsInterval: 0.48, ciwsRadius: 1.75, envelope: 15.5, threatTime: 1.05, fuse: true, ciwsShots: 1, burstDuration: 3.5, burstCooldown: 2.1, tickDamage: 7.8, streamRadius: 0.78 },
  { interval: 1.08, count: 4, damage: 17, radius: 2.4, clearRadius: 2.5, mark: 2.5, ciwsInterval: 0.4, ciwsRadius: 2.0, envelope: 17.0, threatTime: 1.15, fuse: true, ciwsShots: 1, burstDuration: 4.2, burstCooldown: 2.0, tickDamage: 9.4, streamRadius: 0.86 },
  { interval: 0.98, count: 4, damage: 20, radius: 2.55, clearRadius: 2.9, mark: 3.0, ciwsInterval: 0.3, ciwsRadius: 2.3, envelope: 18.5, threatTime: 1.25, fuse: true, ciwsShots: 2, burstDuration: 5.0, burstCooldown: 1.9, tickDamage: 11.2, streamRadius: 0.94 },
];

export interface DroneLevelSpec {
  damage: number;
  interval: number;
  bolts: number;
  chain: number;
  chainRange: number;
  chainFalloff: number;
}

export const DRONE_LEVELS: DroneLevelSpec[] = [
  { damage: 4.5, interval: 0.55, bolts: 1, chain: 0, chainRange: 0, chainFalloff: 0.6 },
  { damage: 3.4, interval: 0.55, bolts: 2, chain: 0, chainRange: 0, chainFalloff: 0.6 },
  { damage: 3.5, interval: 0.5, bolts: 2, chain: 1, chainRange: 4.5, chainFalloff: 0.6 },
];
export const DRONE_DAMAGE = [0, ...DRONE_LEVELS.map((d) => d.damage)];
export const DRONE_INTERVAL = DRONE_LEVELS[0].interval;

export interface EmpLevelSpec {
  interval: number;
  radius: number;
  damage: number;
  pulses: number;
  secondMul: number;
  mark: number;
  slow: number;
  slowFrac: number;
  shieldRestore: number;
}

export const EMP_LEVELS: EmpLevelSpec[] = [
  { interval: 9.5, radius: 4.0, damage: 16, pulses: 1, secondMul: 0, mark: 0, slow: 0, slowFrac: 0.55, shieldRestore: 0 },
  { interval: 8.8, radius: 4.2, damage: 20, pulses: 1, secondMul: 0, mark: 2.5, slow: 0, slowFrac: 0.55, shieldRestore: 0 },
  { interval: 8.2, radius: 4.4, damage: 23, pulses: 2, secondMul: 0.6, mark: 2.5, slow: 0, slowFrac: 0.55, shieldRestore: 0 },
  { interval: 7.4, radius: 4.7, damage: 30, pulses: 2, secondMul: 0.6, mark: 3.0, slow: 0.8, slowFrac: 0.65, shieldRestore: 0 },
  { interval: 6.6, radius: 5.0, damage: 40, pulses: 2, secondMul: 0.6, mark: 3.0, slow: 0.9, slowFrac: 0.65, shieldRestore: 1 },
  { interval: 5.8, radius: 5.6, damage: 54, pulses: 2, secondMul: 0.7, mark: 3.5, slow: 1.0, slowFrac: 0.65, shieldRestore: 1 },
];

export const SHIELD_RECHARGE_TIMES = [16, 14, 12];
export const SHIELD_INVULN_TIMES = [0, 0.7, 0.9, 1.1];
export const SHIELD_PULSE_RADIUS = [0, 0, 2.2, 3.0];
export const NANO_REGEN_PER_SECOND = [0, 0.5, 0.75, 1.0, 1.3, 1.6, 2.0];

export function secondaryLabel(_id: SecondaryId, level: number): string {
  return level > 0 ? `${roman(level)}` : '–';
}

export function secondaryTrait(id: SecondaryId, level: number): string {
  const lvl = Math.max(1, Math.min(MAX_SECONDARY_LEVELS[id], level));
  switch (id) {
    case 'missile': {
      const m = MISSILE_LEVELS[lvl - 1];
      return `Salve ${m.salvo} · ${m.damage} Schaden · Radius ${m.splash.toFixed(1)} m${m.multiTarget ? ' · Multi-Ziel' : ''}${m.mark ? ` · Mark ${m.mark.toFixed(1)} s` : ''}`;
    }
    case 'flak': {
      const f = FLAK_LEVELS[lvl - 1];
      return `CIWS-Burst ${f.burstDuration.toFixed(1)} s · ${Math.round(f.tickDamage * 10)} DPS · Korridor ${f.streamRadius.toFixed(2)} m · Radius ${f.radius.toFixed(1)} m · Abfang ${f.clearRadius.toFixed(1)} m${f.mark > 0 ? ' · Mark' : ''} · Pause ${f.burstCooldown.toFixed(1)} s`;
    }
    case 'drone': {
      const d = DRONE_LEVELS[lvl - 1];
      return `${lvl} Drohne${lvl > 1 ? 'n' : ''} · ${d.bolts} Bolzen · ${d.damage.toFixed(1)} Schaden${d.chain > 0 ? ' · Kettenblitz' : ''}`;
    }
    case 'shield':
      return `${lvl} Schildladung${lvl > 1 ? 'en' : ''} · Nachladen alle ${SHIELD_RECHARGE_TIMES[lvl - 1]} s${lvl >= 2 ? ` · Konterimpuls ${SHIELD_PULSE_RADIUS[lvl]} m` : ''}`;
    case 'nano':
      return `+${NANO_REGEN_PER_SECOND[lvl].toFixed(1)} Hülle/s${lvl >= 2 ? ' · Notfallprotokoll' : ''}${lvl >= 4 ? ' · Adrenalin' : ''}${lvl >= 6 ? ' · Phönix' : ''}`;
    case 'emp': {
      const e = EMP_LEVELS[lvl - 1];
      return `Alle ${e.interval.toFixed(1)} s · Radius ${e.radius.toFixed(1)} m · ${e.damage} Schaden${e.pulses > 1 ? ' · Doppelimpuls' : ''}${e.mark ? ' · Mark' : ''}${e.slow ? ' · Slow' : ''}${e.shieldRestore ? ' · Schild +1' : ''}`;
    }
  }
}

