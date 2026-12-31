import * as THREE from 'three';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

const LUT_N = 16;
const LUT_W = LUT_N * LUT_N;
const LUT_H = LUT_N;

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

/**
 * Farbstufen der LUT (Display-Space): Lift/Gamma/Gain, Kontrast, Sättigung,
 * Split-Toning (kalte Schatten, warme Lichter) – angelehnt an ein Teal/Orange-
 * Grading mit leicht angehobenen Schatten.
 */
function gradeRgb(r: number, g: number, b: number): [number, number, number] {
  const lift = [0.008, 0.018, 0.036];
  const gain = [1.04, 1.005, 0.96];
  const gamma = [0.98, 1.0, 1.035];
  let c = [r, g, b];
  for (let i = 0; i < 3; i++) {
    c[i] = Math.pow(clamp01(c[i]), 1 / gamma[i]) * gain[i] + lift[i] * (1 - c[i]);
  }
  for (let i = 0; i < 3; i++) {
    c[i] = (c[i] - 0.46) * 1.13 + 0.46;
  }
  c = c.map(clamp01);

  const luma = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  const sat = 1.16;
  c = c.map((v) => luma + (v - luma) * sat);
  c = c.map(clamp01);

  const l2 = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  const shadows = (1 - l2) * (1 - l2);
  const highlights = l2 * l2;
  c[0] += -0.018 * shadows + 0.034 * highlights;
  c[1] += 0.022 * shadows + 0.012 * highlights;
  c[2] += 0.05 * shadows - 0.028 * highlights;
  return [clamp01(c[0]), clamp01(c[1]), clamp01(c[2])];
}

function createGradeLut(): THREE.DataTexture {
  const data = new Uint8Array(LUT_W * LUT_H * 4);
  for (let b = 0; b < LUT_N; b++) {
    for (let g = 0; g < LUT_N; g++) {
      for (let r = 0; r < LUT_N; r++) {
        const graded = gradeRgb(r / (LUT_N - 1), g / (LUT_N - 1), b / (LUT_N - 1));
        const x = b * LUT_N + r;
        const y = g;
        const i = (y * LUT_W + x) * 4;
        data[i] = Math.round(graded[0] * 255);
        data[i + 1] = Math.round(graded[1] * 255);
        data[i + 2] = Math.round(graded[2] * 255);
        data[i + 3] = 255;
      }
    }
  }
  const texture = new THREE.DataTexture(data, LUT_W, LUT_H, THREE.RGBAFormat, THREE.UnsignedByteType);
  texture.name = 'ColorGradeLut16';
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.generateMipmaps = false;
  texture.needsUpdate = true;
  return texture;
}

const VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const FRAGMENT = /* glsl */ `
  uniform sampler2D tDiffuse;
  uniform sampler2D uLut;
  uniform vec2 uResolution;
  uniform float uTime;
  uniform float uVignette;
  uniform float uGrain;
  uniform float uCA;
  uniform float uDamage;

  varying vec2 vUv;

  const float LUT_N = ${LUT_N.toFixed(1)};
  const float LUT_W = ${LUT_W.toFixed(1)};
  const float LUT_H = ${LUT_H.toFixed(1)};

  vec3 applyLut(vec3 c) {
    c = clamp(c, 0.0, 1.0);
    float bScaled = c.b * (LUT_N - 1.0);
    float b0 = floor(bScaled);
    float b1 = min(b0 + 1.0, LUT_N - 1.0);
    float bf = bScaled - b0;
    float rScaled = c.r * (LUT_N - 1.0);
    float gScaled = c.g * (LUT_N - 1.0);
    float v = (gScaled + 0.5) / LUT_H;
    vec2 uv0 = vec2((b0 * LUT_N + rScaled + 0.5) / LUT_W, v);
    vec2 uv1 = vec2((b1 * LUT_N + rScaled + 0.5) / LUT_W, v);
    vec3 s0 = texture2D(uLut, uv0).rgb;
    vec3 s1 = texture2D(uLut, uv1).rgb;
    return mix(s0, s1, bf);
  }

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  void main() {
    vec2 centered = vUv - 0.5;
    float r2 = dot(centered, centered);

    // Chromatische Aberration zum Rand hin (verstärkt bei Schaden)
    vec2 ca = centered * r2 * uCA * (1.0 + uDamage * 2.5);
    vec3 src = vec3(
      texture2D(tDiffuse, vUv + ca).r,
      texture2D(tDiffuse, vUv).g,
      texture2D(tDiffuse, vUv - ca).b
    );

    vec3 col = applyLut(src);

    // Schadens-Rotstich an den Rändern
    float hurtEdge = smoothstep(0.1, 0.58, r2);
    col = mix(col, vec3(1.0, 0.22, 0.38), uDamage * hurtEdge * 0.5);

    // Vignette
    float vig = smoothstep(0.86, 0.24, length(centered * vec2(1.03, 0.96)));
    col *= mix(1.0, vig, uVignette);

    // Filmkorn, luminanzabhängig
    float grain = hash(vUv * uResolution + fract(uTime) * vec2(43.7, 17.3)) - 0.5;
    float lum = dot(col, vec3(0.299, 0.587, 0.114));
    col += grain * uGrain * (0.35 + 0.65 * (1.0 - lum));

    gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
  }
`;

/**
 * Finaler Color-Grading-Pass (läuft nach OutputPass im Display-Space):
 * 3D-LUT (als 2D-Strip), chromatische Aberration, Vignette, Filmkorn und
 * ein dynamischer Schadens-Tint.
 */
export class ColorGradePass extends ShaderPass {
  constructor() {
    const lut = createGradeLut();
    const material = new THREE.ShaderMaterial({
      name: 'ColorGradePass',
      uniforms: {
        tDiffuse: { value: null },
        uLut: { value: lut },
        uResolution: { value: new THREE.Vector2(1, 1) },
        uTime: { value: 0 },
        uVignette: { value: 0.42 },
        uGrain: { value: 0.05 },
        uCA: { value: 0.0055 },
        uDamage: { value: 0 },
      },
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      depthTest: false,
      depthWrite: false,
    });
    super(material);
  }

  override setSize(width: number, height: number): void {
    (this.uniforms.uResolution.value as THREE.Vector2).set(width, height);
  }
}
