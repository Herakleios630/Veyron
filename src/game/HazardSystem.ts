import * as THREE from 'three';
import type { MaterialLibrary } from '../graphics/materials';
import type { Player } from './Player';

export type HazardKind =
  | 'barricade'
  | 'arc'
  | 'sand'
  | 'laser'
  | 'acid'
  | 'ice'
  | 'current'
  | 'bio'
  | 'gravity';

export interface Hazard {
  kind: HazardKind;
  group: THREE.Group;
  x: number;
  z: number;
  radius: number;
  phase: number;
  hit: boolean;
  /** Telegrafie-Zeit, bevor die Signaturgefahr scharf wird (barricade/arc: 0). */
  armTimer: number;
  armTotal: number;
}

const DESPAWN_Z = 15;
const GROUND_Y = 3.45;
const AIR_Y = 5.75;

const HAZARD_MODES: Record<HazardKind, 'ground' | 'flight' | 'any'> = {
  barricade: 'ground',
  arc: 'flight',
  sand: 'flight',
  laser: 'flight',
  acid: 'ground',
  ice: 'ground',
  current: 'any',
  bio: 'ground',
  gravity: 'flight',
};

/** Signaturgefahr pro Welt (Index = Welt 0..9). */
export const WORLD_HAZARD_KINDS: HazardKind[] = ['laser', 'sand', 'laser', 'acid', 'ice', 'current', 'bio', 'gravity', 'gravity', 'laser'];

export function worldHazardKind(worldIndex: number): HazardKind {
  return WORLD_HAZARD_KINDS[Math.max(0, Math.min(WORLD_HAZARD_KINDS.length - 1, worldIndex))];
}

/** Dauer des Vorwarnens fuer Signaturgefahren (barricade/arc bleiben sofort scharf). */
export const HAZARD_ARM_TIME = 0.8;

/**
 * Modusabhängige Hindernisse + Welten-Signaturgefahren:
 *  - barricade (Bodenhindernis): trifft nur den Bodenmodus, Flugmodus überfliegt es.
 *  - arc (Luftsperre): trifft nur den Flugmodus, Bodenmodus fährt darunter hindurch.
 *  - sand/laser/gravity: Luftgefahren, acid/ice/bio: Bodengefahren, current: beide.
 *  - Signaturgefahren warnen per Telegraph (Hazard.armTimer) vor dem Auslösen.
 */
export class HazardSystem {
  readonly hazards: Hazard[] = [];
  private readonly root = new THREE.Group();
  private readonly pools: Record<HazardKind, THREE.Group[]> = {
    barricade: [],
    arc: [],
    sand: [],
    laser: [],
    acid: [],
    ice: [],
    current: [],
    bio: [],
    gravity: [],
  };

  constructor(scene: THREE.Scene, private readonly lib: MaterialLibrary) {
    this.root.name = 'ModeHazards';
    scene.add(this.root);
    const kinds = Object.keys(this.pools) as HazardKind[];
    for (const kind of kinds) {
      const count = kind === 'barricade' || kind === 'arc' ? 3 : 1;
      for (let i = 0; i < count; i++) {
        const model = this.createModel(kind);
        model.visible = false;
        this.root.add(model);
        this.pools[kind].push(model);
      }
    }
  }

  private createModel(kind: HazardKind): THREE.Group {
    const group = new THREE.Group();
    group.name = `Hazard_${kind}`;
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
      return group;
    }

    if (kind === 'arc') {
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
      return group;
    }

    // Welten-Signaturgefahren: kompakte, klar form-/farbcodierte Marker.
    if (kind === 'sand' || kind === 'current') {
      const mat = kind === 'sand' ? this.lib.glowAmberSolid : this.lib.glowCyan;
      for (let i = 0; i < 4; i++) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.08, 2.8), mat);
        bar.position.set((i - 1.5) * 0.72, 0, 0);
        bar.rotation.y = 0.22;
        group.add(bar);
      }
      const ring = new THREE.Mesh(new THREE.TorusGeometry(2.1, 0.05, 6, 26), this.lib.glowCyan);
      ring.rotation.x = Math.PI / 2;
      group.add(ring);
      return group;
    }
    if (kind === 'laser' || kind === 'gravity') {
      const ringMat = kind === 'laser' ? this.lib.glowMagenta : this.lib.glowCyan;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1.6, 0.1, 8, 26), ringMat);
      ring.rotation.x = Math.PI / 2;
      const beamA = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.08, 0.12), this.lib.glowMagentaSolid);
      const beamB = beamA.clone();
      beamB.rotation.y = Math.PI / 2;
      const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 0), this.lib.glowCyan);
      group.add(ring, beamA, beamB, core);
      return group;
    }
    // acid / ice / bio: flaechige Bodengefahren
    const discMat = kind === 'acid' ? this.lib.glowCyan : kind === 'ice' ? this.lib.glowCyan : this.lib.glowMagentaSolid;
    const disc = new THREE.Mesh(new THREE.CircleGeometry(1.75, 22), discMat);
    disc.rotation.x = -Math.PI / 2;
    if (kind === 'ice') disc.rotation.z = 0;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(1.78, 0.08, 6, 26), this.lib.glowMagenta);
    rim.rotation.x = Math.PI / 2;
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.6, 6), this.lib.darkMetal);
    pillar.position.y = 0.3;
    group.add(disc, rim, pillar);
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
    const air = HAZARD_MODES[kind] === 'flight' || kind === 'arc' || kind === 'sand' || kind === 'laser' || kind === 'current' || kind === 'gravity';
    const y = air ? AIR_Y : GROUND_Y;
    group.position.set(x, y, z);
    group.rotation.set(0, 0, 0);
    group.scale.setScalar(1);
    group.visible = true;
    const armed = kind === 'barricade' || kind === 'arc';
    const armTotal = armed ? 0 : HAZARD_ARM_TIME;
    const hazard: Hazard = {
      kind,
      group,
      x,
      z,
      radius: kind === 'barricade' ? 1.55 : 1.65,
      phase: Math.random() * Math.PI * 2,
      hit: false,
      armTimer: armTotal,
      armTotal,
    };
    this.hazards.push(hazard);
    return hazard;
  }

  update(dt: number, time: number, scrollDelta: number, player: Player, onHit: (kind: HazardKind, x: number, z: number) => void): void {
    let write = 0;
    for (let i = 0; i < this.hazards.length; i++) {
      const h = this.hazards[i];
      h.z += scrollDelta;
      const air = HAZARD_MODES[h.kind] === 'flight';
      const y = air ? AIR_Y + Math.sin(time * 2.8 + h.phase) * 0.12 : GROUND_Y;
      h.group.position.set(h.x, y, h.z);
      if (air || h.kind === 'current') h.group.rotation.y = time * 1.6 + h.phase;
      if (h.armTimer > 0) {
        h.armTimer = Math.max(0, h.armTimer - dt);
        // Telegrafie: Objekt waechst sichtbar an, bevor es scharf wird.
        const t = 1 - h.armTimer / Math.max(0.01, h.armTotal);
        h.group.scale.setScalar(0.55 + 0.45 * t + 0.05 * Math.sin(time * 18 + h.phase));
      } else if (h.armTotal > 0) {
        h.group.scale.setScalar(1 + 0.08 * Math.sin(time * 22 + h.phase));
      }
      if (h.z > DESPAWN_Z) {
        h.group.visible = false;
        if (h.group.parent !== this.root && h.group.parent) h.group.parent.remove(h.group);
        if (!h.group.parent) this.root.add(h.group);
        this.pools[h.kind].push(h.group);
        continue;
      }
      const mode = HAZARD_MODES[h.kind];
      const collides = h.armTimer <= 0 && (mode === 'any' || (mode === 'ground' && player.mode === 'ground') || (mode === 'flight' && player.mode === 'flight'));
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
      h.group.scale.setScalar(1);
      if (h.group.parent !== this.root && h.group.parent) h.group.parent.remove(h.group);
      if (!h.group.parent) this.root.add(h.group);
      this.pools[h.kind].push(h.group);
    }
    this.hazards.length = 0;
  }
}
