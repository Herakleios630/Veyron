import * as THREE from 'three';
import type { MaterialLibrary } from '../graphics/materials';
import type { Player } from './Player';

export type HazardKind = 'barricade' | 'arc';

export interface Hazard {
  kind: HazardKind;
  group: THREE.Group;
  x: number;
  z: number;
  radius: number;
  phase: number;
  hit: boolean;
}

const DESPAWN_Z = 15;
const GROUND_Y = 3.45;
const AIR_Y = 5.75;

/**
 * Modusabhängige Hindernisse:
 *  - barricade (Bodenhindernis): trifft nur den Bodenmodus, Flugmodus überfliegt es.
 *  - arc (Luftsperre): trifft nur den Flugmodus, Bodenmodus fährt darunter hindurch.
 */
export class HazardSystem {
  readonly hazards: Hazard[] = [];
  private readonly root = new THREE.Group();
  private readonly pools: Record<HazardKind, THREE.Group[]> = { barricade: [], arc: [] };

  constructor(scene: THREE.Scene, private readonly lib: MaterialLibrary) {
    this.root.name = 'ModeHazards';
    scene.add(this.root);
    for (let i = 0; i < 3; i++) {
      const a = this.createModel('barricade');
      a.visible = false;
      this.root.add(a);
      this.pools.barricade.push(a);
      const b = this.createModel('arc');
      b.visible = false;
      this.root.add(b);
      this.pools.arc.push(b);
    }
  }

  private createModel(kind: HazardKind): THREE.Group {
    const group = new THREE.Group();
    if (kind === 'barricade') {
      group.name = 'GroundBarricade';
      const base = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.42, 0.62), this.lib.classicSteel);
      base.position.y = 0.28;
      const plate = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.34, 0.5), this.lib.darkMetal);
      plate.position.set(0, 0.55, 0.04);
      const strip = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.1, 0.16), this.lib.glowAmberSolid);
      strip.position.set(0, 0.46, -0.34);
      group.add(base, plate, strip);
      for (const side of [-1, 1]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.8, 0.72), this.lib.darkMetal);
        post.position.set(side * 1.2, 0.52, 0);
        const beacon = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 0.18), this.lib.glowAmberSolid);
        beacon.position.set(side * 1.2, 0.98, 0);
        group.add(post, beacon);
      }
    } else {
      group.name = 'AirArcHazard';
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.11, 8, 28), this.lib.glowMagenta);
      ring.rotation.x = Math.PI / 2;
      const ringOuter = new THREE.Mesh(new THREE.TorusGeometry(1.78, 0.06, 6, 28), this.lib.glowCyan);
      ringOuter.rotation.x = Math.PI / 2;
      const barA = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.07, 0.12), this.lib.glowMagentaSolid);
      barA.position.y = 0.02;
      const barB = barA.clone();
      barB.rotation.y = Math.PI / 2;
      group.add(ring, ringOuter, barA, barB);
    }
    return group;
  }

  private acquire(kind: HazardKind): THREE.Group {
    const pooled = this.pools[kind].pop();
    if (pooled) {
      this.root.add(pooled);
      return pooled;
    }
    const group = this.createModel(kind);
    this.root.add(group);
    return group;
  }

  spawn(kind: HazardKind, x: number, z: number): Hazard {
    const group = this.acquire(kind);
    const y = kind === 'barricade' ? GROUND_Y : AIR_Y;
    group.position.set(x, y, z);
    group.rotation.set(0, 0, 0);
    group.visible = true;
    const hazard: Hazard = {
      kind,
      group,
      x,
      z,
      radius: kind === 'barricade' ? 1.55 : 1.65,
      phase: Math.random() * Math.PI * 2,
      hit: false,
    };
    this.hazards.push(hazard);
    return hazard;
  }

  update(_dt: number, time: number, scrollDelta: number, player: Player, onHit: (kind: HazardKind, x: number, z: number) => void): void {
    let write = 0;
    for (let i = 0; i < this.hazards.length; i++) {
      const h = this.hazards[i];
      h.z += scrollDelta;
      const y = h.kind === 'barricade' ? GROUND_Y : AIR_Y + Math.sin(time * 2.8 + h.phase) * 0.12;
      h.group.position.set(h.x, y, h.z);
      if (h.kind === 'arc') {
        h.group.rotation.y = time * 1.6 + h.phase;
      }
      if (h.z > DESPAWN_Z) {
        h.group.visible = false;
        if (h.group.parent !== this.root && h.group.parent) h.group.parent.remove(h.group);
        if (!h.group.parent) this.root.add(h.group);
        this.pools[h.kind].push(h.group);
        continue;
      }
      const collides = (h.kind === 'barricade' && player.mode === 'ground') || (h.kind === 'arc' && player.mode === 'flight');
      if (!h.hit && collides && player.alive && player.invulnerable <= 0) {
        const dx = player.x - h.x;
        const dz = player.z - h.z;
        const rr = h.radius + player.radius + 0.1;
        if (dx * dx + dz * dz <= rr * rr) {
          h.hit = true;
          onHit(h.kind, h.x, h.z);
        }
      }
      this.hazards[write] = h;
      write++;
    }
    this.hazards.length = write;
  }

  clear(): void {
    for (const h of this.hazards) {
      h.group.visible = false;
      if (h.group.parent !== this.root && h.group.parent) h.group.parent.remove(h.group);
      if (!h.group.parent) this.root.add(h.group);
      this.pools[h.kind].push(h.group);
    }
    this.hazards.length = 0;
  }
}
