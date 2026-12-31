import * as THREE from 'three';
import type { PlayerMode, Rgb } from './constants';

export interface BulletPerks {
  crit?: number;
  critMul?: number;
  mark?: number;
  slow?: number;
  slowFrac?: number;
  pierceGain?: number;
  closeBonus?: number;
  closeRange?: number;
  killRush?: number;
  bossBonus?: number;
  execute?: number;
  chainFalloff?: number;
  bulletClear?: number;
  cluster?: number;
  fragSplash?: number;
}

export interface PlayerBullet {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  damage: number;
  life: number;
  scale: number;
  r: number;
  g: number;
  b: number;
  /** Anzahl zusätzlicher Gegner, die dieser Bolzen durchschlagen kann (0 = stoppt beim ersten Treffer). */
  pierce: number;
  /** Flächenschaden-Radius in Weltunits (0 = keiner). */
  splash: number;
  /** Anzahl Kettenblitz-Sprünge auf weitere Ziele (0 = kein Kettenblitz). */
  chain: number;
  /** Maximale Distanz eines Kettenblitz-Sprungs. */
  chainRange: number;
  /** Bereits getroffene Gegner-UIDs (verhindert Mehrfachtreffer durchschlagender Bolzen). */
  hitUids: number[];
  /** Level-Perks der abfeuernden Waffe. */
  perks: BulletPerks;
  /** Modus beim Abfeuern (Flug/Boden) für die Ziel-Domänen-Affinität. */
  sourceMode: PlayerMode;
}

export interface PlayerBulletOptions {
  pierce?: number;
  splash?: number;
  life?: number;
  chain?: number;
  chainRange?: number;
  perks?: BulletPerks;
  sourceMode?: PlayerMode;
}

export interface EnemyBullet {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  radius: number;
  life: number;
  phase: number;
  r: number;
  g: number;
  b: number;
  /** true = flaches Boden-Geschoss (Turm/Panzer), wird als gestreckter Tracer gerendert. */
  surface: boolean;
  /** true, sobald der Spieler dieses Projektil knapp verfehlt hat (Graze-Bonus, einmalig). */
  grazed: boolean;
}

const PLAYER_CAP = 180;
const ENEMY_CAP = 520;
const ENEMY_SHELL_CAP = 180;

/**
 * Instanzierte Projektilsysteme: Spieler-Bolzen (gestreckte Oktaeder) und
 * gegnerische Plasma-Orbs (Kugeln), jeweils als ein InstancedMesh mit
 * HDR-Instanzfarben, additivem Blending und Bloom.
 */
export class ProjectileSystem {
  readonly playerBullets: PlayerBullet[] = [];
  readonly enemyBullets: EnemyBullet[] = [];

  private readonly playerMesh: THREE.InstancedMesh;
  private readonly enemyMesh: THREE.InstancedMesh;
  private readonly shellMesh: THREE.InstancedMesh;
  private readonly enemyHaloMesh: THREE.InstancedMesh;
  private readonly shellHaloMesh: THREE.InstancedMesh;
  private readonly dummy = new THREE.Object3D();
  private readonly color = new THREE.Color();
  private playerCount = 0;
  private enemyCount = 0;
  private lastEnemyRenderTime = 0;

  constructor(scene: THREE.Scene) {
    const playerGeo = new THREE.OctahedronGeometry(0.5, 0);
    playerGeo.scale(0.3, 0.3, 2.35);
    const playerMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      blending: THREE.AdditiveBlending,
      transparent: true,
      depthWrite: false,
      toneMapped: true,
      fog: false,
    });
    this.playerMesh = new THREE.InstancedMesh(playerGeo, playerMat, PLAYER_CAP);
    this.playerMesh.name = 'InstancedPlayerBolts';
    this.playerMesh.frustumCulled = false;
    this.playerMesh.renderOrder = 21;
    this.playerMesh.count = 0;
    scene.add(this.playerMesh);

    const enemyGeo = new THREE.SphereGeometry(0.36, 12, 8);
    const enemyMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      blending: THREE.AdditiveBlending,
      transparent: true,
      depthWrite: false,
      toneMapped: true,
      fog: false,
    });
    this.enemyMesh = new THREE.InstancedMesh(enemyGeo, enemyMat, ENEMY_CAP);
    this.enemyMesh.name = 'InstancedEnemyOrbs';
    this.enemyMesh.frustumCulled = false;
    this.enemyMesh.renderOrder = 21;
    this.enemyMesh.count = 0;
    scene.add(this.enemyMesh);

    const haloMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      blending: THREE.AdditiveBlending,
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
      toneMapped: true,
      fog: false,
    });
    this.enemyHaloMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.5, 10, 7), haloMat, ENEMY_CAP);
    this.enemyHaloMesh.name = 'InstancedEnemyHalos';
    this.enemyHaloMesh.frustumCulled = false;
    this.enemyHaloMesh.renderOrder = 20;
    this.enemyHaloMesh.count = 0;
    scene.add(this.enemyHaloMesh);

    // Boden-Geschosse: gestreckte, flache Tracer statt runder Orbs
    const shellGeo = new THREE.OctahedronGeometry(0.5, 0);
    shellGeo.scale(0.34, 0.3, 3.1);
    const shellMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      blending: THREE.AdditiveBlending,
      transparent: true,
      depthWrite: false,
      toneMapped: true,
      fog: false,
    });
    this.shellMesh = new THREE.InstancedMesh(shellGeo, shellMat, ENEMY_SHELL_CAP);
    this.shellMesh.name = 'InstancedGroundShells';
    this.shellMesh.frustumCulled = false;
    this.shellMesh.renderOrder = 22;
    this.shellMesh.count = 0;
    scene.add(this.shellMesh);

    const shellHaloGeo = shellGeo.clone();
    shellHaloGeo.scale(1.8, 1.8, 1.35);
    this.shellHaloMesh = new THREE.InstancedMesh(shellHaloGeo, haloMat, ENEMY_SHELL_CAP);
    this.shellHaloMesh.name = 'InstancedGroundShellHalos';
    this.shellHaloMesh.frustumCulled = false;
    this.shellHaloMesh.renderOrder = 21;
    this.shellHaloMesh.count = 0;
    scene.add(this.shellHaloMesh);

    this.color.setRGB(0, 0, 0);
    for (let i = 0; i < PLAYER_CAP; i++) this.playerMesh.setColorAt(i, this.color);
    for (let i = 0; i < ENEMY_CAP; i++) this.enemyMesh.setColorAt(i, this.color);
    for (let i = 0; i < ENEMY_SHELL_CAP; i++) this.shellMesh.setColorAt(i, this.color);
    for (let i = 0; i < ENEMY_CAP; i++) this.enemyHaloMesh.setColorAt(i, this.color);
    for (let i = 0; i < ENEMY_SHELL_CAP; i++) this.shellHaloMesh.setColorAt(i, this.color);
    if (this.playerMesh.instanceColor) this.playerMesh.instanceColor.needsUpdate = true;
    if (this.enemyMesh.instanceColor) this.enemyMesh.instanceColor.needsUpdate = true;
    if (this.shellMesh.instanceColor) this.shellMesh.instanceColor.needsUpdate = true;
    if (this.enemyHaloMesh.instanceColor) this.enemyHaloMesh.instanceColor.needsUpdate = true;
    if (this.shellHaloMesh.instanceColor) this.shellHaloMesh.instanceColor.needsUpdate = true;
  }

  spawnPlayer(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    damage: number,
    color: Rgb,
    scale = 1,
    options: PlayerBulletOptions = {},
  ): void {
    if (this.playerBullets.length >= PLAYER_CAP) return;
    this.playerBullets.push({
      x,
      y,
      z,
      vx,
      vy,
      vz,
      damage,
      life: options.life ?? 1.5,
      scale,
      r: color[0],
      g: color[1],
      b: color[2],
      pierce: options.pierce ?? 0,
      splash: options.splash ?? 0,
      chain: options.chain ?? 0,
      chainRange: options.chainRange ?? 0,
      hitUids: [],
      perks: options.perks ?? {},
      sourceMode: options.sourceMode ?? 'flight',
    });
  }

  spawnEnemy(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    radius: number,
    color: Rgb,
    brightness = 1,
    surface = false,
  ): void {
    if (this.enemyBullets.length >= ENEMY_CAP) return;
    this.enemyBullets.push({
      x,
      y,
      z,
      vx,
      vy,
      vz,
      radius,
      life: 9,
      phase: Math.random() * Math.PI * 2,
      r: color[0] * brightness,
      g: color[1] * brightness,
      b: color[2] * brightness,
      surface,
      grazed: false,
    });
  }

  update(dt: number, time: number): void {
    // --- Spieler-Bolzen ---
    let w = 0;
    for (let i = 0; i < this.playerBullets.length; i++) {
      const b = this.playerBullets[i];
      b.life -= dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.z += b.vz * dt;
      if (b.life <= 0 || b.z < -54 || Math.abs(b.x) > 30) continue;
      this.playerBullets[w++] = b;
    }
    this.playerBullets.length = w;
    this.playerCount = w;
    this.playerMesh.count = w;
    for (let i = 0; i < w; i++) {
      const b = this.playerBullets[i];
      this.dummy.position.set(b.x, b.y, b.z);
      this.dummy.rotation.set(0, 0, 0);
      this.dummy.scale.setScalar(b.scale * 1.12);
      this.dummy.updateMatrix();
      this.playerMesh.setMatrixAt(i, this.dummy.matrix);
      this.color.setRGB(b.r, b.g, b.b);
      this.playerMesh.setColorAt(i, this.color);
    }
    if (w > 0) {
      this.playerMesh.instanceMatrix.needsUpdate = true;
      if (this.playerMesh.instanceColor) this.playerMesh.instanceColor.needsUpdate = true;
    }

    // --- Gegner-Projektile (Orbs + gestreckte Boden-Tracer) ---
    w = 0;
    for (let i = 0; i < this.enemyBullets.length; i++) {
      const b = this.enemyBullets[i];
      b.life -= dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.z += b.vz * dt;
      if (b.life <= 0 || b.z > 17 || Math.abs(b.x) > 32 || b.y < 0.2) continue;
      this.enemyBullets[w++] = b;
    }
    this.enemyBullets.length = w;
    this.enemyCount = w;
    this.lastEnemyRenderTime = time;
    this.renderEnemyBullets(time);
  }

  private renderEnemyBullets(time: number): void {
    let orbIndex = 0;
    let shellIndex = 0;
    for (let i = 0; i < this.enemyBullets.length; i++) {
      const b = this.enemyBullets[i];
      const pulse = 1 + 0.12 * Math.sin(time * 9 + b.phase);
      if (b.surface) {
        if (shellIndex >= ENEMY_SHELL_CAP) continue;
        this.dummy.position.set(b.x, b.y, b.z);
        this.dummy.rotation.set(0, Math.atan2(b.vx, b.vz), 0);
        const sc = (b.radius / 0.36) * 1.0;
        this.dummy.scale.set(sc, sc, sc);
        this.dummy.updateMatrix();
        this.shellMesh.setMatrixAt(shellIndex, this.dummy.matrix);
        this.shellHaloMesh.setMatrixAt(shellIndex, this.dummy.matrix);
        this.color.setRGB(b.r * 1.12, b.g * 1.02, b.b * 0.8);
        this.shellMesh.setColorAt(shellIndex, this.color);
        this.color.setRGB(b.r * 0.8, b.g * 0.62, b.b * 0.3);
        this.shellHaloMesh.setColorAt(shellIndex, this.color);
        shellIndex++;
      } else {
        if (orbIndex >= ENEMY_CAP) continue;
        this.dummy.position.set(b.x, b.y, b.z);
        this.dummy.rotation.set(0, 0, 0);
        this.dummy.scale.setScalar(pulse * (b.radius / 0.36) * 1.08);
        this.dummy.updateMatrix();
        this.enemyMesh.setMatrixAt(orbIndex, this.dummy.matrix);
        this.color.setRGB(b.r * 1.08, b.g * 1.04, b.b * 1.04);
        this.enemyMesh.setColorAt(orbIndex, this.color);
        this.dummy.scale.setScalar(pulse * (b.radius / 0.36) * 2.15);
        this.dummy.updateMatrix();
        this.enemyHaloMesh.setMatrixAt(orbIndex, this.dummy.matrix);
        this.color.setRGB(b.r * 0.72, b.g * 0.62, b.b * 0.62);
        this.enemyHaloMesh.setColorAt(orbIndex, this.color);
        orbIndex++;
      }
    }
    this.enemyMesh.count = orbIndex;
    this.shellMesh.count = shellIndex;
    this.enemyHaloMesh.count = orbIndex;
    this.shellHaloMesh.count = shellIndex;
    if (orbIndex > 0) {
      this.enemyMesh.instanceMatrix.needsUpdate = true;
      if (this.enemyMesh.instanceColor) this.enemyMesh.instanceColor.needsUpdate = true;
      this.enemyHaloMesh.instanceMatrix.needsUpdate = true;
      if (this.enemyHaloMesh.instanceColor) this.enemyHaloMesh.instanceColor.needsUpdate = true;
    }
    if (shellIndex > 0) {
      this.shellMesh.instanceMatrix.needsUpdate = true;
      if (this.shellMesh.instanceColor) this.shellMesh.instanceColor.needsUpdate = true;
      this.shellHaloMesh.instanceMatrix.needsUpdate = true;
      if (this.shellHaloMesh.instanceColor) this.shellHaloMesh.instanceColor.needsUpdate = true;
    }
  }

  clearEnemyBullets(): void {
    this.enemyBullets.length = 0;
    this.enemyMesh.count = 0;
    this.shellMesh.count = 0;
    this.enemyHaloMesh.count = 0;
    this.shellHaloMesh.count = 0;
    this.enemyCount = 0;
  }

  /** Entfernt alle feindlichen Projektile innerhalb eines Radius (EMP-Impuls). */
  clearEnemyBulletsInRadius(x: number, z: number, radius: number): number {
    const r2 = radius * radius;
    let w = 0;
    let cleared = 0;
    for (let i = 0; i < this.enemyBullets.length; i++) {
      const b = this.enemyBullets[i];
      const dx = b.x - x;
      const dz = b.z - z;
      if (dx * dx + dz * dz <= r2) {
        cleared++;
        continue;
      }
      this.enemyBullets[w++] = b;
    }
    this.enemyBullets.length = w;
    this.enemyCount = w;
    this.renderEnemyBullets(this.lastEnemyRenderTime);
    if (w === 0) {
      this.enemyMesh.count = 0;
      this.shellMesh.count = 0;
      this.enemyHaloMesh.count = 0;
      this.shellHaloMesh.count = 0;
    }
    return cleared;
  }

  /** Entfernt alle Gegnerprojektile in einem Korridor um die Strecke (x0,z0)-(x1,z1) (Flak-Strom). */
  clearEnemyBulletsAlongLine(x0: number, z0: number, x1: number, z1: number, radius: number): number {
    const dx = x1 - x0;
    const dz = z1 - z0;
    const len2 = dx * dx + dz * dz || 1;
    let w = 0;
    let cleared = 0;
    for (let i = 0; i < this.enemyBullets.length; i++) {
      const b = this.enemyBullets[i];
      const t = Math.max(0, Math.min(1, ((b.x - x0) * dx + (b.z - z0) * dz) / len2));
      const cx = x0 + dx * t - b.x;
      const cz = z0 + dz * t - b.z;
      const rr = radius + b.radius;
      if (cx * cx + cz * cz <= rr * rr) {
        cleared++;
        continue;
      }
      this.enemyBullets[w++] = b;
    }
    if (cleared > 0) {
      this.enemyBullets.length = w;
      this.enemyCount = w;
      this.renderEnemyBullets(this.lastEnemyRenderTime);
      if (w === 0) {
        this.enemyMesh.count = 0;
        this.shellMesh.count = 0;
        this.enemyHaloMesh.count = 0;
        this.shellHaloMesh.count = 0;
      }
    }
    return cleared;
  }

  clear(): void {
    this.playerBullets.length = 0;
    this.enemyBullets.length = 0;
    this.playerMesh.count = 0;
    this.enemyMesh.count = 0;
    this.shellMesh.count = 0;
    this.enemyHaloMesh.count = 0;
    this.shellHaloMesh.count = 0;
    this.playerCount = 0;
    this.enemyCount = 0;
  }

  get debugCounts(): { player: number; enemy: number } {
    return { player: this.playerCount, enemy: this.enemyCount };
  }
}
