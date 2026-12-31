export type SfxName =
  | 'pulse' | 'scatter' | 'lance' | 'nova' | 'arc' | 'rail'
  | 'enemyShoot' | 'saucerShoot' | 'bossShoot'
  | 'hit' | 'shieldImpact' | 'shieldBreak' | 'shieldRestore' | 'playerHit' | 'hullCritical'
  | 'asteroidBreak'
  | 'explodeSmall' | 'explodeMedium' | 'explodeLarge' | 'explodeBoss' | 'playerDeath'
  | 'powerup' | 'upgradeOpen' | 'repair' | 'click' | 'alarm' | 'bossPhase' | 'gameOver'
  | 'flak' | 'empPulse'
  | 'cityClank' | 'citySteam' | 'citySpark' | 'cityHorn'
  | 'asteroidCreak' | 'asteroidRumble' | 'asteroidImpact' | 'asteroidWind'
  | 'planetChime' | 'planetCall' | 'planetPulse' | 'planetFlutter';

export type MusicLoopName =
  | 'music_menu'
  | 'music_level_1' | 'music_level_2' | 'music_level_3' | 'music_level_4'
  | 'music_boss_1' | 'music_boss_2';

export type LoopName =
  | MusicLoopName
  | 'amb_city' | 'amb_asteroid' | 'amb_planet'
  | 'engine_idle' | 'engine_thrust' | 'engine_boost' | 'hull_warning';

export interface Manifest {
  version?: number;
  sfx?: Record<string, string[]>;
  loops?: Record<string, string>;
}

export interface PlayOptions {
  gain?: number;
  pitch?: number;
  pan?: number;
  bus?: AudioNode | null;
  throttleKey?: string;
  throttle?: number;
  pitchJitter?: number;
  gainJitter?: number;
  distance?: number;
}

