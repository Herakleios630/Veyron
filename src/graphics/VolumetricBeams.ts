import * as THREE from 'three';
import { LAYERS, type Rgb } from '../game/constants';
import { hdrColor } from './materials';

const DOWN = new THREE.Vector3(0, -1, 0);
const BEAM_GEOMETRY = new THREE.ConeGeometry(1, 1, 28, 6, true).translate(0, -0.5, 0);

const BEAM_VERTEX = /* glsl */ `
  varying vec3 vLocal;
  varying vec3 vWorld;
  varying vec3 vNormalW;
  varying vec3 vViewW;

  void main() {
    vLocal = position;
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;

    vec3 radialVec = (modelMatrix * vec4(position.x, 0.0, position.z, 0.0)).xyz;
    float radialLen = length(radialVec);
    vec3 radialW = radialLen > 0.0001 ? radialVec / radialLen : vec3(1.0, 0.0, 0.0);
    vec3 axisW = normalize((modelMatrix * vec4(0.0, -1.0, 0.0, 0.0)).xyz);
    vNormalW = normalize(radialW - axisW * 0.15);
    vViewW = normalize(cameraPosition - world.xyz);

    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const BEAM_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform float uTime;
  uniform float uIntensity;
  uniform float uPhase;
  uniform float uSeed;

  varying vec3 vLocal;
  varying vec3 vWorld;
  varying vec3 vNormalW;
  varying vec3 vViewW;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  float fbm(vec2 p) {
    float sum = 0.0;
    float amp = 0.55;
    for (int i = 0; i < 3; i++) {
      sum += noise(p) * amp;
      p = p * 2.07 + vec2(13.1, 7.7);
      amp *= 0.5;
    }
    return sum;
  }

  void main() {
    // 0 = Lichtquelle (Kegelspitze), 1 = Ende des Lichtkegels
    float t = clamp(-vLocal.y, 0.0, 1.0);

    float endFade = smoothstep(0.0, 0.08, t) * (1.0 - smoothstep(0.68, 1.0, t));
    // Blickwinkelabhängige optische Dicke: sehr weiche Kanten, dichter Kern
    float body = pow(abs(dot(normalize(vNormalW), normalize(vViewW))), 2.35);
    body += 0.12 * pow(1.0 - t, 2.6);

    float drift = uTime * 0.34 + uPhase;
    float stream = 0.7 + 0.3 * fbm(vec2(vWorld.x * 0.34 + uSeed, vWorld.z * 0.34 + t * 3.4 - drift));
    float bands = 0.86 + 0.14 * sin(t * 24.0 + uTime * 1.15 + uPhase * 3.1 + vWorld.y * 0.7);
    float dust = 0.9 + 0.1 * sin(t * 70.0 - uTime * 2.0 + uSeed * 2.0);

    float density = endFade * body * stream * bands * dust;
    // Sanftes Ausblenden am Wasserspiegel und in der Ferne
    density *= smoothstep(0.0, 1.6, vWorld.y) * 0.72 + 0.28;
    float dist = length(cameraPosition - vWorld);
    density *= exp(-dist * 0.008);

    vec3 col = uColor * density * uIntensity;
    gl_FragColor = vec4(col, 1.0);
  }
`;

export interface BeamOptions {
  color: Rgb;
  intensity: number;
  seed: number;
}

/**
 * Additiver, shaderbasierter Lichtkegel. Die Dichte wird analytisch entlang des
 * Kegels moduliert (Abklingen, Blickwinkel, driftendes FBM-Rauschen, Bänder).
 * Kein Alphablending nötig – additive Strahlung ins HDR-Target, Bloom greift.
 */
export function createBeamMesh(options: BeamOptions): THREE.Mesh {
  const material = new THREE.ShaderMaterial({
    name: 'VolumetricBeam',
    uniforms: {
      uColor: { value: hdrColor(options.color) },
      uTime: { value: 0 },
      uIntensity: { value: options.intensity },
      uPhase: { value: options.seed * 0.731 },
      uSeed: { value: options.seed },
    },
    vertexShader: BEAM_VERTEX,
    fragmentShader: BEAM_FRAGMENT,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });

  const mesh = new THREE.Mesh(BEAM_GEOMETRY, material);
  mesh.name = 'VolumetricBeam';
  mesh.layers.set(LAYERS.fx);
  mesh.frustumCulled = false;
  mesh.renderOrder = 30;
  return mesh;
}

const AIM_DIR = new THREE.Vector3();

/** Richtet einen Kegel so aus, dass seine Spitze auf `apex` liegt und die Achse auf `target` zeigt. */
export function aimBeam(mesh: THREE.Mesh, apex: THREE.Vector3, target: THREE.Vector3, radius: number): void {
  const dir = AIM_DIR.copy(target).sub(apex);
  const length = Math.max(0.001, dir.length());
  mesh.position.copy(apex);
  mesh.quaternion.setFromUnitVectors(DOWN, dir.multiplyScalar(1 / length));
  mesh.scale.set(radius, length, radius);
}
