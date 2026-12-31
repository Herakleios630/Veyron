import { BOSS_EVERY, WORLD } from './constants';
import type { EnemySystem, SpawnOptions } from './EnemySystem';
import type { PickupKind } from './PickupSystem';
import { zoneForCycle, type ZoneDef } from './zones';

export type AnnounceVariant = 'normal' | 'danger' | 'gold';

export interface WaveEvents {
  onWaveStart: (wave: number, zone: ZoneDef) => void;
  onAnnounce: (kicker: string, title: string, subtitle: string, variant: AnnounceVariant) => void;
  onBossSpawn?: () => void;
}

interface ScheduledSpawn {
  at: number;
  run: () => void;
}

function pad(value: number, length: number): string {
  return Math.max(0, value).toString().padStart(length, '0');
}

/**
 * Wellen-Direktor: baut für jede Welle einen zeitgestempelten Spawn-Plan
 * (V-Formationen, Lancer-Paare, Manta-Schwadronen) und alle vier Wellen einen
 * Bosskampf. Jeder Zyklus spielt in einer anderen Zone (Xenon-Stadt,
 * Asteroidengürtel, Alienwelt XEN-7) mit eigenen Gegnern und Gefahren.
 * Schwierigkeit skaliert über den Zyklus (HP, Tempo, Score).
 */
export class WaveDirector {
  wave = 1;
  state: 'idle' | 'spawning' | 'clearing' | 'boss' = 'idle';

  private queue: ScheduledSpawn[] = [];
  private waveTime = 0;
  private clearDelay = 0;

  constructor(
    private readonly enemies: EnemySystem,
    private readonly events: WaveEvents,
  ) {}

  begin(): void {
    this.wave = 1;
    this.startWave(1);
  }

  /** Direkt zu einer Welle springen (Debug/Smoke-Test). */
  jumpTo(wave: number): void {
    this.startWave(Math.max(1, Math.floor(wave)));
  }

  update(dt: number): void {
    if (this.state === 'idle') return;
    this.waveTime += dt;

    while (this.queue.length > 0 && this.queue[0].at <= this.waveTime) {
      const next = this.queue.shift();
      next?.run();
    }

    if (this.state === 'spawning' && this.queue.length === 0 && this.enemies.aliveCount === 0) {
      this.state = 'clearing';
      this.clearDelay = 1.45;
    }

    if (this.state === 'clearing') {
      this.clearDelay -= dt;
      if (this.clearDelay <= 0) this.startWave(this.wave + 1);
    }
  }

  /** Wird von Game aufgerufen, sobald der Boss endgültig explodiert ist. */
  notifyBossDefeated(): void {
    if (this.state !== 'boss') return;
    this.queue = [];
    this.state = 'clearing';
    this.clearDelay = 2.9;
  }

  get cycle(): number {
    return Math.floor((this.wave - 1) / BOSS_EVERY);
  }

  get variant(): number {
    return (this.wave - 1) % BOSS_EVERY;
  }

  get zone(): ZoneDef {
    return zoneForCycle(this.cycle);
  }

  private startWave(wave: number): void {
    this.wave = wave;
    this.waveTime = 0;
    this.queue = [];
    this.state = 'spawning';
    const cycle = Math.floor((wave - 1) / BOSS_EVERY);
    const variant = (wave - 1) % BOSS_EVERY;
    const zone = zoneForCycle(cycle);

    this.events.onWaveStart(wave, zone);

    if (variant === 3) {
      this.state = 'boss';
      this.events.onAnnounce(
        `WARNUNG // SEKTOR ${pad(cycle + 1, 2)} // ${zone.name}`,
        zone.bossTitle,
        zone.bossSubtitle,
        'danger',
      );
      this.schedule(1.75, () => {
        this.enemies.spawn({
          kind: 'boss',
          x: 0,
          hpMul: 1 + cycle * 0.45,
          bulletSpeedMul: 1 + cycle * 0.07,
          scoreMul: 1 + cycle * 0.35,
          cycle,
        });
        this.events.onBossSpawn?.();
      });
      return;
    }

    this.events.onAnnounce(
      `SEKTOR ${pad(cycle + 1, 2)} // ${zone.name} // WELLE ${pad(wave, 2)}`,
      zone.waveTitles[variant],
      zone.waveSubtitles[variant],
      'normal',
    );

    if (variant === 0) this.buildSwarmWave(cycle);
    else if (variant === 1) this.buildLancerWave(cycle);
    else this.buildMantaWave(cycle);
    this.addZoneHazards(zone, cycle, variant);

    this.queue.sort((a, b) => a.at - b.at);
  }

  private schedule(at: number, run: () => void): void {
    this.queue.push({ at, run });
  }

  private difficulty(cycle: number): { hpMul: number; bulletSpeedMul: number; scoreMul: number } {
    return {
      hpMul: 1 + cycle * 0.22,
      bulletSpeedMul: 1 + cycle * 0.08,
      scoreMul: 1 + cycle * 0.18,
    };
  }

  private spawnWasp(at: number, x: number, zOffset: number, cycle: number, extra: Partial<SpawnOptions> = {}): void {
    const diff = this.difficulty(cycle);
    this.schedule(at, () => {
      this.enemies.spawn({
        kind: 'wasp',
        x,
        z: WORLD.spawnZ - 0.8 + zOffset,
        amplitude: 0.75,
        freq: 2.25,
        hpMul: diff.hpMul,
        bulletSpeedMul: diff.bulletSpeedMul,
        scoreMul: diff.scoreMul,
        cycle,
        ...extra,
      });
    });
  }

  private spawnAsteroid(at: number, x: number, zOffset: number, cycle: number, extra: Partial<SpawnOptions> = {}): void {
    const diff = this.difficulty(cycle);
    this.schedule(at, () => {
      this.enemies.spawn({
        kind: 'asteroid',
        x,
        z: WORLD.spawnZ - 1.4 + zOffset,
        amplitude: 0.85,
        freq: 0.62,
        hpMul: diff.hpMul,
        scoreMul: diff.scoreMul,
        cycle,
        ...extra,
      });
    });
  }

  private spawnSaucer(at: number, x: number, hoverZ: number, hoverTime: number, cycle: number, extra: Partial<SpawnOptions> = {}): void {
    const diff = this.difficulty(cycle);
    this.schedule(at, () => {
      this.enemies.spawn({
        kind: 'saucer',
        x,
        hoverZ,
        hoverTime,
        strafeAmp: 3.0,
        strafeFreq: 0.95,
        hpMul: diff.hpMul,
        bulletSpeedMul: diff.bulletSpeedMul,
        scoreMul: diff.scoreMul,
        cycle,
        ...extra,
      });
    });
  }

  /** Zonenspezifische Gegner und Hindernisse, die sich in den Wellenplan mischen. */
  private addZoneHazards(zone: ZoneDef, cycle: number, variant: number): void {
    if (zone.id === 'asteroid') {
      const lanes = [-6.8, 5.2, -3.2, 7.4, 1.6, -5.2, 6.4, -1.2];
      const count = 4 + Math.min(3, cycle);
      for (let i = 0; i < count; i++) {
        const x = lanes[(i + variant * 2) % lanes.length];
        const size = 0.74 + ((i * 37 + variant * 11 + cycle * 13) % 58) / 100;
        this.spawnAsteroid(
          0.8 + i * 1.16 + (variant === 2 ? 0.35 : 0),
          x,
          -2.2 + (i % 3) * 2.1,
          cycle,
          {
            scaleMul: size,
            amplitude: 0.55 + (i % 4) * 0.28,
            freq: 0.52 + (i % 3) * 0.16,
            phase: i * 1.7 + variant,
            y: 5.2 + (i % 3) * 0.55,
            drop: i === 0 && variant === 2 ? 'repair' : undefined,
          },
        );
      }
      if (cycle >= 2 && variant === 1) {
        this.spawnSaucer(3.2, 4.6, -12.8, 4.0, cycle, { strafeAmp: 2.4 });
      }
      return;
    }

    if (zone.id === 'planet') {
      const saucerCount = 1 + (cycle >= 1 ? 1 : 0) + (variant === 2 ? 1 : 0);
      const positions = [-5.2, 5.2, 0];
      for (let i = 0; i < saucerCount; i++) {
        this.spawnSaucer(
          1.0 + i * 2.25 + (variant === 1 ? 0.7 : 0),
          positions[i % positions.length],
          i % 2 === 0 ? -13.0 : -11.8,
          4.1 + (i % 2) * 0.35,
          cycle,
          {
            strafeAmp: i === 2 ? 3.8 : 2.8,
            strafeFreq: 0.9 + i * 0.08,
            phase: i * 2.1 + variant,
            drop: i === 0 && variant === 2 ? 'repair' : undefined,
          },
        );
      }
      return;
    }

    // Xenon-Stadt: in späteren Zyklen tauchen vereinzelt Trümmer und ein Saucer auf.
    if (cycle >= 1) {
      this.spawnAsteroid(1.4, cycle % 2 === 0 ? -5.8 : 5.8, -1.5, cycle, { scaleMul: 0.95 });
      this.spawnAsteroid(3.6, cycle % 2 === 0 ? 4.6 : -4.6, 0.4, cycle, { scaleMul: 0.78 });
      if (variant === 2) this.spawnSaucer(2.6, 4.4, -12.6, 3.9, cycle, { strafeAmp: 2.6 });
    }
  }

  private spawnFormation(at: number, centerX: number, count: number, cycle: number, drop: PickupKind | null = null): void {
    const diff = this.difficulty(cycle);
    const half = (count - 1) / 2;
    for (let i = 0; i < count; i++) {
      const offset = i - half;
      this.schedule(at, () => {
        this.enemies.spawn({
          kind: 'wasp',
          x: centerX + offset * 1.85,
          z: WORLD.spawnZ - Math.abs(offset) * 1.75,
          amplitude: 0.7,
          freq: 2.2,
          phase: offset * 0.9,
          hpMul: diff.hpMul,
          bulletSpeedMul: diff.bulletSpeedMul,
          scoreMul: diff.scoreMul,
          cycle,
          drop: drop && i === Math.floor(count / 2) ? drop : undefined,
        });
      });
    }
  }

  private buildSwarmWave(cycle: number): void {
    const count = 5 + Math.min(4, cycle);
    this.spawnFormation(0.0, 0, count, cycle, 'upgrade');
    this.spawnFormation(2.05, cycle % 2 === 0 ? -2.4 : 2.4, count, cycle);

    // Seitliche Kettchen
    for (const side of [-1, 1]) {
      for (let k = 0; k < 3; k++) {
        this.spawnWasp(3.75 + k * 0.24 + (side > 0 ? 0.1 : 0), side * 10.3, -4 + k * 1.7, cycle, {
          amplitude: 0.45,
          freq: 2.6,
          phase: side * 1.2 + k * 0.5,
        });
      }
    }

    if (cycle >= 1) {
      this.spawnFormation(5.7, 0, count, cycle, 'repair');
      for (const side of [-1, 1]) {
        this.spawnWasp(7.0, side * 9.5, 0, cycle, { amplitude: 0.8, freq: 2.4 });
      }
    }
  }

  private buildLancerWave(cycle: number): void {
    const diff = this.difficulty(cycle);
    const lancer = (at: number, x: number, hoverZ: number, hoverTime: number, drop: PickupKind | null, phase: number): void => {
      this.schedule(at, () => {
        this.enemies.spawn({
          kind: 'lancer',
          x,
          hoverZ,
          hoverTime,
          strafeAmp: 2.9,
          strafeFreq: 1.05,
          phase,
          hpMul: diff.hpMul,
          bulletSpeedMul: diff.bulletSpeedMul,
          scoreMul: diff.scoreMul,
          cycle,
          drop: drop ?? undefined,
        });
      });
    };

    lancer(0.0, -6.2, -13.6, 4.3, 'upgrade', 0.2);
    lancer(1.0, 6.2, -11.6, 4.5, 'repair', 2.1);
    if (cycle >= 1) lancer(2.0, 0.0, -15.0, 4.1, null, 4.0);

    this.spawnFormation(2.45, 0, 5 + Math.min(3, cycle * 2), cycle);
    for (const side of [-1, 1]) {
      for (let k = 0; k < 2; k++) {
        this.spawnWasp(4.0 + k * 0.28 + (side > 0 ? 0.12 : 0), side * 10.4, -2 + k * 2.0, cycle, {
          amplitude: 0.5,
          freq: 2.55,
        });
      }
    }

    lancer(5.5, -4.7, -12.4, 4.2, cycle >= 1 ? 'upgrade' : null, 1.4);
    lancer(6.3, 4.7, -12.0, 4.3, null, 3.3);
  }

  private buildMantaWave(cycle: number): void {
    const diff = this.difficulty(cycle);
    const manta = (at: number, x: number, extra: Partial<SpawnOptions>): void => {
      this.schedule(at, () => {
        this.enemies.spawn({
          kind: 'manta',
          x,
          hpMul: diff.hpMul,
          bulletSpeedMul: diff.bulletSpeedMul,
          scoreMul: diff.scoreMul,
          cycle,
          ...extra,
        });
      });
    };

    manta(0.0, -4.6, { amplitude: 3.1, freq: 0.78, phase: 0.0, y: 6.9, drop: 'upgrade' });
    manta(0.45, 4.6, { amplitude: 3.1, freq: 0.82, phase: Math.PI, y: 7.2, drop: 'repair' });
    this.spawnFormation(1.5, 0, 5 + Math.min(3, cycle), cycle);
    manta(2.7, 0, { amplitude: 4.3, freq: 0.72, phase: Math.PI / 2, y: 7.4, drop: cycle >= 1 ? 'upgrade' : undefined });

    this.spawnFormation(3.9, -1.5, 5 + Math.min(3, cycle), cycle);
    for (const side of [-1, 1]) {
      for (let k = 0; k < 2; k++) {
        this.spawnWasp(4.9 + k * 0.26 + (side > 0 ? 0.12 : 0), side * 10.2, -3 + k * 2.2, cycle, {
          amplitude: 0.55,
          freq: 2.5,
        });
      }
    }
    if (cycle >= 1) {
      manta(5.9, -3.4, { amplitude: 3.4, freq: 0.86, phase: 1.1, y: 6.8 });
      manta(6.4, 3.4, { amplitude: 3.4, freq: 0.8, phase: 4.0, y: 7.1 });
    }
  }
}
