import * as THREE from 'three';
import { clamp, damp, WORLD, type Rgb } from './constants';
import { hdrColor } from '../graphics/materials';

export type PickupKind = 'upgrade' | 'repair' | 'life' | 'shield' | 'credits';
export const PICKUP_KINDS: readonly PickupKind[] = ['upgrade', 'repair', 'life', 'shield', 'credits'];

export interface Pickup {
  kind: PickupKind;
  group: THREE.Group;
  body: THREE.Object3D;
  ring: THREE.Mesh;
  ringB: THREE.Mesh | null;
  beam: THREE.Mesh | null;
  x: number;
  baseX: number;
  baseY: number;
  y: number;
  z: number;
  age: number;
  seed: number;
}

interface PickupStyle {
  color: Rgb;
  accent: string;
  glyph: string;
  caption: string;
  name: string;
  labelShape: 'crate' | 'circle' | 'square' | 'hex' | 'heart';
}

const PICKUP_STYLES: Record<PickupKind, PickupStyle> = {
  upgrade: { color: [2.5, 1.1, 0.28], accent: '#ffcb66', glyph: 'W', caption: 'WAFFE', name: 'PickupUpgrade', labelShape: 'crate' },
  repair: { color: [0.32, 2.1, 0.95], accent: '#7dffc7', glyph: '+', caption: 'REPARATUR', name: 'PickupRepair', labelShape: 'square' },
  life: { color: [2.5, 0.62, 1.05], accent: '#ffa3cc', glyph: '♥', caption: 'LEBEN', name: 'PickupLife', labelShape: 'heart' },
  shield: { color: [0.38, 1.75, 3.0], accent: '#93ecff', glyph: '◆', caption: 'SCHILD', name: 'PickupShield', labelShape: 'hex' },
  credits: { color: [2.5, 1.75, 0.38], accent: '#ffe487', glyph: '$', caption: 'CREDITS', name: 'PickupCredits', labelShape: 'circle' },
};

function traceShape(ctx: CanvasRenderingContext2D, kind: PickupKind): void {
  const shape = PICKUP_STYLES[kind].labelShape;
  ctx.beginPath();
  if (shape === 'circle') {
    ctx.arc(96, 96, 78, 0, Math.PI * 2);
  } else if (shape === 'hex') {
    for (let i = 0; i < 6; i++) {
      const a = Math.PI / 6 + (i * Math.PI) / 3;
      const x = 96 + Math.cos(a) * 80;
      const y = 96 + Math.sin(a) * 80;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
  } else if (shape === 'heart') {
    ctx.moveTo(96, 168);
    ctx.bezierCurveTo(24, 118, 12, 72, 44, 48);
    ctx.bezierCurveTo(70, 28, 96, 52, 96, 68);
    ctx.bezierCurveTo(96, 52, 122, 28, 148, 48);
    ctx.bezierCurveTo(180, 72, 168, 118, 96, 168);
    ctx.closePath();
  } else if (shape === 'crate') {
    ctx.moveTo(30, 22);
    ctx.lineTo(142, 22);
    ctx.lineTo(170, 50);
    ctx.lineTo(170, 148);
    ctx.lineTo(22, 148);
    ctx.lineTo(22, 50);
    ctx.lineTo(30, 22);
    ctx.closePath();
  } else {
    ctx.roundRect(20, 20, 152, 152, 26);
  }
}

function createLabelTexture(kind: PickupKind): THREE.CanvasTexture {
  const size = 192;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas context unavailable');
  const style = PICKUP_STYLES[kind];
  const accent = style.accent;

  ctx.clearRect(0, 0, size, size);
  ctx.shadowColor = accent;
  ctx.shadowBlur = 22;
  traceShape(ctx, kind);
  ctx.fillStyle = 'rgba(4, 10, 22, 0.9)';
  ctx.fill();
  ctx.lineWidth = 8;
  ctx.strokeStyle = accent;
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  traceShape(ctx, kind);
  ctx.save();
  ctx.clip();
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = accent;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 82px "Arial Black", Impact, sans-serif';
  ctx.fillText(style.glyph, size / 2, kind === 'credits' ? 92 : 82);

  ctx.font = '800 21px "Arial Narrow", Arial, sans-serif';
  ctx.fillStyle = '#f4f9ff';
  ctx.fillText(style.caption, size / 2, 152);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

function createBody(kind: PickupKind, material: THREE.MeshBasicMaterial, darkMaterial: THREE.MeshBasicMaterial): THREE.Object3D {
  const obj = new THREE.Group();
  if (kind === 'upgrade') {
    const crate = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.95, 0.95), material);
    const core = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.52, 1.04), darkMaterial);
    const finA = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.16, 0.2), material);
    finA.position.y = 0.38;
    const finB = finA.clone();
    finB.position.y = -0.38;
    obj.add(crate, core, finA, finB);
  } else if (kind === 'credits') {
    const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.16, 20), material);
    coin.rotation.x = Math.PI / 2;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.08, 8, 24), darkMaterial);
    const inner = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.19, 16), darkMaterial);
    inner.rotation.x = Math.PI / 2;
    obj.add(coin, rim, inner);
  } else if (kind === 'repair') {
    const barA = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.34, 0.36), material);
    const barB = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.98, 0.36), material);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.82, 0.22), darkMaterial);
    obj.add(back, barA, barB);
  } else if (kind === 'shield') {
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 0.2, 6), material);
    plate.rotation.x = Math.PI / 2;
    const emblem = new THREE.Mesh(new THREE.OctahedronGeometry(0.34, 0), darkMaterial);
    emblem.scale.set(0.95, 1.15, 0.45);
    emblem.position.z = 0.18;
    obj.add(plate, emblem);
  } else {
    // Leben: 3D-Herz aus zwei Kugeln + Kegelspitze, klar unterscheidbar von Kreuz/Koin/Würfel
    const lobeGeo = new THREE.SphereGeometry(0.35, 14, 10);
    const left = new THREE.Mesh(lobeGeo, material);
    left.position.set(-0.26, 0.18, 0);
    const right = new THREE.Mesh(lobeGeo, material);
    right.position.set(0.26, 0.18, 0);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.56, 0.86, 14), material);
    tip.rotation.z = Math.PI;
    tip.position.set(0, -0.34, 0);
    const shine = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), darkMaterial);
    shine.position.set(-0.24, 0.27, 0.3);
    obj.add(left, right, tip, shine);
  }
  return obj;
}

/**
 * Pickups mit klarer Silhouetten-Sprache:
 *  - Waffen-Upgrade: amberfarbene Waffenkiste mit Leuchtfeuer & Doppelring
 *  - Credits: goldene Münze ($)
 *  - Reparatur: grünes Kreuz (+)
 *  - Schild: cyanfarbene Hexagon-Scheibe (◆)
 *  - Leben: rosa Herz (♥)
 * Alle zusätzlich mit großem Label-Sprite (Symbol + Beschriftung) und eigener Farbe.
 */
export class PickupSystem {
  readonly pickups: Pickup[] = [];
  halfWidth: number = WORLD.halfWidth;

  private readonly group = new THREE.Group();
  private readonly pools: Record<PickupKind, Pickup[]> = { upgrade: [], repair: [], life: [], shield: [], credits: [] };
  private readonly ringGeometry = new THREE.TorusGeometry(1.02, 0.055, 8, 32).rotateX(Math.PI / 2);
  private readonly ringBGeometry = new THREE.TorusGeometry(0.84, 0.04, 8, 28);
  private readonly beamGeometry = new THREE.CylinderGeometry(0.06, 0.14, 4.6, 8, 1, true);
  private readonly gemMaterials: Record<PickupKind, THREE.MeshBasicMaterial>;
  private readonly darkMaterials: Record<PickupKind, THREE.MeshBasicMaterial>;
  private readonly ringMaterials: Record<PickupKind, THREE.MeshBasicMaterial>;
  private readonly labelMaterials: Record<PickupKind, THREE.SpriteMaterial>;
  private readonly beamMaterials: Partial<Record<PickupKind, THREE.MeshBasicMaterial>>;

  constructor(scene: THREE.Scene) {
    this.group.name = 'Pickups';
    scene.add(this.group);

    const makeSolid = (rgb: Rgb): THREE.MeshBasicMaterial =>
      new THREE.MeshBasicMaterial({ color: hdrColor(rgb), toneMapped: true });
    const makeDark = (rgb: Rgb): THREE.MeshBasicMaterial =>
      new THREE.MeshBasicMaterial({ color: hdrColor([rgb[0] * 0.06 + 0.04, rgb[1] * 0.06 + 0.05, rgb[2] * 0.07 + 0.09]), toneMapped: true });
    const makeRing = (rgb: Rgb): THREE.MeshBasicMaterial =>
      new THREE.MeshBasicMaterial({
        color: hdrColor(rgb),
        blending: THREE.AdditiveBlending,
        transparent: true,
        depthWrite: false,
        fog: false,
      });
    const makeLabel = (kind: PickupKind): THREE.SpriteMaterial =>
      new THREE.SpriteMaterial({
        map: createLabelTexture(kind),
        transparent: true,
        depthWrite: false,
        depthTest: false,
      });
    const makeBeam = (rgb: Rgb): THREE.MeshBasicMaterial =>
      new THREE.MeshBasicMaterial({
        color: hdrColor(rgb),
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.32,
        depthWrite: false,
        side: THREE.DoubleSide,
        fog: false,
      });

    const gems = {} as Record<PickupKind, THREE.MeshBasicMaterial>;
    const darks = {} as Record<PickupKind, THREE.MeshBasicMaterial>;
    const rings = {} as Record<PickupKind, THREE.MeshBasicMaterial>;
    const labels = {} as Record<PickupKind, THREE.SpriteMaterial>;
    for (const kind of PICKUP_KINDS) {
      gems[kind] = makeSolid(PICKUP_STYLES[kind].color);
      darks[kind] = makeDark(PICKUP_STYLES[kind].color);
      rings[kind] = makeRing(PICKUP_STYLES[kind].color);
      labels[kind] = makeLabel(kind);
    }
    this.gemMaterials = gems;
    this.darkMaterials = darks;
    this.ringMaterials = rings;
    this.labelMaterials = labels;
    this.beamMaterials = { upgrade: makeBeam(PICKUP_STYLES.upgrade.color), shield: makeBeam([0.2, 0.8, 1.6]) };
  }

  private createPickup(kind: PickupKind, x: number, y: number, z: number): Pickup {
    const group = new THREE.Group();
    group.name = PICKUP_STYLES[kind].name;

    const body = createBody(kind, this.gemMaterials[kind], this.darkMaterials[kind]);
    group.add(body);

    const ring = new THREE.Mesh(this.ringGeometry, this.ringMaterials[kind]);
    ring.renderOrder = 20;
    group.add(ring);

    let ringB: THREE.Mesh | null = null;
    if (kind === 'upgrade' || kind === 'shield') {
      ringB = new THREE.Mesh(this.ringBGeometry, this.ringMaterials[kind]);
      ringB.renderOrder = 20;
      group.add(ringB);
    }

    let beam: THREE.Mesh | null = null;
    const beamMaterial = this.beamMaterials[kind];
    if (beamMaterial) {
      beam = new THREE.Mesh(this.beamGeometry, beamMaterial);
      beam.position.y = 1.1;
      beam.renderOrder = 18;
      group.add(beam);
    }

    const label = new THREE.Sprite(this.labelMaterials[kind]);
    label.scale.set(2.25, 2.25, 1);
    label.position.y = 1.95;
    label.renderOrder = 40;
    group.add(label);

    return {
      kind,
      group,
      body,
      ring,
      ringB,
      beam,
      x,
      baseX: x,
      baseY: y,
      y,
      z,
      age: 0,
      seed: Math.random() * 10,
    };
  }

  spawn(kind: PickupKind, x: number, y: number, z: number): void {
    let pickup = this.pools[kind].pop();
    if (pickup) {
      pickup.group.visible = true;
    } else {
      pickup = this.createPickup(kind, x, y, z);
    }

    const p = pickup;
    p.x = clamp(x, -this.halfWidth + 0.8, this.halfWidth - 0.8);
    p.baseX = p.x;
    p.baseY = y;
    p.y = y;
    p.z = z;
    p.age = 0;
    p.seed = Math.random() * 10;
    p.group.position.set(p.x, p.y, p.z);
    p.group.scale.setScalar(1);
    this.group.add(p.group);
    this.pickups.push(p);
  }

  update(dt: number, time: number, scrollDelta: number, magnetX = 1e9, magnetZ = 1e9): void {
    let write = 0;
    for (let i = 0; i < this.pickups.length; i++) {
      const p = this.pickups[i];
      p.age += dt;
      p.z += scrollDelta * 0.9;
      const homeX = p.baseX + Math.sin(p.age * 2.1 + p.seed) * 0.7;
      p.x = damp(p.x, homeX, 5.5, dt);

      const dxp = magnetX - p.x;
      const dzp = magnetZ - p.z;
      const dist = Math.hypot(dxp, dzp);
      if (dist < 5.2 && p.z < magnetZ + 1.8) {
        const pull = (1 - dist / 5.2) * 11.5;
        p.x += dxp * pull * dt;
        p.z += dzp * pull * dt;
      }

      p.x = clamp(p.x, -this.halfWidth + 0.4, this.halfWidth - 0.4);
      p.y = p.baseY + Math.sin(p.age * 2.8 + p.seed) * 0.28;

      if (p.z > 13.5) {
        this.release(p);
        continue;
      }

      p.group.position.set(p.x, p.y, p.z);
      const spin = p.kind === 'credits' ? 5.4 : p.kind === 'life' ? 1.7 : p.kind === 'upgrade' ? 2.6 : 2.1;
      p.body.rotation.y = time * spin + p.seed;
      p.body.rotation.z = p.kind === 'repair' ? Math.sin(time * 1.6 + p.seed) * 0.16 : 0;
      if (p.kind === 'life') {
        const beat = 1 + Math.max(0, Math.sin(time * 5.6 + p.seed)) * 0.14;
        p.body.scale.setScalar(beat);
      } else if (p.kind === 'credits') {
        p.body.rotation.x = Math.sin(time * 3.1 + p.seed) * 0.22;
      } else if (p.kind === 'upgrade') {
        p.body.scale.setScalar(1 + Math.sin(time * 4.2 + p.seed) * 0.05);
      }
      p.ring.rotation.y = -time * 1.7 + p.seed;
      p.ring.rotation.x = Math.PI / 2 + Math.sin(time * 1.4 + p.seed) * 0.28;
      const pulse = 1 + 0.08 * Math.sin(time * 5.0 + p.seed);
      p.ring.scale.setScalar(p.kind === 'credits' ? 0.82 * pulse : pulse);
      if (p.ringB) {
        p.ringB.rotation.x = time * 1.4 + p.seed;
        p.ringB.rotation.y = time * 1.1;
        p.ringB.scale.setScalar(0.94 + 0.06 * Math.sin(time * 3.6 + p.seed));
      }
      if (p.beam) {
        p.beam.rotation.y = time * 0.6 + p.seed;
        (p.beam.material as THREE.MeshBasicMaterial).opacity = p.kind === 'upgrade' ? 0.3 + 0.1 * Math.sin(time * 4 + p.seed) : 0.18 + 0.08 * Math.sin(time * 3 + p.seed);
      }
      this.pickups[write++] = p;
    }
    this.pickups.length = write;
  }

  collect(pickup: Pickup): void {
    const index = this.pickups.indexOf(pickup);
    if (index >= 0) this.pickups.splice(index, 1);
    this.release(pickup);
  }

  clear(): void {
    for (const p of this.pickups) this.release(p);
    this.pickups.length = 0;
  }

  private release(pickup: Pickup): void {
    pickup.group.visible = false;
    this.group.remove(pickup.group);
    this.pools[pickup.kind].push(pickup);
  }
}
