import * as THREE from 'three';
import { clamp, damp, HDR, WORLD } from './constants';
import { hdrColor, type MaterialLibrary } from '../graphics/materials';
import { createPlayerModel, type PlayerModel } from '../graphics/models';
import type { ProjectileSystem } from './ProjectileSystem';
import type { Effects } from './Effects';
import type { AudioSystem } from './AudioSystem';
import type { MissileSystem } from './MissileSystem';
import {
  MAX_ARMOR_LEVEL,
  MAX_MISSILE_LEVEL,
  MAX_OVERDRIVE_LEVEL,
  MAX_SHIELD_LEVEL,
  MAX_WEAPON_LEVEL,
  MAX_WING_LEVEL,
  MISSILE_COLOR,
  MISSILE_LEVELS,
  OVERDRIVE_DAMAGE_STEP,
  OVERDRIVE_RATE_FACTOR,
  WEAPONS,
  missileLabel,
  overdriveLabel,
  weaponLabel,
  type BuildSnapshot,
  type MissileLevelSpec,
  type WeaponId,
} from './weapons';

export interface PlayerControl {
  moveX: number;
  moveZ: number;
  pointerTarget: { x: number; z: number } | null;
  fire: boolean;
  focus: boolean;
}

export type DamageResult = 'ignored' | 'hit' | 'destroyed';

const SHIELD_RECHARGE_TIME = 9;
const DRONE_COLOR = [0.35, 1.9, 2.7] as const;

function defaultWeaponLevels(): Record<WeaponId, number> {
  return { pulse: 1, scatter: 1, lance: 1, nova: 1, arc: 1, rail: 1 };
}

export class Player {
  readonly model: PlayerModel;

  x = 0;
  z = 2;
  readonly y = WORLD.playerY;
  halfWidth: number = WORLD.halfWidth;
  hull = 100;
  maxHull = 100;
  lives = 3;
  alive = true;
  invulnerable = 0;
  shotsFired = 0;

  activeWeapon: WeaponId = 'pulse';
  weaponLevels: Record<WeaponId, number> = defaultWeaponLevels();
  missileLevel = 0;
  wingLevel = 0;
  shieldLevel = 0;
  shieldCharges = 0;
  overdriveLevel = 0;
  armorLevel = 0;

  private fireTimer = 0;
  private missileTimer = 0.6;
  private missileSalvoIndex = 0;
  private droneTimer = 0.3;
  private shieldRechargeTimer = 0;
  private bank = 0;
  private pitch = 0;
  private yaw = 0;
  private trailAccumulator = 0;
  private trailIndex = 0;
  private readonly tmpA = new THREE.Vector3();
  private readonly tmpB = new THREE.Vector3();
  private readonly droneRoot = new THREE.Group();
  private readonly drones: THREE.Group[] = [];

  constructor(
    scene: THREE.Scene,
    lib: MaterialLibrary,
    private readonly projectiles: ProjectileSystem,
    private readonly effects: Effects,
    private readonly audio: AudioSystem,
    private readonly missiles: MissileSystem,
  ) {
    this.model = createPlayerModel(lib);
    scene.add(this.model.group);

    this.droneRoot.name = 'EscortDrones';
    this.droneRoot.visible = false;
    scene.add(this.droneRoot);
    const coreMaterial = new THREE.MeshBasicMaterial({
      color: hdrColor(DRONE_COLOR),
      toneMapped: true,
      fog: false,
    });
    const ringMaterial = new THREE.MeshBasicMaterial({
      color: hdrColor([0.55, 2.1, 2.9]),
      blending: THREE.AdditiveBlending,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      fog: false,
    });
    const coreGeometry = new THREE.OctahedronGeometry(0.3, 0);
    coreGeometry.scale(1, 1.35, 0.9);
    const ringGeometry = new THREE.TorusGeometry(0.52, 0.035, 6, 18);
    ringGeometry.rotateX(Math.PI / 2);
    for (let i = 0; i < MAX_WING_LEVEL; i++) {
      const group = new THREE.Group();
      const core = new THREE.Mesh(coreGeometry, coreMaterial);
      const ring = new THREE.Mesh(ringGeometry, ringMaterial);
      ring.rotation.x = 0.5;
      group.add(core, ring);
      group.visible = false;
      this.droneRoot.add(group);
      this.drones.push(group);
    }
  }

  get activeLevel(): number {
    return this.weaponLevels[this.activeWeapon];
  }

  get weaponText(): string {
    return weaponLabel(this.activeWeapon, this.activeLevel);
  }

  get weaponAccent(): string {
    return WEAPONS[this.activeWeapon].accent;
  }

  get missileText(): string {
    return missileLabel(this.missileLevel);
  }

  get overdriveText(): string {
    return overdriveLabel(this.overdriveLevel);
  }

  getBuildSnapshot(): BuildSnapshot {
    return {
      activeWeapon: this.activeWeapon,
      weaponLevels: { ...this.weaponLevels },
      missileLevel: this.missileLevel,
      wingLevel: this.wingLevel,
      shieldLevel: this.shieldLevel,
      shieldCharges: this.shieldCharges,
      overdriveLevel: this.overdriveLevel,
      armorLevel: this.armorLevel,
      hull: this.hull,
      hullMax: this.maxHull,
    };
  }

  reset(): void {
    this.x = 0;
    this.z = 2.0;
    this.hull = 100;
    this.maxHull = 100;
    this.lives = 3;
    this.alive = true;
    this.invulnerable = 2.6;
    this.fireTimer = 0;
    this.missileTimer = 0.6;
    this.missileSalvoIndex = 0;
    this.droneTimer = 0.3;
    this.bank = 0;
    this.pitch = 0;
    this.yaw = 0;
    this.trailAccumulator = 0;
    this.shotsFired = 0;
    this.activeWeapon = 'pulse';
    this.weaponLevels = defaultWeaponLevels();
    this.missileLevel = 0;
    this.wingLevel = 0;
    this.shieldLevel = 0;
    this.shieldCharges = 0;
    this.shieldRechargeTimer = 0;
    this.overdriveLevel = 0;
    this.armorLevel = 0;
    this.model.group.visible = true;
    this.syncDrones();
    this.syncTransform(0);
  }

  respawn(): void {
    this.x = 0;
    this.z = 2.0;
    this.hull = this.maxHull;
    this.weaponLevels[this.activeWeapon] = Math.max(1, this.weaponLevels[this.activeWeapon] - 1);
    this.alive = true;
    this.invulnerable = 3.0;
    this.fireTimer = 0;
    this.missileTimer = Math.min(this.missileTimer, 0.45);
    this.droneTimer = Math.min(this.droneTimer, 0.25);
    this.shieldCharges = this.shieldLevel;
    this.shieldRechargeTimer = 0;
    this.model.group.visible = true;
    this.syncTransform(0);
  }

  setWeapon(id: WeaponId, level: number): void {
    this.activeWeapon = id;
    this.weaponLevels[id] = clamp(Math.round(level), 1, MAX_WEAPON_LEVEL);
    this.fireTimer = 0;
  }

  setMissileLevel(level: number): void {
    const previous = this.missileLevel;
    this.missileLevel = clamp(Math.round(level), 0, MAX_MISSILE_LEVEL);
    if (previous === 0 && this.missileLevel > 0) this.missileTimer = 0.28;
  }

  setWingLevel(level: number): void {
    this.wingLevel = clamp(Math.round(level), 0, MAX_WING_LEVEL);
    this.droneTimer = Math.min(this.droneTimer, 0.25);
    this.syncDrones();
  }

  setShieldLevel(level: number): void {
    this.shieldLevel = clamp(Math.round(level), 0, MAX_SHIELD_LEVEL);
    this.shieldCharges = this.shieldLevel;
    this.shieldRechargeTimer = 0;
  }

  setOverdriveLevel(level: number): void {
    this.overdriveLevel = clamp(Math.round(level), 0, MAX_OVERDRIVE_LEVEL);
  }

  applyArmorUpgrade(): void {
    this.armorLevel = Math.min(MAX_ARMOR_LEVEL, this.armorLevel + 1);
    this.maxHull = 100 + this.armorLevel * 25;
    this.hull = Math.min(this.maxHull, this.hull + 25);
  }

  setVisible(visible: boolean): void {
    this.model.group.visible = visible;
  }

  update(dt: number, time: number, control: PlayerControl): void {
    if (this.invulnerable > 0) this.invulnerable = Math.max(0, this.invulnerable - dt);
    if (this.alive) this.updateShield(dt);

    let vx = 0;
    let vz = 0;
    if (this.alive) {
      const focusMul = control.focus ? 0.56 : 1;
      if (control.pointerTarget) {
        const dx = control.pointerTarget.x - this.x;
        const dz = control.pointerTarget.z - this.z;
        vx = clamp(dx * 11.5, -23, 23);
        vz = clamp(dz * 11.5, -19, 19);
        if (Math.abs(dx) < 0.025) vx = 0;
        if (Math.abs(dz) < 0.025) vz = 0;
      } else {
        let mx = clamp(control.moveX, -1, 1);
        let mz = clamp(control.moveZ, -1, 1);
        const len = Math.hypot(mx, mz);
        if (len > 1) {
          mx /= len;
          mz /= len;
        }
        vx = mx * 19.5 * focusMul;
        vz = mz * 16.5 * focusMul;
      }

      this.x = clamp(this.x + vx * dt, -this.halfWidth, this.halfWidth);
      this.z = clamp(this.z + vz * dt, WORLD.playerMinZ, WORLD.playerMaxZ);

      // Primärwaffe
      if (control.fire) {
        const spec = WEAPONS[this.activeWeapon].levels[this.activeLevel - 1];
        const interval = spec.interval * Math.pow(OVERDRIVE_RATE_FACTOR, this.overdriveLevel);
        this.fireTimer -= dt;
        let shots = 0;
        while (this.fireTimer <= 0 && shots < 2) {
          this.fireWeapon();
          this.fireTimer += interval;
          shots++;
        }
        if (this.fireTimer < -0.25) this.fireTimer = 0;
      } else {
        this.fireTimer = Math.min(this.fireTimer, 0);
      }

      // Sekundärwaffen: Zielraketen und Begleitdrohnen feuern autonom
      this.updateMissiles(dt);
      this.updateDrones(dt, time);
    } else {
      this.syncDrones();
    }

    // Visuelle Neigung (Banking/Pitching)
    this.bank = damp(this.bank, clamp(-vx / 22, -1, 1) * 0.56, 10, dt);
    this.pitch = damp(this.pitch, clamp(vz / 19, -1, 1) * 0.17 + (control.focus ? -0.04 : 0), 8, dt);
    this.yaw = damp(this.yaw, clamp(-vx / 23, -1, 1) * 0.13, 9, dt);

    this.applyPose(time);
    this.animateModel(time, control);

    if (this.alive) this.emitTrail(dt, control.focus);
  }

  private updateShield(dt: number): void {
    if (this.shieldLevel <= 0 || this.shieldCharges >= this.shieldLevel) return;
    this.shieldRechargeTimer -= dt;
    if (this.shieldRechargeTimer <= 0) {
      this.shieldCharges = Math.min(this.shieldLevel, this.shieldCharges + 1);
      this.shieldRechargeTimer = this.shieldCharges < this.shieldLevel ? SHIELD_RECHARGE_TIME : 0;
      this.audio.shieldRestore();
      this.effects.hitSpark(this.x, this.y + 0.2, this.z, HDR.cyan, 0.9);
    }
  }

  private applyPose(time: number): void {
    const bob = Math.sin(time * 2.2) * 0.07;
    this.model.group.position.set(this.x, this.y + bob, this.z);
    this.model.group.rotation.set(this.pitch + Math.sin(time * 1.3) * 0.018, this.yaw, this.bank);
  }

  private syncTransform(time: number): void {
    this.applyPose(time);
    this.animateModel(time, { moveX: 0, moveZ: 0, pointerTarget: null, fire: false, focus: false });
  }

  private animateModel(time: number, control: PlayerControl): void {
    const m = this.model;
    for (let i = 0; i < m.thrusters.length; i++) {
      const flame = m.thrusters[i];
      const flicker = 0.84 + 0.16 * Math.sin(time * (31 + i * 5.3) + i * 2.2) + 0.06 * Math.sin(time * 57 + i);
      const focusScale = control.focus ? 0.68 : 1;
      const fireBoost = control.fire ? 1.1 : 1.0;
      flame.scale.set(
        (0.84 + 0.1 * flicker) * focusScale,
        (0.84 + 0.1 * flicker) * focusScale,
        (0.72 + 0.3 * flicker) * focusScale * fireBoost,
      );
    }
    m.flameMaterial.opacity = 0.58 + 0.16 * Math.sin(time * 27);
    m.engineLight.intensity = 30 + 8 * Math.sin(time * 29) + (control.fire ? 6 : 0);

    // Freundschafts-Halo: kennzeichnet den Spieler eindeutig gegenüber Gegnern und Umgebung
    m.haloGroup.rotation.y = time * 0.5;
    m.haloMaterial.opacity = 0.32 + 0.1 * Math.sin(time * 2.8);

    const shieldOn = this.alive && this.invulnerable > 0;
    m.shield.visible = shieldOn;
    if (shieldOn) {
      m.shieldMaterial.uniforms.uTime.value = time;
      const fadeIn = clamp((3.2 - this.invulnerable) / 0.25, 0, 1);
      const fadeOut = clamp(this.invulnerable / 0.45, 0, 1);
      (m.shieldMaterial.uniforms.uOpacity as THREE.IUniform<number>).value = Math.min(fadeIn, fadeOut) * 0.78;
    }
    if (!this.alive) m.shield.visible = false;
  }

  private emitTrail(dt: number, focus: boolean): void {
    this.trailAccumulator += dt * (focus ? 0.72 : 1.25);
    const step = 0.021;
    while (this.trailAccumulator > step) {
      this.trailAccumulator -= step;
      const anchor = this.model.engineAnchors[this.trailIndex % this.model.engineAnchors.length];
      this.trailIndex++;
      anchor.getWorldPosition(this.tmpA);
      this.effects.engineTrail(this.tmpA.x, this.tmpA.y, this.tmpA.z, HDR.cyan, 0.95, focus ? 0.24 : 0.32);
    }
  }

  private fireWeapon(): void {
    const meta = WEAPONS[this.activeWeapon];
    const spec = meta.levels[this.activeLevel - 1];
    const damage = spec.damage * (1 + this.overdriveLevel * OVERDRIVE_DAMAGE_STEP);
    const y = this.y + 0.24;
    const z = this.z - 2.5;
    for (const bolt of spec.pattern) {
      this.projectiles.spawnPlayer(
        this.x + bolt.x * 0.95,
        y,
        z,
        bolt.vx * spec.speed,
        0,
        -spec.speed,
        damage,
        meta.color,
        spec.scale,
        {
          pierce: spec.pierce,
          splash: spec.splash,
          life: spec.life,
          chain: spec.chain,
          chainRange: spec.chainRange,
        },
      );
    }
    this.shotsFired += spec.pattern.length;
    this.audio.shoot(this.activeWeapon, this.activeLevel);

    // Mündungsblitz in der Waffenfarbe
    this.tmpB.set(this.x, y, z - 0.2);
    this.effects.particles.emit({
      x: this.tmpB.x,
      y: this.tmpB.y,
      z: this.tmpB.z,
      vx: 0,
      vy: 0,
      vz: -18,
      life: 0.085,
      size: 0.42 + Math.min(0.35, spec.pattern.length * 0.04),
      color: meta.color,
      brightness: 1.08,
      drag: 3,
    });
  }

  private updateMissiles(dt: number): void {
    if (this.missileLevel <= 0) return;
    const spec = MISSILE_LEVELS[this.missileLevel - 1];
    this.missileTimer -= dt;
    let guard = 0;
    while (this.missileTimer <= 0 && guard < 2) {
      guard++;
      this.launchMissileSalvo(spec);
      this.missileTimer += spec.interval;
    }
    if (this.missileTimer < -0.5) this.missileTimer = 0;
  }

  private launchMissileSalvo(spec: MissileLevelSpec): void {
    const salvo = Math.max(1, Math.min(4, spec.salvo));
    let offsets: number[];
    if (salvo === 1) offsets = [this.missileSalvoIndex % 2 === 0 ? -1 : 1];
    else if (salvo === 2) offsets = [-1, 1];
    else if (salvo === 3) offsets = [-1.15, 0, 1.15];
    else offsets = [-1.35, -0.48, 0.48, 1.35];
    this.missileSalvoIndex++;

    for (const side of offsets) {
      const sx = this.x + side * 0.92;
      const sy = this.y + 0.06;
      const sz = this.z - 0.85;
      this.missiles.launch(sx, sy, sz, side * 5.5, 0.8, -19, {
        speed: spec.speed,
        turnRate: spec.turnRate,
        damage: spec.damage,
        splash: spec.splash,
      });
      this.effects.engineTrail(sx, sy, sz, MISSILE_COLOR, 1.5, 0.46);
    }
    this.audio.missile();
  }

  private syncDrones(): void {
    const active = this.alive ? this.wingLevel : 0;
    this.droneRoot.visible = active > 0;
    for (let i = 0; i < this.drones.length; i++) {
      this.drones[i].visible = i < active;
    }
  }

  private updateDrones(dt: number, time: number): void {
    const active = this.alive ? Math.min(this.wingLevel, this.drones.length) : 0;
    this.syncDrones();
    if (active <= 0) return;

    for (let i = 0; i < active; i++) {
      const drone = this.drones[i];
      const angle = time * 1.65 + (i * Math.PI * 2) / active;
      drone.position.set(
        this.x + Math.cos(angle) * 1.85,
        this.y + 0.36 + Math.sin(time * 3 + i * 1.7) * 0.12,
        this.z + 0.55 + Math.sin(angle) * 1.05,
      );
      drone.rotation.set(Math.sin(angle) * 0.25, -time * 2.2 - i, Math.cos(angle) * 0.2);
    }

    this.droneTimer -= dt;
    let guard = 0;
    while (this.droneTimer <= 0 && guard < 2) {
      guard++;
      this.droneTimer += 0.42 * Math.pow(OVERDRIVE_RATE_FACTOR, this.overdriveLevel * 0.5);
      const damage = (7 + this.wingLevel * 2.5) * (1 + this.overdriveLevel * OVERDRIVE_DAMAGE_STEP);
      for (let i = 0; i < active; i++) {
        const drone = this.drones[i];
        this.projectiles.spawnPlayer(
          drone.position.x,
          drone.position.y,
          drone.position.z - 0.65,
          0,
          0,
          -(92 + this.wingLevel * 4),
          damage,
          [0.35, 1.9, 2.7],
          0.72,
          { life: 1.25 },
        );
      }
    }
    if (this.droneTimer < -0.3) this.droneTimer = 0;
  }

  heal(amount: number): number {
    const before = this.hull;
    this.hull = Math.min(this.maxHull, this.hull + amount);
    return this.hull - before;
  }

  takeDamage(amount: number): DamageResult {
    if (!this.alive || this.invulnerable > 0) return 'ignored';
    if (this.shieldCharges > 0) {
      this.shieldCharges--;
      this.invulnerable = 1.0;
      this.shieldRechargeTimer = SHIELD_RECHARGE_TIME;
      this.effects.shockwaves.spawn(this.x, 0.16, this.z, 0.8, 6.5, 0.45, HDR.cyan, 1.4);
      this.effects.hitSpark(this.x, this.y + 0.15, this.z - 0.5, HDR.cyan, 1.8);
      this.audio.shieldBreak();
      return 'ignored';
    }

    this.hull = Math.max(0, this.hull - amount);
    this.invulnerable = 1.7;
    this.effects.kick(0.55);
    if (this.hull <= 0) {
      this.alive = false;
      this.lives = Math.max(0, this.lives - 1);
      this.model.group.visible = false;
      this.syncDrones();
      return 'destroyed';
    }
    this.audio.playerHit();
    this.effects.hitSpark(this.x, this.y, this.z - 0.6, HDR.amber, 1.6);
    return 'hit';
  }

  get radius(): number {
    return 0.56;
  }
}
