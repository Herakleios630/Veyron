import * as THREE from 'three';
import type { Rgb } from '../game/constants';

interface Particle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  size: number;
  r: number;
  g: number;
  b: number;
  drag: number;
  gravity: number;
}

export interface ParticleOptions {
  x: number;
  y: number;
  z: number;
  vx?: number;
  vy?: number;
  vz?: number;
  life?: number;
  size?: number;
  color: Rgb;
  brightness?: number;
  drag?: number;
  gravity?: number;
}

const PARTICLE_VERTEX = /* glsl */ `
  attribute vec3 iPos;
  attribute vec3 iColor;
  attribute float iSize;
  attribute float iFade;

  varying vec2 vUv;
  varying vec3 vColor;
  varying float vFade;

  void main() {
    vUv = uv;
    vColor = iColor;
    vFade = iFade;

    vec4 mv = viewMatrix * vec4(iPos, 1.0);
    mv.xy += position.xy * iSize;
    gl_Position = projectionMatrix * mv;
  }
`;

const PARTICLE_FRAGMENT = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vColor;
  varying float vFade;

  void main() {
    vec2 d = vUv - 0.5;
    float r = length(d) * 2.0;
    float halo = pow(smoothstep(1.0, 0.0, r), 2.1);
    float core = smoothstep(0.42, 0.0, r);
    vec3 col = vColor * (halo * 0.78 + core) * vFade;
    gl_FragColor = vec4(col, 1.0);
  }
`;

/**
 * GPU-instanzierte additive Partikel: billboardete Quads, deren Positionen,
 * Farben, Größen und Lebensdauern pro Frame in InstancedBufferAttributes
 * geschrieben werden. Wird in die planare Reflexion mit hineingerendert.
 */
export class ParticleSystem {
  readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  readonly capacity: number;

  private readonly geometry: THREE.InstancedBufferGeometry;
  private readonly particles: Particle[] = [];
  private readonly posData: Float32Array;
  private readonly colorData: Float32Array;
  private readonly sizeData: Float32Array;
  private readonly fadeData: Float32Array;
  private readonly posAttr: THREE.InstancedBufferAttribute;
  private readonly colorAttr: THREE.InstancedBufferAttribute;
  private readonly sizeAttr: THREE.InstancedBufferAttribute;
  private readonly fadeAttr: THREE.InstancedBufferAttribute;

  constructor(capacity = 2400) {
    this.capacity = capacity;
    const quad = new THREE.PlaneGeometry(1, 1);
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.index = quad.index;
    geometry.setAttribute('position', quad.getAttribute('position'));
    geometry.setAttribute('uv', quad.getAttribute('uv'));

    this.posData = new Float32Array(capacity * 3);
    this.colorData = new Float32Array(capacity * 3);
    this.sizeData = new Float32Array(capacity);
    this.fadeData = new Float32Array(capacity);

    this.posAttr = new THREE.InstancedBufferAttribute(this.posData, 3).setUsage(THREE.DynamicDrawUsage);
    this.colorAttr = new THREE.InstancedBufferAttribute(this.colorData, 3).setUsage(THREE.DynamicDrawUsage);
    this.sizeAttr = new THREE.InstancedBufferAttribute(this.sizeData, 1).setUsage(THREE.DynamicDrawUsage);
    this.fadeAttr = new THREE.InstancedBufferAttribute(this.fadeData, 1).setUsage(THREE.DynamicDrawUsage);

    geometry.setAttribute('iPos', this.posAttr);
    geometry.setAttribute('iColor', this.colorAttr);
    geometry.setAttribute('iSize', this.sizeAttr);
    geometry.setAttribute('iFade', this.fadeAttr);
    geometry.instanceCount = 0;

    this.geometry = geometry;
    const material = new THREE.ShaderMaterial({
      name: 'InstancedParticles',
      vertexShader: PARTICLE_VERTEX,
      fragmentShader: PARTICLE_FRAGMENT,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.mesh = new THREE.Mesh(geometry, material);
    this.mesh.name = 'ParticleField';
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 26;
  }

  emit(options: ParticleOptions): void {
    if (this.particles.length >= this.capacity) return;
    const brightness = options.brightness ?? 1;
    const life = options.life ?? 0.6;
    this.particles.push({
      x: options.x,
      y: options.y,
      z: options.z,
      vx: options.vx ?? 0,
      vy: options.vy ?? 0,
      vz: options.vz ?? 0,
      life,
      maxLife: life,
      size: options.size ?? 0.45,
      r: options.color[0] * brightness,
      g: options.color[1] * brightness,
      b: options.color[2] * brightness,
      drag: options.drag ?? 1.8,
      gravity: options.gravity ?? 0,
    });
  }

  update(dt: number): void {
    let write = 0;
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) continue;

      const dragFactor = Math.exp(-p.drag * dt);
      p.vx *= dragFactor;
      p.vy *= dragFactor;
      p.vz *= dragFactor;
      p.vy -= p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      if (p.y < 0.08) {
        p.y = 0.08;
        p.vy = Math.abs(p.vy) * 0.25;
      }

      this.particles[write] = p;
      const t = p.life / p.maxLife;
      const fade = Math.pow(t, 0.7) * Math.min(1, (1 - t) * 14 + 0.25);
      this.posData[write * 3] = p.x;
      this.posData[write * 3 + 1] = p.y;
      this.posData[write * 3 + 2] = p.z;
      this.colorData[write * 3] = p.r;
      this.colorData[write * 3 + 1] = p.g;
      this.colorData[write * 3 + 2] = p.b;
      this.sizeData[write] = p.size * (0.45 + 0.55 * t);
      this.fadeData[write] = fade;
      write++;
    }
    this.particles.length = write;

    this.geometry.instanceCount = write;
    if (write > 0) {
      this.posAttr.needsUpdate = true;
      this.colorAttr.needsUpdate = true;
      this.sizeAttr.needsUpdate = true;
      this.fadeAttr.needsUpdate = true;
    }
  }

  clear(): void {
    this.particles.length = 0;
    this.geometry.instanceCount = 0;
  }
}
