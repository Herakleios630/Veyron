import * as THREE from 'three';
import { LAYERS, type Rgb } from '../game/constants';

const CITY_VERTEX = /* glsl */ `
  uniform mat4 uTextureMatrix;
  varying vec3 vWorldPos;
  varying vec4 vReflectCoord;

  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorldPos = world.xyz;
    vReflectCoord = uTextureMatrix * world;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

/**
 * Klassischer Xenon-1988-Untergrund als moderne PBR-nahe Fläche:
 * große blaue, genietete Metallplatten mit dunklen Fugen, abgeschrägten
 * Kanten, leichten Verschmutzungen und planarer Spiegelung.
 */
const CITY_FRAGMENT = /* glsl */ `
  uniform sampler2D tReflection;
  uniform float uTime;
  uniform float uScroll;
  uniform float uReflectionAmount;
  uniform float uDetail;
  uniform vec3 uTileColorA;
  uniform vec3 uTileColorB;
  uniform vec3 uSeamColor;
  uniform vec3 uHighlightColor;
  uniform vec3 uFogColor;
  uniform float uFogDensity;

  varying vec3 vWorldPos;
  varying vec4 vReflectCoord;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float valueNoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  void main() {
    const float TILE = 2.35;
    vec2 pp = vec2(vWorldPos.x, vWorldPos.z - uScroll);
    vec2 uv = pp / TILE;
    vec2 cell = floor(uv);
    vec2 f = fract(uv);
    float t = uTime;

    // Plattenvariation
    float tileRnd = hash21(cell);
    float tileRnd2 = hash21(cell + vec2(13.7, 4.1));
    vec3 col = mix(uTileColorA, uTileColorB, 0.28 + tileRnd * 0.58);
    col *= 0.93 + tileRnd2 * 0.14;
    // Einzelne leicht hellere/dunklere Platten wie im Original
    if (tileRnd > 0.9) col = mix(col, uTileColorB * 1.22, 0.35);
    if (tileRnd < 0.07) col *= 0.82;

    // Fugen (dunkle Gräben)
    float edge = min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y));
    float seam = 1.0 - smoothstep(0.016, 0.052, edge);
    // Abgeschrägte Kante: links/zur Ferne hin hell, gegenüber dunkel
    float bevel = smoothstep(0.028, 0.075, edge) * (1.0 - smoothstep(0.075, 0.14, edge));
    float litSide = step(f.x, 0.5) * step(f.y, 0.5);
    float bevelLight = bevel * (0.22 + 0.78 * litSide);
    float bevelShade = bevel * (1.0 - litSide);

    col += uHighlightColor * bevelLight * 0.42;
    col *= 1.0 - bevelShade * 0.34;
    col = mix(col, uSeamColor, seam * 0.92);

    // Nieten an den Plattenkreuzungen
    vec2 gv = fract(uv + 0.5) - 0.5;
    float rd = length(gv);
    float rivetHalo = 1.0 - smoothstep(0.05, 0.095, rd);
    float rivet = 1.0 - smoothstep(0.032, 0.058, rd);
    float rivetHi = 1.0 - smoothstep(0.0, 0.028, length(gv + vec2(0.017, 0.02)));
    col *= 1.0 - rivetHalo * 0.3;
    col = mix(col, uSeamColor * 0.72, rivet * 0.88);
    col += uHighlightColor * rivetHi * 0.55;

    // Dezente Verschmutzung / Maserung (auf NIEDRIG übersprungen)
    if (uDetail > 0.5) {
      float grime = valueNoise(pp * 0.34) * 0.6 + valueNoise(pp * 1.1) * 0.4;
      col *= 0.88 + grime * 0.2;
      float streak = smoothstep(0.62, 0.95, valueNoise(vec2(pp.x * 0.9, pp.y * 0.22) + 3.7));
      col *= 1.0 - streak * 0.14;
    }

    // Planare Spiegelung (nur bei aktiver Qualitätsstufe; auf NIEDRIG wird der
    // teure Reflection-Texture-Fetch komplett übersprungen)
    if (uReflectionAmount > 0.001) {
      vec2 ruv = vReflectCoord.xy / vReflectCoord.w;
      ruv += vec2(sin(pp.y * 0.35 + t * 0.8), cos(pp.x * 0.28 - t * 0.6)) * 0.0022;
      ruv = clamp(ruv, vec2(0.002), vec2(0.998));
      vec3 reflected = texture2D(tReflection, ruv).rgb;
      vec3 v = normalize(cameraPosition - vWorldPos);
      float ndv = clamp(v.y, 0.0, 1.0);
      float fresnel = mix(0.1, 0.42, pow(1.0 - ndv, 2.0));
      vec3 sheen = reflected * fresnel * (1.0 - seam * 0.7) * uReflectionAmount;
      col += sheen * vec3(0.85, 0.95, 1.08);
    }

    // Wanderndes Glanzband wie auf lackiertem Metall
    if (uDetail > 0.5) {
      float gloss = pow(max(0.0, 0.5 + 0.5 * sin(pp.x * 0.2 + pp.y * 0.08 + t * 0.25)), 18.0);
      col += uHighlightColor * gloss * 0.08 * (1.0 - seam);
    }

    // Exponentielles Distanz-Fog
    float dist = distance(cameraPosition, vWorldPos);
    float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * dist * dist);
    col = mix(col, uFogColor, clamp(fogFactor, 0.0, 1.0));

    gl_FragColor = vec4(col, 1.0);
  }
`;

export class CitySurface {
  readonly mesh: THREE.Mesh;
  readonly material: THREE.ShaderMaterial;

  constructor(textureMatrix: THREE.Matrix4, reflectionTexture: THREE.Texture) {
    const geometry = new THREE.PlaneGeometry(420, 460, 1, 1);
    geometry.rotateX(-Math.PI / 2);

    this.material = new THREE.ShaderMaterial({
      name: 'XenonCityPlates',
      uniforms: {
        tReflection: { value: reflectionTexture },
        uTextureMatrix: { value: textureMatrix },
        uTime: { value: 0 },
        uScroll: { value: 0 },
        uReflectionAmount: { value: 1 },
        uDetail: { value: 1 },
        uTileColorA: { value: new THREE.Color(0.026, 0.125, 0.42) },
        uTileColorB: { value: new THREE.Color(0.07, 0.285, 0.82) },
        uSeamColor: { value: new THREE.Color(0.006, 0.018, 0.055) },
        uHighlightColor: { value: new THREE.Color(0.46, 0.72, 1.0) },
        uFogColor: { value: new THREE.Color(0x0a1a3a) },
        uFogDensity: { value: 0.0085 },
      },
      vertexShader: CITY_VERTEX,
      fragmentShader: CITY_FRAGMENT,
      depthWrite: true,
    });

    this.mesh = new THREE.Mesh(geometry, this.material);
    this.mesh.name = 'XenonCityFloor';
    this.mesh.position.set(0, 0, -58);
    this.mesh.layers.set(LAYERS.main);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -5;
  }

  update(time: number, scroll: number): void {
    this.material.uniforms.uTime.value = time;
    this.material.uniforms.uScroll.value = scroll;
  }

  setReflectionAmount(amount: number): void {
    this.material.uniforms.uReflectionAmount.value = Math.max(0, Math.min(1, amount));
  }

  setDetail(detail: number): void {
    this.material.uniforms.uDetail.value = detail > 0.5 ? 1 : 0;
  }

  setColors(theme: { tileA: Rgb; tileB: Rgb; seam: Rgb; highlight: Rgb }): void {
    const u = this.material.uniforms;
    (u.uTileColorA.value as THREE.Color).setRGB(theme.tileA[0], theme.tileA[1], theme.tileA[2]);
    (u.uTileColorB.value as THREE.Color).setRGB(theme.tileB[0], theme.tileB[1], theme.tileB[2]);
    (u.uSeamColor.value as THREE.Color).setRGB(theme.seam[0], theme.seam[1], theme.seam[2]);
    (u.uHighlightColor.value as THREE.Color).setRGB(theme.highlight[0], theme.highlight[1], theme.highlight[2]);
  }

  setTheme(theme: { fogColor: number; fogDensity: number; tint?: Rgb }): void {
    const u = this.material.uniforms;
    (u.uFogColor.value as THREE.Color).setHex(theme.fogColor);
    u.uFogDensity.value = theme.fogDensity;
  }
}
