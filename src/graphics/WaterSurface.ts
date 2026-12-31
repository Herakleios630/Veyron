import * as THREE from 'three';
import { FOG_COLOR, FOG_DENSITY, LAYERS, type Rgb } from '../game/constants';

const WATER_VERTEX = /* glsl */ `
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

const WATER_FRAGMENT = /* glsl */ `
  uniform sampler2D tReflection;
  uniform float uTime;
  uniform float uScroll;
  uniform vec3 uDeepColor;
  uniform vec3 uLaneColor;
  uniform vec3 uAccentColor;
  uniform vec3 uFogColor;
  uniform float uFogDensity;
  uniform float uReflectionAmount;

  varying vec3 vWorldPos;
  varying vec4 vReflectCoord;

  void main() {
    vec2 p = vWorldPos.xz;
    vec2 w = p - vec2(0.0, uScroll * 0.62);
    float t = uTime;

    // Summe gerichteter Wellen: Gradient der Höhenfunktion für Normalenvektor + UV-Distortion
    vec2 g = vec2(0.0);

    vec2 d1 = vec2(0.82, 0.57);
    g += d1 * (0.062 * 0.85 * cos(dot(w, d1) * 0.85 + t * 1.05));

    vec2 d2 = vec2(-0.45, 0.89);
    g += d2 * (0.032 * 1.65 * cos(dot(w, d2) * 1.65 - t * 1.35 + 1.7));

    vec2 d3 = vec2(0.31, -0.95);
    g += d3 * (0.006 * 2.9 * cos(dot(w, d3) * 2.9 + t * 1.9 + 4.2));

    vec2 d4 = vec2(0.95, 0.3);
    g += d4 * (0.002 * 4.6 * cos(dot(w, d4) * 4.6 - t * 2.4 + 2.3));

    vec3 N = normalize(vec3(g.x, 1.0, g.y));
    vec3 V = normalize(cameraPosition - vWorldPos);
    float ndv = clamp(dot(N, V), 0.0, 1.0);

    // Wasser ist stark spiegelnd: breite Fresnel-Kurve für den steilen Kamera-Blickwinkel
    float fresnel = mix(0.32, 0.94, pow(1.0 - ndv, 2.2));

    vec2 ruv = vReflectCoord.xy / vReflectCoord.w;
    ruv += g * 0.075;
    ruv = clamp(ruv, vec2(0.002), vec2(0.998));
    // Auf Low-End-Geräten wird die teure Planarreflexion durch einen
    // prozeduralen Tiefen-/Farbverlauf ersetzt (Texture-Fetch wird übersprungen).
    vec3 procedural = uDeepColor * 2.4 + uLaneColor * 0.35;
    vec3 reflection = procedural;
    if (uReflectionAmount > 0.001) {
      vec3 reflected = texture2D(tReflection, ruv).rgb;
      reflection = mix(procedural, reflected, uReflectionAmount);
    }

    // Tiefes, kaltes "Ionenmeer" unter der Reflexion
    float depthWave = 0.5 + 0.5 * sin(w.x * 0.35 + w.y * 0.11 + t * 0.4);
    vec3 deep = uDeepColor * (0.72 + 0.4 * depthWave);
    vec3 col = mix(deep, reflection * vec3(0.88, 0.97, 1.07), fresnel);

    // Gerade, in Flugrichtung laufende Energie-Linien (nur von x abhängig, damit keine Bögen entstehen)
    float laneWave = sin(w.x * 1.9 + sin(w.x * 0.62) * 1.15 + t * 0.32);
    float laneDash = smoothstep(0.22, 0.82, 0.5 + 0.5 * sin(w.y * 0.42 + sin(w.x * 0.9) * 1.3 + t * 0.5));
    float current = smoothstep(0.95, 0.998, laneWave) * laneDash;
    col += uLaneColor * current * 0.07;

    float sheenWave = 0.5 + 0.5 * sin(w.x * 1.15 - w.y * 0.3 + t * 0.6 + g.x * 8.0);
    float sheen = pow(sheenWave, 8.0) * (0.25 + 0.75 * (1.0 - ndv));
    col += uAccentColor * sheen * 0.035;

    // Kante der Reflexionsmatrix abfangen (falls Projektion außerhalb liegt)
    float edge = smoothstep(0.0, 0.06, ruv.x) * smoothstep(1.0, 0.94, ruv.x) * smoothstep(0.0, 0.06, ruv.y) * smoothstep(1.0, 0.94, ruv.y);
    col = mix(deep, col, edge);

    // Exponentielles Distanz-Fog (passend zur Szene)
    float dist = distance(cameraPosition, vWorldPos);
    float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * dist * dist);
    col = mix(col, uFogColor, clamp(fogFactor, 0.0, 1.0));

    gl_FragColor = vec4(col, 1.0);
  }
`;

export class WaterSurface {
  readonly mesh: THREE.Mesh;
  readonly material: THREE.ShaderMaterial;

  constructor(textureMatrix: THREE.Matrix4, reflectionTexture: THREE.Texture) {
    const geometry = new THREE.PlaneGeometry(420, 460, 1, 1);
    geometry.rotateX(-Math.PI / 2);

    const fogColor = new THREE.Color(FOG_COLOR);
    this.material = new THREE.ShaderMaterial({
      name: 'IonSeaPlanarReflection',
      uniforms: {
        tReflection: { value: reflectionTexture },
        uTextureMatrix: { value: textureMatrix },
        uTime: { value: 0 },
        uScroll: { value: 0 },
        uDeepColor: { value: new THREE.Color(0.004, 0.021, 0.045) },
        uLaneColor: { value: new THREE.Color(0.05, 0.3, 0.42) },
        uAccentColor: { value: new THREE.Color(0.16, 0.03, 0.14) },
        uFogColor: { value: fogColor },
        uFogDensity: { value: FOG_DENSITY },
        uReflectionAmount: { value: 1 },
      },
      vertexShader: WATER_VERTEX,
      fragmentShader: WATER_FRAGMENT,
      depthWrite: true,
    });

    this.mesh = new THREE.Mesh(geometry, this.material);
    this.mesh.name = 'IonSea';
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

  /**
   * Begrenzt das Meer nach hinten, damit am Horizont eine Skybox mit Planet
   * oder Mond sichtbar wird (null = unendliches Meer wie im Ionenmeer).
   */
  setFarEdge(farZ: number | null): void {
    if (farZ === null) {
      this.mesh.scale.set(1, 1, 1);
      this.mesh.position.set(0, 0, -58);
      return;
    }
    const nearEdge = 172;
    const length = Math.max(90, nearEdge - farZ);
    this.mesh.scale.set(1, 1, length / 460);
    this.mesh.position.set(0, 0, (nearEdge + farZ) * 0.5);
  }

  setTheme(theme: { deep: Rgb; lane: Rgb; accent: Rgb; fogColor: number; fogDensity: number }): void {
    const u = this.material.uniforms;
    (u.uDeepColor.value as THREE.Color).setRGB(theme.deep[0], theme.deep[1], theme.deep[2]);
    (u.uLaneColor.value as THREE.Color).setRGB(theme.lane[0], theme.lane[1], theme.lane[2]);
    (u.uAccentColor.value as THREE.Color).setRGB(theme.accent[0], theme.accent[1], theme.accent[2]);
    (u.uFogColor.value as THREE.Color).setHex(theme.fogColor);
    u.uFogDensity.value = theme.fogDensity;
  }
}
