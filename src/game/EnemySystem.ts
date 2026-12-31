import * as THREE from 'three';
import { clamp, damp, easeOutCubic, HDR, WORLD, type PlayerMode, type Rgb } from './constants';
import type { MaterialLibrary } from '../graphics/materials';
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
const BOSS_FAN_COLORS: Rgb[] = [BULLET_PINK, BULLET_ROSE, BULLET_AMBER];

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
  private activeBoss: Enemy | null = null;
  private nextUid = 1;
  private readonly bossLight: THREE.PointLight;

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
    this.prewarm();
  }

  /** Erzeugt alle Gegnermodelle (inkl. Boss) im Voraus, damit im Kampf keine
   *  Geometrie-/Material-Erzeugung und kein Shader-Upload mehr stattfindet. */
  private prewarm(): void {
    const counts: Record<EnemyKind, number> = { wasp: 18, lancer: 5, manta: 4, saucer: 4, asteroid: 10, turret: 4, tank: 3, boss: 1 };
    for (const kind of Object.keys(counts) as EnemyKind[]) {
      for (let i = 0; i < counts[kind]; i++) {
        const group = this.acquire(kind);
        group.visible = false;
        // Im Szenengraphen belassen (unsichtbar), damit renderer.compile()
        // die Shader aller Gegnermaterialien bereits beim Boot vorwärmt.
        this.pools[kind].push(group);
      }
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
    const group = this.acquire(kind);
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
        fanTimer: 0.8,
        aimedTimer: 1.7,
        spiralTimer: 0.5,
        escortTimer: 2.5,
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
        // Phasen-Domänen: Phase I nur Bodenmodus, Phase II nur Flugmodus, Phase III (Weltboss) beide.
        weakDomains: miniBoss ? ['surface', 'air'] : ['surface', 'air', 'any'],
      };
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
          this.fireAimedFrom(ox, e.y, oz, player, 22 * e.bulletSpeedMul, 0.045, BULLET_ROSE, 0.34);
          e.burstLeft--;
          e.burstTimer += 0.11;
        }
        if (e.burstLeft === 0) e.fireTimer = 1.75 + Math.random() * 0.5;
      } else {
        e.fireTimer -= dt;
        if (e.fireTimer <= 0) {
          e.burstLeft = 3;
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

    if (e.z < 9.5) {
      e.fireTimer -= dt;
      if (e.fireTimer <= 0) {
        e.fireTimer = 1.95 - Math.min(0.45, (e.bulletSpeedMul - 1) * 1.5);
        const ox = e.x;
        const oz = e.z + 1.8;
        const dx = player.x - ox;
        const dz = Math.max(3.5, player.z - oz);
        const base = Math.atan2(dx, dz);
        const speed = 18.5 * e.bulletSpeedMul;
        const count = 5;
        for (let i = 0; i < count; i++) {
          const angle = base + (i - (count - 1) / 2) * 0.145;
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
        e.fireTimer = Math.max(1.15, 1.95 - Math.min(0.55, (e.bulletSpeedMul - 1) * 1.6));
        const ox = e.x;
        const oy = e.y - 0.15;
        const oz = e.z + 1.0;
        const base = Math.atan2(player.x - ox, Math.max(3.5, player.z - oz));
        const speed = 17.5 * e.bulletSpeedMul;
        const count = 7;
        for (let i = 0; i < count; i++) {
          const angle = base + (i - (count - 1) / 2) * 0.2;
          this.projectiles.spawnEnemy(
            ox + Math.sin(angle) * 0.5,
            oy,
            oz,
            Math.sin(angle) * speed,
            0,
            Math.cos(angle) * speed,
            0.34,
            i % 2 === 0 ? BULLET_ROSE : BULLET_AMBER,
          );
        }
        for (let i = 0; i < 3; i++) {
          const angle = base + 0.1 + (i - 1) * 0.36;
          this.projectiles.spawnEnemy(
            ox + Math.sin(angle) * 0.4,
            oy + 0.1,
            oz,
            Math.sin(angle) * speed * 0.86,
            0,
            Math.cos(angle) * speed * 0.86,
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
      if (e.fireTimer <= 0) {
        e.fireTimer = 1.75 + Math.random() * 0.45;
        const ox = e.x;
        const oz = e.z + 0.8;
        const speed = 17.5 * e.bulletSpeedMul;
        this.fireAimedFrom(ox, e.y + 0.55, oz, player, speed, 0.04, BULLET_AMBER, 0.34);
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
    if (e.z > -13 && e.z < 2.5 && e.fireTimer <= 0) {
      e.fireTimer = 2.15 + Math.random() * 0.4;
      const ox = e.x;
      const oz = e.z + 0.9;
      const dx = player.x - ox;
      const dz = Math.max(3.0, player.z - oz);
      const base = Math.atan2(dx, dz);
      const speed = 16.5 * e.bulletSpeedMul;
      for (let i = -1; i <= 1; i++) {
        const angle = base + i * 0.2;
        this.projectiles.spawnEnemy(
          ox + Math.sin(angle) * 0.8,
          e.y + 0.65,
          oz,
          Math.sin(angle) * speed,
          0,
          Math.cos(angle) * speed,
          0.36,
          i === 0 ? BULLET_ROSE : BULLET_AMBER,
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

    const bossSway = Math.max(2.8, Math.min(6.3, this.fieldHalfWidth - 3.0));
    e.x = Math.sin(t * 0.58) * bossSway;
    e.z = boss.targetZ + Math.sin(t * 0.8) * 1.45;
    e.y = e.baseY + Math.sin(t * 1.15) * 0.35;

    const jitter = e.hitFlash > 0 ? 0.04 : 0;
    e.group.position.set(e.x + Math.sin(time * 61) * jitter, e.y, e.z);
    e.group.rotation.set(Math.sin(t * 0.9) * 0.025, Math.sin(t * 0.5) * 0.05, Math.sin(t * 0.7) * 0.035);

    refs.ringA.rotation.y += dt * (0.62 + boss.phase * 0.24);
    refs.ringA.rotation.x = Math.sin(t * 0.8) * 0.1;
    refs.ringA.rotation.z = Math.sin(t * 0.65 + 1.0) * 0.09;
    refs.ringB.rotation.y += dt * (1.15 + boss.phase * 0.34);
    refs.ringB.rotation.z = 0.34 + Math.sin(t * 0.7) * 0.22;

    const pulse = 1 + 0.045 * Math.sin(t * 5.5) + boss.phase * 0.012;
    refs.eye.scale.set(pulse, 0.68 * pulse, 0.56 * pulse);
    refs.light.intensity = 48 + 16 * Math.sin(t * 5.0) + boss.phase * 14;
    refs.light.position.set(e.x, e.y + 0.9, e.z + 2.6);
    this.lib.bossCore.emissiveIntensity = 1.9 + 0.6 * Math.sin(t * 4.2) + boss.phase * 0.18;

    this.updateBossAttacks(e, boss, dt, player);
  }

  private updateBossAttacks(e: Enemy, boss: BossRuntime, dt: number, player: Player): void {
    const playerAngle = Math.atan2(player.x - e.x, Math.max(3.0, player.z - e.z));
    const speedMul = e.bulletSpeedMul;
    const phase = boss.phase;

    // Fächer
    boss.fanTimer -= dt;
    if (boss.fanTimer <= 0) {
      boss.fanTimer = (phase === 1 ? 1.6 : phase === 2 ? 1.5 : 1.42) * (boss.mini ? 1.22 : 1);
      const baseCount = phase === 1 ? 5 : 7;
      const count = boss.mini ? Math.max(3, baseCount - 2) : baseCount;
      const stepAngle = phase === 1 ? 0.165 : 0.15;
      const speed = (phase === 3 ? 21 : 19.5) * speedMul * (boss.mini ? 0.88 : 1);
      const color = BOSS_FAN_COLORS[boss.fanIndex % BOSS_FAN_COLORS.length];
      boss.fanIndex++;
      for (let i = 0; i < count; i++) {
        const angle = playerAngle + (i - (count - 1) / 2) * stepAngle;
        this.projectiles.spawnEnemy(
          e.x + Math.sin(angle) * 2.3,
          6.55,
          e.z + 1.7 + Math.cos(angle) * 1.2,
          Math.sin(angle) * speed,
          0,
          Math.cos(angle) * speed,
          0.36,
          color,
        );
      }
      this.audio.bossShoot(e.x / 14);
    }

    // Zielgerichtete Salven
    boss.aimedTimer -= dt;
    if (boss.aimedTimer <= 0) {
      boss.aimedTimer = (phase === 1 ? 2.05 : phase === 2 ? 1.35 : 1.35) * (boss.mini ? 1.2 : 1);
      const baseAimed = phase === 3 ? 4 : 3;
      const count = boss.mini ? Math.max(2, baseAimed - 1) : baseAimed;
      const stepAngle = phase === 1 ? 0.11 : 0.075;
      const speed = 24 * speedMul * (boss.mini ? 0.88 : 1);
      for (let i = 0; i < count; i++) {
        const angle = playerAngle + (i - (count - 1) / 2) * stepAngle;
        this.projectiles.spawnEnemy(
          e.x + Math.sin(angle) * 2.0,
          6.2,
          e.z + 2.0,
          Math.sin(angle) * speed,
          0,
          Math.cos(angle) * speed,
          0.32,
          BULLET_CRIMSON,
          1.0,
        );
      }
      this.audio.bossShoot(e.x / 14);
    }

    // Spiralen (ab Phase 2)
    if (phase >= 2) {
      boss.spiralTimer -= dt;
      let guard = 0;
      while (boss.spiralTimer <= 0 && guard < 6) {
        guard++;
        boss.spiralTimer += (phase === 3 ? 0.16 : 0.15) * (boss.mini ? 1.3 : 1);
        boss.spiralAngle += boss.mini ? 0.24 : 0.29;
        const arms = phase === 3 ? 2 : 1;
        const speed = (phase === 3 ? 15.2 : 13.8) * speedMul * (boss.mini ? 0.86 : 1);
        for (let arm = 0; arm < arms; arm++) {
          const angle = boss.spiralAngle + arm * Math.PI;
          const color = arm === 0 ? BULLET_PINK : BULLET_AMBER;
          this.projectiles.spawnEnemy(
            e.x + Math.cos(angle) * 2.4,
            6.9,
            e.z + 1.3 + Math.sin(angle) * 0.8,
            Math.sin(angle) * speed,
            0,
            Math.cos(angle) * speed,
            0.34,
            color,
          );
        }
        this.audio.bossShoot(e.x / 14);
      }
    }

    // Eskorten (Phase 1 und 2)
    if (phase <= 2) {
      boss.escortTimer -= dt;
      if (boss.escortTimer <= 0) {
        boss.escortTimer = phase === 1 ? 5.6 : 7.2;
        let wasps = 0;
        for (const other of this.enemies) if (other.kind === 'wasp' && other.state === 'active') wasps++;
        if (wasps <= 2) {
          const sides = boss.mini ? [Math.random() < 0.5 ? -1 : 1] : [-1, 1];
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
    boss.fanTimer = 1.2;
    boss.aimedTimer = 1.4;
    boss.spiralTimer = 0.65;
    boss.escortTimer = 3.0;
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

  private acquire(kind: EnemyKind): THREE.Group {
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
    else if (kind === 'tank') group = createTankModel(this.lib);
    else {
      const boss = createBossModel(this.lib, this.bossLight);
      group = boss.group;
      group.userData.refs = boss.refs;
    }
    this.root.add(group);
    return group;
  }

  private release(e: Enemy): void {
    e.group.visible = false;
    if (e.group.parent !== this.root && e.group.parent) e.group.parent.remove(e.group);
    if (!e.group.parent) this.root.add(e.group);
    this.pools[e.kind].push(e.group);
    if (e.kind === 'boss') {
      this.bossLight.intensity = 0;
      if (this.activeBoss === e) this.activeBoss = null;
    }
  }
}
