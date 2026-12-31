import * as THREE from 'three';
import { clamp, damp, HDR, WORLD, type PlayerMode } from './constants';
import { hdrColor, type MaterialLibrary } from '../graphics/materials';
import { createPlayerModel, type PlayerModel } from '../graphics/models';
import type { ProjectileSystem } from './ProjectileSystem';
import type { Effects } from './Effects';
import type { AudioSystem } from './AudioSystem';
import type { MissileSystem } from './MissileSystem';
import type { ShipSkin } from './cosmetics';
import {
  DRONE_LEVELS,
  MAX_ARMOR_LEVEL,
  MAX_OVERDRIVE_LEVEL,
  MAX_SECONDARY_LEVELS,
  MAX_WEAPON_LEVEL,
  MAX_WING_LEVEL,
  MISSILE_COLOR,
  MISSILE_LEVELS,
  NANO_REGEN_PER_SECOND,
  OVERDRIVE_DAMAGE_STEP,
  OVERDRIVE_RATE_FACTOR,
  SECONDARY_IDS,
  SHIELD_INVULN_TIMES,
  SHIELD_PULSE_RADIUS,
  SHIELD_RECHARGE_TIMES,
  WEAPONS,
  WEAPON_IDS,
  missileLabel,
  overdriveLabel,
  weaponLabel,
  type BuildSnapshot,
  type MissileLevelSpec,
  type SecondaryId,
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

export type PrimarySlot = WeaponId | null;
export type SecondarySlot = SecondaryId | null;
export type PrimarySlots = [PrimarySlot, PrimarySlot, PrimarySlot];
export type SecondarySlots = [SecondarySlot, SecondarySlot, SecondarySlot];
export const DEFAULT_PRIMARY_SLOTS: PrimarySlots = ['pulse', null, null];
export const DEFAULT_SECONDARY_SLOTS: SecondarySlots = ['missile', null, null];

const DRONE_COLOR = [0.35, 1.9, 2.7] as const;

function emptyWeaponLevels(): Record<WeaponId, number> {
  return { pulse: 0, scatter: 0, lance: 0, nova: 0, arc: 0, rail: 0 };
}

function emptySecondaryLevels(): Record<SecondaryId, number> {
  return { missile: 0, flak: 0, drone: 0, shield: 0, nano: 0, emp: 0 };
}

function normalizePrimaries(input: readonly (WeaponId | null | undefined)[] | undefined): PrimarySlots {
  const result: WeaponId[] = [];
  for (const id of input ?? []) {
    if (id && WEAPON_IDS.includes(id) && !result.includes(id)) result.push(id);
    if (result.length === 3) break;
  }
  if (result.length === 0) result.push('pulse');
  return [result[0] ?? null, result[1] ?? null, result[2] ?? null];
}

function normalizeSecondaries(input: readonly (SecondaryId | null | undefined)[] | undefined): SecondarySlots {
  const result: SecondaryId[] = [];
  for (const id of input ?? []) {
    if (id && SECONDARY_IDS.includes(id) && !result.includes(id)) result.push(id);
    if (result.length === 3) break;
  }
  if (result.length === 0) result.push('missile');
  return [result[0] ?? null, result[1] ?? null, result[2] ?? null];
}

export class Player {
  readonly model: PlayerModel;

  x = 0;
  z = 2;
  velX = 0;
  velZ = 0;
  readonly y = WORLD.playerY;
  halfWidth: number = WORLD.halfWidth;
  hull = 100;
  maxHull = 100;
  lives = 3;
  alive = true;
  invulnerable = 0;
  shotsFired = 0;

  primarySlots: PrimarySlots = [...DEFAULT_PRIMARY_SLOTS];
  secondarySlots: SecondarySlots = [...DEFAULT_SECONDARY_SLOTS];
  activeSlot: 0 | 1 | 2 = 0;
  weaponLevels: Record<WeaponId, number> = emptyWeaponLevels();
  secondaryLevels: Record<SecondaryId, number> = emptySecondaryLevels();
  shieldCharges = 0;
  overdriveLevel = 0;
  armorLevel = 0;

  private fireTimer = 0;
  private missileTimer = 0.6;
  private missileSalvoIndex = 0;
  private droneTimer = 0.3;
  private rushTimer = 0;
  private nanoEmergencyCd = 0;
  private nanoAdrenalineTimer = 0;
  private nanoPhoenixCd = 0;
  mode: PlayerMode = 'flight';
  modeCooldown = 0;
  private morphTimer = 0;
  private flightParts: THREE.Object3D[] = [];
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
  private readonly droneCoreMaterial: THREE.MeshBasicMaterial;
  private readonly droneRingMaterial: THREE.MeshBasicMaterial;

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
    this.flightParts = this.model.group.children.filter(
      (child) => child !== this.model.groundGroup && child !== this.model.shield && child !== this.model.engineLight,
    );
    this.applyModeVisual();

    this.droneRoot.name = 'EscortDrones';
    this.droneRoot.visible = false;
    scene.add(this.droneRoot);
    this.droneCoreMaterial = new THREE.MeshBasicMaterial({
      color: hdrColor(DRONE_COLOR),
      toneMapped: true,
      fog: false,
    });
    this.droneRingMaterial = new THREE.MeshBasicMaterial({
      color: hdrColor([0.55, 2.1, 2.9]),
      blending: THREE.AdditiveBlending,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      fog: false,
    });
    const coreMaterial = this.droneCoreMaterial;
    const ringMaterial = this.droneRingMaterial;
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
    this.setLoadout(DEFAULT_PRIMARY_SLOTS, DEFAULT_SECONDARY_SLOTS);
  }

  // --- Loadout & Slot-Kompatibilität ----------------------------------------

  get activeWeapon(): WeaponId {
    const slot = this.primarySlots[this.activeSlot];
    if (slot) return slot;
    const fallback = this.primarySlots.find((id): id is WeaponId => id !== null) ?? 'pulse';
    return fallback;
  }

  get primaryCount(): number {
    return this.primarySlots.filter((id) => id !== null).length;
  }

  get secondaryCount(): number {
    return this.secondarySlots.filter((id) => id !== null).length;
  }

  set activeWeapon(id: WeaponId) {
    this.setWeapon(id, this.weaponLevels[id] || 1);
  }

  get activeLevel(): number {
    return Math.max(1, this.weaponLevels[this.activeWeapon] || 1);
  }

  get weaponText(): string {
    return weaponLabel(this.activeWeapon, this.activeLevel);
  }

  get weaponAccent(): string {
    return WEAPONS[this.activeWeapon].accent;
  }

  private equippedSecondary(id: SecondaryId): number {
    return this.secondarySlots.includes(id) ? this.secondaryLevels[id] : 0;
  }

  get missileLevel(): number {
    return this.equippedSecondary('missile');
  }

  get wingLevel(): number {
    return this.equippedSecondary('drone');
  }

  get shieldLevel(): number {
    return this.equippedSecondary('shield');
  }

  get flakLevel(): number {
    return this.equippedSecondary('flak');
  }

  get nanoLevel(): number {
    return this.equippedSecondary('nano');
  }

  get empLevel(): number {
    return this.equippedSecondary('emp');
  }

  get missileText(): string {
    return missileLabel(this.missileLevel);
  }

  get overdriveText(): string {
    return overdriveLabel(this.overdriveLevel);
  }

  getSecondaryLevel(id: SecondaryId): number {
    return this.secondaryLevels[id] ?? 0;
  }

  getBuildSnapshot(): BuildSnapshot {
    return {
      activeWeapon: this.activeWeapon,
      activeSlot: this.activeSlot,
      primarySlots: [...this.primarySlots],
      weaponLevels: { ...this.weaponLevels },
      secondarySlots: [...this.secondarySlots],
      secondaryLevels: { ...this.secondaryLevels },
      shieldCharges: this.shieldCharges,
      overdriveLevel: this.overdriveLevel,
      armorLevel: this.armorLevel,
      hull: this.hull,
      hullMax: this.maxHull,
    };
  }

  setLoadout(
    primaries?: readonly (WeaponId | null | undefined)[],
    secondaries?: readonly (SecondaryId | null | undefined)[],
  ): void {
    this.primarySlots = normalizePrimaries(primaries);
    this.secondarySlots = normalizeSecondaries(secondaries);
    this.activeSlot = 0;
    this.weaponLevels = emptyWeaponLevels();
    for (const id of this.primarySlots) if (id) this.weaponLevels[id] = 1;
    this.secondaryLevels = emptySecondaryLevels();
    for (const id of this.secondarySlots) if (id) this.secondaryLevels[id] = 1;
    this.shieldCharges = this.shieldLevel;
    this.shieldRechargeTimer = 0;
    this.missileTimer = 0.5;
    this.droneTimer = 0.3;
    this.fireTimer = 0;
    this.rushTimer = 0;
    this.nanoEmergencyCd = 0;
    this.nanoAdrenalineTimer = 0;
    this.nanoPhoenixCd = 0;
    this.mode = 'flight';
    this.modeCooldown = 0;
    this.morphTimer = 0;
    this.applyModeVisual();
    this.syncDrones();
  }

  /** Wendet eine gekaufte Schiff-Lackierung auf Modell, Flammen, Licht & Drohnen an. */
  applySkin(skin: ShipSkin): void {
    this.model.hullMaterial.color.setHex(skin.hull);
    this.model.wingMaterial.color.setHex(skin.wing);
    this.model.glowMaterial.color.setRGB(skin.glow[0], skin.glow[1], skin.glow[2]);
    this.model.glowSolidMaterial.color.setRGB(skin.glowSolid[0], skin.glowSolid[1], skin.glowSolid[2]);
    this.model.flameMaterial.color.setRGB(skin.flame[0], skin.flame[1], skin.flame[2]);
    this.model.haloMaterial.color.setRGB(skin.glow[0] * 0.5, skin.glow[1] * 0.55, skin.glow[2] * 0.58);
    this.model.engineLight.color.setHex(skin.light);
    this.droneCoreMaterial.color.setRGB(skin.glowSolid[0], skin.glowSolid[1], skin.glowSolid[2]);
    this.droneRingMaterial.color.setRGB(skin.glow[0], skin.glow[1], skin.glow[2]);
  }

  private applyModeVisual(): void {
    for (const part of this.flightParts) part.visible = this.mode === 'flight';
    this.model.groundGroup.visible = this.mode === 'ground';
  }

  /** Transformiert zwischen Flug- und Bodenmodus (Cooldown 1,2 s, kurze Unverwundbarkeit 0,5 s). */
  toggleMode(): boolean {
    if (!this.alive || this.modeCooldown > 0) return false;
    this.mode = this.mode === 'flight' ? 'ground' : 'flight';
    this.modeCooldown = 1.2;
    this.morphTimer = 0.45;
    this.invulnerable = Math.max(this.invulnerable, 0.5);
    this.fireTimer = Math.min(this.fireTimer, 0.03);
    this.applyModeVisual();
    this.effects.shockwaves.spawn(this.x, 0.2, this.z, 0.55, 5.4, 0.32, this.mode === 'ground' ? HDR.amber : HDR.cyan, 1.4);
    this.effects.hitSpark(this.x, this.y - (this.mode === 'ground' ? 0.7 : 0), this.z, this.mode === 'ground' ? HDR.amber : HDR.cyan, 1.3);
    this.audio.shieldRestore();
    return true;
  }

  /** Debug/Test: Modus sofort ohne Cooldown setzen. */
  forceMode(mode: PlayerMode): void {
    if (this.mode === mode) return;
    this.mode = mode;
    this.modeCooldown = 0;
    this.morphTimer = 0;
    this.applyModeVisual();
  }

  /** Kleines Leben-Pickup: +1 Leben bis max. 5. */
  grantLife(): boolean {
    if (this.lives >= 5) return false;
    this.lives += 1;
    return true;
  }

  /** Kleines Schild-Pickup: +1 Schildladung (auch als temporäre Ladung ohne Schildsystem). */
  grantShieldCharge(): boolean {
    const cap = Math.max(1, this.shieldLevel);
    if (this.shieldCharges >= cap) return false;
    this.shieldCharges = Math.min(cap, this.shieldCharges + 1);
    return true;
  }

  switchPrimary(slot: number): boolean {
    if (slot < 0 || slot > 2) return false;
    const next = Math.floor(slot) as 0 | 1 | 2;
    if (next === this.activeSlot || this.primarySlots[next] === null) return false;
    this.activeSlot = next;
    this.fireTimer = Math.min(this.fireTimer, 0);
    this.effects.hitSpark(this.x, this.y + 0.35, this.z, HDR.cyan, 0.6);
    return true;
  }

  cyclePrimary(direction: number): void {
    const step = direction >= 0 ? 1 : -1;
    for (let i = 1; i <= 3; i++) {
      const next = (((this.activeSlot + step * i) % 3) + 3) % 3;
      if (this.primarySlots[next] !== null) {
        this.switchPrimary(next);
        return;
      }
    }
  }

  reset(): void {
    const keepPrimaries: PrimarySlots = [...this.primarySlots];
    const keepSecondaries: SecondarySlots = [...this.secondarySlots];
    this.setLoadout(keepPrimaries, keepSecondaries);
    this.x = 0;
    this.z = 2.0;
    this.velX = 0;
    this.velZ = 0;
    this.hull = 100;
    this.maxHull = 100;
    this.lives = 3;
    this.alive = true;
    this.invulnerable = 2.6;
    this.missileSalvoIndex = 0;
    this.bank = 0;
    this.pitch = 0;
    this.yaw = 0;
    this.trailAccumulator = 0;
    this.shotsFired = 0;
    this.overdriveLevel = 0;
    this.armorLevel = 0;
    this.model.group.visible = true;
    this.syncDrones();
    this.syncTransform(0);
  }

  respawn(): void {
    this.x = 0;
    this.z = 2.0;
    this.velX = 0;
    this.velZ = 0;
    this.hull = this.maxHull;
    this.weaponLevels[this.activeWeapon] = Math.max(1, this.weaponLevels[this.activeWeapon] - 1);
    this.alive = true;
    this.invulnerable = 3.0;
    this.mode = 'flight';
    this.modeCooldown = 0;
    this.morphTimer = 0;
    this.applyModeVisual();
    this.fireTimer = 0;
    this.missileTimer = Math.min(this.missileTimer, 0.45);
    this.droneTimer = Math.min(this.droneTimer, 0.25);
    this.shieldCharges = this.shieldLevel;
    this.shieldRechargeTimer = 0;
    this.model.group.visible = true;
    this.syncDrones();
    this.syncTransform(0);
  }

  /** Debug/Upgrade: setzt Waffe + Stufe und legt sie ggf. in einen Slot. */
  setWeapon(id: WeaponId, level: number): void {
    const existing = this.primarySlots.indexOf(id);
    if (existing >= 0) {
      this.activeSlot = existing as 0 | 1 | 2;
    } else {
      const empty = this.primarySlots.indexOf(null);
      const slot = (empty >= 0 ? empty : this.activeSlot) as 0 | 1 | 2;
      this.primarySlots[slot] = id;
      this.activeSlot = slot;
    }
    this.weaponLevels[id] = clamp(Math.round(level), 1, MAX_WEAPON_LEVEL);
    this.fireTimer = 0;
  }

  setWeaponLevel(id: WeaponId, level: number): void {
    if (!this.primarySlots.includes(id)) return;
    this.weaponLevels[id] = clamp(Math.round(level), 1, MAX_WEAPON_LEVEL);
  }

  /**
   * Neue/zurückgeholte Primärwaffe: füllt den ersten freien Slot; ist die Kategorie voll (3/3),
   * ersetzt sie den angegebenen Ziel-Slot. Die neue Waffe wird sofort aktiv.
   */
  acquirePrimary(id: WeaponId, level: number, targetSlot?: number): void {
    if (this.primarySlots.includes(id)) return;
    const empty = this.primarySlots.indexOf(null);
    let slot: number;
    if (empty >= 0) {
      slot = empty;
    } else if (targetSlot !== undefined && targetSlot >= 0 && targetSlot <= 2) {
      slot = Math.floor(targetSlot);
    } else {
      slot = this.activeSlot;
    }
    this.primarySlots[slot as 0 | 1 | 2] = id;
    this.weaponLevels[id] = clamp(Math.round(level), 1, MAX_WEAPON_LEVEL);
    this.activeSlot = slot as 0 | 1 | 2;
    this.fireTimer = 0;
  }

  setSecondaryLevel(id: SecondaryId, level: number): void {
    const max = MAX_SECONDARY_LEVELS[id];
    const lvl = clamp(Math.round(level), 0, max);
    this.secondaryLevels[id] = lvl;
    if (lvl > 0 && !this.secondarySlots.includes(id)) {
      const empty = this.secondarySlots.indexOf(null);
      if (empty >= 0) this.secondarySlots[empty] = id;
      else this.secondarySlots[2] = id;
    }
    if (id === 'missile' && lvl > 0 && this.missileTimer <= 0) this.missileTimer = 0.28;
    if (id === 'drone') {
      this.droneTimer = Math.min(this.droneTimer, 0.25);
      this.syncDrones();
    }
    if (id === 'shield' && this.secondarySlots.includes('shield')) {
      this.shieldCharges = lvl;
      this.shieldRechargeTimer = 0;
    }
  }

  /**
   * Neues/zurückgeholtes Sekundärsystem: füllt den ersten freien Slot; ist die Kategorie voll (3/3),
   * ersetzt es den angegebenen Ziel-Slot (oder sonst den schwächsten Slot).
   */
  acquireSecondary(id: SecondaryId, level: number, targetSlot?: number): void {
    if (this.secondarySlots.includes(id)) return;
    let slot: number;
    const empty = this.secondarySlots.indexOf(null);
    if (empty >= 0) {
      slot = empty;
    } else if (targetSlot !== undefined && targetSlot >= 0 && targetSlot <= 2) {
      slot = Math.floor(targetSlot);
    } else {
      let weakest = 0;
      let weakestLevel = Infinity;
      for (let i = 0; i < this.secondarySlots.length; i++) {
        const equipped = this.secondarySlots[i];
        const lvl = equipped ? this.secondaryLevels[equipped] : 0;
        if (lvl < weakestLevel) {
          weakestLevel = lvl;
          weakest = i;
        }
      }
      slot = weakest;
    }
    const old = this.secondarySlots[slot as 0 | 1 | 2];
    this.secondarySlots[slot as 0 | 1 | 2] = id;
    const lvl = clamp(Math.round(level), 1, MAX_SECONDARY_LEVELS[id]);
    this.secondaryLevels[id] = lvl;
    if (old === 'shield') {
      this.shieldCharges = 0;
      this.shieldRechargeTimer = 0;
    }
    if (id === 'shield') {
      this.shieldCharges = lvl;
      this.shieldRechargeTimer = 0;
    }
    if (id === 'missile' && this.missileTimer <= 0) this.missileTimer = 0.28;
    this.droneTimer = Math.min(this.droneTimer, 0.25);
    this.syncDrones();
  }

  // Legacy-Setter für Debug-API / Tests
  setMissileLevel(level: number): void {
    this.setSecondaryLevel('missile', level);
  }

  setWingLevel(level: number): void {
    this.setSecondaryLevel('drone', level);
  }

  setShieldLevel(level: number): void {
    this.setSecondaryLevel('shield', level);
  }

  setFlakLevel(level: number): void {
    this.setSecondaryLevel('flak', level);
  }

  setNanoLevel(level: number): void {
    this.setSecondaryLevel('nano', level);
  }

  setEmpLevel(level: number): void {
    this.setSecondaryLevel('emp', level);
  }

  setOverdriveLevel(level: number): void {
    this.overdriveLevel = clamp(Math.round(level), 0, MAX_OVERDRIVE_LEVEL);
  }

  applyArmorUpgrade(): void {
    this.armorLevel = Math.min(MAX_ARMOR_LEVEL, this.armorLevel + 1);
    this.maxHull = 100 + this.armorLevel * 20;
    this.hull = Math.min(this.maxHull, this.hull + 20);
  }

  /** Stellt gespeicherte Fortschrittswerte (oder ein Welt-Baseline-Loadout) her. */
  applyProgression(progression: {
    weaponLevels: Partial<Record<WeaponId, number>>;
    secondaryLevels: Partial<Record<SecondaryId, number>>;
    overdriveLevel: number;
    armorLevel: number;
  }): void {
    for (const id of this.primarySlots) {
      if (!id) continue;
      this.weaponLevels[id] = clamp(Math.round(progression.weaponLevels[id] ?? 1), 1, MAX_WEAPON_LEVEL);
    }
    for (const id of this.secondarySlots) {
      if (!id) continue;
      const max = MAX_SECONDARY_LEVELS[id];
      const wanted = progression.secondaryLevels[id] ?? 1;
      this.secondaryLevels[id] = clamp(Math.round(wanted), 1, max);
    }
    this.overdriveLevel = clamp(Math.round(progression.overdriveLevel), 0, MAX_OVERDRIVE_LEVEL);
    this.armorLevel = clamp(Math.round(progression.armorLevel), 0, MAX_ARMOR_LEVEL);
    this.maxHull = 100 + this.armorLevel * 20;
    this.hull = this.maxHull;
    this.shieldCharges = this.shieldLevel;
    this.shieldRechargeTimer = 0;
    this.missileTimer = Math.min(this.missileTimer, 0.5);
    this.droneTimer = Math.min(this.droneTimer, 0.25);
    this.syncDrones();
  }

  setVisible(visible: boolean): void {
    this.model.group.visible = visible;
  }

  update(dt: number, time: number, control: PlayerControl): void {
    if (this.invulnerable > 0) this.invulnerable = Math.max(0, this.invulnerable - dt);
    if (this.modeCooldown > 0) this.modeCooldown = Math.max(0, this.modeCooldown - dt);
    if (this.morphTimer > 0) this.morphTimer = Math.max(0, this.morphTimer - dt);
    if (this.alive) {
      this.updateShield(dt);
      this.updateNano(dt);
    }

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
        const speedX = this.mode === 'ground' ? 14.5 : 19.5;
        const speedZ = this.mode === 'ground' ? 12.0 : 16.5;
        vx = mx * speedX * focusMul;
        vz = mz * speedZ * focusMul;
      }

      this.x = clamp(this.x + vx * dt, -this.halfWidth, this.halfWidth);
      this.z = clamp(this.z + vz * dt, WORLD.playerMinZ, WORLD.playerMaxZ);

      if (this.rushTimer > 0) this.rushTimer = Math.max(0, this.rushTimer - dt);
      if (control.fire) {
        const spec = WEAPONS[this.activeWeapon].levels[this.activeLevel - 1];
        const rushFactor = this.rushTimer > 0 && spec.perks.killRush ? 0.78 : 1;
        const interval = spec.interval * Math.pow(OVERDRIVE_RATE_FACTOR, this.overdriveLevel) * rushFactor;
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

      this.updateMissiles(dt);
      this.updateDrones(dt, time);
    } else {
      this.syncDrones();
    }

    this.velX = this.alive ? vx : 0;
    this.velZ = this.alive ? vz : 0;

    this.bank = damp(this.bank, clamp(-vx / 22, -1, 1) * 0.56, 10, dt);
    this.pitch = damp(this.pitch, clamp(vz / 19, -1, 1) * 0.17 + (control.focus ? -0.04 : 0), 8, dt);
    this.yaw = damp(this.yaw, clamp(-vx / 23, -1, 1) * 0.13, 9, dt);

    this.applyPose(time);
    this.animateModel(time, control);

    if (this.alive) this.emitTrail(dt, control.focus);
  }

  private updateNano(dt: number): void {
    const level = this.nanoLevel;
    if (this.nanoEmergencyCd > 0) this.nanoEmergencyCd = Math.max(0, this.nanoEmergencyCd - dt);
    if (this.nanoPhoenixCd > 0) this.nanoPhoenixCd = Math.max(0, this.nanoPhoenixCd - dt);
    if (this.nanoAdrenalineTimer > 0) this.nanoAdrenalineTimer = Math.max(0, this.nanoAdrenalineTimer - dt);
    if (level >= 2 && this.alive && this.hull > 0 && this.hull < this.maxHull * 0.35 && this.nanoEmergencyCd <= 0) {
      const amount = level >= 5 ? 20 : 15;
      this.heal(amount);
      this.nanoEmergencyCd = level >= 5 ? 15 : 18;
      this.effects.hitSpark(this.x, this.y + 0.2, this.z, HDR.green, 1.4);
    }
    if (level <= 0 || this.hull <= 0 || this.hull >= this.maxHull) return;
    let rate = NANO_REGEN_PER_SECOND[level];
    if (level >= 4 && this.nanoAdrenalineTimer > 0) rate *= 2;
    this.hull = Math.min(this.maxHull, this.hull + rate * dt);
  }

  private updateShield(dt: number): void {
    if (this.shieldLevel <= 0 || this.shieldCharges >= this.shieldLevel) return;
    this.shieldRechargeTimer -= dt;
    if (this.shieldRechargeTimer <= 0) {
      this.shieldCharges = Math.min(this.shieldLevel, this.shieldCharges + 1);
      let recharge = SHIELD_RECHARGE_TIMES[Math.max(0, this.shieldLevel - 1)];
      if (this.nanoLevel >= 3) recharge *= 0.8;
      this.shieldRechargeTimer = this.shieldCharges < this.shieldLevel ? recharge : 0;
      this.audio.shieldRestore();
      this.effects.hitSpark(this.x, this.y + 0.2, this.z, HDR.cyan, 0.9);
    }
  }

  /** Kill-Rush (Streufeuer): kürzere Feuerpause nach einem Abschuss. */
  triggerKillRush(seconds: number): void {
    this.rushTimer = Math.max(this.rushTimer, seconds);
  }

  private applyPose(time: number): void {
    const bob = Math.sin(time * 2.2) * 0.07;
    const ground = this.mode === 'ground';
    const y = ground ? this.y - 0.18 + Math.sin(time * 2.2) * 0.025 : this.y + bob;
    this.model.group.position.set(this.x, y, this.z);
    if (ground) {
      this.model.group.rotation.set(Math.sin(time * 1.8) * 0.012, this.yaw * 0.4, this.bank * 0.28);
    } else {
      this.model.group.rotation.set(this.pitch + Math.sin(time * 1.3) * 0.018, this.yaw, this.bank);
    }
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

    m.haloGroup.rotation.y = time * 0.5;
    m.haloMaterial.opacity = 0.32 + 0.1 * Math.sin(time * 2.8);

    const shieldOn = this.alive && this.invulnerable > 0;
    m.shield.position.y = this.mode === 'ground' ? -0.55 : 0.05;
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
    if (this.mode === 'ground') {
      while (this.trailAccumulator > step * 2.2) {
        this.trailAccumulator -= step * 2.2;
        const side = this.trailIndex % 2 === 0 ? -0.48 : 0.48;
        this.trailIndex++;
        this.effects.engineTrail(this.x + side, 3.68, this.z + 1.22, HDR.amber, 0.7, 0.24);
      }
      return;
    }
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
          perks: spec.perks,
          sourceMode: this.mode,
        },
      );
    }
    this.shotsFired += spec.pattern.length;
    this.audio.shoot(this.activeWeapon, this.activeLevel);

    this.tmpB.set(this.x, y, z - 0.2);
    this.effects.particles.emitRaw(
      this.tmpB.x,
      this.tmpB.y,
      this.tmpB.z,
      0,
      0,
      -18,
      0.085,
      0.42 + Math.min(0.35, spec.pattern.length * 0.04),
      meta.color[0] * 1.08,
      meta.color[1] * 1.08,
      meta.color[2] * 1.08,
      3,
      0,
    );
  }

  private updateMissiles(dt: number): void {
    if (this.missileLevel <= 0) return;
    const spec = MISSILE_LEVELS[Math.min(this.missileLevel, MISSILE_LEVELS.length) - 1];
    this.missileTimer -= dt;
    let guard = 0;
    while (this.missileTimer <= 0 && guard < 2) {
      guard++;
      this.launchMissileSalvo(spec);
      this.missileTimer += spec.interval * Math.pow(OVERDRIVE_RATE_FACTOR, this.overdriveLevel * 0.5);
    }
    if (this.missileTimer < -0.5) this.missileTimer = 0;
  }

  private launchMissileSalvo(spec: MissileLevelSpec): void {
    const salvo = Math.max(1, Math.min(4, spec.salvo));
    let offsets: number[];
    if (salvo === 1) offsets = [this.missileSalvoIndex % 2 === 0 ? -1 : 1];
    else if (salvo === 2) offsets = [-1, 1];
    else if (salvo === 3) offsets = [-1.15, 0, 1.15];
    else offsets = [-1.35, -0.45, 0.45, 1.35];
    this.missileSalvoIndex++;

    for (let i = 0; i < offsets.length; i++) {
      const side = offsets[i];
      const sx = this.x + side * 0.92;
      const sy = this.y + 0.06;
      const sz = this.z - 0.85;
      this.missiles.launch(sx, sy, sz, side * 5.5, 0.8, -19, {
        speed: spec.speed,
        turnRate: spec.turnRate,
        damage: spec.damage * (1 + this.overdriveLevel * OVERDRIVE_DAMAGE_STEP),
        splash: spec.splash,
        multiTarget: spec.multiTarget === true,
        mark: spec.mark ?? 0,
        salvoIndex: this.missileSalvoIndex,
        sourceMode: this.mode,
      });
      this.effects.engineTrail(sx, sy, sz, MISSILE_COLOR, 1.5, 0.46);
    }
    this.audio.missile();
  }

  private syncDrones(): void {
    const active = this.alive ? Math.min(this.wingLevel, this.drones.length) : 0;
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
      const spec = DRONE_LEVELS[Math.min(this.wingLevel, DRONE_LEVELS.length) - 1];
      this.droneTimer += spec.interval * Math.pow(OVERDRIVE_RATE_FACTOR, this.overdriveLevel * 0.5);
      const damage = spec.damage * (1 + this.overdriveLevel * OVERDRIVE_DAMAGE_STEP);
      for (let i = 0; i < active; i++) {
        const drone = this.drones[i];
        for (let b = 0; b < spec.bolts; b++) {
          const vx = spec.bolts > 1 ? (b === 0 ? -9.2 : 9.2) : 0;
          this.projectiles.spawnPlayer(
            drone.position.x,
            drone.position.y,
            drone.position.z - 0.65,
            vx,
            0,
            -(92 + this.wingLevel * 4),
            damage,
            [0.35, 1.9, 2.7],
            0.72,
            {
              life: 1.25,
              chain: spec.chain,
              chainRange: spec.chainRange,
              perks: spec.chain > 0 ? { chainFalloff: spec.chainFalloff, mark: 1.4 } : {},
              sourceMode: this.mode,
            },
          );
        }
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
      const level = Math.max(0, Math.min(3, this.shieldLevel));
      this.invulnerable = Math.max(0.7, SHIELD_INVULN_TIMES[level]);
      const recharge = SHIELD_RECHARGE_TIMES[Math.max(0, level - 1)];
      this.shieldRechargeTimer = this.nanoLevel >= 3 ? recharge * 0.8 : recharge;
      this.effects.shockwaves.spawn(this.x, 0.16, this.z, 0.8, 6.5, 0.45, HDR.cyan, 1.4);
      this.effects.hitSpark(this.x, this.y + 0.15, this.z - 0.5, HDR.cyan, 1.8);
      const pulseRadius = SHIELD_PULSE_RADIUS[level];
      if (pulseRadius > 0) {
        this.projectiles.clearEnemyBulletsInRadius(this.x, this.z, pulseRadius);
        this.effects.shockwaves.spawn(this.x, 0.18, this.z, 0.6, pulseRadius * 1.8, 0.35, HDR.cyan, 1.7);
      }
      this.audio.shieldImpact(this.shieldCharges === 0);
      return 'ignored';
    }

    this.hull = Math.max(0, this.hull - amount);
    this.invulnerable = 1.7;
    this.effects.kick(0.55);
    if (this.nanoLevel >= 4) this.nanoAdrenalineTimer = 3;
    if (this.hull <= 0) {
      if (this.nanoLevel >= 6 && this.nanoPhoenixCd <= 0) {
        this.nanoPhoenixCd = 45;
        this.hull = Math.max(1, Math.round(this.maxHull * 0.25));
        this.invulnerable = 1.5;
        this.effects.shockwaves.spawn(this.x, 0.2, this.z, 0.7, 10, 0.6, HDR.green, 1.8);
        this.effects.hitSpark(this.x, this.y + 0.2, this.z, HDR.green, 2.2);
        this.audio.shieldRestore();
        return 'ignored';
      }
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
