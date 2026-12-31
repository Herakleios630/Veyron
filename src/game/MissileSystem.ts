import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, HDR, type PlayerMode } from './constants';
import { MISSILE_COLOR } from './weapons';
import { hdrColor } from '../graphics/materials';
import type { Enemy } from './EnemySystem';
import type { Effects } from './Effects';

export interface Missile {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  speed: number;
  turnRate: number;
  damage: number;
  splash: number;
  radius: number;
  life: number;
  age: number;
  target: Enemy | null;
  trailAcc: number;
  seed: number;
  multiTarget: boolean;
  mark: number;
  salvoIndex: number;
  sourceMode: PlayerMode;
}

export interface MissileLaunchOptions {
  speed: number;
  turnRate: number;
  damage: number;
  splash: number;
  multiTarget?: boolean;
  mark?: number;
  salvoIndex?: number;
  sourceMode?: PlayerMode;
}

const MAX_MISSILES = 64;
const Z_AXIS = new THREE.Vector3(0, 0, 1);
const TRAIL_ACCENT = HDR.ice;

function createRocketGeometry(): THREE.BufferGeometry {
  const body = new THREE.CylinderGeometry(0.11, 0.13, 0.8, 8, 1);
  body.rotateX(Math.PI / 2);
  body.translate(0, 0, 0.05);

  const nose = new THREE.ConeGeometry(0.11, 0.4, 8);
  nose.rotateX(Math.PI / 2);
  nose.translate(0, 0, 0.65);

  const finV = new THREE.BoxGeometry(0.035, 0.34, 0.28);
  finV.translate(0, 0, -0.27);
  const finH = new THREE.BoxGeometry(0.34, 0.035, 0.28);
  finH.translate(0, 0, -0.27);

  const merged = mergeGeometries([body, nose, finV, finH], false);
  if (!merged) throw new Error('Raketen-Geometrie konnte nicht zusammengeführt werden');
  merged.computeVertexNormals();
  body.dispose();
  nose.dispose();
  finV.dispose();
  finH.dispose();
  return merged;
}

/**
 * Zielsuchende Sekundärraketen ("Zielraketen"-Upgrade).
 * Die Raketen werden als ein InstancedMesh gerendert, suchen sich Ziele aus
 * der Gegnerliste, kurven mit begrenzter Wendigkeit dorthin und hinterlassen
 * eine Partikelspur. Einschläge + Flächenschaden wertet Game aus.
 */
export class MissileSystem {
  readonly missiles: Missile[] = [];

  private readonly mesh: THREE.InstancedMesh;
  private readonly dummy = new THREE.Object3D();
  private readonly dir = new THREE.Vector3();
  private readonly desired = new THREE.Vector3();

  constructor(scene: THREE.Scene) {
    const geometry = createRocketGeometry();
    const material = new THREE.MeshBasicMaterial({
      color: hdrColor(MISSILE_COLOR),
      toneMapped: true,
      fog: false,
    });
    this.mesh = new THREE.InstancedMesh(geometry, material, MAX_MISSILES);
    this.mesh.name = 'InstancedHomingMissiles';
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 22;
    this.mesh.count = 0;
    scene.add(this.mesh);
  }

  launch(x: number, y: number, z: number, vx: number, vy: number, vz: number, options: MissileLaunchOptions): void {
    if (this.missiles.length >= MAX_MISSILES) return;
    this.missiles.push({
      x,
      y,
      z,
      vx,
      vy,
      vz,
      speed: options.speed,
      turnRate: options.turnRate,
      damage: options.damage,
      splash: options.splash,
      radius: 0.46,
      life: 3.0,
      age: 0,
      target: null,
      trailAcc: Math.random() * 0.02,
      seed: Math.random() * 10,
      multiTarget: options.multiTarget === true,
      mark: options.mark ?? 0,
      salvoIndex: options.salvoIndex ?? 0,
      sourceMode: options.sourceMode ?? 'flight',
    });
  }

  update(
    dt: number,
    _time: number,
    enemies: readonly Enemy[],
    effects: Effects,
    targetable?: (enemy: Enemy) => boolean,
  ): void {
    let write = 0;
    for (let i = 0; i < this.missiles.length; i++) {
      const m = this.missiles[i];
      m.age += dt;
      m.life -= dt;

      const currentTarget = m.target && m.target.state === 'active' && m.target.hittable ? m.target : null;
      m.target = currentTarget ?? this.pickTarget(m, enemies, targetable);

      this.dir.set(m.vx, m.vy, m.vz);
      if (this.dir.lengthSq() < 1e-5) this.dir.set(0, 0, -1);
      this.dir.normalize();

      if (m.target) {
        this.desired.set(m.target.x - m.x, m.target.y - 0.6 - m.y, m.target.z - m.z);
        if (this.desired.lengthSq() > 1e-5) {
          this.desired.normalize();
          this.dir.lerp(this.desired, clamp(m.turnRate * dt, 0, 1)).normalize();
        }
      }

      m.vx = this.dir.x * m.speed;
      m.vy = this.dir.y * m.speed;
      m.vz = this.dir.z * m.speed;
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      m.z += m.vz * dt;

      // Abgasfahne: warme Partikel + gelegentliche helle Funken
      m.trailAcc += dt;
      while (m.trailAcc > 0.02) {
        m.trailAcc -= 0.02;
        const bx = m.x - this.dir.x * 1.05;
        const by = Math.max(0.4, m.y - this.dir.y * 1.05);
        const bz = m.z - this.dir.z * 1.05;
        effects.engineTrail(bx, by, bz, MISSILE_COLOR, 1.65, 0.36);
        if (Math.random() < 0.35) {
          effects.engineTrail(bx, by, bz, TRAIL_ACCENT, 1.0, 0.19);
        }
      }

      if (m.life <= 0 || m.z < -56 || m.z > 18 || Math.abs(m.x) > 22 || m.y < 0.25) continue;

      this.missiles[write] = m;
      this.dummy.position.set(m.x, m.y, m.z);
      this.dummy.quaternion.setFromUnitVectors(Z_AXIS, this.dir);
      this.dummy.scale.setScalar(1.62);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(write, this.dummy.matrix);
      write++;
    }

    this.missiles.length = write;
    this.mesh.count = write;
    if (write > 0) this.mesh.instanceMatrix.needsUpdate = true;
  }

  clear(): void {
    this.missiles.length = 0;
    this.mesh.count = 0;
  }

  private pickTarget(m: Missile, enemies: readonly Enemy[], targetable?: (enemy: Enemy) => boolean): Enemy | null {
    let best: Enemy | null = null;
    let bestScore = Infinity;
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (e.state !== 'active' || !e.hittable) continue;
      if (targetable && !targetable(e)) continue;
      if (e.z > m.z + 4) continue; // Ziele hinter der Rakete ignorieren
      if (m.multiTarget) {
        let taken = false;
        for (let k = 0; k < this.missiles.length; k++) {
          const other = this.missiles[k];
          if (other !== m && other.salvoIndex === m.salvoIndex && other.target === e) {
            taken = true;
            break;
          }
        }
        if (taken) continue;
      }
      const dx = e.x - m.x;
      const dz = e.z - m.z;
      let score = Math.hypot(dx, dz * 0.55) + m.seed * 0.02;
      if (e.kind === 'boss') score -= 36;
      if (score < bestScore) {
        bestScore = score;
        best = e;
      }
    }
    return best;
  }
}
