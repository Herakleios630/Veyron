import * as THREE from 'three';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

const VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const FRAGMENT = /* glsl */ `
  uniform sampler2D tDiffuse;
  uniform vec2 uLightUV[2];
  uniform vec3 uLightColor[2];
  uniform float uStrength[2];
  uniform float uAmbient[2];
  uniform float uTime;

  varying vec2 vUv;

  const int STEPS = 18;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(41.7, 289.3))) * 43758.5453);
  }

  void main() {
    vec3 base = texture2D(tDiffuse, vUv).rgb;
    vec3 rays = vec3(0.0);

    for (int l = 0; l < 2; l++) {
      float strength = uStrength[l];
      if (strength > 0.001) {
        vec2 lightUV = uLightUV[l];
        vec2 delta = lightUV - vUv;
        float len = length(delta);
        vec3 acc = vec3(0.0);
        float weights = 0.0;

        for (int i = 0; i < STEPS; i++) {
          float t = (float(i) + 0.5) / float(STEPS);
          vec2 suv = vUv + delta * t;
          vec2 cuv = clamp(suv, vec2(0.002), vec2(0.998));
          vec3 sampleCol = min(texture2D(tDiffuse, cuv).rgb, vec3(5.0));
          float lum = dot(sampleCol, vec3(0.2126, 0.7152, 0.0722));
          float bright = max(lum - 1.05, 0.0);

          // Weiches Streifenmuster, das die Lichtkeulen strukturiert
          float streak = 0.55 + 0.45 * sin(suv.x * 41.0 + sin(suv.y * 27.0 + uTime * 0.3) * 2.2 + float(l) * 1.7);
          float weight = exp(-t * 1.8) + 0.06;
          acc += (sampleCol * bright * 0.045 + uLightColor[l] * uAmbient[l] * streak) * weight;
          weights += weight;
        }

        acc /= max(weights, 0.0001);
        float falloff = smoothstep(1.7, 0.08, len);
        rays += acc * uLightColor[l] * strength * falloff;
      }
    }

    // Dithering gegen Banding in den weichen Lichtkeulen
    float dither = (hash(gl_FragCoord.xy + fract(uTime) * 37.0) - 0.5) / 255.0;
    gl_FragColor = vec4(max(base + rays + dither, 0.0), 1.0);
  }
`;

export interface ScatterUniforms {
  [uniform: string]: THREE.IUniform<unknown>;
  tDiffuse: THREE.IUniform<THREE.Texture | null>;
  uLightUV: THREE.IUniform<THREE.Vector2[]>;
  uLightColor: THREE.IUniform<THREE.Color[]>;
  uStrength: THREE.IUniform<number[]>;
  uAmbient: THREE.IUniform<number[]>;
  uTime: THREE.IUniform<number>;
}

/**
 * Screen-Space-Volumetric-Light-Pass (Crepuscular Rays):
 * Für jeden Pixel wird der Strahl zum projizierten Lichtzentrum in 18 Schritten
 * abgetastet. Helle Szenenanteile (Bloom, Emissives, Suchscheinwerfer) werden
 * entlang des Strahls aufsummiert und mit einem atmosphärischen Streifenmuster
 * gewichtet. Das erzeugt weiche, dynamische Lichtkeulen von oben bzw. vom
 * Boss-Kern, ohne Shadow-Maps.
 */
export class VolumetricScatterPass extends ShaderPass {
  constructor() {
    const material = new THREE.ShaderMaterial({
      name: 'VolumetricScatterPass',
      uniforms: {
        tDiffuse: { value: null },
        uLightUV: { value: [new THREE.Vector2(0.5, 1.3), new THREE.Vector2(0.5, 0.5)] },
        uLightColor: { value: [new THREE.Color(0.35, 0.85, 1.0), new THREE.Color(1.0, 0.4, 0.72)] },
        uStrength: { value: [0.75, 0.0] },
        uAmbient: { value: [0.016, 0.012] },
        uTime: { value: 0 },
      },
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      depthTest: false,
      depthWrite: false,
    });
    super(material);
  }
}
