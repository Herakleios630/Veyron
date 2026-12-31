import * as THREE from 'three';
import { clamp, damp, easeOutCubic, HDR, WORLD, type PlayerMode, type Rgb } from './constants';
import { hdrColor, type MaterialLibrary } from '../graphics/materials';
import { getWorld, type WorldDef } from './campaign';
import {
  createAsteroidModel,
  createBossModel,
  createLancerModel,
  createMantaModel,
  createSaucerModel,
  createTankModel,
  createTurretModel,
  createWaspModel,
  type BossRefs,
  type BossVariant,
} from '../graphics/models';
import type { ProjectileSystem } from './ProjectileSystem';
import type { Effects } from './Effects';
import type { AudioSystem } from './AudioSystem';
import type { PickupKind } from './PickupSystem';
import type { Player } from './Player';

export type EnemyKind = 'wasp' | 'lancer' | 'manta' | 'saucer' | 'asteroid' | 'turret' | 'tank' | 'boss';
export type EnemyDomain = 'air' | 'surface' | 'any';
type SubState = 'enter' | 'hover' | 'dive';

export interface SpawnOptions {
  kind: EnemyKind;
  x: number;
  y?: number;
  z?: number;
  amplitude?: number;
  freq?: number;
  phase?: number;
  hoverZ?: number;
  hoverTime?: number;
  strafeAmp?: number;
  strafeFreq?: number;
  hpMul?: number;
  bulletSpeedMul?: number;
  scoreMul?: number;
  cycle?: number;
  drop?: PickupKind;
  scaleMul?: number;
  /** Boss-Variante: Mini-Boss (2 Phasen, kleiner) oder Welt-Endboss (3 Phasen). */
  mini?: boolean;
  bossName?: string;
  domain?: EnemyDomain;
  bossVariant?: BossVariant;
}

interface BossRuntime {
  refs: BossRefs;
  time: number;
  phase: number;
  entering: boolean;
  fanTimer: number;
  aimedTimer: number;
  spiralTimer: number;
  escortTimer: number;
  spiralAngle: number;
  fanIndex: number;
  dying: boolean;
  dyingTimer: number;
  explosionTimer: number;
  explosions: number;
  targetZ: number;
  maxPhases: number;
  name: string;
  mini: boolean;
  weakDomains: EnemyDomain[];
  variant: BossVariant;
  phaseGrace: number;
  wallTimer: number;
  sporeTimer: number;
  wallIndex: number;
}

export interface Enemy {
  uid: number;
  kind: EnemyKind;
  group: THREE.Group;
  x: number;
  y: number;
  z: number;
  baseX: number;
  baseY: number;
  hp: number;
  maxHp: number;
  radius: number;
  scoreValue: number;
  state: 'active' | 'dying' | 'dead';
  hittable: boolean;
  age: number;
  phase: number;
  amplitude: number;
  freq: number;
  ownVz: number;
  hoverZ: number;
  hoverTime: number;
  strafeAmp: number;
  strafeFreq: number;
  substate: SubState;
  stateTimer: number;
  fireTimer: number;
  burstLeft: number;
  burstTimer: number;
  burstIndex: number;
  hitFlash: number;
  drop: PickupKind | null;
  bulletSpeedMul: number;
  baseScale: number;
  cycle: number;
  domain: EnemyDomain;
  markTimer: number;
  slowTimer: number;
  slowFactor: number;
  aimTelegraph: boolean;
  boss: BossRuntime | null;
}

export interface EnemyEvents {
  onEnemyKilled: (enemy: Enemy) => void;
  onBossPhase: (enemy: Enemy, phase: number) => void;
  onBossDying: (enemy: Enemy) => void;
  onBossDefeated: (enemy: Enemy) => void;
}

const BULLET_ROSE: Rgb = [2.75, 1.15, 0.3];
const BULLET_AMBER: Rgb = [2.55, 0.95, 0.2];
const BULLET_PINK: Rgb = [2.9, 0.62, 0.16];
const BULLET_CRIMSON: Rgb = [2.85, 0.34, 0.2];
const WORLD_BOSS_CADENCE = [1.08, 1.0, 0.9, 0.96, 1.05, 0.97, 0.93, 1.0, 0.9, 0.86];
const WORLD_BOSS_FAN_BONUS = [0, 0, 1, 0, 0, 0, 1, 1, 1, 1];
const WORLD_BOSS_WALL_FACTOR = [1.1, 0.88, 0.96, 1, 1, 0.92, 0.95, 0.95, 0.9, 0.85];
const WORLD_BOSS_SPORE_FACTOR = [1, 1, 1, 0.78, 1, 1, 0.85, 1, 1, 1];

function normalizeRgb(c: Rgb | undefined): [number, number, number] {
  const src = c ?? [1, 0.7, 0.3];
  const max = Math.max(src[0], src[1], src[2], 1);
  const lift = (v: number): number => Math.min(1, Math.max(0.08, v / max));
  return [lift(src[0]), lift(src[1]), lift(src[2])];
}

const DEFAULTS: Record<EnemyKind, { hp: number; y: number; radius: number; score: number; vz: number; scale: number }> = {
  wasp: { hp: 22, y: 5.3, radius: 0.85, score: 120, vz: 2.6, scale: 1.02 },
  lancer: { hp: 54, y: 6.1, radius: 1.15, score: 320, vz: 10.0, scale: 1.0 },
  manta: { hp: 92, y: 7.0, radius: 1.7, score: 520, vz: 2.2, scale: 1.0 },
  saucer: { hp: 74, y: 6.4, radius: 1.3, score: 390, vz: 10.0, scale: 1.0 },
  asteroid: { hp: 46, y: 5.6, radius: 1.2, score: 95, vz: 1.9, scale: 1.0 },
  turret: { hp: 70, y: 3.5, radius: 1.35, score: 300, vz: 6.0, scale: 1.0 },
  tank: { hp: 120, y: 3.7, radius: 1.7, score: 480, vz: 1.3, scale: 1.0 },
  boss: { hp: 12000, y: 7.2, radius: 4.25, score: 12000, vz: 0, scale: 1.08 },
};

const DEATH_SCALE: Record<EnemyKind, number> = {
  wasp: 0.85,
  lancer: 1.2,
  manta: 1.55,
  saucer: 1.3,
  asteroid: 1.05,
  turret: 1.25,
  tank: 1.6,
  boss: 2.0,
};

export class EnemySystem {
  readonly enemies: Enemy[] = [];
  events: EnemyEvents;
  /** Horizontaler Spielbereich (im Hochformat schmaler als im Querformat). */
  fieldHalfWidth: number = WORLD.halfWidth;

  private readonly root = new THREE.Group();
  private readonly pools: Record<EnemyKind, THREE.Group[]> = {
    wasp: [],
    lancer: [],
    manta: [],
    saucer: [],
    asteroid: [],
    turret: [],
    tank: [],
    boss: [],
  };
  private readonly bossPools: Record<BossVariant, THREE.Group[]> = {
    bastion: [],
    raptor: [],
    hive: [],
    leviathan: [],
  };
  private activeBoss: Enemy | null = null;
  private nextUid = 1;
  private readonly bossLight: THREE.PointLight;
  private readonly baseColors: Record<string, THREE.Color>;

  constructor(
    scene: THREE.Scene,
    private readonly lib: MaterialLibrary,
    private readonly projectiles: ProjectileSystem,
    private readonly effects: Effects,
    private readonly audio: AudioSystem,
    events: EnemyEvents,
  ) {
    this.root.name = 'Enemies';
    scene.add(this.root);
    this.events = events;
    // Dauerhaftes Boss-Licht (Intensität 0 außerhalb des Bosskampfs) –
    // verhindert Light-Count-Änderungen und damit Shader-Recompiles beim Spawn.
    this.bossLight = new THREE.PointLight(0xff6ab4, 0, 34, 2);
    this.bossLight.position.set(0, 8, -8);
    scene.add(this.bossLight);
    this.baseColors = {
      gold: this.lib.classicGold.color.clone(),
      orange: this.lib.classicOrange.color.clone(),
      steel: this.lib.classicSteel.color.clone(),
      accent: this.lib.enemyAccent.color.clone(),
      xeno: this.lib.enemyXeno.color.clone(),
      hull: this.lib.enemyHull.color.clone(),
      bossHull: this.lib.bossHull.color.clone(),
      bossCore: this.lib.bossCore.color.clone(),
      ring: this.lib.ringMetal.color.clone(),
    };
    this.prewarm();
  }

  /** FÃ¤rbt Gegner- und Boss-Grundmaterialien pro Welt (World-Familien-Palette). */
  applyWorldTheme(world: WorldDef): void {
    const base = this.baseColors;
    if (world.index === 0) {
      this.lib.classicGold.color.copy(base.gold);
      this.lib.classicOrange.color.copy(base.orange);
      this.lib.classicSteel.color.copy(base.steel);
      this.lib.enemyAccent.color.copy(base.accent);
      this.lib.enemyXeno.color.copy(base.xeno);
      this.lib.enemyHull.color.copy(base.hull);
      this.lib.bossHull.color.copy(base.bossHull);
      this.lib.bossCore.color.copy(base.bossCore);
      this.lib.ringMetal.color.copy(base.ring);
      return;
    }
    const p = normalizeRgb(world.neonPalette[0]);
    const s = normalizeRgb(world.neonPalette[1]);
    const tint = (baseColor: THREE.Color, target: [number, number, number], amount: number): THREE.Color =>
      baseColor.clone().lerp(new THREE.Color(target[0], target[1], target[2]), amount);
    this.lib.classicGold.color.copy(tint(base.gold, p, 0.58));
    this.lib.classicOrange.color.copy(tint(base.orange, s, 0.58));
    this.lib.classicSteel.color.copy(tint(base.steel, p, 0.24));
    this.lib.enemyAccent.color.copy(tint(base.accent, s, 0.58));
    this.lib.enemyXeno.color.copy(tint(base.xeno, p, 0.48));
    this.lib.enemyHull.color.copy(tint(base.hull, p, 0.38));
    this.lib.bossHull.color.copy(tint(base.bossHull, p, 0.36));
    this.lib.bossCore.color.copy(tint(base.bossCore, p, 0.42));
    this.lib.ringMetal.color.copy(tint(base.ring, s, 0.36));
  }

  private applyBossPalette(refs: BossRefs, cycle: number): void {
    const world = getWorld(cycle);
    const p = world.neonPalette[0] ?? [1.2, 0.3, 0.8];
    const s = world.neonPalette[1] ?? [0.2, 1.0, 1.4];
    const eye = world.searchlightColors[0] ?? p;
    const tintables = refs.tintables;
    if (!tintables) return;
    tintables.glowA.color.copy(hdrColor([p[0] * 0.8, p[1] * 0.8, p[2] * 0.8]));
    tintables.glowB.color.copy(hdrColor([s[0] * 0.85, s[1] * 0.85, s[2] * 0.85]));
    tintables.eye.color.copy(hdrColor([eye[0] * 0.95, eye[1] * 0.95, eye[2] * 0.95]));
    tintables.extra?.forEach((m) => m.color.copy(hdrColor([s[0] * 0.9, s[1] * 0.9, s[2] * 0.9])));
  }

  /** Erzeugt alle Gegnermodelle (inkl. Boss) im Voraus, damit im Kampf keine
   *  Geometrie-/Material-Erzeugung und kein Shader-Upload mehr stattfindet. */
  private prewarm(): void {
    const counts: Record<EnemyKind, number> = { wasp: 18, lancer: 5, manta: 4, saucer: 4, asteroid: 10, turret: 4, tank: 3, boss: 0 };
    for (const kind of Object.keys(counts) as EnemyKind[]) {
      for (let i = 0; i < counts[kind]; i++) {
        const group = this.acquire(kind);
        group.visible = false;
        // Im Szenengraphen belassen (unsichtbar), damit renderer.compile()
        // die Shader aller Gegnermaterialien bereits beim Boot vorwaermt.
        this.pools[kind].push(group);
      }
    }
    for (const variant of Object.keys(this.bossPools) as BossVariant[]) {
      const group = this.acquire('boss', variant);
      group.visible = false;
      this.bossPools[variant].push(group);
    }
  }

  get aliveCount(): number {
    let count = 0;
    for (const e of this.enemies) if (e.state === 'active') count++;
    return count;
  }

  get boss(): Enemy | null {
    return this.activeBoss && this.activeBoss.state !== 'dead' ? this.activeBoss : null;
  }

  clear(): void {
    for (const e of this.enemies) {
      if (e.state !== 'dead') this.release(e);
      e.state = 'dead';
    }
    this.enemies.length = 0;
    this.activeBoss = null;
    this.bossLight.intensity = 0;
  }

  spawn(options: SpawnOptions): Enemy | null {
    const kind = options.kind;
    if (kind === 'boss' && this.activeBoss) return null;

    const def = DEFAULTS[kind];
    const bossVariant: BossVariant = kind === 'boss' ? options.bossVariant ?? 'bastion' : 'bastion';
    const group = this.acquire(kind, bossVariant);
    const hpMul = options.hpMul ?? 1;
    const scoreMul = options.scoreMul ?? 1;
    const cycle = options.cycle ?? 0;
    const scaleMul = options.scaleMul ?? 1;
    const miniBoss = kind === 'boss' && options.mini === true;
    const bossScaleMul = miniBoss ? 0.72 : 1;
    const baseScale = def.scale * scaleMul * (kind === 'boss' ? bossScaleMul : 1);
    const sizeMul = kind === 'asteroid' ? scaleMul : 1;

    const x = clamp(options.x, -(this.fieldHalfWidth + 0.9), this.fieldHalfWidth + 0.9);
    const y = options.y ?? def.y;
    const z = options.z ?? WORLD.spawnZ;

    group.position.set(x, y, z);
    group.rotation.set(0, 0, 0);
    group.scale.setScalar(baseScale);
    group.visible = true;

    const enemy: Enemy = {
      uid: this.nextUid++,
      kind,
      group,
      x,
      z,
      y,
      baseX: x,
      baseY: y,
      hp: def.hp * hpMul * sizeMul,
      maxHp: def.hp * hpMul * sizeMul,
      radius: def.radius * sizeMul * (kind === 'boss' ? bossScaleMul : 1),
      scoreValue: Math.round(def.score * scoreMul * sizeMul),
      state: 'active',
      hittable: true,
      age: 0,
      phase: options.phase ?? Math.random() * Math.PI * 2,
      amplitude: options.amplitude ?? 0.9 + Math.random() * 0.9,
      freq: options.freq ?? 2.1 + Math.random() * 1.2,
      ownVz: def.vz + (kind === 'wasp' || kind === 'manta' ? cycle * 0.35 : kind === 'asteroid' ? Math.min(2.2, cycle * 0.18) : 0),
      hoverZ: options.hoverZ ?? -13.5 + Math.random() * 4.0,
      hoverTime: options.hoverTime ?? 4.0 + Math.random() * 2.0,
      strafeAmp: options.strafeAmp ?? 2.8 + Math.random() * 1.5,
      strafeFreq: options.strafeFreq ?? 1.0 + Math.random() * 0.4,
      substate: 'enter',
      stateTimer: 0,
      fireTimer: 0.9 + Math.random() * 0.4,
      burstLeft: 0,
      burstTimer: 0,
      burstIndex: 0,
      hitFlash: 0,
      drop: options.drop ?? null,
      bulletSpeedMul: options.bulletSpeedMul ?? 1,
      baseScale,
      cycle,
      domain: options.domain ?? (kind === 'turret' || kind === 'tank' ? 'surface' : 'air'),
      markTimer: 0,
      slowTimer: 0,
      slowFactor: 1,
      aimTelegraph: false,
      boss: null,
    };

    if (kind === 'boss') {
      const refs = group.userData.refs as BossRefs;
      refs.ringA.rotation.set(0, 0, 0);
      refs.ringB.rotation.set(1.12, 0, 0.34);
      refs.eye.scale.set(1, 0.68, 0.56);
      refs.light.intensity = 55;
      enemy.hittable = false;
      enemy.phase = 0;
      enemy.baseY = y;
      enemy.baseX = 0;
      enemy.boss = {
        refs,
        time: 0,
        phase: 1,
        entering: true,
        fanTimer: 1.3,
        aimedTimer: 1.6,
        spiralTimer: 1.8,
        escortTimer: 3.2,
        spiralAngle: Math.random() * Math.PI * 2,
        fanIndex: 0,
        dying: false,
        dyingTimer: 0,
        explosionTimer: 0,
        explosions: 0,
        targetZ: miniBoss ? -10.0 : -7.2,
        maxPhases: miniBoss ? 2 : 3,
        name: options.bossName ?? 'VEYRON-KERN',
        mini: miniBoss,
        variant: bossVariant,
        phaseGrace: 1.1,
        wallTimer: 2.6,
        sporeTimer: 2.8,
        wallIndex: 0,
        // Phasen-Domänen: Phase I nur Bodenmodus, Phase II nur Flugmodus, Phase III (Weltboss) beide.
        weakDomains: miniBoss ? ['surface', 'air'] : ['surface', 'air', 'any'],
      };
      this.applyBossPalette(refs, cycle);
      enemy.x = 0;
      enemy.z = -46;
      this.activeBoss = enemy;
    }

    this.enemies.push(enemy);
    return enemy;
  }

  effectiveDomain(enemy: Enemy): EnemyDomain {
    if (enemy.kind === 'boss' && enemy.boss) {
      return enemy.boss.weakDomains[Math.max(0, Math.min(enemy.boss.weakDomains.length - 1, enemy.boss.phase - 1))] ?? 'any';
    }
    return enemy.domain;
  }

  requiredMode(enemy: Enemy): 'flight' | 'ground' | 'any' {
    const domain = this.effectiveDomain(enemy);
    return domain === 'air' ? 'flight' : domain === 'surface' ? 'ground' : 'any';
  }

  /** Schadensmultiplikator je Modus/Domäne: passend 1, Luftziele im Boden 0,35, Oberfläche/Boss falsch = immun. */
  modeDamageMultiplier(enemy: Enemy, mode: PlayerMode): number {
    const required = this.requiredMode(enemy);
    if (required === 'any' || required === mode) return 1;
    if (enemy.kind === 'boss' || this.effectiveDomain(enemy) === 'surface') return 0;
    return 0.35;
  }

  canDamage(enemy: Enemy, mode: PlayerMode): boolean {
    return this.modeDamageMultiplier(enemy, mode) > 0;
  }

  hitEnemy(
    enemy: Enemy,
    damage: number,
    hitX: number,
    hitY: number,
    hitZ: number,
    mode?: PlayerMode,
  ): 'ignored' | 'hit' | 'killed' | 'immune' {
    if (enemy.state !== 'active' || !enemy.hittable) return 'ignored';
    if (mode) {
      const modeMul = this.modeDamageMultiplier(enemy, mode);
      if (modeMul <= 0) {
        this.effects.hitSpark(hitX, hitY, hitZ, [1.9, 1.35, 0.45], 0.55);
        return 'immune';
      }
      damage *= modeMul;
    }
    // Markierung: +20 % Schaden aus allen Quellen, solange der Timer läuft.
    const finalDamage = enemy.markTimer > 0 ? damage * 1.2 : damage;
    enemy.hp -= finalDamage;
    enemy.hitFlash = 0.12;

    if (enemy.kind === 'boss') {
      this.effects.hitSpark(hitX, hitY, hitZ, HDR.magenta, 0.65);
      const boss = enemy.boss;
      if (!boss || boss.dying) return 'ignored';
      if (enemy.hp <= 0) {
        enemy.hp = 0;
        this.startBossDying(enemy, boss);
        return 'killed';
      }
      const ratio = enemy.hp / enemy.maxHp;
      const phase = boss.maxPhases <= 2 ? (ratio > 0.5 ? 1 : 2) : ratio > 0.66 ? 1 : ratio > 0.33 ? 2 : 3;
      // Nie mehr als eine Phase pro Treffer überspringen (sonst gingen Phasen-Ansagen/Timer verloren)
      const nextPhase = Math.min(phase, boss.phase + 1);
      if (nextPhase > boss.phase) {
        boss.phase = nextPhase;
        this.triggerBossPhase(enemy, boss);
      }
      return 'hit';
    }

    this.effects.hitSpark(hitX, hitY, hitZ, HDR.amber, 0.6);
    if (enemy.hp <= 0) {
      this.killRegular(enemy);
      return 'killed';
    }
    return 'hit';
  }

  update(dt: number, time: number, scrollDelta: number, player: Player): void {
    let write = 0;
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (e.state === 'dead') continue;
      if (e.markTimer > 0) e.markTimer = Math.max(0, e.markTimer - dt);
      if (e.slowTimer > 0) e.slowTimer = Math.max(0, e.slowTimer - dt);
      const isBoss = e.kind === 'boss';
      const slow = !isBoss && e.slowTimer > 0 ? clamp(e.slowFactor, 0.15, 1) : 1;
      const edt = dt * slow;
      const escroll = scrollDelta * slow;
      e.age += edt;
      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);

      if (isBoss) {
        this.updateBoss(e, dt, time, player);
      } else {
        if (e.kind === 'wasp') this.updateWasp(e, edt, time, escroll);
        else if (e.kind === 'lancer') this.updateLancer(e, edt, time, escroll, player);
        else if (e.kind === 'manta') this.updateManta(e, edt, time, escroll, player);
        else if (e.kind === 'saucer') this.updateSaucer(e, edt, time, escroll, player);
        else if (e.kind === 'turret') this.updateTurret(e, edt, time, escroll, player);
        else if (e.kind === 'tank') this.updateTank(e, edt, time, escroll, player);
        else this.updateAsteroid(e, edt, time, escroll);

        const flash = 1 + e.hitFlash * 0.22;
        e.group.scale.setScalar(e.baseScale * flash);

        if (e.z > WORLD.despawnZ) {
          this.release(e);
          e.state = 'dead';
        }
      }

      if (e.state !== 'dead') this.enemies[write++] = e;
    }
    this.enemies.length = write;
  }

  // -------------------------------------------------------------------------
  // Reguläre Gegner
  // -------------------------------------------------------------------------

  private updateWasp(e: Enemy, dt: number, time: number, scrollDelta: number): void {
    e.z += scrollDelta + e.ownVz * dt;
    const sway = Math.sin(e.age * e.freq + e.phase);
    e.x = clamp(e.baseX + sway * e.amplitude, -this.fieldHalfWidth - 1.0, this.fieldHalfWidth + 1.0);
    e.y = e.baseY + Math.sin(e.age * 2.2 + e.phase) * 0.3;

    e.group.position.set(e.x, e.y, e.z);
    e.group.rotation.set(
      Math.sin(e.age * 2.0 + e.phase) * 0.07,
      Math.cos(e.age * e.freq + e.phase) * 0.24,
      -Math.cos(e.age * e.freq + e.phase) * Math.min(0.42, 0.12 + e.amplitude * 0.08),
    );
    // dezente Triebwerksspur
    if (Math.sin(time * 31 + e.phase * 9) > 0.82) {
      this.effects.engineTrail(e.x, e.y + 0.02, e.z - 1.05, HDR.magenta, 0.55, 0.22);
    }
  }

  private updateLancer(e: Enemy, dt: number, time: number, scrollDelta: number, player: Player): void {
    if (e.substate === 'enter') {
      e.z += scrollDelta + e.ownVz * dt;
      e.x = damp(e.x, clamp(e.baseX + Math.sin(e.age * 1.3 + e.phase) * e.strafeAmp * 0.45, -this.fieldHalfWidth - 0.15, this.fieldHalfWidth + 0.15), 3, dt);
      e.y = e.baseY + Math.sin(e.age * 2.1 + e.phase) * 0.25;
      if (e.z >= e.hoverZ) {
        e.substate = 'hover';
        e.stateTimer = 0;
        e.fireTimer = 0.75;
      }
      e.group.rotation.set(0, Math.cos(e.age * 1.3 + e.phase) * 0.12, -Math.cos(e.age * 1.3 + e.phase) * 0.2);
    } else if (e.substate === 'hover') {
      e.stateTimer += dt;
      const strafe = Math.sin(e.stateTimer * e.strafeFreq + e.phase);
      e.x = clamp(damp(e.x, e.baseX + strafe * e.strafeAmp, 3.8, dt), -this.fieldHalfWidth - 0.15, this.fieldHalfWidth + 0.15);
      e.z = damp(e.z, e.hoverZ + Math.sin(e.age * 1.5 + e.phase) * 1.1, 4.5, dt);
      e.y = e.baseY + Math.sin(e.age * 2.4 + e.phase) * 0.3;

      e.group.rotation.set(
        Math.sin(e.age * 1.7) * 0.04,
        Math.cos(e.stateTimer * e.strafeFreq + e.phase) * 0.16,
        -Math.cos(e.stateTimer * e.strafeFreq + e.phase) * 0.24,
      );

      // Salvenfeuer
      if (e.burstLeft > 0) {
        e.burstTimer -= dt;
        let guard = 0;
        while (e.burstTimer <= 0 && e.burstLeft > 0 && guard < 3) {
          guard++;
          const side = e.burstIndex % 2 === 0 ? -1 : 1;
          e.burstIndex++;
          const ox = e.x + side * 0.94;
          const oz = e.z + 2.1;
          this.fireAimedFrom(ox, e.y, oz, player, 17.0 * e.bulletSpeedMul, 0.05, BULLET_ROSE, 0.32);
          e.burstLeft--;
          e.burstTimer += 0.14;
        }
        if (e.burstLeft === 0) e.fireTimer = 1.75 + Math.random() * 0.5;
      } else {
        e.fireTimer -= dt;
        if (e.fireTimer <= 0) {
          e.burstLeft = e.cycle >= 3 ? 3 : 2;
          e.burstTimer = 0;
        }
      }

      if (e.stateTimer >= e.hoverTime) {
        e.substate = 'dive';
        e.ownVz = 14.5;
      }
    } else {
      e.z += scrollDelta + e.ownVz * dt;
      e.x = clamp(e.x + Math.sin(e.age * 2.1 + e.phase) * dt * 0.7, -this.fieldHalfWidth - 0.3, this.fieldHalfWidth + 0.3);
      e.group.rotation.set(damp(e.group.rotation.x, 0.38, 5, dt), 0, damp(e.group.rotation.z, 0, 4, dt));
      if (Math.sin(time * 28 + e.phase * 7) > 0.76) {
        this.effects.engineTrail(e.x, e.y, e.z - 1.6, HDR.rose, 0.75, 0.28);
      }
    }

    e.group.position.set(e.x, e.y, e.z);
  }

  private updateManta(e: Enemy, dt: number, time: number, scrollDelta: number, player: Player): void {
    e.z += scrollDelta + e.ownVz * dt;
    const sway = Math.sin(e.age * e.freq + e.phase);
    e.x = clamp(e.baseX + sway * e.strafeAmp, -this.fieldHalfWidth - 0.6, this.fieldHalfWidth + 0.6);
    e.y = e.baseY + Math.sin(e.age * 1.8 + e.phase) * 0.35;

    e.group.position.set(e.x, e.y, e.z);
    e.group.rotation.set(
      -Math.sin(e.age * e.freq + e.phase) * 0.06,
      Math.cos(e.age * e.freq + e.phase) * 0.12,
      Math.cos(e.age * e.freq + e.phase) * 0.36,
    );

    if (e.z < 8.0) {
      e.fireTimer -= dt;
      if (e.fireTimer <= 0) {
        e.fireTimer = 1.95 - Math.min(0.45, (e.bulletSpeedMul - 1) * 1.5);
        const ox = e.x;
        const oz = e.z + 1.8;
        const dx = player.x - ox;
        const dz = Math.max(3.5, player.z - oz);
        const base = Math.atan2(dx, dz);
        const speed = 15.8 * e.bulletSpeedMul;
        const count = 5;
        for (let i = 0; i < count; i++) {
          const angle = base + (i - (count - 1) / 2) * 0.17;
          this.projectiles.spawnEnemy(
            ox + Math.sin(angle) * 1.1,
            e.y - 0.35,
            oz,
            Math.sin(angle) * speed,
            0,
            Math.cos(angle) * speed,
            0.35,
            i % 2 === 0 ? BULLET_AMBER : BULLET_ROSE,
          );
        }
      }
    }

    if (Math.sin(time * 26 + e.phase * 5) > 0.86) {
      this.effects.engineTrail(e.x, e.y, e.z - 1.6, HDR.amber, 0.55, 0.3);
    }
  }

  private updateSaucer(e: Enemy, dt: number, time: number, scrollDelta: number, player: Player): void {
    const bound = this.fieldHalfWidth + 0.2;
    if (e.substate === 'enter') {
      e.z += scrollDelta + e.ownVz * dt;
      e.x = damp(e.x, clamp(e.baseX, -bound, bound), 3, dt);
      e.y = e.baseY + Math.sin(e.age * 2.0 + e.phase) * 0.25;
      e.group.rotation.set(0, e.age * 1.4 + e.phase, Math.sin(e.age * 2.2 + e.phase) * 0.12);
      if (e.z >= e.hoverZ) {
        e.substate = 'hover';
        e.stateTimer = 0;
        e.fireTimer = 0.55;
      }
    } else if (e.substate === 'hover') {
      e.stateTimer += dt;
      const strafe = Math.sin(e.stateTimer * e.strafeFreq + e.phase);
      e.x = clamp(damp(e.x, e.baseX + strafe * e.strafeAmp, 3.4, dt), -bound, bound);
      e.z = damp(e.z, e.hoverZ + Math.sin(e.age * 1.4 + e.phase) * 0.8, 4.2, dt);
      e.y = e.baseY + Math.sin(e.age * 2.3 + e.phase) * 0.32;
      e.group.rotation.set(
        Math.sin(e.age * 1.6) * 0.06,
        e.age * 1.8 + e.phase,
        Math.cos(e.stateTimer * e.strafeFreq + e.phase) * 0.14,
      );

      e.fireTimer -= dt;
      if (e.fireTimer <= 0) {
        e.fireTimer = Math.max(1.5, 2.1 - Math.min(0.45, (e.bulletSpeedMul - 1) * 1.4));
        const ox = e.x;
        const oy = e.y - 0.15;
        const oz = e.z + 1.0;
        const base = Math.atan2(player.x - ox, Math.max(3.5, player.z - oz));
        const speed = 14.8 * e.bulletSpeedMul;
        const count = 5;
        for (let i = 0; i < count; i++) {
          const angle = base + (i - (count - 1) / 2) * 0.21;
          this.projectiles.spawnEnemy(
            ox + Math.sin(angle) * 0.5,
            oy,
            oz,
            Math.sin(angle) * speed,
            0,
            Math.cos(angle) * speed,
            0.33,
            i % 2 === 0 ? BULLET_ROSE : BULLET_AMBER,
          );
        }
        for (let i = 0; i < 2; i++) {
          const angle = base + 0.1 + (i - 0.5) * 0.42;
          this.projectiles.spawnEnemy(
            ox + Math.sin(angle) * 0.4,
            oy + 0.1,
            oz,
            Math.sin(angle) * speed * 0.84,
            0,
            Math.cos(angle) * speed * 0.84,
            0.3,
            BULLET_PINK,
          );
        }
        this.audio.enemyShoot(e.x / 14);
      }

      if (e.stateTimer >= e.hoverTime) {
        e.substate = 'dive';
        e.ownVz = 15.5;
      }
    } else {
      e.z += scrollDelta + e.ownVz * dt;
      e.x = clamp(e.x + Math.sin(e.age * 1.8 + e.phase) * dt * 0.6, -this.fieldHalfWidth - 0.3, this.fieldHalfWidth + 0.3);
      e.group.rotation.set(damp(e.group.rotation.x, 0.3, 5, dt), e.age * 2.2, damp(e.group.rotation.z, 0, 4, dt));
      if (Math.sin(time * 27 + e.phase * 7) > 0.8) {
        this.effects.engineTrail(e.x, e.y - 0.1, e.z - 1.2, HDR.amber, 0.65, 0.26);
      }
    }
    e.group.position.set(e.x, e.y, e.z);
  }

  private updateTurret(e: Enemy, dt: number, time: number, scrollDelta: number, player: Player): void {
    const head = (e.group.userData.refs as { head?: THREE.Group } | undefined)?.head;
    e.y = e.baseY + Math.sin(time * 1.4 + e.phase) * 0.05;
    if (e.substate === 'enter') {
      e.z += scrollDelta + e.ownVz * dt;
      if (e.z >= e.hoverZ) {
        e.substate = 'hover';
        e.stateTimer = 0;
        e.fireTimer = 0.8;
      }
      e.group.rotation.set(0, 0, 0);
    } else if (e.substate === 'hover') {
      e.stateTimer += dt;
      e.z = damp(e.z, e.hoverZ, 3.2, dt);
      const angle = Math.atan2(player.x - e.x, player.z - e.z);
      if (head) head.rotation.y = damp(head.rotation.y, angle, 5, dt);
      e.fireTimer -= dt;
      if (!e.aimTelegraph && e.fireTimer <= 0.38) {
        e.aimTelegraph = true;
        this.effects.hitSpark(e.x, e.y + 0.9, e.z + 0.65, HDR.amber, 1.15);
      }
      if (e.fireTimer <= 0) {
        e.fireTimer = 1.9 + Math.random() * 0.45;
        e.aimTelegraph = false;
        const ox = e.x;
        const oz = e.z + 0.8;
        const speed = 11.5 * e.bulletSpeedMul;
        this.fireAimedFrom(ox, e.y + 0.3, oz, player, speed, 0.03, BULLET_AMBER, 0.34, true);
        this.audio.enemyShoot(clamp(e.x / 12, -1, 1));
      }
      if (e.stateTimer >= e.hoverTime) {
        e.substate = 'dive';
        e.ownVz = 7.0;
      }
    } else {
      e.z += scrollDelta + e.ownVz * dt;
    }
    e.group.position.set(e.x, e.y, e.z);
  }

  private updateTank(e: Enemy, dt: number, time: number, scrollDelta: number, player: Player): void {
    e.z += scrollDelta + e.ownVz * dt;
    const bound = this.fieldHalfWidth + 0.8;
    e.x = clamp(e.baseX + Math.sin(e.age * e.strafeFreq * 0.55 + e.phase) * e.strafeAmp, -bound, bound);
    e.y = e.baseY + Math.sin(e.age * 2.1 + e.phase) * 0.04;
    // Panzerwanne schwenkt leicht in Fahrtrichtung, Turm zielt auf den Spieler
    e.group.rotation.set(0, 0, Math.cos(e.age * e.strafeFreq * 0.55 + e.phase) * 0.08);
    e.fireTimer -= dt;
    if (e.z > -13 && e.z < 2.5 && !e.aimTelegraph && e.fireTimer <= 0.42) {
      e.aimTelegraph = true;
      this.effects.hitSpark(e.x, e.y + 0.9, e.z + 0.7, HDR.amber, 1.2);
    }
    if (e.z > -13 && e.z < 2.5 && e.fireTimer <= 0) {
      e.fireTimer = 2.5 + Math.random() * 0.45;
      e.aimTelegraph = false;
      const ox = e.x;
      const oz = e.z + 0.9;
      const dx = player.x - ox;
      const dz = Math.max(3.0, player.z - oz);
      const base = Math.atan2(dx, dz);
      const speed = 11.0 * e.bulletSpeedMul;
      const shells = e.cycle >= 6 ? 5 : 3;
      for (let i = 0; i < shells; i++) {
        const angle = base + (i - (shells - 1) / 2) * 0.22;
        this.projectiles.spawnEnemy(
          ox + Math.sin(angle) * 0.8,
          e.y + 0.3,
          oz,
          Math.sin(angle) * speed,
          0,
          Math.cos(angle) * speed,
          0.34,
          i === Math.floor(shells / 2) ? BULLET_ROSE : BULLET_AMBER,
          1,
          true,
        );
      }
      this.audio.enemyShoot(clamp(e.x / 12, -1, 1));
    }
    if (Math.sin(time * 22 + e.phase * 5) > 0.96) {
      this.effects.engineTrail(e.x + Math.sin(time * 3 + e.phase) * 0.9, 3.6, e.z + 1.4, HDR.amber, 0.55, 0.22);
    }
    e.group.position.set(e.x, e.y, e.z);
  }

  private updateAsteroid(e: Enemy, dt: number, time: number, scrollDelta: number): void {
    e.z += scrollDelta + e.ownVz * dt;
    const bound = this.fieldHalfWidth + 1.2;
    e.x = clamp(e.baseX + Math.sin(e.age * e.freq + e.phase) * e.amplitude, -bound, bound);
    e.y = e.baseY + Math.sin(e.age * 1.15 + e.phase) * 0.25;
    e.group.position.set(e.x, e.y, e.z);
    e.group.rotation.set(e.age * 0.65 + e.phase, e.age * 0.42 + e.phase * 1.7, e.age * 0.5 + e.phase * 0.6);
    if (Math.sin(time * 19 + e.phase * 5) > 0.985) {
      this.effects.hitSpark(e.x + Math.sin(e.phase) * 0.4, e.y + 0.2, e.z + 0.3, HDR.amber, 0.35);
    }
  }

  private fireAimedFrom(
    ox: number,
    oy: number,
    oz: number,
    player: Player,
    speed: number,
    spread: number,
    color: Rgb,
    radius: number,
    surface = false,
  ): void {
    const dx = player.x - ox;
    const dz = Math.max(2.5, player.z - oz);
    const angle = Math.atan2(dx, dz) + (Math.random() - 0.5) * spread * 2;
    this.projectiles.spawnEnemy(
      ox,
      oy,
      oz,
      Math.sin(angle) * speed,
      0,
      Math.cos(angle) * speed,
      radius,
      color,
      1,
      surface,
    );
  }

  // -------------------------------------------------------------------------
  // Boss
  // -------------------------------------------------------------------------

  private updateBoss(e: Enemy, dt: number, time: number, player: Player): void {
    const boss = e.boss;
    if (!boss) return;
    const refs = boss.refs;

    if (boss.dying) {
      this.updateBossDying(e, boss, dt);
      return;
    }

    if (boss.entering) {
      const t = clamp(e.age / 2.35, 0, 1);
      const eased = easeOutCubic(t);
      e.x = 0;
      e.z = -46 + (boss.targetZ - -46) * eased;
      e.y = e.baseY + Math.sin(e.age * 3.2) * 0.12 * (1 - eased);
      e.group.position.set(e.x, e.y, e.z);
      refs.ringA.rotation.y += dt * 1.3;
      refs.ringB.rotation.y += dt * 1.9;
      if (t >= 1) {
        boss.entering = false;
        boss.time = 0;
        e.hittable = true;
        e.z = boss.targetZ;
        this.audio.alarm();
      }
      return;
    }

    boss.time += dt;
    const t = boss.time;
    const variant = boss.variant;
    const bossSway = Math.max(2.8, Math.min(6.3, this.fieldHalfWidth - 3.0));
    const swayFreq = variant === 'raptor' ? 0.92 : variant === 'hive' ? 0.44 : variant === 'leviathan' ? 0.48 : 0.52;
    const swayAmp = variant === 'hive' ? bossSway * 0.74 : variant === 'leviathan' ? bossSway * 1.04 : bossSway;
    const zAmp = variant === 'raptor' ? 1.7 : variant === 'hive' ? 1.0 : 1.25;
    e.x = Math.sin(t * swayFreq) * swayAmp;
    e.z = boss.targetZ + Math.sin(t * 0.8) * zAmp;
    e.y = e.baseY + Math.sin(t * 1.15) * (variant === 'leviathan' ? 0.2 : 0.35);

    const jitter = e.hitFlash > 0 ? 0.04 : 0;
    e.group.position.set(e.x + Math.sin(time * 61) * jitter, e.y, e.z);
    e.group.rotation.set(
      Math.sin(t * 0.9) * 0.025,
      variant === 'raptor' ? Math.sin(t * 0.9) * 0.12 : Math.sin(t * 0.5) * 0.05,
      variant === 'raptor' ? Math.sin(t * 1.1) * 0.2 : Math.sin(t * 0.7) * 0.035,
    );

    refs.ringA.rotation.y += dt * (variant === 'raptor' ? 2.1 : 0.62 + boss.phase * 0.24);
    refs.ringA.rotation.x = Math.sin(t * 0.8) * 0.1;
    refs.ringA.rotation.z = Math.sin(t * 0.65 + 1.0) * 0.09;
    refs.ringB.rotation.y += dt * (variant === 'raptor' ? -2.4 : 1.15 + boss.phase * 0.34);
    refs.ringB.rotation.z = 0.34 + Math.sin(t * 0.7) * 0.22;

    const pulse = 1 + 0.045 * Math.sin(t * 5.5) + boss.phase * 0.012;
    refs.eye.scale.set(pulse, 0.68 * pulse, 0.56 * pulse);
    refs.light.intensity = 44 + 14 * Math.sin(t * 5.0) + boss.phase * 12;
    refs.light.position.set(e.x, e.y + 0.9, e.z + 2.6);
    if (variant === 'bastion') this.lib.bossCore.emissiveIntensity = 1.9 + 0.6 * Math.sin(t * 4.2) + boss.phase * 0.18;

    if (refs.pods) {
      const shrink = 1 - (boss.phase - 1) * 0.11;
      for (let i = 0; i < refs.pods.length; i++) {
        const pod = refs.pods[i];
        const base = (pod.userData.baseScale as number | undefined) ?? 1;
        pod.scale.setScalar(base * shrink * (1 + 0.08 * Math.sin(t * 3.4 + i * 1.2)));
      }
    }
    if (refs.tail) {
      for (let i = 0; i < refs.tail.length; i++) {
        const seg = refs.tail[i];
        const baseX = (seg.userData.baseX as number | undefined) ?? 0;
        const idx = (seg.userData.index as number | undefined) ?? i;
        const wave = Math.sin(t * 2.3 - idx * 0.55 + boss.phase * 0.7) * (0.5 + idx * 0.34);
        seg.position.x = baseX + wave;
        seg.position.y = 0.55 + Math.sin(t * 1.9 - idx * 0.5) * 0.12;
      }
    }

    if (boss.phaseGrace > 0) {
      boss.phaseGrace = Math.max(0, boss.phaseGrace - dt);
      return;
    }

    this.updateBossAttacks(e, boss, dt, player);
  }

  private spawnBossFan(e: Enemy, centerAngle: number, count: number, step: number, speed: number, radius: number, color: Rgb, y = 6.45): void {
    for (let i = 0; i < count; i++) {
      const angle = centerAngle + (i - (count - 1) / 2) * step;
      this.projectiles.spawnEnemy(
        e.x + Math.sin(angle) * 2.1,
        y,
        e.z + 1.6 + Math.cos(angle) * 1.1,
        Math.sin(angle) * speed,
        0,
        Math.cos(angle) * speed,
        radius,
        color,
      );
    }
  }

  private spawnBossAimed(e: Enemy, centerAngle: number, count: number, step: number, speed: number, radius: number, color: Rgb, y = 6.2): void {
    for (let i = 0; i < count; i++) {
      const angle = centerAngle + (i - (count - 1) / 2) * step;
      this.projectiles.spawnEnemy(
        e.x + Math.sin(angle) * 1.9,
        y,
        e.z + 1.9,
        Math.sin(angle) * speed,
        0,
        Math.cos(angle) * speed,
        radius,
        color,
      );
    }
  }

  /** Lückenwand: Kugelreihe über die Feldbreite mit sicherer Lücke um gapCenterX. */
  private spawnBossGapWall(e: Enemy, gapCenterX: number, slots: number, gapSlots: number, speed: number, color: Rgb): void {
    const span = Math.min(this.fieldHalfWidth * 1.86, 23.5);
    const left = -span / 2;
    const spacing = span / Math.max(1, slots - 1);
    const gx = clamp(gapCenterX, -this.fieldHalfWidth + 2.4, this.fieldHalfWidth - 2.4);
    const halfGap = (gapSlots / 2) * spacing + 0.25;
    for (let i = 0; i < slots; i++) {
      const x = left + i * spacing;
      if (Math.abs(x - gx) <= halfGap) continue;
      this.projectiles.spawnEnemy(x, 6.25, e.z + 1.2, 0, 0, speed, 0.32, color);
    }
    this.effects.shockwaves.spawn(gx, 0.35, e.z + 3.2, 0.45, spacing * gapSlots * 0.85, 0.4, HDR.amber, 1.0);
  }

  private updateBossAttacks(e: Enemy, boss: BossRuntime, dt: number, player: Player): void {
    const playerAngle = Math.atan2(player.x - e.x, Math.max(3.0, player.z - e.z));
    const speedMul = Math.min(1.15, e.bulletSpeedMul);
    const phase = boss.phase;
    const mini = boss.mini;
    const variant = boss.variant;
    const miniFactor = mini ? 0.9 : 1;
    const capSpeed = (base: number, cap: number): number => Math.min(cap, base * speedMul * miniFactor);
    const wi = Math.max(0, Math.min(9, e.cycle));
    const cadence = WORLD_BOSS_CADENCE[wi];
    const fanBonus = WORLD_BOSS_FAN_BONUS[wi];
    const wallFactor = WORLD_BOSS_WALL_FACTOR[wi];
    const sporeFactor = WORLD_BOSS_SPORE_FACTOR[wi];
    const wWorld = getWorld(wi);
    const wA: Rgb = wWorld.neonPalette[0] ?? BULLET_PINK;
    const wB: Rgb = wWorld.neonPalette[1] ?? BULLET_AMBER;
    const wC: Rgb = wWorld.searchlightColors[0] ?? BULLET_CRIMSON;

    boss.fanTimer -= dt;
    boss.aimedTimer -= dt;
    boss.wallTimer -= dt;
    boss.sporeTimer -= dt;
    if (phase >= 2) boss.spiralTimer -= dt;

    // --- Fächer / Pod-Salven ---
    const fanActive = variant === 'bastion' ? true : variant === 'raptor' ? phase >= 2 : variant === 'hive' ? phase === 3 : false;
    if (fanActive && boss.fanTimer <= 0) {
      if (variant === 'bastion') {
        boss.fanTimer = (phase === 1 ? 1.85 : phase === 2 ? 1.7 : 1.55) * (mini ? 1.25 : 1) * cadence;
        const count = (mini ? (phase === 1 ? 4 : 5) : phase === 1 ? 5 : 6) + (mini ? 0 : fanBonus);
        const step = phase === 1 ? 0.21 : 0.2;
        const speed = capSpeed(phase === 3 ? 17.5 : 16.5, 17.5);
        const color = [wA, wB, wC][boss.fanIndex % 3];
        boss.fanIndex++;
        this.spawnBossFan(e, playerAngle, count, step, speed, 0.33, color);
      } else if (variant === 'raptor') {
        boss.fanTimer = (phase === 2 ? 1.9 : 1.7) * (mini ? 1.25 : 1) * cadence;
        const count = (mini ? 3 : 5) + (mini ? 0 : fanBonus);
        const speed = capSpeed(16.2, 17);
        this.spawnBossFan(e, playerAngle, count, 0.21, speed, 0.32, boss.fanIndex++ % 2 === 0 ? wA : wB);
      } else {
        boss.fanTimer = 1.35 * (mini ? 1.25 : 1) * cadence;
        const count = (mini ? 4 : 6) + (mini ? 0 : fanBonus);
        const speed = capSpeed(13.5, 14.5);
        this.spawnBossFan(e, playerAngle, count, 0.25, speed, 0.34, [wA[0] * 0.7 + 0.1, wA[1] * 0.7 + 0.1, wA[2] * 0.7 + 0.1]);
      }
      this.audio.bossShoot(e.x / 14);
    }

    // --- Zielschüsse / Cluster ---
    const aimedActive =
      variant === 'bastion' || variant === 'raptor' || variant === 'leviathan'
        ? true
        : phase === 1 || phase === 3;
    if (aimedActive && boss.aimedTimer <= 0) {
      if (variant === 'bastion') {
        boss.aimedTimer = (phase === 1 ? 2.2 : phase === 2 ? 1.8 : 1.6) * (mini ? 1.2 : 1) * cadence;
        const count = mini ? 2 : phase === 3 ? 3 : 2;
        const speed = capSpeed(17.5, 19);
        this.spawnBossAimed(e, playerAngle, count, 0.16, speed, 0.31, wC);
      } else if (variant === 'raptor') {
        boss.aimedTimer = (phase === 1 ? 1.55 : phase === 2 ? 2.6 : 1.5) * (mini ? 1.2 : 1) * cadence;
        const count = mini ? 2 : phase === 3 ? 3 : 2;
        const speed = capSpeed(phase === 1 ? 17.8 : 17.0, 19);
        this.spawnBossAimed(e, playerAngle, count, 0.17, speed, 0.3, phase === 1 ? wB : wC);
      } else if (variant === 'hive') {
        if (phase === 1) {
          boss.aimedTimer = 2.15 * (mini ? 1.25 : 1) * cadence;
          const speed = capSpeed(11.0, 12);
          this.spawnBossAimed(e, playerAngle, 3, 0.32, speed, 0.36, [wA[0] * 0.7 + 0.1, wA[1] * 0.7 + 0.1, wA[2] * 0.7 + 0.1], 6.3);
        } else {
          boss.aimedTimer = 2.25 * (mini ? 1.2 : 1) * cadence;
          const count = mini ? 2 : 3;
          const speed = capSpeed(16.5, 18);
          this.spawnBossAimed(e, playerAngle, count, 0.17, speed, 0.31, wB);
        }
      } else {
        boss.aimedTimer = (phase === 1 ? 2.1 : phase === 2 ? 1.8 : 2.5) * (mini ? 1.2 : 1) * cadence;
        const count = mini ? 1 : phase === 3 ? 1 : 2;
        const speed = capSpeed(phase === 2 ? 16.5 : 15.5, 18);
        this.spawnBossAimed(e, playerAngle, count, 0.22, speed, 0.32, phase === 1 ? wB : wC);
      }
      this.audio.bossShoot(e.x / 14);
    }

    // --- Spiralen (fair: langsam, 1 Arm in Mini, max. 2 Arme) ---
    const spiralActive = phase >= 2 && !(variant === 'leviathan' && phase === 3) && !(variant === 'hive' && phase === 3) && !(variant === 'raptor' && phase === 3);
    if (spiralActive) {
      let guard = 0;
      while (boss.spiralTimer <= 0 && guard < 3) {
        guard++;
        const tick = (variant === 'hive' ? 0.24 : variant === 'raptor' ? 0.22 : 0.21) * (mini ? 1.35 : 1) * (phase === 3 ? 1.12 : 1) * Math.max(0.9, cadence);
        boss.spiralTimer += tick;
        boss.spiralAngle += mini ? 0.22 : 0.24;
        let arms = 1;
        if (!mini && ((variant === 'hive' && phase === 2) || (variant === 'leviathan' && phase === 2))) arms = 2;
        const speed = capSpeed(variant === 'hive' ? 9.6 : 10.8, 11.8);
        for (let arm = 0; arm < arms; arm++) {
          const angle = boss.spiralAngle + arm * Math.PI;
          this.projectiles.spawnEnemy(
            e.x + Math.cos(angle) * 2.2,
            6.8,
            e.z + 1.2 + Math.sin(angle) * 0.8,
            Math.sin(angle) * speed,
            0,
            Math.cos(angle) * speed,
            0.33,
            arm === 0 ? wA : wB,
          );
        }
        this.audio.bossShoot(e.x / 14);
      }
    }

    // --- Lückenwände (Leviathan P1/P3, Bastion P3, Raptor P3) ---
    const wallActive = (variant === 'leviathan' && phase !== 2) || (variant === 'bastion' && phase === 3) || (variant === 'raptor' && phase === 3);
    if (wallActive && boss.wallTimer <= 0) {
      if (variant === 'leviathan') {
        boss.wallTimer = (phase === 1 ? 3.0 : 2.15) * (mini ? 1.25 : 1) * cadence * wallFactor;
        const gx = player.x + Math.sin(boss.wallIndex * 1.3) * (phase === 1 ? 1.1 : 2.3);
        const speed = capSpeed(10.5, 11.5);
        this.spawnBossGapWall(e, gx, phase === 1 ? 9 : 11, 3, speed, phase === 1 ? wB : wC);
      } else if (variant === 'bastion') {
        boss.wallTimer = 3.1 * (mini ? 1.25 : 1) * cadence * wallFactor;
        this.spawnBossGapWall(e, player.x, 11, 3, capSpeed(10.2, 11.2), wB);
      } else {
        boss.wallTimer = 2.75 * (mini ? 1.25 : 1) * cadence * wallFactor;
        this.spawnBossGapWall(e, player.x + Math.sin(boss.wallIndex * 1.7) * 1.5, 11, 3, capSpeed(10.8, 11.6), wA);
      }
      boss.wallIndex++;
      this.audio.bossShoot(e.x / 14);
    }

    // --- HIVE-Sporen (Phase 2): langsame stationäre Hindernisse mit Warnring ---
    if (variant === 'hive' && phase === 2 && boss.sporeTimer <= 0) {
      boss.sporeTimer = 4.0 * (mini ? 1.25 : 1) * cadence * sporeFactor;
      for (const side of [-1, 1]) {
        const sx = clamp(player.x + side * (2.0 + Math.random() * 1.2), -this.fieldHalfWidth + 2.0, this.fieldHalfWidth - 2.0);
        const sz = -5.4 + Math.random() * 2.6;
        this.effects.shockwaves.spawn(sx, 0.3, sz, 0.35, 2.2, 0.5, HDR.green, 1.0);
        this.projectiles.spawnEnemy(sx, 6.1, sz, 0, 0, 0, 0.46, [wA[0] * 0.6 + 0.12, wA[1] * 0.6 + 0.12, wA[2] * 0.6 + 0.12]);
      }
      this.audio.bossShoot(e.x / 14);
    }

    // --- Eskorten (Phase 1 und 2, max. 2) ---
    if (phase <= 2) {
      boss.escortTimer -= dt;
      if (boss.escortTimer <= 0) {
        boss.escortTimer = phase === 1 ? 5.8 : 7.4;
        let wasps = 0;
        for (const other of this.enemies) if (other.kind === 'wasp' && other.state === 'active') wasps++;
        if (wasps <= 2) {
          const sides = mini ? [Math.random() < 0.5 ? -1 : 1] : [-1, 1];
          for (const side of sides) {
            this.spawn({
              kind: 'wasp',
              x: clamp(e.x + side * Math.min(5.0, this.fieldHalfWidth * 0.5), -this.fieldHalfWidth - 0.2, this.fieldHalfWidth + 0.2),
              y: 5.4,
              z: e.z + 0.8,
              amplitude: 0.7,
              freq: 2.4,
              hpMul: 0.85 * (1 + e.cycle * 0.28),
              bulletSpeedMul: e.bulletSpeedMul,
              scoreMul: 0.8,
              cycle: e.cycle,
            });
          }
        }
      }
    }
  }

  private triggerBossPhase(e: Enemy, boss: BossRuntime): void {
    this.projectiles.clearEnemyBullets();
    this.effects.bossExplosion(e.x - 2.4, e.y + 0.6, e.z + 1.2, 1.15);
    this.effects.bossExplosion(e.x + 2.6, e.y - 0.4, e.z + 1.0, 1.05);
    this.effects.shockwaves.spawn(e.x, e.y - 0.4, e.z + 1.0, 2.2, 19, 0.9, HDR.magenta, 1.5);
    this.effects.kick(0.95);
    this.audio.bossPhase();
    // Faires Atemfenster: kein Feuer während phaseGrace, danach erst nach kurzem Timing.
    boss.phaseGrace = boss.mini ? 1.1 : 1.3;
    boss.fanTimer = 0.9;
    boss.aimedTimer = 1.1;
    boss.spiralTimer = 1.5;
    boss.wallTimer = 1.8;
    boss.sporeTimer = 2.0;
    boss.escortTimer = 3.4;
    this.events.onBossPhase(e, boss.phase);
  }

  private startBossDying(e: Enemy, boss: BossRuntime): void {
    boss.dying = true;
    boss.dyingTimer = boss.mini ? 2.0 : 2.75;
    boss.explosionTimer = 0.04;
    boss.explosions = 0;
    e.state = 'dying';
    e.hittable = false;
    this.projectiles.clearEnemyBullets();
    this.events.onBossDying(e);
  }

  private updateBossDying(e: Enemy, boss: BossRuntime, dt: number): void {
    boss.dyingTimer -= dt;
    boss.time += dt;
    boss.explosionTimer -= dt;
    const refs = boss.refs;

    e.group.position.set(e.x + Math.sin(boss.time * 57) * 0.16, e.y + Math.sin(boss.time * 43) * 0.14, e.z);
    e.group.rotation.set(Math.sin(boss.time * 19) * 0.04, Math.sin(boss.time * 15) * 0.05, Math.sin(boss.time * 23) * 0.05);
    refs.ringA.rotation.y += dt * 4.2;
    refs.ringB.rotation.y += dt * 6.0;
    refs.light.intensity = 46 + Math.random() * 46;
    this.lib.bossCore.emissiveIntensity = 2.2 + Math.random() * 1.8;

    if (boss.explosionTimer <= 0 && boss.dyingTimer > 0.05) {
      boss.explosionTimer = 0.1 + Math.random() * 0.14;
      boss.explosions++;
      const ox = e.x + (Math.random() - 0.5) * 9.5;
      const oy = e.y + (Math.random() - 0.5) * 3.6;
      const oz = e.z + (Math.random() - 0.5) * 2.8;
      this.effects.bossExplosion(ox, oy, oz, 0.55 + Math.random() * 0.65);
      this.audio.explosion(0.9 + Math.random() * 0.6, (Math.random() * 2 - 1) * 0.45);
    }

    if (boss.dyingTimer <= 0) {
      const cx = e.x;
      const cy = e.y;
      const cz = e.z;
      this.effects.bossExplosion(cx, cy, cz + 1.0, 2.4);
      this.effects.bossExplosion(cx - 3.8, cy + 0.6, cz, 1.7);
      this.effects.bossExplosion(cx + 3.9, cy - 0.4, cz + 0.5, 1.8);
      this.effects.explosion(cx, cy, cz, { scale: 2.9, palette: [HDR.ice, HDR.cyan, HDR.amber, HDR.magenta], ringColor: HDR.cyan, kick: 1.6, flashIntensity: 220 });
      this.effects.shockwaves.spawn(cx, 0.16, cz, 2.0, 26, 1.1, HDR.cyan, 1.8);
      this.effects.kick(1.5);
      this.audio.explosion(2.4);

      const score = e.scoreValue;
      const drop = e.drop;
      this.release(e);
      e.state = 'dead';
      e.scoreValue = score;
      e.drop = drop;
      this.activeBoss = null;
      this.events.onBossDefeated(e);
    }
  }

  // -------------------------------------------------------------------------
  // Pooling / Lebenszyklus
  // -------------------------------------------------------------------------

  private killRegular(e: Enemy): void {
    const scale = DEATH_SCALE[e.kind];
    let palette: Rgb[];
    let ringColor: Rgb = HDR.amber;
    if (e.kind === 'wasp') {
      palette = [HDR.gold, HDR.amber, [3.2, 1.85, 0.55], HDR.ice];
      ringColor = HDR.amber;
    } else if (e.kind === 'lancer') {
      palette = [HDR.amber, HDR.gold, [3.4, 1.05, 0.28], HDR.ice, [0.7, 0.75, 0.85]];
    } else if (e.kind === 'saucer') {
      palette = [HDR.amber, HDR.magenta, HDR.rose, HDR.ice, [3.2, 1.2, 0.35]];
      ringColor = HDR.rose;
    } else if (e.kind === 'asteroid') {
      palette = [HDR.amber, [2.0, 1.25, 0.62], HDR.ice, [2.4, 0.72, 0.28], [0.55, 0.5, 0.58]];
      ringColor = HDR.amber;
    } else {
      palette = [HDR.amber, HDR.gold, HDR.rose, HDR.ice, [3.3, 0.9, 0.22]];
    }
    this.effects.explosion(e.x, e.y, e.z, { scale, palette, ringColor });
    if (e.kind === 'asteroid') this.audio.asteroidBreak(scale, e.x / 14);
    else this.audio.explosion(scale, e.x / 14);

    const evt = e;
    e.state = 'dead';
    this.release(e);
    this.events.onEnemyKilled(evt);
  }

  private acquire(kind: EnemyKind, bossVariant: BossVariant = 'bastion'): THREE.Group {
    if (kind === 'boss') {
      const bossPool = this.bossPools[bossVariant];
      const pooledBoss = bossPool.pop();
      if (pooledBoss) {
        this.root.add(pooledBoss);
        return pooledBoss;
      }
      const boss = createBossModel(this.lib, this.bossLight, bossVariant);
      boss.group.userData.refs = boss.refs;
      boss.group.userData.bossVariant = bossVariant;
      this.root.add(boss.group);
      return boss.group;
    }
    const pool = this.pools[kind];
    const pooled = pool.pop();
    if (pooled) {
      this.root.add(pooled);
      return pooled;
    }
    let group: THREE.Group;
    if (kind === 'wasp') group = createWaspModel(this.lib);
    else if (kind === 'lancer') group = createLancerModel(this.lib);
    else if (kind === 'manta') group = createMantaModel(this.lib);
    else if (kind === 'saucer') group = createSaucerModel(this.lib);
    else if (kind === 'asteroid') group = createAsteroidModel(this.lib);
    else if (kind === 'turret') group = createTurretModel(this.lib);
    else group = createTankModel(this.lib);
    this.root.add(group);
    return group;
  }

  private release(e: Enemy): void {
    e.group.visible = false;
    if (e.group.parent !== this.root && e.group.parent) e.group.parent.remove(e.group);
    if (!e.group.parent) this.root.add(e.group);
    if (e.kind === 'boss') {
      const variant = (e.boss?.variant ?? e.group.userData.bossVariant ?? 'bastion') as BossVariant;
      this.bossPools[variant].push(e.group);
      this.bossLight.intensity = 0;
      if (this.activeBoss === e) this.activeBoss = null;
    } else {
      this.pools[e.kind].push(e.group);
    }
  }
}
