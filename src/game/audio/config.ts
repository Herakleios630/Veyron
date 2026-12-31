import type { WeaponId } from '../weapons';
import type { MusicLoopName, SfxName } from './types';

export const AUDIO_BASE = `${import.meta.env.BASE_URL}audio/`;

export const CORE_SFX: SfxName[] = ['click', 'pulse', 'hit', 'enemyShoot', 'shieldImpact', 'explodeSmall', 'explodeMedium', 'powerup'];



/** Musikpegel der gelieferten MP3-Tracks (Menue, 4 Level-Tracks, 2 Boss-Tracks). */
export const MUSIC_BASE: Record<MusicLoopName, number> = {
  music_menu: 0.5,
  music_level_1: 0.36,
  music_level_2: 0.36,
  music_level_3: 0.36,
  music_level_4: 0.36,
  music_boss_1: 0.42,
  music_boss_2: 0.46,
};
export const MUSIC_KEYS = Object.keys(MUSIC_BASE) as MusicLoopName[];

export const AMBIENCE_BASE: Record<'amb_city' | 'amb_asteroid' | 'amb_planet', number> = {
  amb_city: 0.5,
  amb_asteroid: 0.55,
  amb_planet: 0.5,
};

export const ZONE_EVENTS: Record<string, SfxName[]> = {
  city: ['cityClank', 'citySteam', 'citySpark', 'cityHorn'],
  asteroid: ['asteroidCreak', 'asteroidRumble', 'asteroidImpact', 'asteroidWind'],
  planet: ['planetChime', 'planetCall', 'planetPulse', 'planetFlutter'],
};

export const WEAPON_CONFIG: Record<WeaponId, { name: SfxName; gain: number; pitch: number; throttle: number }> = {
  pulse: { name: 'pulse', gain: 0.78, pitch: 0.97, throttle: 0.045 },
  scatter: { name: 'scatter', gain: 0.72, pitch: 0.96, throttle: 0.06 },
  lance: { name: 'lance', gain: 0.7, pitch: 0.97, throttle: 0.055 },
  nova: { name: 'nova', gain: 0.82, pitch: 0.97, throttle: 0.07 },
  arc: { name: 'arc', gain: 0.66, pitch: 1.0, throttle: 0.05 },
  rail: { name: 'rail', gain: 0.9, pitch: 0.97, throttle: 0.09 },
};

