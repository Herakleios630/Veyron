import * as THREE from 'three';
import { HDR, type Rgb } from './constants';
import { ParticleSystem } from '../graphics/ParticleSystem';
import { ShockwaveSystem } from '../graphics/ShockwaveSystem';

const ORANGE: Rgb = [3.4, 1.1, 0.28];
const WHITE_HOT: Rgb = [2.8, 2.9, 2.7];

export interface ExplosionOptions {
  scale?: number;
  palette?: Rgb[];
  ringColor?: Rgb;
  kick?: number;
  flashIntensity?: number;
}

/**
 * Zentrale FX-Fassade: Explosionen, Trefferfunken, Triebwerksspuren,
 * Schockwellen, dynamisches Explosionslicht und Kamera-Shake.
 */
export class Effects {
  readonly particles: ParticleSystem;
  readonly shockwaves: ShockwaveSystem;
  shake = 0;
  /** Partikel-Dichte (1 = voll, niedrigere Werte für Low-End-Geräte). */
  density = 1;

  private readonly flashLight: THREE.PointLight;

  constructor(scene: THREE.Scene) {
    this.particles = new ParticleSystem(2200);
    this.shockwaves = new ShockwaveSystem();
    scene.add(this.particles.mesh);
    scene.add(this.shockwaves.mesh);

    this.flashLight = new THREE.PointLight(0xffb070, 0, 55, 2);
    this.flashLight.name = 'ExplosionFlash';
    scene.add(this.flashLight);
  }

  update(dt: number): void {
    this.particles.update(dt);
    this.shockwaves.update(dt);
    this.flashLight.intensity = THREE.MathUtils.damp(this.flashLight.intensity, 0, 8.5, dt);
    if (this.flashLight.intensity < 0.4) this.flashLight.intensity = 0;
    this.shake = Math.max(0, this.shake - dt * (2.2 + this.shake * 1.8));
  }

  clear(): void {
    this.particles.clear();
    this.shockwaves.clear();
    this.flashLight.intensity = 0;
    this.shake = 0;
  }

  kick(amount: number): void {
    this.shake = Math.min(1.8, this.shake + amount);
  }

  flashAt(x: number, y: number, z: number, color: Rgb, intensity: number): void {
    this.flashLight.position.set(x, y, z);
    this.flashLight.color.setRGB(color[0] * 0.55, color[1] * 0.55, color[2] * 0.55);
    this.flashLight.intensity = Math.max(this.flashLight.intensity, intensity);
  }

  hitSpark(x: number, y: number, z: number, color: Rgb, scale = 1): void {
    const count = Math.max(2, Math.round(5 * scale * this.density));
    const cr = color[0] * 1.2;
    const cg = color[1] * 1.2;
    const cb = color[2] * 1.2;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const speed = (4 + Math.random() * 9) * scale;
      this.particles.emitRaw(
        x + (Math.random() - 0.5) * 0.3,
        y + (Math.random() - 0.5) * 0.3,
        z + 0.5,
        Math.cos(a) * speed,
        (Math.random() - 0.2) * speed * 0.6,
        Math.sin(a) * speed + 3,
        0.18 + Math.random() * 0.22,
        (0.18 + Math.random() * 0.25) * scale,
        cr,
        cg,
        cb,
        2.2,
        0,
      );
    }
  }

  explosion(x: number, y: number, z: number, options: ExplosionOptions = {}): void {
    const scale = options.scale ?? 1;
    const palette = options.palette ?? [ORANGE, HDR.amber, HDR.magenta, WHITE_HOT];
    const ringColor = options.ringColor ?? HDR.amber;
    const count = Math.min(78, Math.max(5, Math.round(24 * scale * this.density)));
    const paletteLength = palette.length;

    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const speed = (3 + Math.random() * 13) * scale;
      const color = palette[Math.floor(Math.random() * paletteLength)];
      const brightness = 0.8 + Math.random() * 0.7;
      this.particles.emitRaw(
        x + (Math.random() - 0.5) * 0.8 * scale,
        y + (Math.random() - 0.5) * 0.5 * scale,
        z + (Math.random() - 0.5) * 0.8 * scale,
        Math.cos(a) * speed,
        (Math.random() - 0.15) * speed * 0.7 + 1.5,
        Math.sin(a) * speed * 0.8 + 2.0,
        0.35 + Math.random() * 0.65,
        (0.28 + Math.random() * 0.72) * scale,
        color[0] * brightness,
        color[1] * brightness,
        color[2] * brightness,
        1.6 + Math.random() * 0.9,
        5.5,
      );
    }

    // Heller Kern
    const coreCount = Math.max(2, Math.round(4 * this.density));
    for (let i = 0; i < coreCount; i++) {
      this.particles.emitRaw(
        x + (Math.random() - 0.5) * 0.4,
        y,
        z,
        (Math.random() - 0.5) * 3,
        Math.random() * 2,
        2,
        0.2 + Math.random() * 0.15,
        (1.5 + Math.random() * 0.9) * scale,
        WHITE_HOT[0] * 1.6,
        WHITE_HOT[1] * 1.6,
        WHITE_HOT[2] * 1.6,
        2,
        0,
      );
    }

    this.shockwaves.spawn(x, Math.max(0.12, y - 0.2), z, 0.55 * scale, 8.5 * scale, 0.4 + 0.12 * scale, ringColor, 1.3);
    this.flashAt(x, y + 1.5, z, ringColor, options.flashIntensity ?? 85 * scale);
    this.kick(options.kick ?? 0.28 * scale);
  }

  playerExplosion(x: number, y: number, z: number): void {
    this.explosion(x, y, z, {
      scale: 2.1,
      palette: [HDR.cyan, HDR.ice, HDR.amber, ORANGE, WHITE_HOT],
      ringColor: HDR.cyan,
      kick: 1.3,
      flashIntensity: 190,
    });
    this.shockwaves.spawn(x, 0.15, z, 1.5, 17, 0.75, HDR.cyan, 1.5);
  }

  bossExplosion(x: number, y: number, z: number, scale = 1.4): void {
    this.explosion(x, y, z, {
      scale,
      palette: [HDR.magenta, HDR.rose, ORANGE, HDR.amber, WHITE_HOT],
      ringColor: HDR.magenta,
      kick: 0.55 * scale,
      flashIntensity: 120 * scale,
    });
  }

  pickupBurst(x: number, y: number, z: number, color: Rgb): void {
    const count = Math.max(6, Math.round(18 * this.density));
    const cr = color[0] * 1.25;
    const cg = color[1] * 1.25;
    const cb = color[2] * 1.25;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const speed = 4 + Math.random() * 4;
      this.particles.emitRaw(
        x,
        y,
        z,
        Math.cos(a) * speed,
        (Math.random() - 0.2) * 4,
        Math.sin(a) * speed,
        0.35 + Math.random() * 0.35,
        0.32 + Math.random() * 0.3,
        cr,
        cg,
        cb,
        2.4,
        0,
      );
    }
    this.shockwaves.spawn(x, y - 0.1, z, 0.35, 5.5, 0.36, color, 1.2);
  }

  engineTrail(x: number, y: number, z: number, color: Rgb, strength = 1, size = 0.34): void {
    if (this.density < 0.99 && Math.random() > 0.42 + this.density * 0.58) return;
    this.particles.emitRaw(
      x + (Math.random() - 0.5) * 0.14,
      y + (Math.random() - 0.5) * 0.1,
      z + Math.random() * 0.2,
      (Math.random() - 0.5) * 1.3,
      (Math.random() - 0.5) * 0.7,
      9 + Math.random() * 5,
      0.22 + Math.random() * 0.16,
      size * (0.75 + Math.random() * 0.5),
      color[0] * strength,
      color[1] * strength,
      color[2] * strength,
      1.2,
      0,
    );
  }
}
