import { WORLD, clamp } from './constants';
import type { BossVariant } from '../graphics/models';
import { BALANCE_TUNING, COMBAT_CONFIG } from './combatMath';
import type { EnemySystem, SpawnOptions } from './EnemySystem';
import type { EliteAffix, MiniBossProtocol } from './enemies/types';
import {
  LEVELS_PER_WORLD,
  TOTAL_WORLDS,
  clampStage,
  getWorld,
  levelNumber,
  stageKind,
  type StageKind,
  type WorldDef,
} from './campaign';

export type AnnounceVariant = 'normal' | 'danger' | 'gold';

export interface WaveEvents {
  /** Wird zu Beginn jedes Levels aufgerufen (Welt, Level 1..10). */
  onStageStart: (world: WorldDef, levelIndex: number) => void;
  onAnnounce: (kicker: string, title: string, subtitle: string, variant: AnnounceVariant) => void;
  /** Level geschafft (vor dem automatischen Weiterschalten). */
  onStageCleared?: (world: WorldDef, levelIndex: number, kind: StageKind) => void;
  /** Alle 100 Level abgeschlossen. */
  onCampaignComplete?: () => void;
}

interface ScheduledSpawn {
  at: number;
  run: () => void;
}

const MINI_BOSS_VARIANTS: BossVariant[] = ['bastion', 'leviathan', 'raptor', 'hive'];
const BOSS_LEVEL_SUFFIX = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
const WORLD_BOSS_VARIANTS: BossVariant[] = ['bastion', 'leviathan', 'raptor', 'hive', 'bastion', 'leviathan', 'hive', 'bastion', 'leviathan', 'bastion'];
const MINI_PROTOCOLS: MiniBossProtocol[] = ['standard', 'standard', 'standard', 'rotating', 'rotating', 'rotating', 'arena', 'arena', 'arena', 'standard'];
const ELITE_AFFIX_BY_WORLD: EliteAffix[] = ['armored', 'armored', 'shielded', 'regenerator', 'cryo', 'regenerator', 'regenerator', 'shielded', 'phased', 'phased'];
/** Setpiece-Rezepte je Level (1–10): feste Signaturfolgen statt rein zufaelliger Roster-Beats. */
const LEVEL_RECIPES: string[][] = [
  ['darts', 'lancer', 'surface', 'darts', 'lancer', 'surface', 'manta', 'darts', 'lancer', 'surface'],
  ['darts', 'surface', 'lancer', 'asteroid', 'surface', 'manta', 'darts', 'surface', 'asteroid', 'lancer'],
  ['saucer', 'darts', 'lancer', 'saucer', 'surface', 'manta', 'saucer', 'darts', 'surface', 'lancer'],
  ['darts', 'lancer', 'manta', 'darts', 'lancer', 'saucer', 'manta', 'darts', 'lancer', 'manta'],
  ['surface', 'darts', 'manta', 'surface', 'lancer', 'manta', 'surface', 'darts', 'lancer', 'manta'],
  ['saucer', 'lancer', 'surface', 'saucer', 'manta', 'darts', 'lancer', 'surface', 'saucer', 'manta'],
  ['surface', 'darts', 'lancer', 'surface', 'manta', 'surface', 'darts', 'lancer', 'surface', 'manta'],
  ['darts', 'saucer', 'lancer', 'manta', 'surface', 'saucer', 'darts', 'lancer', 'manta', 'saucer'],
  ['lancer', 'saucer', 'surface', 'manta', 'lancer', 'saucer', 'darts', 'surface', 'manta', 'lancer'],
  ['lancer', 'saucer', 'manta', 'darts', 'surface', 'lancer', 'manta', 'saucer', 'darts', 'surface'],
];

function pad(v: number): string {
  return v.toString().padStart(2, '0');
}

/**
 * Kampagnen-Direktor: 10 Welten × 10 Level (100 Level).
 *  - Jedes Level dauert vor dem Boss ca. 30 s (+2 s pro Welt, plus 0–2 s Level-Offset)
 *  - Level 1–9: Mini-Boss am Levelende (2 Phasen)
 *  - Level 10: Welt-Endboss (3 Phasen)
 * Nach Level 10 geht es automatisch in der nächsten Welt weiter; nach Level 100
 * ist die Kampagne abgeschlossen.
 */
export class WaveDirector {
  worldIndex = 0;
  levelIndex = 1;
  state: 'idle' | 'spawning' | 'boss' | 'clearing' | 'cleared' = 'idle';
  bossKind: 'miniboss' | 'boss' | null = null;
  bossName = '';
  stageDuration = 60;

  private queue: ScheduledSpawn[] = [];
  private levelTime = 0;
  private clearDelay = 0;
  private clearedNotified = false;

  constructor(
    private readonly enemies: EnemySystem,
    private readonly events: WaveEvents,
  ) {}

  begin(worldIndex = 0, levelIndex = 1): void {
    const stage = clampStage(worldIndex, levelIndex);
    this.startStage(stage.world, stage.level);
  }

  /** Direkt zu Welt/Level springen (Debug, Weltenauswahl, Tests). */
  jumpTo(worldIndex: number, levelIndex: number): void {
    const stage = clampStage(worldIndex, levelIndex);
    this.startStage(stage.world, stage.level);
  }

  get wave(): number {
    return levelNumber(this.worldIndex, this.levelIndex);
  }

  get cycle(): number {
    return this.worldIndex;
  }

  get variant(): number {
    return this.levelIndex - 1;
  }

  get zone(): WorldDef {
    return getWorld(this.worldIndex);
  }

  get levelKind(): StageKind {
    return stageKind(this.levelIndex);
  }

  get isBossLevel(): boolean {
    return this.levelKind !== 'normal';
  }

  update(dt: number): void {
    if (this.state === 'idle' || this.state === 'cleared') return;
    this.levelTime += dt;

    while (this.queue.length > 0 && this.queue[0].at <= this.levelTime) {
      const next = this.queue.shift();
      next?.run();
    }

    if (this.state === 'spawning' && this.queue.length === 0 && this.enemies.aliveCount === 0) {
      this.beginClearing();
    }

    if (this.state === 'clearing') {
      this.clearDelay -= dt;
      if (this.clearDelay <= 0) this.advance();
    }
  }

  get elapsed(): number {
    return this.levelTime;
  }

  /** Debug/Smoke: Boss eines Boss-Levels sofort erscheinen lassen. */
  debugSkipToBoss(): void {
    const kind = stageKind(this.levelIndex);
    if (kind === 'normal' || this.state === 'boss' || this.state === 'clearing' || this.state === 'cleared') return;
    this.queue = [];
    this.levelTime = this.stageDuration;
    this.spawnStageBoss(this.zone, kind);
  }

  /** Debug/Smoke: aktuelles Level sofort abschließen. */
  debugFinishStage(): void {
    if (this.state === 'idle' || this.state === 'cleared') return;
    this.queue = [];
    this.levelTime = Math.max(this.levelTime, this.stageDuration);
    this.state = 'clearing';
    this.clearDelay = 0.08;
    this.notifyCleared();
  }

  /** Wird von Game aufgerufen, sobald der Boss endgültig explodiert ist. */
  notifyBossDefeated(): void {
    if (this.state !== 'boss') return;
    this.queue = [];
    this.state = 'clearing';
    this.clearDelay = this.bossKind === 'boss' ? 3.0 : 2.2;
    this.notifyCleared();
  }

  private notifyCleared(): void {
    if (this.clearedNotified) return;
    this.clearedNotified = true;
    this.events.onStageCleared?.(this.zone, this.levelIndex, this.levelKind);
  }

  private beginClearing(): void {
    this.state = 'clearing';
    // Letztes Level einer Welt: etwas länger für die Welten-Ansage
    this.clearDelay = this.levelIndex === LEVELS_PER_WORLD ? 3.0 : 1.75;
    this.notifyCleared();
  }

  private advance(): void {
    const campaignDone = this.worldIndex === TOTAL_WORLDS - 1 && this.levelIndex === LEVELS_PER_WORLD;
    if (campaignDone) {
      this.state = 'cleared';
      this.events.onCampaignComplete?.();
      return;
    }
    if (this.levelIndex >= LEVELS_PER_WORLD) this.startStage(this.worldIndex + 1, 1);
    else this.startStage(this.worldIndex, this.levelIndex + 1);
  }

  private durationFor(world: WorldDef, levelIndex: number, _kind: StageKind): number {
    // Jedes Level ~ so lang wie früher der Weg bis zum Zwischenboss (Level 5): 30 s + 2 s/Welt.
    return 48 + world.index * 3 + ((levelIndex - 1) % 3) * 1.5;
  }

  private diffFor(world: WorldDef, levelIndex: number): { hpMul: number; fireMul: number; speedMul: number; scoreMul: number } {
    // Huelle waechst gedaempft (Schwierigkeit kommt aus Mustern, Elites, Support und Gefahren).
    const tuned = BALANCE_TUNING;
    const softenedHull = (1 + (world.hpMul - 1) * 0.72) * tuned.worldHpScale;
    const hpGrowth = tuned.hpPerLevel ?? COMBAT_CONFIG.hpPerLevel;
    return {
      hpMul: softenedHull * (1 + (levelIndex - 1) * hpGrowth),
      fireMul: world.fireMul * (1 + (levelIndex - 1) * 0.014) * tuned.worldFireScale,
      speedMul: world.speedMul * (1 + (levelIndex - 1) * 0.008) * tuned.worldSpeedScale,
      scoreMul: 1 + world.index * 0.28 + (levelIndex - 1) * 0.06,
    };
  }

  private startStage(worldIndex: number, levelIndex: number): void {
    const stage = clampStage(worldIndex, levelIndex);
    this.worldIndex = stage.world;
    this.levelIndex = stage.level;
    const world = getWorld(this.worldIndex);
    const kind = stageKind(this.levelIndex);
    this.levelTime = 0;
    this.queue = [];
    this.state = 'spawning';
    this.bossKind = null;
    this.bossName = '';
    this.clearedNotified = false;
    this.stageDuration = this.durationFor(world, this.levelIndex, kind);

    this.events.onStageStart(world, this.levelIndex);
    this.events.onAnnounce(
      `WELT ${pad(world.index + 1)} // ${world.name}`,
      `${kind === 'boss' ? 'ENDBOSS' : 'LEVEL'} ${pad(this.levelIndex)}`,
      world.levels[this.levelIndex - 1] ?? world.subtitle,
      'normal',
    );

    const diff = this.diffFor(world, this.levelIndex);
    this.scheduleLevel(world, this.levelIndex, kind, this.stageDuration, diff);

    if (kind !== 'normal') {
      this.schedule(this.stageDuration, () => this.spawnStageBoss(world, kind));
    }
    this.queue.sort((a, b) => a.at - b.at);
  }

  private spawnStageBoss(world: WorldDef, kind: StageKind): void {
    const mini = kind !== 'boss';
    const variant = mini
      ? MINI_BOSS_VARIANTS[(world.index + this.levelIndex - 1) % MINI_BOSS_VARIANTS.length]
      : WORLD_BOSS_VARIANTS[world.index % WORLD_BOSS_VARIANTS.length];
    const variantLabel = variant === 'raptor' ? 'RAPTOR' : variant === 'hive' ? 'HIVE' : variant === 'leviathan' ? 'LEVIATHAN' : 'BASTION';
    // Jeder Mini-Boss eines Levels erhaelt eine eigene Modell-Rotation + Stufensuffix + Protokoll;
    // Weltenbosse bleiben dem Welt-Archetyp treu.
    const name = mini ? `${world.miniBossName} ${BOSS_LEVEL_SUFFIX[(this.levelIndex - 1) % BOSS_LEVEL_SUFFIX.length]} · ${variantLabel}` : world.bossName;
    const protocol: MiniBossProtocol = mini ? MINI_PROTOCOLS[Math.max(0, Math.min(MINI_PROTOCOLS.length - 1, this.levelIndex - 1))] : 'standard';
    const protocolLabel = protocol === 'rotating' ? 'Kern rotiert + Eskorte' : protocol === 'arena' ? 'Modul-Arena / Enrage' : 'Standard';
    this.bossKind = mini ? 'miniboss' : 'boss';
    this.bossName = name;
    this.state = 'boss';
    this.queue = [];
    const tuned = BALANCE_TUNING;
    const hpMul = mini
      ? (0.3 + world.index * 0.05 + (this.levelIndex - 1) * 0.02) * tuned.bossHpScaleMini
      : (0.65 + world.index * 0.14) * tuned.bossHpScaleWorld;
    const scoreMul = mini ? 0.4 + world.index * 0.12 + (this.levelIndex - 1) * 0.02 : 1 + world.index * 0.4;
    this.events.onAnnounce(
      `WARNUNG // WELT ${pad(world.index + 1)} // ${world.name}`,
      name,
      mini
        ? `Mini-Boss (${variantLabel}) · Protokoll: ${protocolLabel} · Phase I: BODEN · Kern = 2x Schaden`
        : `Endboss (${variantLabel}) · Phase I: BODEN, Phase II: FLUG · Kern = 2x Schaden`,
      'danger',
    );
    this.enemies.spawn({
      kind: 'boss',
      x: 0,
      hpMul,
      bulletSpeedMul: world.fireMul * BALANCE_TUNING.worldFireScale,
      scoreMul,
      cycle: world.index,
      mini,
      bossName: name,
      bossVariant: variant,
      bossProtocol: protocol,
    });
  }

  private schedule(at: number, run: () => void): void {
    this.queue.push({ at, run });
  }

  private addWasp(at: number, x: number, zOffset: number, world: WorldDef, diff: ReturnType<WaveDirector['diffFor']>, extra: Partial<SpawnOptions> = {}): void {
    this.schedule(at, () => {
      this.enemies.spawn({
        kind: 'wasp',
        x,
        z: WORLD.spawnZ - 0.8 + zOffset,
        amplitude: 0.75,
        freq: 2.25,
        hpMul: diff.hpMul,
        bulletSpeedMul: diff.fireMul,
        scoreMul: diff.scoreMul,
        cycle: world.index,
        ...extra,
      });
    });
  }

  private addLancer(at: number, x: number, world: WorldDef, diff: ReturnType<WaveDirector['diffFor']>, extra: Partial<SpawnOptions> = {}): void {
    this.schedule(at, () => {
      this.enemies.spawn({
        kind: 'lancer',
        x,
        hoverZ: -13.5 + Math.random() * 3.2,
        hoverTime: 3.8 + Math.random() * 1.0,
        strafeAmp: 2.4 + Math.random() * 1.2,
        strafeFreq: 0.85 + Math.random() * 0.25,
        hpMul: diff.hpMul * 0.92,
        bulletSpeedMul: diff.fireMul,
        scoreMul: diff.scoreMul,
        cycle: world.index,
        ...extra,
      });
    });
  }

  private addManta(at: number, x: number, world: WorldDef, diff: ReturnType<WaveDirector['diffFor']>, extra: Partial<SpawnOptions> = {}): void {
    this.schedule(at, () => {
      this.enemies.spawn({
        kind: 'manta',
        x,
        amplitude: 1.8 + Math.random() * 0.8,
        freq: 1.25 + Math.random() * 0.35,
        hpMul: diff.hpMul * 0.95,
        bulletSpeedMul: diff.fireMul,
        scoreMul: diff.scoreMul,
        cycle: world.index,
        ...extra,
      });
    });
  }

  private addSaucer(at: number, x: number, world: WorldDef, diff: ReturnType<WaveDirector['diffFor']>, extra: Partial<SpawnOptions> = {}): void {
    this.schedule(at, () => {
      this.enemies.spawn({
        kind: 'saucer',
        x,
        hoverZ: -13.0 + Math.random() * 2.5,
        hoverTime: 3.8 + Math.random() * 0.9,
        strafeAmp: 2.3 + Math.random() * 1.1,
        strafeFreq: 0.88 + Math.random() * 0.24,
        hpMul: diff.hpMul * 0.9,
        bulletSpeedMul: diff.fireMul,
        scoreMul: diff.scoreMul,
        cycle: world.index,
        ...extra,
      });
    });
  }

  private addTurret(at: number, x: number, world: WorldDef, diff: ReturnType<WaveDirector['diffFor']>, extra: Partial<SpawnOptions> = {}): void {
    this.schedule(at, () => {
      this.enemies.spawn({
        kind: 'turret',
        x,
        z: WORLD.spawnZ - Math.random() * 1.8,
        hoverZ: -8.5 + Math.random() * 4.5,
        hoverTime: 4.6 + Math.random() * 1.6,
        hpMul: diff.hpMul * 0.82,
        bulletSpeedMul: diff.fireMul,
        scoreMul: diff.scoreMul,
        cycle: world.index,
        domain: 'surface',
        ...extra,
      });
    });
  }

  private addTank(at: number, x: number, world: WorldDef, diff: ReturnType<WaveDirector['diffFor']>, extra: Partial<SpawnOptions> = {}): void {
    this.schedule(at, () => {
      this.enemies.spawn({
        kind: 'tank',
        x,
        z: WORLD.spawnZ - 0.4,
        strafeAmp: 2.0 + Math.random() * 1.6,
        strafeFreq: 0.72 + Math.random() * 0.26,
        hpMul: diff.hpMul * 0.88,
        bulletSpeedMul: diff.fireMul,
        scoreMul: diff.scoreMul,
        cycle: world.index,
        domain: 'surface',
        ...extra,
      });
    });
  }

  private addMortar(at: number, x: number, world: WorldDef, diff: ReturnType<WaveDirector['diffFor']>, extra: Partial<SpawnOptions> = {}): void {
    this.schedule(at, () => {
      this.enemies.spawn({
        kind: 'mortar',
        x,
        z: WORLD.spawnZ - 0.6,
        hoverZ: -8.0 + Math.random() * 3.6,
        hoverTime: 4.4 + Math.random() * 1.4,
        hpMul: diff.hpMul * 0.86,
        bulletSpeedMul: diff.fireMul,
        scoreMul: diff.scoreMul,
        cycle: world.index,
        domain: 'surface',
        ...extra,
      });
    });
  }

  private addStrafer(at: number, x: number, world: WorldDef, diff: ReturnType<WaveDirector['diffFor']>, extra: Partial<SpawnOptions> = {}): void {
    this.schedule(at, () => {
      this.enemies.spawn({
        kind: 'strafer',
        x,
        z: WORLD.spawnZ - 0.4,
        strafeAmp: 2.6 + Math.random() * 1.4,
        strafeFreq: 0.95 + Math.random() * 0.3,
        hpMul: diff.hpMul * 0.84,
        bulletSpeedMul: diff.fireMul,
        scoreMul: diff.scoreMul,
        cycle: world.index,
        domain: 'surface',
        ...extra,
      });
    });
  }

  private addSupport(at: number, world: WorldDef, diff: ReturnType<WaveDirector['diffFor']>): void {
    this.schedule(at, () => {
      let supports = 0;
      for (const e of this.enemies.enemies) if (e.kind === 'support' && e.state === 'active') supports++;
      if (supports >= 1) return;
      this.enemies.spawn({
        kind: 'support',
        x: (Math.random() * 2 - 1) * Math.max(2.0, this.enemies.fieldHalfWidth - 4.2),
        z: WORLD.spawnZ - 1.2,
        hoverZ: -9.5 + Math.random() * 2.5,
        hpMul: diff.hpMul * 0.75,
        bulletSpeedMul: diff.fireMul,
        scoreMul: diff.scoreMul,
        cycle: world.index,
      });
    });
  }

  private addAsteroids(at: number, count: number, world: WorldDef, diff: ReturnType<WaveDirector['diffFor']>, extra: Partial<SpawnOptions> = {}): void {
    for (let i = 0; i < count; i++) {
      const x = (Math.random() * 2 - 1) * 7.8;
      const scaleMul = Math.min(1.15, 0.72 + Math.random() * 0.5);
      this.schedule(at + i * 0.13, () => {
        this.enemies.spawn({
          kind: 'asteroid',
          x,
          z: WORLD.spawnZ - 1.4 - (i % 3) * 1.6,
          amplitude: 0.7 + Math.random() * 0.8,
          freq: 0.55 + Math.random() * 0.35,
          phase: i * 1.7 + Math.random() * 2,
          hpMul: diff.hpMul * (0.85 + world.index * 0.05),
          scoreMul: diff.scoreMul,
          scaleMul,
          cycle: world.index,
          ...extra,
        });
      });
    }
  }

  /**
   * Setpiece-basierter Level-Zeitplan (1.7.0): Jedes Level folgt einem Rezept aus
   * Intro, Signatur-Setpieces (Panzerkolonne, Luftüberlegenheit, Turmkreuzfeuer,
   * Saucer-Zange ...), Elite-Begleitung, Support-Gegner und Boss-Lead-in.
   */
  private scheduleLevel(world: WorldDef, levelIndex: number, _kind: StageKind, duration: number, diff: ReturnType<WaveDirector['diffFor']>): void {
    const roster = world.roster;
    const surfaceWeight = 2.2 + world.index * 0.12;
    const totalWeight = roster.dart + roster.lancer + roster.manta + roster.saucer + roster.asteroid + surfaceWeight;
    const recipe = LEVEL_RECIPES[Math.max(0, Math.min(LEVEL_RECIPES.length - 1, levelIndex - 1))];
    const eliteAffix = ELITE_AFFIX_BY_WORLD[Math.max(0, Math.min(ELITE_AFFIX_BY_WORLD.length - 1, world.index))];
    const airOnly = levelIndex === 4;
    let t = 1.4;
    let beat = 0;
    const endTime = duration - 1.2;

    const pickPattern = (roll: number): string => {
      let r = roll * totalWeight;
      if ((r -= roster.dart) < 0) return 'darts';
      if ((r -= roster.lancer) < 0) return 'lancer';
      if ((r -= roster.manta) < 0) return 'manta';
      if ((r -= roster.saucer) < 0) return 'saucer';
      if ((r -= roster.asteroid) < 0) return 'asteroid';
      return 'surface';
    };
    const fx = Math.max(6.2, this.enemies.fieldHalfWidth - 3.2);
    const spawnTurret = (at: number, x: number, extra: Partial<SpawnOptions> = {}): void => {
      this.addTurret(at, x, world, diff, extra);
    };
    const spawnTank = (at: number, x: number, extra: Partial<SpawnOptions> = {}): void => {
      this.addTank(at, x, world, diff, extra);
    };

    while (t < endTime) {
      const progress = t / duration;
      const late = progress > 0.62;
      const veryLate = progress > 0.84;
      let pattern = recipe[beat % recipe.length] ?? pickPattern(Math.random());
      if (airOnly && pattern === 'surface') pattern = 'manta';

      if (pattern === 'darts') {
        const count = 3 + Math.floor(Math.random() * 3) + (late ? 1 : 0);
        const center = (Math.random() * 2 - 1) * Math.min(8.2, this.enemies.fieldHalfWidth - 2.5);
        const spacing = 1.55 + Math.random() * 0.35;
        for (let i = 0; i < count; i++) {
          this.addWasp(t + i * 0.16, center + (i - (count - 1) / 2) * spacing, -i * 0.45, world, diff, {
            amplitude: 0.6 + Math.random() * 0.35,
            freq: 2.0 + Math.random() * 0.5,
          });
        }
        if (veryLate && Math.random() < 0.65) {
          const side = Math.random() < 0.5 ? -1 : 1;
          for (let i = 0; i < 3; i++) this.addWasp(t + 0.85 + i * 0.14, side * (5.4 + i * 0.9), -2 - i, world, diff);
        }
      } else if (pattern === 'lancer') {
        const count = 1 + (Math.random() < (late ? 0.42 : 0.2) ? 1 : 0);
        const side = Math.random() < 0.5 ? 1 : -1;
        for (let i = 0; i < count; i++) this.addLancer(t + i * 0.38, side * (2.6 + i * 2.8), world, diff);
        if (late && Math.random() < 0.5) {
          this.addWasp(t + 0.2, -5.2, -1.5, world, diff);
          this.addWasp(t + 0.34, 5.2, -1.5, world, diff);
        }
      } else if (pattern === 'manta') {
        const count = 1 + (Math.random() < (veryLate ? 0.38 : late ? 0.14 : 0.05) ? 1 : 0);
        for (let i = 0; i < count; i++) this.addManta(t + i * 0.5, (count === 1 ? 1 : i === 0 ? -1 : 1) * (1.6 + Math.random() * 3.4), world, diff);
        if (Math.random() < 0.55) {
          this.addWasp(t + 0.15, -4.6, -2, world, diff);
          this.addWasp(t + 0.27, 4.6, -2, world, diff);
        }
      } else if (pattern === 'saucer') {
        const count = 1 + (Math.random() < (late ? 0.25 : 0.08) ? 1 : 0);
        for (let i = 0; i < count; i++) this.addSaucer(t + i * 0.55, (i === 0 ? -1 : 1) * (3.8 + Math.random() * 2.2), world, diff);
      } else if (pattern === 'asteroid') {
        const count = 3 + Math.floor(Math.random() * 2) + (late ? 1 : 0);
        this.addAsteroids(t, Math.min(5, count), world, diff);
      } else if (pattern === 'support') {
        this.addSupport(t, world, diff);
      } else {
        // Oberflaechen-Setpiece je nach Level-Rezept
        if (beat === 2 && world.index === 0) {
          // Welt-1-Onboarding: erstes Oberflaechenziel immer als Turm-Duo.
          const center = (Math.random() * 2 - 1) * Math.max(2.5, fx - 1.5);
          for (let i = 0; i < 2; i++) spawnTurret(t + i * 0.45, center + (i - 0.5) * 4.8);
        } else if (levelIndex === 2 || levelIndex === 7) {
          // Panzerkolonne: Panzer + Strafenlaeufer-Eskorte
          const x = (Math.random() * 2 - 1) * Math.min(5.2, fx);
          spawnTank(t, x);
          this.addStrafer(t + 0.4, clamp(-x * 0.7, -fx, fx), world, diff);
          if (levelIndex === 7 && world.index >= 2) this.addStrafer(t + 0.7, clamp(x * 0.6, -fx, fx), world, diff);
        } else if (levelIndex === 5) {
          // Turmkreuzfeuer + Moerser
          const center = (Math.random() * 2 - 1) * Math.max(2.2, fx - 2.2);
          spawnTurret(t, clamp(center - 3.6, -fx, fx));
          spawnTurret(t + 0.35, clamp(center + 3.6, -fx, fx));
          this.addMortar(t + 0.9, clamp((Math.random() * 2 - 1) * fx * 0.4, -fx, fx), world, diff);
        } else {
          const roll = Math.random();
          const x = (Math.random() * 2 - 1) * Math.min(6.2, fx);
          if (roll < 0.26) spawnTank(t, x);
          else if (roll < 0.5) {
            const count = Math.random() < (late ? 0.4 : 0.2) ? 2 : 1;
            for (let i = 0; i < count; i++) spawnTurret(t + i * 0.45, clamp(x + (i - (count - 1) / 2) * 4.4, -fx, fx));
          } else if (roll < 0.8) {
            this.addStrafer(t, x, world, diff);
            if (late && Math.random() < 0.4) this.addStrafer(t + 0.35, clamp(-x, -fx, fx), world, diff);
          } else {
            this.addMortar(t, x, world, diff);
            if (late && Math.random() < 0.4) spawnTurret(t + 0.5, clamp(-x * 0.8, -fx, fx));
          }
        }
      }

      // Elite-Begleitung in spaeten Beats (ab Level 4)
      if (levelIndex >= 4 && veryLate && beat % 3 === 1) {
        this.addLancer(t + 0.9, -4.4, world, diff, { hpMul: diff.hpMul * 1.15, elite: eliteAffix });
        this.addLancer(t + 0.9, 4.4, world, diff, { hpMul: diff.hpMul * 1.15, elite: eliteAffix });
      }

      const baseInterval = 2.55 - world.index * 0.03 - (levelIndex - 1) * 0.02 - 0.1;
      const interval = Math.max(1.55, baseInterval * (late ? 0.84 : 1) * (0.92 + Math.random() * 0.16));
      t += interval;
      beat++;
    }

    // --- Signatur-Setpieces (zusaetzlich, deterministisch) ---
    if (levelIndex === 2 || levelIndex === 7) {
      // Panzerangriff: geschlossene Kolonne mit Turmkreuzfeuer.
      const at = Math.min(duration * 0.42, 8.5);
      spawnTank(at, -2.6);
      spawnTank(at + 0.55, 2.6);
      this.addStrafer(at + 0.2, 0, world, diff);
      spawnTurret(at + 1.1, -4.8);
      spawnTurret(at + 1.3, 4.8);
    } else if (levelIndex === 4) {
      // Luftueberlegenheit: reine Luftstaffel ohne Oberflaechenziele.
      const at = Math.min(duration * 0.36, 7.5);
      this.addLancer(at, -4.2, world, diff);
      this.addLancer(at + 0.35, 4.2, world, diff);
      this.addManta(at + 0.9, 0, world, diff);
      for (let i = 0; i < 5; i++) this.addWasp(at + 1.4 + i * 0.12, -4.4 + i * 2.2, -1 - i * 0.2, world, diff);
    } else if (levelIndex === 3 || levelIndex === 6 || levelIndex === 8) {
      // Saucer-Zange mit Dart-Druck.
      const at = Math.min(duration * 0.4, 8.0);
      this.addSaucer(at, -4.6, world, diff);
      this.addSaucer(at + 0.45, 4.6, world, diff);
      for (let i = 0; i < 4; i++) this.addWasp(at + 1.0 + i * 0.14, -3.6 + i * 2.4, -1.5, world, diff);
    } else if (levelIndex === 5) {
      // Turmkreuzfeuer + Moerser
      const at = Math.min(duration * 0.38, 8.0);
      spawnTurret(at, -5.2);
      spawnTurret(at + 0.2, 5.2);
      spawnTurret(at + 0.7, 0);
      this.addMortar(at + 1.1, -2.4, world, diff);
      this.addMortar(at + 1.35, 2.4, world, diff);
    } else if (levelIndex === 1) {
      // Erster Kontakt: klare Staffel vor dem ersten Oberflaechen-Beat.
      const at = Math.min(duration * 0.3, 6.2);
      for (let i = 0; i < 4; i++) this.addWasp(at + i * 0.14, -3.0 + i * 2.0, -i * 0.3, world, diff);
    }

    // --- Elite-Schub (ab Level 4) ---
    if (levelIndex >= 4) {
      const times = levelIndex >= 7 ? [0.26, 0.5, 0.74] : [0.34, 0.68];
      times.forEach((frac, i) => {
        const at = duration * frac;
        const side = i % 2 === 0 ? -1 : 1;
        const kind = airOnly || i % 2 === 0 ? 'lancer' : 'manta';
        const ex = side * (3.2 + (i % 2) * 1.4);
        if (kind === 'lancer') {
          this.addLancer(at, ex, world, diff, { elite: eliteAffix, hpMul: diff.hpMul * 1.42 });
        } else {
          this.addManta(at, ex, world, diff, { elite: eliteAffix, hpMul: diff.hpMul * 1.4 });
        }
        this.addWasp(at + 0.3, -ex * 0.6, -1.2, world, diff);
        this.addWasp(at + 0.44, ex * 0.6, -1.2, world, diff);
      });
    }

    // --- Support-Gegner: maximal einer pro Level (ab Welt 2 bzw. Level 5) ---
    if ((world.index >= 1 && levelIndex >= 3) || levelIndex >= 5) {
      this.addSupport(duration * 0.46, world, diff);
    }
  }
}
