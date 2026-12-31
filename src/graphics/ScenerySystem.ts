import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { LAYERS, type Rgb } from '../game/constants';
import type { MaterialLibrary } from '../graphics/materials';
import { hdrColor } from '../graphics/materials';
import { aimBeam, createBeamMesh } from '../graphics/VolumetricBeams';
import { mulberry32 } from '../graphics/InstancedMotes';
import { ZONES, type ZoneDef } from '../game/zones';

const CHUNK_LENGTH = 44;
const CHUNK_COUNT = 4;
const TOTAL_LENGTH = CHUNK_LENGTH * CHUNK_COUNT;
const WRAP_LIMIT = CHUNK_LENGTH + 2;

const DECK_CAP = 16;
const BLOCK_CAP = 40;
const PYLON_CAP = 14;
const NEON_CAP = 46;
const ROCK_CAP = 14;
const CRYSTAL_CAP = 12;
const PLATE_CAP = 28;
const DOME_CAP = 10;
const HATCH_CAP = 12;
const CORE_CAP = 12;
const CITY_TRIM_CAP = 30;
const CITY_BEACON_CAP = 30;

const CITY_TILE = 2.35;

interface DeckInfo {
  side: number;
  innerX: number;
  outerX: number;
  z0: number;
  z1: number;
  top: number;
  far: boolean;
}

interface PylonTop {
  x: number;
  y: number;
  z: number;
  side: number;
}

interface ChunkBeam {
  mesh: THREE.Mesh;
  apex: THREE.Vector3;
  targetX: number;
  targetZ: number;
  phase: number;
  sway: number;
  radius: number;
  hasAnchor: boolean;
}

interface SceneryChunk {
  group: THREE.Group;
  deckMesh: THREE.InstancedMesh;
  blockMesh: THREE.InstancedMesh;
  pylonMesh: THREE.InstancedMesh;
  neonMesh: THREE.InstancedMesh;
  rockMesh: THREE.InstancedMesh;
  crystalMesh: THREE.InstancedMesh;
  plateMesh: THREE.InstancedMesh;
  domeMesh: THREE.InstancedMesh;
  hatchMesh: THREE.InstancedMesh;
  coreMesh: THREE.InstancedMesh;
  trimMesh: THREE.InstancedMesh;
  beaconMesh: THREE.InstancedMesh;
  beams: ChunkBeam[];
}

interface Searchlight {
  mesh: THREE.Mesh;
  apex: THREE.Vector3;
  baseX: number;
  baseZ: number;
  phase: number;
  sweepX: number;
  sweepZ: number;
  radius: number;
}

interface PreparedMaterials {
  deck: THREE.MeshStandardMaterial;
  block: THREE.MeshStandardMaterial;
  pylon: THREE.MeshStandardMaterial;
  neon: THREE.MeshBasicMaterial;
}

function clamp255(value: number): number {
  return Math.max(0, Math.min(255, Math.round(value)));
}

function createPlanetTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    for (let y = 0; y < 256; y++) {
      const v = y / 255;
      const bandA = Math.sin(v * Math.PI * 5.4 + 0.7) * 0.5 + 0.5;
      const bandB = Math.sin(v * Math.PI * 14.0 + Math.sin(v * 7.0) * 1.8) * 0.5 + 0.5;
      const bandC = Math.sin(v * Math.PI * 27.0 + 1.3) * 0.5 + 0.5;
      const lat = Math.sin(v * Math.PI);
      const r = 22 + 34 * bandA + 22 * bandB + 16 * bandC + 22 * lat;
      const g = 86 + 54 * (1 - bandA * 0.5) + 34 * bandB * lat + 28 * lat;
      const b = 118 + 58 * bandB + 38 * bandC + 36 * lat * (1 - bandB * 0.4);
      ctx.fillStyle = `rgb(${clamp255(r)},${clamp255(g)},${clamp255(b)})`;
      ctx.fillRect(0, y, 512, 1);
    }
    // Weiche Wolkenbänder
    for (let i = 0; i < 46; i++) {
      const x = Math.random() * 512;
      const y = 35 + Math.random() * 186;
      const w = 25 + Math.random() * 110;
      const h = 2 + Math.random() * 7;
      ctx.fillStyle = i % 3 === 0 ? 'rgba(180,255,240,0.13)' : 'rgba(210,170,255,0.10)';
      ctx.beginPath();
      ctx.ellipse(x, y, w, h, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Großer Sturm
    ctx.fillStyle = 'rgba(245,225,255,0.38)';
    ctx.beginPath();
    ctx.ellipse(330, 150, 38, 13, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(35,20,80,0.35)';
    ctx.beginPath();
    ctx.ellipse(330, 150, 20, 6, -0.2, 0, Math.PI * 2);
    ctx.fill();
    // Dunkle Pole
    const shade = ctx.createLinearGradient(0, 0, 0, 256);
    shade.addColorStop(0, 'rgba(2,8,20,0.82)');
    shade.addColorStop(0.24, 'rgba(2,8,20,0)');
    shade.addColorStop(0.76, 'rgba(2,8,20,0)');
    shade.addColorStop(1, 'rgba(2,8,20,0.82)');
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, 512, 256);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.name = 'AlienPlanetTexture';
  return texture;
}

/**
 * Erzeugt ein PBR-Set für die grauen, genieteten Metallplattformen der
 * Xenon-Stadt: Albedo mit Plattenfugen & Nieten, Normal Map aus einem
 * Höhenfeld sowie ORM-Map (AO / Roughness / Metalness).
 */
function createCityMetalSet(): { map: THREE.CanvasTexture; normalMap: THREE.CanvasTexture; ormMap: THREE.CanvasTexture } {
  const S = 256;
  const albedo = document.createElement('canvas');
  albedo.width = S;
  albedo.height = S;
  const actx = albedo.getContext('2d');
  const normal = document.createElement('canvas');
  normal.width = S;
  normal.height = S;
  const nctx = normal.getContext('2d');
  const orm = document.createElement('canvas');
  orm.width = S;
  orm.height = S;
  const octx = orm.getContext('2d');
  if (!actx || !nctx || !octx) {
    const empty = new THREE.CanvasTexture(albedo);
    return { map: empty, normalMap: empty, ormMap: empty };
  }

  actx.fillStyle = '#b9c0cd';
  actx.fillRect(0, 0, S, S);
  // Metallische Färbung / Gebrauchsspuren
  for (let i = 0; i < 420; i++) {
    const x = Math.random() * S;
    const y = Math.random() * S;
    const w = 3 + Math.random() * 18;
    const h = 1 + Math.random() * 5;
    const light = Math.random() > 0.5;
    actx.fillStyle = light ? `rgba(255,255,255,${0.02 + Math.random() * 0.05})` : `rgba(22,28,44,${0.03 + Math.random() * 0.07})`;
    actx.fillRect(x, y, w, h);
  }
  for (let i = 0; i < 26; i++) {
    const x = Math.random() * S;
    const y = Math.random() * S;
    actx.strokeStyle = `rgba(20,26,40,${0.08 + Math.random() * 0.12})`;
    actx.lineWidth = 0.7;
    actx.beginPath();
    actx.moveTo(x, y);
    actx.lineTo(x + (Math.random() - 0.5) * 60, y + (Math.random() - 0.5) * 18);
    actx.stroke();
  }

  const seam = (x: number, y: number): number => {
    const dx = Math.min(x % 128, 128 - (x % 128));
    const dy = Math.min(y % 128, 128 - (y % 128));
    return Math.min(dx, dy);
  };
  const rivetPoints: Array<[number, number]> = [];
  for (const along of [0, 128]) {
    for (let p = 20; p < 256; p += 56) {
      rivetPoints.push([p, along + 10], [p, (along + 128 - 10) % 256]);
      rivetPoints.push([along + 10, p], [(along + 128 - 10) % 256, p]);
    }
  }

  // Fugen & Nieten in Albedo
  for (const pos of [0, 128]) {
    actx.fillStyle = 'rgba(12,16,28,0.8)';
    actx.fillRect(pos - 1, 0, 3, S);
    actx.fillRect(0, pos - 1, S, 3);
    actx.fillStyle = 'rgba(245,250,255,0.5)';
    actx.fillRect(pos + 2, 0, 1, S);
    actx.fillRect(0, pos + 2, S, 1);
  }
  for (const [rx, ry] of rivetPoints) {
    actx.fillStyle = 'rgba(18,22,34,0.85)';
    actx.beginPath();
    actx.arc(rx, ry, 2.7, 0, Math.PI * 2);
    actx.fill();
    actx.fillStyle = 'rgba(240,246,255,0.75)';
    actx.beginPath();
    actx.arc(rx - 0.8, ry - 0.9, 1.1, 0, Math.PI * 2);
    actx.fill();
  }

  // Höhenfeld für die Normal Map
  const height = new Float32Array(S * S);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      let h = 0.55 + 0.05 * Math.sin(x * 0.12 + y * 0.07) + 0.04 * Math.sin(y * 0.2 - x * 0.05);
      const sd = seam(x, y);
      if (sd < 2.4) h -= 0.34 * (1 - sd / 2.4);
      for (const [rx, ry] of rivetPoints) {
        const dx = Math.min(Math.abs(x - rx), S - Math.abs(x - rx));
        const dy = Math.min(Math.abs(y - ry), S - Math.abs(y - ry));
        const d2 = dx * dx + dy * dy;
        if (d2 < 20) h += 0.26 * Math.exp(-d2 / 7);
      }
      height[y * S + x] = h;
    }
  }
  const nImg = nctx.createImageData(S, S);
  const ormImg = octx.createImageData(S, S);
  const at = (x: number, y: number): number => height[((y + S) % S) * S + ((x + S) % S)];
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const idx = (y * S + x) * 4;
      const dx = (at(x - 1, y) - at(x + 1, y)) * 3.2;
      const dy = (at(x, y - 1) - at(x, y + 1)) * 3.2;
      const inv = 1 / Math.sqrt(dx * dx + dy * dy + 1);
      nImg.data[idx] = clamp255((dx * inv * 0.5 + 0.5) * 255);
      nImg.data[idx + 1] = clamp255((dy * inv * 0.5 + 0.5) * 255);
      nImg.data[idx + 2] = clamp255((inv * 0.5 + 0.5) * 255);
      nImg.data[idx + 3] = 255;

      const sd = seam(x, y);
      const grime = 0.5 + 0.5 * Math.sin(x * 0.19 + y * 0.31) * Math.sin(y * 0.13 - x * 0.07);
      const groove = sd < 2.4 ? 1 - sd / 2.4 : 0;
      let rough = 0.36 + grime * 0.16 + groove * 0.3;
      let metal = 0.92 - groove * 0.38;
      let ao = 1 - groove * 0.35;
      for (const [rx, ry] of rivetPoints) {
        const ddx = Math.min(Math.abs(x - rx), S - Math.abs(x - rx));
        const ddy = Math.min(Math.abs(y - ry), S - Math.abs(y - ry));
        const d2 = ddx * ddx + ddy * ddy;
        if (d2 < 14) {
          const bump = Math.exp(-d2 / 6);
          rough += bump * 0.12;
          ao -= bump * 0.18;
        }
      }
      ormImg.data[idx] = clamp255(ao * 255);
      ormImg.data[idx + 1] = clamp255(rough * 255);
      ormImg.data[idx + 2] = clamp255(metal * 255);
      ormImg.data[idx + 3] = 255;
    }
  }
  nctx.putImageData(nImg, 0, 0);
  octx.putImageData(ormImg, 0, 0);

  const make = (canvas: HTMLCanvasElement, srgb: boolean): THREE.CanvasTexture => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };
  return { map: make(albedo, true), normalMap: make(normal, false), ormMap: make(orm, false) };
}

function createMoonTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#3b4058';
    ctx.fillRect(0, 0, 256, 128);
    for (let i = 0; i < 260; i++) {
      const x = Math.random() * 256;
      const y = Math.random() * 128;
      const a = 0.04 + Math.random() * 0.1;
      ctx.fillStyle = Math.random() > 0.5 ? `rgba(180,190,225,${a})` : `rgba(8,10,24,${a})`;
      ctx.fillRect(x, y, 2 + Math.random() * 10, 1 + Math.random() * 5);
    }
    for (let i = 0; i < 24; i++) {
      const x = Math.random() * 256;
      const y = 14 + Math.random() * 100;
      const r = 3 + Math.random() * 11;
      const crater = ctx.createRadialGradient(x - r * 0.25, y - r * 0.25, r * 0.1, x, y, r);
      crater.addColorStop(0, 'rgba(10,12,26,0.55)');
      crater.addColorStop(0.7, 'rgba(95,104,142,0.28)');
      crater.addColorStop(1, 'rgba(160,172,210,0.08)');
      ctx.fillStyle = crater;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    const shade = ctx.createLinearGradient(0, 0, 0, 128);
    shade.addColorStop(0, 'rgba(2,6,16,0.8)');
    shade.addColorStop(0.3, 'rgba(2,6,16,0)');
    shade.addColorStop(0.7, 'rgba(2,6,16,0)');
    shade.addColorStop(1, 'rgba(2,6,16,0.8)');
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, 256, 128);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.name = 'AsteroidMoonTexture';
  return texture;
}

/**
 * Prozedurales, instanziertes Scenery-System mit drei Zonen:
 *  - XENON-STADT: graue PBR-Metallstraßen, Octagon-Pads, Kuppeln, Schächte,
 *    Warnstreifen und Amber-Beacons auf dem blauen Plattenmeer (CitySurface)
 *  - ASTEROIDENGÜRTEL: gedimmte Industrieplattformen, treibende Felsbrocken, Mond
 *  - XEN-7: Alien-Kristalle, teal-violette Strukturen, großer Ringplanet
 *
 * Die Welt besteht aus vier 44 Einheiten langen Chunks, die mit dem Scroll nach
 * hinten wandern und hinter der Kamera mit einem neuen Seed recycelt werden.
 */
export class ScenerySystem {
  readonly group = new THREE.Group();

  private readonly chunks: SceneryChunk[] = [];
  private readonly searchlights: Searchlight[] = [];
  private readonly mats: PreparedMaterials;
  private readonly boxGeometry = new THREE.BoxGeometry(1, 1, 1);
  private readonly rockGeometry = new THREE.IcosahedronGeometry(1, 1);
  private readonly crystalGeometry = new THREE.OctahedronGeometry(1, 0);
  private readonly rockMaterial = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.96,
    metalness: 0.08,
    flatShading: true,
    envMapIntensity: 0.55,
  });
  private readonly crystalMaterial = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    toneMapped: true,
  });
  private readonly cityMetal = createCityMetalSet();
  private readonly cityPlateMaterial = new THREE.MeshStandardMaterial({
    map: this.cityMetal.map,
    normalMap: this.cityMetal.normalMap,
    normalScale: new THREE.Vector2(1.05, 1.05),
    roughnessMap: this.cityMetal.ormMap,
    metalnessMap: this.cityMetal.ormMap,
    roughness: 1,
    metalness: 1,
    color: 0xffffff,
    envMapIntensity: 1.3,
  });
  private readonly cityDomeMaterial = new THREE.MeshStandardMaterial({
    color: 0x4d586d,
    metalness: 0.92,
    roughness: 0.28,
    envMapIntensity: 1.45,
  });
  private readonly cityDarkMaterial = new THREE.MeshStandardMaterial({
    color: 0x090d16,
    metalness: 0.55,
    roughness: 0.52,
    envMapIntensity: 0.75,
  });
  private readonly cityTrimMaterial = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    metalness: 0.45,
    roughness: 0.45,
    envMapIntensity: 1.1,
  });
  private readonly cityBeaconMaterial = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    toneMapped: true,
  });
  private readonly cityPadMaterial = (() => {
    const material = this.cityPlateMaterial.clone();
    material.flatShading = true;
    material.needsUpdate = true;
    return material;
  })();
  private readonly plateGeometry = new RoundedBoxGeometry(1, 1, 1, 2, 0.09);
  private readonly domeGeometry = new THREE.SphereGeometry(1, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2);
  private readonly hatchGeometry = new THREE.CylinderGeometry(1, 1.05, 1, 8);
  private readonly coreGeometry = new THREE.CylinderGeometry(1, 1, 1, 16);
  private readonly planetGroup = new THREE.Group();
  private readonly moonGroup = new THREE.Group();
  private readonly planetMesh: THREE.Mesh;
  private readonly planetRing: THREE.Mesh;
  private readonly moonMesh: THREE.Mesh;
  private readonly dummy = new THREE.Object3D();
  private readonly tmpColor = new THREE.Color();
  private readonly beamTarget = new THREE.Vector3();
  private zone: ZoneDef = ZONES[0];
  private nextSeed: number;
  private chunkBeamsEnabled = true;
  private searchlightsEnabled = true;

  constructor(scene: THREE.Scene, materials: MaterialLibrary, seed = 881988) {
    this.group.name = 'Scenery';
    this.mats = {
      deck: materials.deck,
      block: materials.block,
      pylon: materials.pylon,
      neon: materials.neonStrip,
    };
    this.nextSeed = seed;

    for (let i = 0; i < CHUNK_COUNT; i++) {
      const chunk = this.createChunk();
      chunk.group.position.z = -CHUNK_LENGTH * (CHUNK_COUNT - 1) + i * CHUNK_LENGTH;
      this.chunks.push(chunk);
      this.group.add(chunk.group);
    }

    const searchDefs: Array<{ apex: [number, number, number]; baseX: number; baseZ: number; phase: number; sweepX: number; sweepZ: number; radius: number; color: Rgb; intensity: number }> = [
      { apex: [-25, 28, -24], baseX: -5.6, baseZ: -15, phase: 0.4, sweepX: 4.8, sweepZ: 4.5, radius: 3.3, color: ZONES[0].searchlightColors[0], intensity: 0.15 },
      { apex: [27, 30, -32], baseX: 5.4, baseZ: -18, phase: 2.3, sweepX: 4.6, sweepZ: 4.0, radius: 3.5, color: ZONES[0].searchlightColors[1], intensity: 0.11 },
    ];
    for (const def of searchDefs) {
      const mesh = createBeamMesh({ color: def.color, intensity: def.intensity, seed: def.phase * 7.0 });
      this.group.add(mesh);
      this.searchlights.push({
        mesh,
        apex: new THREE.Vector3(...def.apex),
        baseX: def.baseX,
        baseZ: def.baseZ,
        phase: def.phase,
        sweepX: def.sweepX,
        sweepZ: def.sweepZ,
        radius: def.radius,
      });
    }

    // --- Alien-Planet (XEN-7) als Horizontkulisse -----------------------------
    this.planetGroup.name = 'AlienPlanetBackdrop';
    this.planetGroup.visible = false;
    this.planetGroup.position.set(29, 3, -38);
    this.planetGroup.scale.setScalar(0.72);
    const planetMaterial = new THREE.MeshBasicMaterial({
      map: createPlanetTexture(),
      fog: false,
      transparent: true,
      opacity: 0.86,
    });
    this.planetMesh = new THREE.Mesh(new THREE.SphereGeometry(22, 36, 24), planetMaterial);
    this.planetMesh.rotation.set(0.15, 0.8, -0.35);
    this.planetGroup.add(this.planetMesh);

    const ringMaterial = new THREE.MeshBasicMaterial({
      color: hdrColor([0.42, 0.32, 0.86]),
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
    });
    this.planetRing = new THREE.Mesh(new THREE.RingGeometry(27, 35, 72), ringMaterial);
    this.planetRing.rotation.set(1.18, 0.32, 0.28);
    this.planetGroup.add(this.planetRing);
    const ringThin = new THREE.Mesh(
      new THREE.RingGeometry(37, 39.5, 72),
      new THREE.MeshBasicMaterial({
        color: hdrColor([0.28, 0.62, 0.8]),
        transparent: true,
        opacity: 0.18,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        fog: false,
      }),
    );
    ringThin.rotation.copy(this.planetRing.rotation);
    this.planetGroup.add(ringThin);
    this.group.add(this.planetGroup);

    // --- Asteroiden-Mond als Horizontkulisse ----------------------------------
    this.moonGroup.name = 'AsteroidMoonBackdrop';
    this.moonGroup.visible = false;
    this.moonGroup.position.set(-24, -4, -36);
    this.moonMesh = new THREE.Mesh(
      new THREE.SphereGeometry(12, 26, 18),
      new THREE.MeshBasicMaterial({ map: createMoonTexture(), fog: true }),
    );
    this.moonMesh.rotation.set(0.2, 0.5, 0.15);
    this.moonGroup.add(this.moonMesh);
    this.group.add(this.moonGroup);

    scene.add(this.group);
    this.reseed(seed);
  }

  setZone(zone: ZoneDef): void {
    if (this.zone.id === zone.id) return;
    this.zone = zone;
    this.planetGroup.visible = zone.backdrop === 'planet';
    this.moonGroup.visible = zone.backdrop === 'moon';
    for (let i = 0; i < this.searchlights.length; i++) {
      const material = this.searchlights[i].mesh.material as THREE.ShaderMaterial;
      material.uniforms.uColor.value.copy(hdrColor(zone.searchlightColors[i % zone.searchlightColors.length]));
    }
    this.reseed(this.nextSeed++);
  }

  setEffectsQuality(chunkBeams: boolean, searchlights: boolean): void {
    this.chunkBeamsEnabled = chunkBeams;
    this.searchlightsEnabled = searchlights;
    for (const chunk of this.chunks) {
      for (const beam of chunk.beams) beam.mesh.visible = chunkBeams && beam.hasAnchor;
    }
    for (const light of this.searchlights) light.mesh.visible = searchlights;
  }

  reseed(seed: number): void {
    this.nextSeed = seed;
    for (let i = 0; i < this.chunks.length; i++) {
      const chunk = this.chunks[i];
      chunk.group.position.z = -CHUNK_LENGTH * (CHUNK_COUNT - 1) + i * CHUNK_LENGTH;
      this.buildChunk(chunk, this.nextSeed++);
    }
  }

  update(_dt: number, time: number, scrollDelta: number): void {
    for (const chunk of this.chunks) {
      chunk.group.position.z += scrollDelta;
      if (chunk.group.position.z > WRAP_LIMIT) {
        chunk.group.position.z -= TOTAL_LENGTH;
        this.buildChunk(chunk, this.nextSeed++);
      }
      if (!this.chunkBeamsEnabled) continue;
      for (const beam of chunk.beams) {
        if (!beam.hasAnchor) continue;
        const tx = beam.targetX + Math.sin(time * 0.34 + beam.phase) * beam.sway;
        const tz = beam.targetZ + Math.cos(time * 0.23 + beam.phase * 1.3) * 1.7;
        this.beamTarget.set(tx, 0.12, tz);
        aimBeam(beam.mesh, beam.apex, this.beamTarget, beam.radius);
        const material = beam.mesh.material as THREE.ShaderMaterial;
        material.uniforms.uTime.value = time;
        const pulse = 0.84 + 0.16 * Math.sin(time * 0.9 + beam.phase * 2.0);
        material.uniforms.uIntensity.value = 0.17 * pulse;
      }
    }

    if (this.searchlightsEnabled) {
      for (const light of this.searchlights) {
        const target = this.beamTarget.set(
          light.baseX + Math.sin(time * 0.21 + light.phase) * light.sweepX,
          0.1,
          light.baseZ + Math.cos(time * 0.17 + light.phase) * light.sweepZ,
        );
        aimBeam(light.mesh, light.apex, target, light.radius);
        const material = light.mesh.material as THREE.ShaderMaterial;
        material.uniforms.uTime.value = time;
        material.uniforms.uIntensity.value = (light.phase < 1 ? 0.15 : 0.11) * (0.88 + 0.12 * Math.sin(time * 0.6 + light.phase));
      }
    }

    if (this.planetGroup.visible) {
      this.planetMesh.rotation.y = 0.8 + time * 0.012;
      this.planetRing.rotation.z = 0.28 + Math.sin(time * 0.05) * 0.025;
    }
    if (this.moonGroup.visible) {
      this.moonMesh.rotation.y = 0.5 + time * 0.02;
    }
  }

  private createChunk(): SceneryChunk {
    const group = new THREE.Group();
    const makeInstanced = (material: THREE.Material, capacity: number, name: string, layer: number): THREE.InstancedMesh => {
      const mesh = new THREE.InstancedMesh(this.boxGeometry, material, capacity);
      mesh.name = name;
      mesh.frustumCulled = false;
      mesh.layers.set(layer);
      mesh.renderOrder = layer === LAYERS.fx ? 20 : 0;
      group.add(mesh);
      return mesh;
    };

    const deckMesh = makeInstanced(this.mats.deck, DECK_CAP, 'InstancedDecks', LAYERS.main);
    const blockMesh = makeInstanced(this.mats.block, BLOCK_CAP, 'InstancedBlocks', LAYERS.main);
    const pylonMesh = makeInstanced(this.mats.pylon, PYLON_CAP, 'InstancedPylons', LAYERS.main);
    const neonMesh = makeInstanced(this.mats.neon, NEON_CAP, 'InstancedNeon', LAYERS.main);
    neonMesh.renderOrder = 18;

    const rockMesh = new THREE.InstancedMesh(this.rockGeometry, this.rockMaterial, ROCK_CAP);
    rockMesh.name = 'InstancedRocks';
    rockMesh.frustumCulled = false;
    rockMesh.layers.set(LAYERS.main);
    rockMesh.count = 0;
    group.add(rockMesh);

    const crystalMesh = new THREE.InstancedMesh(this.crystalGeometry, this.crystalMaterial, CRYSTAL_CAP);
    crystalMesh.name = 'InstancedCrystals';
    crystalMesh.frustumCulled = false;
    crystalMesh.layers.set(LAYERS.main);
    crystalMesh.count = 0;
    group.add(crystalMesh);

    const makeCity = (
      geometry: THREE.BufferGeometry,
      material: THREE.Material,
      capacity: number,
      name: string,
    ): THREE.InstancedMesh => {
      const mesh = new THREE.InstancedMesh(geometry, material, capacity);
      mesh.name = name;
      mesh.frustumCulled = false;
      mesh.layers.set(LAYERS.main);
      mesh.count = 0;
      group.add(mesh);
      return mesh;
    };
    const plateMesh = makeCity(this.plateGeometry, this.cityPlateMaterial, PLATE_CAP, 'CityPlates');
    const domeMesh = makeCity(this.domeGeometry, this.cityDomeMaterial, DOME_CAP, 'CityDomes');
    const hatchMesh = makeCity(this.hatchGeometry, this.cityPadMaterial, HATCH_CAP, 'CityHatches');
    const coreMesh = makeCity(this.coreGeometry, this.cityDarkMaterial, CORE_CAP, 'CityHatchCores');
    const trimMesh = makeCity(this.boxGeometry, this.cityTrimMaterial, CITY_TRIM_CAP, 'CityTrims');
    const beaconMesh = makeCity(this.boxGeometry, this.cityBeaconMaterial, CITY_BEACON_CAP, 'CityBeacons');

    const beams: ChunkBeam[] = [];
    for (let i = 0; i < 2; i++) {
      const mesh = createBeamMesh({ color: this.zone.beamColors[i], intensity: 1, seed: i });
      group.add(mesh);
      beams.push({
        mesh,
        apex: new THREE.Vector3(18, 6, 20),
        targetX: 6,
        targetZ: 10,
        phase: i * 2.0,
        sway: 2.5,
        radius: 3.5,
        hasAnchor: false,
      });
    }

    return {
      group,
      deckMesh,
      blockMesh,
      pylonMesh,
      neonMesh,
      rockMesh,
      crystalMesh,
      plateMesh,
      domeMesh,
      hatchMesh,
      coreMesh,
      trimMesh,
      beaconMesh,
      beams,
    };
  }

  /**
   * Xenon-Stadt (Welt 1): blaue Platten werden von der CitySurface geliefert;
   * hier entstehen die grauen, genieteten Metallstraßen, octagonalen Pads,
   * Kuppeln, dunklen Schächte, Warnmarkierungen und Beacons im Stil von 1988.
   */
  private buildCityChunk(chunk: SceneryChunk, seed: number): void {
    const rng = mulberry32(seed);
    chunk.deckMesh.count = 0;
    chunk.blockMesh.count = 0;
    chunk.pylonMesh.count = 0;
    chunk.neonMesh.count = 0;
    chunk.rockMesh.count = 0;
    chunk.crystalMesh.count = 0;
    for (const beam of chunk.beams) {
      beam.hasAnchor = false;
      beam.mesh.visible = false;
    }

    let plateCount = 0;
    let domeCount = 0;
    let hatchCount = 0;
    let coreCount = 0;
    let trimCount = 0;
    let beaconCount = 0;

    const plateTints: Rgb[] = [
      [0.96, 0.99, 1.06],
      [0.82, 0.87, 0.97],
      [0.72, 0.76, 0.88],
      [0.9, 0.86, 0.86],
      [0.7, 0.74, 0.84],
      [0.88, 0.9, 0.94],
    ];
    const trimAmber: Rgb = [1.0, 0.62, 0.16];
    const trimGrey: Rgb = [0.26, 0.29, 0.36];
    const beaconAmber: Rgb = [3.2, 1.25, 0.28];
    const beaconCyan: Rgb = [0.35, 2.05, 2.85];

    const tintAt = (mesh: THREE.InstancedMesh, index: number, rgb: Rgb, mul = 1): void => {
      this.tmpColor.setRGB(rgb[0] * mul, rgb[1] * mul, rgb[2] * mul);
      mesh.setColorAt(index, this.tmpColor);
    };
    const aligned = (v: number): number => Math.round(v / (CITY_TILE * 0.5)) * (CITY_TILE * 0.5);
    const pickPlate = (): Rgb => plateTints[Math.floor(rng() * plateTints.length)];

    const placePlate = (x: number, y: number, z: number, sx: number, sy: number, sz: number, rotY: number, tint: Rgb, mul = 1): void => {
      if (plateCount >= PLATE_CAP) return;
      this.dummy.position.set(x, y, z);
      this.dummy.rotation.set(0, rotY, 0);
      this.dummy.scale.set(sx, sy, sz);
      this.dummy.updateMatrix();
      chunk.plateMesh.setMatrixAt(plateCount, this.dummy.matrix);
      tintAt(chunk.plateMesh, plateCount, tint, mul);
      plateCount++;
    };
    const placeTrim = (x: number, y: number, z: number, sx: number, sy: number, sz: number, rgb: Rgb, mul = 1): void => {
      if (trimCount >= CITY_TRIM_CAP) return;
      this.dummy.position.set(x, y, z);
      this.dummy.rotation.set(0, 0, 0);
      this.dummy.scale.set(sx, sy, sz);
      this.dummy.updateMatrix();
      chunk.trimMesh.setMatrixAt(trimCount, this.dummy.matrix);
      tintAt(chunk.trimMesh, trimCount, rgb, mul);
      trimCount++;
    };
    const placeBeacon = (x: number, y: number, z: number, size: number, rgb: Rgb = beaconAmber, mul = 1): void => {
      if (beaconCount >= CITY_BEACON_CAP) return;
      this.dummy.position.set(x, y, z);
      this.dummy.rotation.set(0, Math.PI * 0.25, 0);
      this.dummy.scale.set(size, size * 1.15, size);
      this.dummy.updateMatrix();
      chunk.beaconMesh.setMatrixAt(beaconCount, this.dummy.matrix);
      tintAt(chunk.beaconMesh, beaconCount, rgb, mul);
      beaconCount++;
    };
    const placeOct = (x: number, baseY: number, z: number, radius: number, height: number, tint: Rgb, mul = 1): void => {
      if (hatchCount >= HATCH_CAP) return;
      this.dummy.position.set(x, baseY + height * 0.5, z);
      this.dummy.rotation.set(0, Math.PI / 8, 0);
      this.dummy.scale.set(radius, height, radius);
      this.dummy.updateMatrix();
      chunk.hatchMesh.setMatrixAt(hatchCount, this.dummy.matrix);
      tintAt(chunk.hatchMesh, hatchCount, tint, mul);
      hatchCount++;
    };
    const placeCore = (x: number, baseY: number, z: number, radius: number): void => {
      if (coreCount >= CORE_CAP) return;
      this.dummy.position.set(x, baseY + 0.035, z);
      this.dummy.rotation.set(0, Math.PI / 8, 0);
      this.dummy.scale.set(radius, 0.085, radius);
      this.dummy.updateMatrix();
      chunk.coreMesh.setMatrixAt(coreCount, this.dummy.matrix);
      coreCount++;
    };
    const placeDome = (x: number, baseY: number, z: number, radius: number): number => {
      if (domeCount >= DOME_CAP) return 0;
      const ry = 0.62 + rng() * 0.22;
      this.dummy.position.set(x, baseY, z);
      this.dummy.rotation.set(0, rng() * Math.PI * 2, 0);
      this.dummy.scale.set(radius, radius * ry, radius);
      this.dummy.updateMatrix();
      chunk.domeMesh.setMatrixAt(domeCount, this.dummy.matrix);
      domeCount++;
      return radius * ry;
    };

    // --- Seitliche Metallstraßen mit Warnmarkierungen -------------------------
    for (const side of [-1, 1]) {
      const roadZ = 4.5 + rng() * 9;
      const roadLen = 10 + rng() * 8;
      const roadW = 2.5 + rng() * 1.1;
      const roadH = 0.3 + rng() * 0.1;
      const roadX = side * (9.0 + rng() * 1.2);
      placePlate(roadX, roadH * 0.5, roadZ + roadLen * 0.5, roadW, roadH, roadLen, 0, pickPlate(), 0.86 + rng() * 0.14);
      const innerX = roadX - side * (roadW * 0.5 - 0.26);
      const dashes = 5;
      for (let i = 0; i < dashes; i++) {
        if (rng() < 0.28) continue;
        placeTrim(
          innerX,
          roadH + 0.035,
          roadZ + 1.1 + ((roadLen - 2.2) * i) / (dashes - 1),
          0.16,
          0.045,
          0.85,
          trimAmber,
          0.72 + rng() * 0.2,
        );
      }
      placeBeacon(innerX, roadH + 0.17, roadZ + 0.45, 0.2, beaconAmber, 0.85 + rng() * 0.15);
      placeBeacon(innerX, roadH + 0.17, roadZ + roadLen - 0.45, 0.2, beaconAmber, 0.85 + rng() * 0.15);

      // Kürzere Innenplattform
      if (rng() < 0.72) {
        const inner = side * (6.6 + rng() * 1.1);
        const len = 5.2 + rng() * 4.2;
        const z = 12 + rng() * 24;
        const w = 2.5 + rng() * 0.7;
        const h = 0.24 + rng() * 0.12;
        placePlate(aligned(inner), h * 0.5, aligned(z + len * 0.5), w, h, len, 0, pickPlate(), 0.82 + rng() * 0.14);
        placeTrim(aligned(inner) + side * (w * 0.5 - 0.2), h + 0.03, aligned(z + len * 0.5), 0.16, 0.04, len * 0.55, trimAmber, 0.65);
        placeBeacon(aligned(inner) + side * (w * 0.5 - 0.2), h + 0.14, aligned(z + 0.55), 0.17, beaconCyan, 0.9);
      }
    }

    // --- Querbrücke mit Schacht -------------------------------------------------
    if (rng() < 0.75) {
      const bridgeZ = aligned(9 + rng() * 26);
      const bridgeLen = 11.5 + rng() * 5.5;
      const bridgeDepth = 2.8 + rng() * 1.4;
      const bridgeH = 0.3;
      const bridgeX = aligned((rng() - 0.5) * 2.2);
      placePlate(bridgeX, bridgeH * 0.5, bridgeZ, bridgeLen, bridgeH, bridgeDepth, 0, pickPlate(), 0.8 + rng() * 0.12);
      const hx = bridgeX + (rng() < 0.5 ? -1 : 1) * (2.2 + rng() * 1.8);
      const hr = 1.12 + rng() * 0.34;
      placeOct(hx, bridgeH, bridgeZ, hr, 0.16, [1.02, 1.04, 1.08], 0.95 + rng() * 0.1);
      placeCore(hx, bridgeH + 0.16, bridgeZ, hr * 0.58);
      placeTrim(bridgeX - bridgeLen * 0.5 + 1.4, bridgeH + 0.035, bridgeZ - bridgeDepth * 0.5 + 0.24, bridgeLen * 0.32, 0.045, 0.16, trimAmber, 0.7);
      placeTrim(bridgeX + bridgeLen * 0.5 - 1.4, bridgeH + 0.035, bridgeZ + bridgeDepth * 0.5 - 0.24, bridgeLen * 0.32, 0.045, 0.16, trimAmber, 0.7);
      placeBeacon(bridgeX - bridgeLen * 0.5 + 0.5, bridgeH + 0.16, bridgeZ - bridgeDepth * 0.5 + 0.4, 0.18, beaconAmber);
      placeBeacon(bridgeX + bridgeLen * 0.5 - 0.5, bridgeH + 0.16, bridgeZ + bridgeDepth * 0.5 - 0.4, 0.18, beaconAmber);
    }

    // --- Octagonale Pads mit Kuppeln oder Schächten -----------------------------
    const padTotal = 2 + Math.floor(rng() * 2);
    for (let i = 0; i < padTotal; i++) {
      const side = rng() < 0.5 ? -1 : 1;
      const px = aligned(side * (5.6 + rng() * 4.6));
      const pz = aligned(5 + rng() * 34);
      const w = 3.2 + rng() * 1.7;
      const d = 3.0 + rng() * 1.6;
      const h = 0.46 + rng() * 0.26;
      placePlate(px, h * 0.5, pz, w, h, d, 0, pickPlate(), 0.86 + rng() * 0.16);
      placeTrim(px, h + 0.03, pz - d * 0.5 + 0.3, w * 0.66, 0.045, 0.14, trimAmber, 0.72);
      placeTrim(px, h + 0.03, pz + d * 0.5 - 0.3, w * 0.36, 0.045, 0.14, trimGrey, 0.9);
      placeBeacon(px - w * 0.5 + 0.24, h + 0.14, pz - d * 0.5 + 0.24, 0.17, beaconAmber, 0.9);
      placeBeacon(px + w * 0.5 - 0.24, h + 0.14, pz + d * 0.5 - 0.24, 0.17, beaconAmber, 0.75);

      const kind = rng();
      if (kind < 0.42) {
        const r = 0.95 + rng() * 0.42;
        const domeH = placeDome(px, h - 0.02, pz, r);
        placeBeacon(px, h + domeH + 0.08, pz, 0.16, beaconCyan, 0.9);
      } else if (kind < 0.82) {
        const r = 0.86 + rng() * 0.42;
        placeOct(px, h, pz, r, 0.14, [1.02, 1.04, 1.08], 0.92 + rng() * 0.12);
        placeCore(px, h + 0.14, pz, r * 0.58);
      }
    }

    // --- Große Bunkerplattform am Rand mit zwei Schächten ----------------------
    {
      const side = rng() < 0.5 ? -1 : 1;
      const bx = side * (13.2 + rng() * 2.4);
      const bz = aligned(8 + rng() * 28);
      const bw = 5.0 + rng() * 1.8;
      const bd = 4.0 + rng() * 1.8;
      const bh = 0.9 + rng() * 0.42;
      placePlate(bx, bh * 0.5, bz, bw, bh, bd, 0, pickPlate(), 0.84 + rng() * 0.14);
      for (let k = 0; k < 2; k++) {
        const hx = bx + (k === 0 ? -1 : 1) * bw * 0.2;
        const hz = bz + (rng() - 0.5) * bd * 0.3;
        const hr = 0.92 + rng() * 0.3;
        placeOct(hx, bh, hz, hr, 0.16, [1.02, 1.04, 1.08], 0.94 + rng() * 0.1);
        placeCore(hx, bh + 0.16, hz, hr * 0.58);
      }
      placeTrim(bx, bh + 0.03, bz - bd * 0.5 + 0.32, bw * 0.62, 0.045, 0.16, trimAmber, 0.74);
      placeBeacon(bx - side * (bw * 0.5 - 0.3), bh + 0.15, bz + bd * 0.5 - 0.3, 0.18, beaconAmber);
    }

    chunk.plateMesh.count = plateCount;
    chunk.domeMesh.count = domeCount;
    chunk.hatchMesh.count = hatchCount;
    chunk.coreMesh.count = coreCount;
    chunk.trimMesh.count = trimCount;
    chunk.beaconMesh.count = beaconCount;
    for (const mesh of [chunk.plateMesh, chunk.hatchMesh, chunk.trimMesh, chunk.beaconMesh]) {
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
    for (const mesh of [chunk.domeMesh, chunk.coreMesh]) {
      mesh.instanceMatrix.needsUpdate = true;
    }
  }

  private buildChunk(chunk: SceneryChunk, seed: number): void {
    if (this.zone.sceneryFamily === 'city') {
      this.buildCityChunk(chunk, seed);
      return;
    }
    chunk.plateMesh.count = 0;
    chunk.domeMesh.count = 0;
    chunk.hatchMesh.count = 0;
    chunk.coreMesh.count = 0;
    chunk.trimMesh.count = 0;
    chunk.beaconMesh.count = 0;
    const rng = mulberry32(seed);
    const zone = this.zone;
    const decks: DeckInfo[] = [];
    const beacons: PylonTop[] = [];
    let deckCount = 0;
    let blockCount = 0;
    let pylonCount = 0;
    let neonCount = 0;
    let rockCount = 0;
    let crystalCount = 0;

    const place = (
      mesh: THREE.InstancedMesh,
      index: number,
      x: number,
      y: number,
      z: number,
      sx: number,
      sy: number,
      sz: number,
      rotY = 0,
      rotZ = 0,
    ): void => {
      this.dummy.position.set(x, y, z);
      this.dummy.rotation.set(0, rotY, rotZ);
      this.dummy.scale.set(sx, sy, sz);
      this.dummy.updateMatrix();
      mesh.setMatrixAt(index, this.dummy.matrix);
    };

    const setTint = (mesh: THREE.InstancedMesh, index: number, tint: Rgb, mul = 1): void => {
      this.tmpColor.setRGB(tint[0] * mul, tint[1] * mul, tint[2] * mul);
      mesh.setColorAt(index, this.tmpColor);
    };

    const setNeon = (index: number, color: Rgb, mul: number): void => {
      this.tmpColor.setRGB(color[0] * mul, color[1] * mul, color[2] * mul);
      chunk.neonMesh.setColorAt(index, this.tmpColor);
    };

    // --- Decks (Korridorkanten + ferne Inseln) --------------------------------
    for (const side of [-1, 1]) {
      let cursor = rng() * 1.5;
      while (cursor < CHUNK_LENGTH - 6 && deckCount < DECK_CAP - 4) {
        const len = Math.min(CHUNK_LENGTH - cursor, 8.5 + rng() * 8.5);
        if (rng() < 0.86) {
          const inner = 15.3 + rng() * 2.0;
          const width = 6.2 + rng() * 5.8;
          const height = 0.55 + rng() * 0.4;
          const centerX = side * (inner + width * 0.5);
          const centerZ = cursor + len * 0.5;
          place(chunk.deckMesh, deckCount, centerX, height * 0.5 - 0.14, centerZ, width, height, len, (rng() - 0.5) * 0.045);
          setTint(chunk.deckMesh, deckCount, zone.deckTints[Math.floor(rng() * zone.deckTints.length)], 0.82 + rng() * 0.16);
          deckCount++;
          decks.push({
            side,
            innerX: side * inner,
            outerX: side * (inner + width),
            z0: cursor,
            z1: cursor + len,
            top: height - 0.14,
            far: false,
          });
        }
        cursor += len + 1.1 + rng() * 2.4;
      }

      const farIslands = 1 + (rng() < 0.55 ? 1 : 0);
      for (let i = 0; i < farIslands && deckCount < DECK_CAP; i++) {
        const inner = 31 + rng() * 12;
        const width = 9 + rng() * 10;
        const len = 10 + rng() * 11;
        const height = 0.45 + rng() * 0.35;
        const z0 = 2 + rng() * Math.max(1, CHUNK_LENGTH - len - 4);
        const centerX = side * (inner + width * 0.5);
        place(chunk.deckMesh, deckCount, centerX, height * 0.5 - 0.14, z0 + len * 0.5, width, height, len, (rng() - 0.5) * 0.12);
        setTint(chunk.deckMesh, deckCount, zone.deckTints[1 + Math.floor(rng() * (zone.deckTints.length - 1))], 0.6 + rng() * 0.2);
        deckCount++;
        decks.push({
          side,
          innerX: side * inner,
          outerX: side * (inner + width),
          z0,
          z1: z0 + len,
          top: height - 0.14,
          far: true,
        });
      }
    }

    // --- Blöcke / Gebäude auf den Decks ---------------------------------------
    for (const deck of decks) {
      const count = deck.far ? 2 : 2 + Math.floor(rng() * 3);
      const minX = Math.min(deck.innerX, deck.outerX);
      const maxX = Math.max(deck.innerX, deck.outerX);
      for (let i = 0; i < count && blockCount < BLOCK_CAP; i++) {
        const w = (deck.far ? 1.8 : 1.1) + rng() * (deck.far ? 3.8 : 3.2);
        const d = (deck.far ? 1.8 : 1.2) + rng() * 3.2;
        const xMin = minX + w * 0.5 + 0.45;
        const xMax = maxX - w * 0.5 - 0.45;
        const zMin = deck.z0 + d * 0.5 + 0.4;
        const zMax = deck.z1 - d * 0.5 - 0.4;
        if (xMax <= xMin || zMax <= zMin) continue;
        const x = xMin + rng() * (xMax - xMin);
        const z = zMin + rng() * (zMax - zMin);
        let h = deck.far ? 2.6 + rng() * 8.5 : 1.0 + rng() * 4.0;
        if (!deck.far && Math.abs(x) < 17.6) h = Math.min(h, 1.7);
        place(chunk.blockMesh, blockCount, x, deck.top + h * 0.5 - 0.02, z, w, h, d, (rng() - 0.5) * 0.45);
        setTint(chunk.blockMesh, blockCount, zone.blockTints[Math.floor(rng() * zone.blockTints.length)], 0.62 + rng() * 0.3);
        blockCount++;
      }
    }

    // --- Pylone + Leuchtstreifen + Beacons ------------------------------------
    for (const deck of decks) {
      if (pylonCount >= PYLON_CAP) break;
      if (!deck.far && rng() < 0.28) continue;
      if (deck.far && rng() < 0.3) continue;
      const z0 = deck.z0 + 1.8;
      const z1 = deck.z1 - 1.8;
      if (z1 <= z0) continue;
      const z = z0 + rng() * (z1 - z0);
      const h = deck.far ? 6.0 + rng() * 8.0 : 4.4 + rng() * 5.6;
      const w = 0.62 + rng() * 0.5;
      const dirToCenter = deck.side;
      const innerEdge = deck.side > 0 ? deck.innerX : deck.innerX;
      const x = innerEdge - dirToCenter * (0.9 + rng() * 1.3);
      place(chunk.pylonMesh, pylonCount, x, deck.top + h * 0.5, z, w, h, w, rng() * 0.5);
      setTint(chunk.pylonMesh, pylonCount, zone.deckTints[Math.floor(rng() * zone.deckTints.length)], 0.7 + rng() * 0.22);
      pylonCount++;
      beacons.push({ x, y: deck.top + h, z, side: deck.side });

      const color = zone.neonPalette[Math.floor(rng() * zone.neonPalette.length)];
      if (neonCount < NEON_CAP) {
        const stripH = h * (0.42 + rng() * 0.25);
        place(chunk.neonMesh, neonCount, x - dirToCenter * (w * 0.5 + 0.08), deck.top + h * (0.48 + rng() * 0.1), z, 0.1, stripH, 0.18);
        setNeon(neonCount, color, 0.6 + rng() * 0.2);
        neonCount++;
      }
      if (neonCount < NEON_CAP) {
        place(chunk.neonMesh, neonCount, x, deck.top + h + 0.1, z, w * 0.72, 0.18, w * 0.72);
        setNeon(neonCount, color, 0.92 + rng() * 0.14);
        neonCount++;
      }
    }

    for (const deck of decks) {
      if (deck.far || neonCount >= NEON_CAP) continue;
      const len = deck.z1 - deck.z0;
      if (len < 5) continue;
      const railColor = rng() < 0.5 ? zone.neonPalette[0] : rng() < 0.6 ? zone.neonPalette[3] : zone.neonPalette[1];
      place(chunk.neonMesh, neonCount, deck.innerX + deck.side * 0.16, deck.top + 0.08, (deck.z0 + deck.z1) * 0.5, 0.16, 0.08, len * 0.72);
      setNeon(neonCount, railColor, 0.36 + rng() * 0.1);
      neonCount++;
      if (rng() < 0.45 && neonCount < NEON_CAP) {
        place(chunk.neonMesh, neonCount, deck.innerX + deck.side * 0.18, deck.top + 0.07, deck.z0 + len * (0.25 + rng() * 0.5), 0.42, 0.09, 0.42);
        setNeon(neonCount, zone.neonPalette[rng() < 0.65 ? 0 : 1], 0.82 + rng() * 0.1);
        neonCount++;
      }
    }

    // --- Zonenspezifische Kulisse: Felsbrocken / Alien-Kristalle --------------
    if (zone.sceneryFamily === 'asteroid') {
      const rockTotal = 9 + Math.floor(rng() * 4);
      for (let i = 0; i < rockTotal && rockCount < ROCK_CAP; i++) {
        const side = rng() < 0.5 ? -1 : 1;
        const x = side * (10.2 + rng() * 20);
        const y = 1.4 + rng() * 12.5;
        const z = rng() * CHUNK_LENGTH;
        const size = 0.65 + Math.pow(rng(), 1.6) * 2.55;
        this.dummy.position.set(x, y, z);
        this.dummy.rotation.set(rng() * Math.PI * 2, rng() * Math.PI * 2, rng() * Math.PI * 2);
        this.dummy.scale.set(size * (0.8 + rng() * 0.45), size * (0.62 + rng() * 0.5), size * (0.8 + rng() * 0.45));
        this.dummy.updateMatrix();
        chunk.rockMesh.setMatrixAt(rockCount, this.dummy.matrix);
        setTint(chunk.rockMesh, rockCount, zone.rockTints[Math.floor(rng() * zone.rockTints.length)], 0.72 + rng() * 0.38);
        rockCount++;
      }
    } else if (zone.sceneryFamily === 'planet') {
      const crystalTotal = 9 + Math.floor(rng() * 4);
      for (let i = 0; i < crystalTotal && crystalCount < CRYSTAL_CAP; i++) {
        const side = rng() < 0.5 ? -1 : 1;
        const x = side * (11.2 + rng() * 10.5);
        const z = rng() * CHUNK_LENGTH;
        const h = 2.0 + rng() * 3.8;
        const w = 0.34 + rng() * 0.55;
        this.dummy.position.set(x, 0.35 + h * 0.5, z);
        this.dummy.rotation.set((rng() - 0.5) * 0.25, rng() * Math.PI * 2, (rng() - 0.5) * 0.45);
        this.dummy.scale.set(w, h * 0.5, w);
        this.dummy.updateMatrix();
        chunk.crystalMesh.setMatrixAt(crystalCount, this.dummy.matrix);
        setTint(
          chunk.crystalMesh,
          crystalCount,
          zone.crystalColors[Math.floor(rng() * zone.crystalColors.length)],
          0.52 + rng() * 0.26,
        );
        crystalCount++;
      }
    }

    // --- Chunk-Beams an den korridor-nahen Pylonen ----------------------------
    beacons.sort((a, b) => Math.abs(a.x) - Math.abs(b.x));
    for (let i = 0; i < chunk.beams.length; i++) {
      const beam = chunk.beams[i];
      const top = beacons[Math.min(i, Math.max(0, beacons.length - 1))];
      if (!top) {
        beam.hasAnchor = false;
        beam.mesh.visible = false;
        continue;
      }
      beam.hasAnchor = true;
      beam.mesh.visible = this.chunkBeamsEnabled;
      beam.apex.set(top.x - top.side * 0.1, top.y + 0.1, top.z);
      beam.targetX = top.side * (4.2 + rng() * 5.8);
      beam.targetZ = Math.max(-12, Math.min(CHUNK_LENGTH + 6, top.z - 5 - rng() * 11));
      beam.phase = rng() * Math.PI * 2;
      beam.sway = 2.2 + rng() * 2.2;
      beam.radius = 2.2 + rng() * 1.2;
      const color = zone.beamColors[i % zone.beamColors.length];
      const material = beam.mesh.material as THREE.ShaderMaterial;
      material.uniforms.uColor.value.copy(hdrColor(color));
      material.uniforms.uPhase.value = beam.phase;
      material.uniforms.uSeed.value = seed * 0.37 + i * 3.1;
    }

    chunk.deckMesh.count = deckCount;
    chunk.blockMesh.count = blockCount;
    chunk.pylonMesh.count = pylonCount;
    chunk.neonMesh.count = neonCount;
    chunk.rockMesh.count = rockCount;
    chunk.crystalMesh.count = crystalCount;

    for (const mesh of [chunk.deckMesh, chunk.blockMesh, chunk.pylonMesh, chunk.neonMesh, chunk.rockMesh, chunk.crystalMesh]) {
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }
}
