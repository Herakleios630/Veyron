import * as THREE from 'three';
import type { Rgb } from '../game/constants';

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
 * GPU-instanzierte additive Partikel als Structure-of-Arrays:
 * keine JS-Objekte pro Partikel, keine GC-Allokationen im Hot-Path,
 * inkrementelle Buffer-Uploads nur für den aktiven Bereich.
 */
export class ParticleSystem {
  readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  readonly capacity: number;

  private readonly geometry: THREE.InstancedBufferGeometry;
  private count = 0;

  private readonly px: Float32Array;
  private readonly py: Float32Array;
  private readonly pz: Float32Array;
  private readonly vx: Float32Array;
  private readonly vy: Float32Array;
  private readonly vz: Float32Array;
  private readonly life: Float32Array;
  private readonly maxLife: Float32Array;
  private readonly size: Float32Array;
  private readonly cr: Float32Array;
  private readonly cg: Float32Array;
  private readonly cb: Float32Array;
  private readonly drag: Float32Array;
  private readonly gravity: Float32Array;

  private readonly posData: Float32Array;
  private readonly colorData: Float32Array;
  private readonly sizeData: Float32Array;
  private readonly fadeData: Float32Array;
  private readonly posAttr: THREE.InstancedBufferAttribute;
  private readonly colorAttr: THREE.InstancedBufferAttribute;
  private readonly sizeAttr: THREE.InstancedBufferAttribute;
  private readonly fadeAttr: THREE.InstancedBufferAttribute;

  constructor(capacity = 2200) {
    this.capacity = capacity;
    const quad = new THREE.PlaneGeometry(1, 1);
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.index = quad.index;
    geometry.setAttribute('position', quad.getAttribute('position'));
    geometry.setAttribute('uv', quad.getAttribute('uv'));

    this.px = new Float32Array(capacity);
    this.py = new Float32Array(capacity);
    this.pz = new Float32Array(capacity);
    this.vx = new Float32Array(capacity);
    this.vy = new Float32Array(capacity);
    this.vz = new Float32Array(capacity);
    this.life = new Float32Array(capacity);
    this.maxLife = new Float32Array(capacity);
    this.size = new Float32Array(capacity);
    this.cr = new Float32Array(capacity);
    this.cg = new Float32Array(capacity);
    this.cb = new Float32Array(capacity);
    this.drag = new Float32Array(capacity);
    this.gravity = new Float32Array(capacity);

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

  /** Direkte Variante ohne Options-Objekt (für heiße Pfade). */
  emitRaw(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    life: number,
    size: number,
    r: number,
    g: number,
    b: number,
    drag: number,
    gravity: number,
  ): void {
    if (this.count >= this.capacity) return;
    const i = this.count++;
    this.px[i] = x;
    this.py[i] = y;
    this.pz[i] = z;
    this.vx[i] = vx;
    this.vy[i] = vy;
    this.vz[i] = vz;
    this.life[i] = life;
    this.maxLife[i] = life;
    this.size[i] = size;
    this.cr[i] = r;
    this.cg[i] = g;
    this.cb[i] = b;
    this.drag[i] = drag;
    this.gravity[i] = gravity;
  }

  emit(options: ParticleOptions): void {
    if (this.count >= this.capacity) return;
    const i = this.count++;
    const brightness = options.brightness ?? 1;
    const life = options.life ?? 0.6;
    this.px[i] = options.x;
    this.py[i] = options.y;
    this.pz[i] = options.z;
    this.vx[i] = options.vx ?? 0;
    this.vy[i] = options.vy ?? 0;
    this.vz[i] = options.vz ?? 0;
    this.life[i] = life;
    this.maxLife[i] = life;
    this.size[i] = options.size ?? 0.45;
    this.cr[i] = options.color[0] * brightness;
    this.cg[i] = options.color[1] * brightness;
    this.cb[i] = options.color[2] * brightness;
    this.drag[i] = options.drag ?? 1.8;
    this.gravity[i] = options.gravity ?? 0;
  }

  update(dt: number): void {
    const count = this.count;
    let write = 0;
    for (let i = 0; i < count; i++) {
      let l = this.life[i] - dt;
      if (l <= 0) continue;
      const drag = this.drag[i];
      const dragFactor = Math.exp(-drag * dt);
      let vx = this.vx[i] * dragFactor;
      let vy = this.vy[i] * dragFactor;
      let vz = this.vz[i] * dragFactor;
      vy -= this.gravity[i] * dt;
      let x = this.px[i] + vx * dt;
      let y = this.py[i] + vy * dt;
      let z = this.pz[i] + vz * dt;
      if (y < 0.08) {
        y = 0.08;
        vy = Math.abs(vy) * 0.25;
      }
      if (write !== i) {
        this.px[write] = x;
        this.py[write] = y;
        this.pz[write] = z;
        this.vx[write] = vx;
        this.vy[write] = vy;
        this.vz[write] = vz;
        this.life[write] = l;
        this.maxLife[write] = this.maxLife[i];
        this.size[write] = this.size[i];
        this.cr[write] = this.cr[i];
        this.cg[write] = this.cg[i];
        this.cb[write] = this.cb[i];
        this.drag[write] = drag;
        this.gravity[write] = this.gravity[i];
      } else {
        this.px[i] = x;
        this.py[i] = y;
        this.pz[i] = z;
        this.vx[i] = vx;
        this.vy[i] = vy;
        this.vz[i] = vz;
        this.life[i] = l;
      }
      const t = l / this.maxLife[write];
      const fade = Math.pow(t, 0.7) * Math.min(1, (1 - t) * 14 + 0.25);
      const w3 = write * 3;
      this.posData[w3] = x;
      this.posData[w3 + 1] = y;
      this.posData[w3 + 2] = z;
      this.colorData[w3] = this.cr[write];
      this.colorData[w3 + 1] = this.cg[write];
      this.colorData[w3 + 2] = this.cb[write];
      this.sizeData[write] = this.size[write] * (0.45 + 0.55 * t);
      this.fadeData[write] = fade;
      write++;
    }
    this.count = write;
    this.geometry.instanceCount = write;
    if (write > 0) {
      const upload = (attr: THREE.InstancedBufferAttribute, items: number): void => {
        attr.clearUpdateRanges();
        attr.addUpdateRange(0, items);
        attr.needsUpdate = true;
      };
      upload(this.posAttr, write * 3);
      upload(this.colorAttr, write * 3);
      upload(this.sizeAttr, write);
      upload(this.fadeAttr, write);
    }
  }

  clear(): void {
    this.count = 0;
    this.geometry.instanceCount = 0;
  }
}
