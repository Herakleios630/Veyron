import * as THREE from 'three';
import type { Rgb } from './constants';

interface Tracer {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  delay: number;
  width: number;
  length: number;
  r: number;
  g: number;
  b: number;
}

const CAPACITY = 256;

/** Leichtgewichtige, additiv gerenderte Leuchtspur-Salven (Flak/CIWS). */
export class TracerSystem {
  private readonly mesh: THREE.InstancedMesh;
  private readonly dummy = new THREE.Object3D();
  private readonly color = new THREE.Color();
  private readonly tracers: Tracer[] = [];

  constructor(scene: THREE.Scene) {
    const geo = new THREE.OctahedronGeometry(0.5, 0);
    geo.scale(0.22, 0.22, 4.2);
    const mat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      blending: THREE.AdditiveBlending,
      transparent: true,
      depthWrite: false,
      toneMapped: true,
      fog: false,
    });
    this.mesh = new THREE.InstancedMesh(geo, mat, CAPACITY);
    this.mesh.name = 'FlakTracerStreams';
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 23;
    this.mesh.count = 0;
    scene.add(this.mesh);
    this.color.setRGB(0, 0, 0);
    for (let i = 0; i < CAPACITY; i++) this.mesh.setColorAt(i, this.color);
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  /**
   * Schickt eine Salve Tracer von (sx,sy,sz) zum Zielpunkt. Die Flugdauer jedes
   * Tracers entspricht der uebergebenen Shell-Flugzeit (inkl. Sub-Burst-Delay).
   */
  fireBurst(
    sx: number,
    sy: number,
    sz: number,
    tx: number,
    ty: number,
    tz: number,
    travel: number,
    count: number,
    color: Rgb,
    spread = 0.5,
    burstWindow = 0.2,
  ): void {
    const dx = tx - sx;
    const dy = ty - sy;
    const dz = tz - sz;
    const dist = Math.hypot(dx, dy, dz);
    if (dist < 0.01) return;
    const dirX = dx / dist;
    const dirY = dy / dist;
    const dirZ = dz / dist;
    const sideX = -dirZ;
    const sideZ = dirX;
    for (let i = 0; i < count; i++) {
      if (this.tracers.length >= CAPACITY) break;
      const delay = burstWindow * (i / Math.max(1, count));
      const remaining = Math.max(0.035, travel - delay);
      const speed = (dist / remaining) * (0.94 + Math.random() * 0.12);
      const lateral = (Math.random() - 0.5) * spread;
      const vertical = (Math.random() - 0.5) * spread * 0.55;
      const vx = (dirX + sideX * lateral) * speed;
      const vy = (dirY + vertical) * speed;
      const vz = (dirZ + sideZ * lateral) * speed;
      const hot = 0.85 + Math.random() * 0.35;
      this.tracers.push({
        x: sx + sideX * (Math.random() - 0.5) * 0.5,
        y: sy + (Math.random() - 0.5) * 0.25,
        z: sz,
        vx,
        vy,
        vz,
        life: remaining + 0.035,
        maxLife: remaining + 0.035,
        delay,
        width: 0.75 + Math.random() * 0.55,
        length: 0.9 + Math.random() * 0.8,
        r: color[0] * hot,
        g: color[1] * hot,
        b: color[2] * hot,
      });
    }
  }

  update(dt: number): void {
    let count = 0;
    let write = 0;
    for (let i = 0; i < this.tracers.length; i++) {
      const t = this.tracers[i];
      if (t.delay > 0) {
        t.delay -= dt;
        this.tracers[write++] = t;
        continue;
      }
      t.life -= dt;
      if (t.life <= 0) continue;
      t.x += t.vx * dt;
      t.y += t.vy * dt;
      t.z += t.vz * dt;
      this.tracers[write++] = t;
      if (count >= CAPACITY) continue;
      this.dummy.position.set(t.x, t.y, t.z);
      this.dummy.rotation.set(0, Math.atan2(t.vx, t.vz), 0);
      const fade = Math.min(1, t.life / Math.max(0.001, t.maxLife * 0.35));
      this.dummy.scale.set(t.width, t.width, t.length * (0.65 + 0.35 * fade));
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(count, this.dummy.matrix);
      this.color.setRGB(t.r * fade, t.g * fade, t.b * fade);
      this.mesh.setColorAt(count, this.color);
      count++;
    }
    this.tracers.length = write;
    this.mesh.count = count;
    if (count > 0) {
      this.mesh.instanceMatrix.needsUpdate = true;
      if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    }
  }

  clear(): void {
    this.tracers.length = 0;
    this.mesh.count = 0;
  }
}
