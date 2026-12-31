import * as THREE from 'three';
import { LAYERS, type Rgb } from '../game/constants';

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const MOTE_VERTEX = /* glsl */ `
  uniform float uTime;
  uniform float uScroll;
  uniform float uNear;
  uniform float uDepth;

  attribute vec3 aBase;
  attribute vec4 aParams;
  attribute vec3 aColor;

  varying vec3 vColor;
  varying vec2 vUv;
  varying float vFade;

  void main() {
    float speed = 0.55 + aParams.z * 0.7;
    float r = mod(aBase.z - uScroll * speed, uDepth);
    float z = uNear - r;

    vec3 p = vec3(
      aBase.x + sin(uTime * (0.22 + aParams.z * 0.28) + aParams.y) * 1.5,
      aBase.y + sin(uTime * 0.55 + aParams.y * 2.0) * 0.45,
      z
    );

    float edgeFade = smoothstep(0.0, 6.0, r) * (1.0 - smoothstep(uDepth - 10.0, uDepth, r));
    float twinkle = 0.55 + 0.45 * sin(uTime * (0.9 + aParams.z * 1.7) + aParams.y * 3.0);
    vFade = edgeFade * twinkle;
    vColor = aColor;
    vUv = uv;

    vec4 mv = viewMatrix * vec4(p, 1.0);
    mv.xy += position.xy * aParams.x;
    gl_Position = projectionMatrix * mv;
  }
`;

const MOTE_FRAGMENT = /* glsl */ `
  varying vec3 vColor;
  varying vec2 vUv;
  varying float vFade;

  void main() {
    vec2 d = vUv - 0.5;
    float r = length(d) * 2.0;
    float halo = pow(smoothstep(1.0, 0.0, r), 2.4);
    float core = smoothstep(0.32, 0.0, r);
    vec3 col = vColor * (halo * 0.75 + core) * vFade;
    gl_FragColor = vec4(col, 1.0);
  }
`;

const PALETTE: Rgb[] = [
  [0.32, 1.85, 2.55],
  [2.3, 0.38, 1.3],
  [2.6, 1.2, 0.35],
  [0.7, 1.55, 2.2],
  [1.6, 0.5, 2.6],
];

/**
 * GPU-instanzierte Schwebeteilchen (Ionen-Sporen): 420 Billboards, deren
 * Bahnen vollständig im Vertex-Shader aus Seed-Attributen + Scroll-Offset
 * berechnet werden. Kein CPU-Update pro Frame.
 */
export class MoteField {
  readonly mesh: THREE.Mesh;
  readonly material: THREE.ShaderMaterial;
  readonly geometry: THREE.InstancedBufferGeometry;

  constructor(count = 420, seed = 90210) {
    const quad = new THREE.PlaneGeometry(1, 1);
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.index = quad.index;
    geometry.setAttribute('position', quad.getAttribute('position'));
    geometry.setAttribute('uv', quad.getAttribute('uv'));

    const rng = mulberry32(seed);
    const depth = 78;
    const base = new Float32Array(count * 3);
    const params = new Float32Array(count * 4);
    const colors = new Float32Array(count * 3);

    for (let i = 0; i < count; i++) {
      base[i * 3] = (rng() * 2 - 1) * 31;
      base[i * 3 + 1] = 1.0 + Math.pow(rng(), 1.5) * 22.5;
      base[i * 3 + 2] = rng() * depth;

      const size = 0.07 + Math.pow(rng(), 2.2) * 0.36;
      params[i * 4] = size;
      params[i * 4 + 1] = rng() * Math.PI * 2;
      params[i * 4 + 2] = rng();
      params[i * 4 + 3] = rng();

      const paletteIndex = Math.floor(rng() * PALETTE.length);
      const color = PALETTE[paletteIndex];
      const brightness = 0.55 + rng() * 0.85;
      colors[i * 3] = color[0] * brightness;
      colors[i * 3 + 1] = color[1] * brightness;
      colors[i * 3 + 2] = color[2] * brightness;
    }

    geometry.setAttribute('aBase', new THREE.InstancedBufferAttribute(base, 3));
    geometry.setAttribute('aParams', new THREE.InstancedBufferAttribute(params, 4));
    geometry.setAttribute('aColor', new THREE.InstancedBufferAttribute(colors, 3));
    geometry.instanceCount = count;

    this.geometry = geometry;
    this.material = new THREE.ShaderMaterial({
      name: 'InstancedIonMotes',
      uniforms: {
        uTime: { value: 0 },
        uScroll: { value: 0 },
        uNear: { value: 18 },
        uDepth: { value: depth },
      },
      vertexShader: MOTE_VERTEX,
      fragmentShader: MOTE_FRAGMENT,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });

    this.mesh = new THREE.Mesh(geometry, this.material);
    this.mesh.name = 'IonMoteField';
    this.mesh.frustumCulled = false;
    this.mesh.layers.set(LAYERS.fx);
    this.mesh.renderOrder = 24;
  }

  update(time: number, scroll: number): void {
    this.material.uniforms.uTime.value = time;
    this.material.uniforms.uScroll.value = scroll;
  }
}
