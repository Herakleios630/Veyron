import * as THREE from 'three';
import { hdrColor } from '../../graphics/materials';
import { DRONE_LEVELS, MAX_WING_LEVEL, OVERDRIVE_DAMAGE_STEP, OVERDRIVE_RATE_FACTOR } from '../weapons';
import type { PlayerMode } from '../constants';
import type { ShipSkin } from '../cosmetics';
import type { ProjectileSystem } from '../ProjectileSystem';

const DRONE_COLOR = [0.35, 1.9, 2.7] as const;

/** Begleitdrohnen: Modell-Pool, Orbit-Animation, Zwillinglaeufe/Kettenblitz & Skin-Farben. */
export class PlayerDrones {
  readonly root = new THREE.Group();
  private readonly drones: THREE.Group[] = [];
  private readonly coreMaterial: THREE.MeshBasicMaterial;
  private readonly ringMaterial: THREE.MeshBasicMaterial;
  private timer = 0.3;

  constructor(scene: THREE.Scene) {
    this.root.name = 'EscortDrones';
    this.root.visible = false;
    scene.add(this.root);
    this.coreMaterial = new THREE.MeshBasicMaterial({
      color: hdrColor(DRONE_COLOR),
      toneMapped: true,
      fog: false,
    });
    this.ringMaterial = new THREE.MeshBasicMaterial({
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
      const core = new THREE.Mesh(coreGeometry, this.coreMaterial);
      const ring = new THREE.Mesh(ringGeometry, this.ringMaterial);
      ring.rotation.x = 0.5;
      group.add(core, ring);
      group.visible = false;
      this.root.add(group);
      this.drones.push(group);
    }
  }

  applySkin(skin: ShipSkin): void {
    this.coreMaterial.color.setRGB(skin.glowSolid[0], skin.glowSolid[1], skin.glowSolid[2]);
    this.ringMaterial.color.setRGB(skin.glow[0], skin.glow[1], skin.glow[2]);
  }

  resetTimer(): void {
    this.timer = 0.3;
  }

  wake(maxDelay = 0.25): void {
    this.timer = Math.min(this.timer, maxDelay);
  }

  sync(wingLevel: number, alive: boolean): void {
    const active = alive ? Math.min(wingLevel, this.drones.length) : 0;
    this.root.visible = active > 0;
    for (let i = 0; i < this.drones.length; i++) {
      this.drones[i].visible = i < active;
    }
  }

  update(
    dt: number,
    time: number,
    px: number,
    py: number,
    pz: number,
    wingLevel: number,
    alive: boolean,
    overdriveLevel: number,
    sourceMode: PlayerMode,
    projectiles: ProjectileSystem,
  ): void {
    const active = alive ? Math.min(wingLevel, this.drones.length) : 0;
    this.sync(wingLevel, alive);
    if (active <= 0) return;

    for (let i = 0; i < active; i++) {
      const drone = this.drones[i];
      const angle = time * 1.65 + (i * Math.PI * 2) / active;
      drone.position.set(
        px + Math.cos(angle) * 1.85,
        py + 0.36 + Math.sin(time * 3 + i * 1.7) * 0.12,
        pz + 0.55 + Math.sin(angle) * 1.05,
      );
      drone.rotation.set(Math.sin(angle) * 0.25, -time * 2.2 - i, Math.cos(angle) * 0.2);
    }

    this.timer -= dt;
    let guard = 0;
    while (this.timer <= 0 && guard < 2) {
      guard++;
      const spec = DRONE_LEVELS[Math.min(wingLevel, DRONE_LEVELS.length) - 1];
      this.timer += spec.interval * Math.pow(OVERDRIVE_RATE_FACTOR, overdriveLevel * 0.5);
      const damage = spec.damage * (1 + overdriveLevel * OVERDRIVE_DAMAGE_STEP);
      for (let i = 0; i < active; i++) {
        const drone = this.drones[i];
        for (let b = 0; b < spec.bolts; b++) {
          const vx = spec.bolts > 1 ? (b === 0 ? -9.2 : 9.2) : 0;
          projectiles.spawnPlayer(
            drone.position.x,
            drone.position.y,
            drone.position.z - 0.65,
            vx,
            0,
            -(92 + wingLevel * 4),
            damage,
            [0.35, 1.9, 2.7],
            0.72,
            {
              life: 1.25,
              chain: spec.chain,
              chainRange: spec.chainRange,
              perks: spec.chain > 0 ? { chainFalloff: spec.chainFalloff, mark: 1.4 } : {},
              sourceMode,
            },
          );
        }
      }
    }
    if (this.timer < -0.3) this.timer = 0;
  }
}
