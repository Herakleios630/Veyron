import * as THREE from 'three';
import { hdrColor } from '../../graphics/materials';
import { DRONE_LEVELS, MAX_WING_LEVEL, OVERDRIVE_DAMAGE_STEP, OVERDRIVE_RATE_FACTOR } from '../weapons';
import type { PlayerMode } from '../constants';
import type { ShipSkin } from '../cosmetics';
import type { ProjectileSystem } from '../ProjectileSystem';
import type { Effects } from '../Effects';

const DRONE_COLOR = [0.35, 1.9, 2.7] as const;

/** Begleitdrohnen: auffaellige Silhouette, Halo, Orbit-Ring, Trails, Zwillinglaeufe/Kettenblitz. */
export class PlayerDrones {
  readonly root = new THREE.Group();
  private readonly drones: THREE.Group[] = [];
  private readonly halos: THREE.Mesh[] = [];
  private readonly coreMaterial: THREE.MeshBasicMaterial;
  private readonly ringMaterial: THREE.MeshBasicMaterial;
  private readonly haloMaterial: THREE.MeshBasicMaterial;
  private readonly orbitRing: THREE.Mesh;
  private readonly orbitMaterial: THREE.MeshBasicMaterial;
  private readonly trailAcc = [0, 0, 0];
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
      opacity: 0.85,
      depthWrite: false,
      fog: false,
    });
    this.haloMaterial = new THREE.MeshBasicMaterial({
      color: hdrColor([0.3, 1.35, 2.0]),
      blending: THREE.AdditiveBlending,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
      fog: false,
    });
    this.orbitMaterial = new THREE.MeshBasicMaterial({
      color: hdrColor([0.4, 1.5, 2.2]),
      blending: THREE.AdditiveBlending,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
      fog: false,
    });

    const coreGeometry = new THREE.OctahedronGeometry(0.44, 0);
    coreGeometry.scale(1.05, 1.55, 0.95);
    const wingGeometry = new THREE.BoxGeometry(0.62, 0.1, 0.28);
    const podGeometry = new THREE.CylinderGeometry(0.11, 0.14, 0.46, 8);
    podGeometry.rotateX(Math.PI / 2);
    const ringGeometry = new THREE.TorusGeometry(0.76, 0.05, 8, 24);
    ringGeometry.rotateX(Math.PI / 2);
    const lensGeometry = new THREE.SphereGeometry(0.16, 10, 8);
    const haloGeometry = new THREE.SphereGeometry(0.72, 12, 8);
    for (let i = 0; i < MAX_WING_LEVEL; i++) {
      const group = new THREE.Group();
      const core = new THREE.Mesh(coreGeometry, this.coreMaterial);
      const ring = new THREE.Mesh(ringGeometry, this.ringMaterial);
      ring.rotation.x = 0.5;
      const lens = new THREE.Mesh(lensGeometry, this.ringMaterial);
      lens.position.set(0, 0.16, -0.4);
      lens.scale.set(0.8, 0.8, 1.5);
      const halo = new THREE.Mesh(haloGeometry, this.haloMaterial);
      halo.position.set(0, 0.05, 0);
      const wingL = new THREE.Mesh(wingGeometry, this.coreMaterial);
      wingL.position.set(-0.46, 0.02, 0.04);
      wingL.rotation.z = 0.22;
      const wingR = new THREE.Mesh(wingGeometry, this.coreMaterial);
      wingR.position.set(0.46, 0.02, 0.04);
      wingR.rotation.z = -0.22;
      const podL = new THREE.Mesh(podGeometry, this.coreMaterial);
      podL.position.set(-0.32, -0.1, -0.24);
      const podR = new THREE.Mesh(podGeometry, this.coreMaterial);
      podR.position.set(0.32, -0.1, -0.24);
      group.add(core, ring, lens, halo, wingL, wingR, podL, podR);
      group.visible = false;
      this.root.add(group);
      this.drones.push(group);
      this.halos.push(halo);
    }

    const orbitGeo = new THREE.TorusGeometry(2.05, 0.028, 6, 56);
    orbitGeo.rotateX(Math.PI / 2);
    this.orbitRing = new THREE.Mesh(orbitGeo, this.orbitMaterial);
    this.orbitRing.name = 'DroneOrbitRing';
    this.orbitRing.visible = false;
    this.root.add(this.orbitRing);
  }

  applySkin(skin: ShipSkin): void {
    this.coreMaterial.color.setRGB(skin.glowSolid[0], skin.glowSolid[1], skin.glowSolid[2]);
    this.ringMaterial.color.setRGB(skin.glow[0] * 1.1, skin.glow[1] * 1.1, skin.glow[2] * 1.1);
    this.haloMaterial.color.setRGB(skin.glow[0] * 0.55, skin.glow[1] * 0.55, skin.glow[2] * 0.55);
    this.orbitMaterial.color.setRGB(skin.glow[0] * 0.5, skin.glow[1] * 0.5, skin.glow[2] * 0.5);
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
    this.orbitRing.visible = active > 0;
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
    effects: Effects,
  ): void {
    const active = alive ? Math.min(wingLevel, this.drones.length) : 0;
    this.sync(wingLevel, alive);
    if (active <= 0) return;

    const highDetail = effects.density >= 0.99;
    this.orbitRing.position.set(px, py + 0.1, pz + 0.3);
    this.orbitRing.rotation.y = time * 0.55;

    for (let i = 0; i < this.drones.length; i++) {
      this.halos[i].visible = i < active && highDetail;
    }

    for (let i = 0; i < active; i++) {
      const drone = this.drones[i];
      const angle = time * 1.65 + (i * Math.PI * 2) / active;
      const orbitX = Math.cos(angle) * 2.05;
      const orbitZ = Math.sin(angle) * 1.15;
      drone.position.set(
        px + orbitX,
        py + 0.58 + Math.sin(time * 3 + i * 1.7) * 0.18,
        pz + 0.5 + orbitZ,
      );
      drone.rotation.set(Math.sin(angle) * 0.28, -time * 2.0 - i * 0.7, Math.cos(angle) * 0.24);

      this.trailAcc[i] += dt;
      const trailStep = highDetail ? 0.035 : 0.07;
      while (this.trailAcc[i] >= trailStep) {
        this.trailAcc[i] -= trailStep;
        effects.engineTrail(drone.position.x, drone.position.y, drone.position.z + 0.45, [0.35, 1.9, 2.7], 0.9, 0.25);
      }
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
        effects.hitSpark(drone.position.x, drone.position.y, drone.position.z - 0.78, [0.7, 2.4, 3.2], 0.55);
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
            [0.45, 2.15, 3.0],
            0.92,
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
