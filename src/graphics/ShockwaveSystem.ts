import * as THREE from 'three';
import type { Rgb } from '../game/constants';

interface Ring {
  x: number;
  y: number;
  z: number;
  radius: number;
  speed: number;
  life: number;
  maxLife: number;
  r: number;
  g: number;
  b: number;
}

/** Gepoolte, instanzierte Schockwellen-Ringe für Explosionen und Boss-Treffer. */
export class ShockwaveSystem {
  readonly mesh: THREE.InstancedMesh;
  private readonly rings: Ring[] = [];
  private readonly max = 28;
  private readonly dummy = new THREE.Object3D();
  private readonly tmpColor = new THREE.Color();

  constructor() {
    const geometry = new THREE.RingGeometry(0.84, 1.0, 56, 1);
    geometry.rotateX(-Math.PI / 2);
    const material = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      blending: THREE.AdditiveBlending,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.mesh = new THREE.InstancedMesh(geometry, material, this.max);
    this.mesh.name = 'ShockwaveRings';
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 23;
    this.mesh.count = 0;
    for (let i = 0; i < this.max; i++) {
      this.mesh.setColorAt(i, this.tmpColor.setRGB(0, 0, 0));
    }
  }

  spawn(x: number, y: number, z: number, radius: number, speed: number, life: number, color: Rgb, brightness = 1): void {
    if (this.rings.length >= this.max) this.rings.shift();
    this.rings.push({
      x,
      y,
      z,
      radius,
      speed,
      life,
      maxLife: life,
      r: color[0] * brightness,
      g: color[1] * brightness,
      b: color[2] * brightness,
    });
  }

  update(dt: number): void {
    let write = 0;
    for (let i = 0; i < this.rings.length; i++) {
      const ring = this.rings[i];
      ring.life -= dt;
      if (ring.life <= 0) continue;
      ring.radius += ring.speed * dt;
      ring.speed *= Math.exp(-1.2 * dt);

      this.rings[write] = ring;
      const t = ring.life / ring.maxLife;
      const fade = Math.pow(t, 1.35);
      this.dummy.position.set(ring.x, ring.y, ring.z);
      this.dummy.rotation.set(0, 0, 0);
      this.dummy.scale.set(ring.radius, 1, ring.radius);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(write, this.dummy.matrix);
      this.tmpColor.setRGB(ring.r * fade, ring.g * fade, ring.b * fade);
      this.mesh.setColorAt(write, this.tmpColor);
      write++;
    }
    this.rings.length = write;
    this.mesh.count = write;
    if (write > 0) {
      this.mesh.instanceMatrix.needsUpdate = true;
      if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    }
  }

  clear(): void {
    this.rings.length = 0;
    this.mesh.count = 0;
  }
}
