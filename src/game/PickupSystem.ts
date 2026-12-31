import * as THREE from 'three';
import { clamp, damp, WORLD, type Rgb } from './constants';
import { hdrColor } from '../graphics/materials';

export type PickupKind = 'upgrade' | 'repair' | 'life' | 'shield' | 'credits';
export const PICKUP_KINDS: readonly PickupKind[] = ['upgrade', 'repair', 'life', 'shield', 'credits'];

export interface Pickup {
  kind: PickupKind;
  group: THREE.Group;
  gem: THREE.Mesh;
  ring: THREE.Mesh;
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
  font: string;
  name: string;
}

const PICKUP_STYLES: Record<PickupKind, PickupStyle> = {
  upgrade: { color: [2.35, 1.05, 0.3], accent: '#ffc45c', glyph: 'U', font: '900 58px "Arial Black", Impact, sans-serif', name: 'PickupUpgrade' },
  repair: { color: [0.34, 2.0, 1.0], accent: '#7dffc7', glyph: '+', font: '900 58px "Arial Black", Impact, sans-serif', name: 'PickupRepair' },
  life: { color: [2.3, 0.6, 1.0], accent: '#ff9cc4', glyph: '♥', font: '900 56px "Arial Black", Impact, sans-serif', name: 'PickupLife' },
  shield: { color: [0.4, 1.8, 2.9], accent: '#8fe9ff', glyph: '◆', font: '900 54px "Arial Black", Impact, sans-serif', name: 'PickupShield' },
  credits: { color: [2.35, 1.65, 0.4], accent: '#ffe08a', glyph: '$', font: '900 60px "Arial Black", Impact, sans-serif', name: 'PickupCredits' },
};

function createLabelTexture(kind: PickupKind): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas context unavailable');
  const style = PICKUP_STYLES[kind];
  const accent = style.accent;

  ctx.clearRect(0, 0, size, size);
  ctx.fillStyle = 'rgba(3, 9, 22, 0.82)';
  ctx.strokeStyle = accent;
  ctx.lineWidth = 6;
  ctx.shadowColor = accent;
  ctx.shadowBlur = 16;
  ctx.beginPath();
  ctx.roundRect(20, 20, 88, 88, 20);
  ctx.fill();
  ctx.stroke();
  ctx.shadowBlur = 0;

  ctx.fillStyle = accent;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = style.font;
  ctx.fillText(style.glyph, size / 2, size / 2 + 4);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Fallen gelassene Kapseln ("U" = Upgrade-Auswahl, "+" = Hüllenreparatur).
 * Sie treiben mit dem Scroll auf den Spieler zu, schwingen seitlich und sind
 * als leuchtende Oktaeder mit Ring und Label-Sprite umgesetzt.
 */
export class PickupSystem {
  readonly pickups: Pickup[] = [];
  halfWidth: number = WORLD.halfWidth;

  private readonly group = new THREE.Group();
  private readonly pools: Record<PickupKind, Pickup[]> = { upgrade: [], repair: [], life: [], shield: [], credits: [] };
  private readonly gemGeometry = new THREE.OctahedronGeometry(0.62, 0);
  private readonly ringGeometry = new THREE.TorusGeometry(1.02, 0.055, 8, 32).rotateX(Math.PI / 2);
  private readonly gemMaterials: Record<PickupKind, THREE.MeshBasicMaterial>;
  private readonly ringMaterials: Record<PickupKind, THREE.MeshBasicMaterial>;
  private readonly labelMaterials: Record<PickupKind, THREE.SpriteMaterial>;

  constructor(scene: THREE.Scene) {
    this.group.name = 'Pickups';
    scene.add(this.group);

    const makeSolid = (rgb: Rgb): THREE.MeshBasicMaterial =>
      new THREE.MeshBasicMaterial({ color: hdrColor(rgb), toneMapped: true });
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

    this.gemMaterials = {
      upgrade: makeSolid(PICKUP_STYLES.upgrade.color),
      repair: makeSolid(PICKUP_STYLES.repair.color),
      life: makeSolid(PICKUP_STYLES.life.color),
      shield: makeSolid(PICKUP_STYLES.shield.color),
      credits: makeSolid(PICKUP_STYLES.credits.color),
    };
    this.ringMaterials = {
      upgrade: makeRing(PICKUP_STYLES.upgrade.color),
      repair: makeRing(PICKUP_STYLES.repair.color),
      life: makeRing(PICKUP_STYLES.life.color),
      shield: makeRing(PICKUP_STYLES.shield.color),
      credits: makeRing(PICKUP_STYLES.credits.color),
    };
    this.labelMaterials = {
      upgrade: makeLabel('upgrade'),
      repair: makeLabel('repair'),
      life: makeLabel('life'),
      shield: makeLabel('shield'),
      credits: makeLabel('credits'),
    };
  }

  spawn(kind: PickupKind, x: number, y: number, z: number): void {
    let pickup = this.pools[kind].pop();
    if (pickup) {
      pickup.group.visible = true;
    } else {
      const group = new THREE.Group();
      group.name = PICKUP_STYLES[kind].name;

      const gem = new THREE.Mesh(this.gemGeometry, this.gemMaterials[kind]);
      gem.scale.set(1, 1.35, 1);
      group.add(gem);

      const ring = new THREE.Mesh(this.ringGeometry, this.ringMaterials[kind]);
      ring.renderOrder = 20;
      group.add(ring);

      const label = new THREE.Sprite(this.labelMaterials[kind]);
      label.scale.setScalar(1.45);
      label.position.y = 1.5;
      label.renderOrder = 40;
      group.add(label);

      pickup = {
        kind,
        group,
        gem,
        ring,
        x,
        baseX: x,
        baseY: y,
        y,
        z,
        age: 0,
        seed: Math.random() * 10,
      };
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

      // Sanfter Magneteffekt, sobald der Spieler in der Nähe ist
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
      p.gem.rotation.y = time * 2.6 + p.seed;
      p.gem.rotation.z = Math.sin(time * 1.8 + p.seed) * 0.25;
      p.ring.rotation.y = -time * 1.7 + p.seed;
      p.ring.rotation.x = Math.PI / 2 + Math.sin(time * 1.4 + p.seed) * 0.28;
      const pulse = 1 + 0.08 * Math.sin(time * 5.0 + p.seed);
      p.ring.scale.setScalar(pulse);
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
