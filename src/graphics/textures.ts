import * as THREE from 'three';

export type PBRKind = 'hull' | 'xeno' | 'deck' | 'obsidian';

export interface PBRSet {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  ormMap: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
}

const SIZE = 512;

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function sstep(a: number, b: number, x: number): number {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}

function mix(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function hash2(ix: number, iy: number, seed: number): number {
  let h = Math.imul(ix, 374761393) ^ Math.imul(iy, 668265263) ^ Math.imul(seed, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

function vnoise(u: number, v: number, period: number, seed: number): number {
  const x = u * period;
  const y = v * period;
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const px0 = ((x0 % period) + period) % period;
  const py0 = ((y0 % period) + period) % period;
  const px1 = (px0 + 1) % period;
  const py1 = (py0 + 1) % period;
  const a = hash2(px0, py0, seed);
  const b = hash2(px1, py0, seed);
  const c = hash2(px0, py1, seed);
  const d = hash2(px1, py1, seed);
  return mix(mix(a, b, sx), mix(c, d, sx), sy);
}

function fbm(u: number, v: number, seed: number, period: number, octaves: number): number {
  let sum = 0;
  let norm = 0;
  let amp = 0.5;
  let p = period;
  for (let o = 0; o < octaves; o++) {
    sum += vnoise(u, v, p, seed + o * 131) * amp;
    norm += amp;
    amp *= 0.5;
    p *= 2;
  }
  return sum / norm;
}

interface Texel {
  h: number;
  r: number;
  g: number;
  b: number;
  rough: number;
  metal: number;
  ao: number;
  er: number;
  eg: number;
  eb: number;
}

const CYAN_E: readonly [number, number, number] = [72, 232, 255];
const MAGENTA_E: readonly [number, number, number] = [255, 62, 165];
const AMBER_E: readonly [number, number, number] = [255, 158, 58];

function addGlow(t: Texel, c: readonly [number, number, number], amount: number): void {
  t.er += c[0] * amount;
  t.eg += c[1] * amount;
  t.eb += c[2] * amount;
}

interface PlateInfo {
  ix: number;
  iy: number;
  fx: number;
  fy: number;
  lx: number;
  ly: number;
  cw: number;
  ch: number;
  d: number;
  seam: number;
  bevel: number;
  rivet: number;
  seamBand: number;
  dash: number;
  rim: number;
  cellA: number;
  cellB: number;
  n1: number;
  n2: number;
  along: number;
}

function plate(u: number, v: number, cols: number, rows: number, seed: number): PlateInfo {
  const cu = u * cols;
  const cv = v * rows;
  const ix = Math.floor(cu) % cols;
  const iy = Math.floor(cv) % rows;
  const fx = cu - Math.floor(cu);
  const fy = cv - Math.floor(cv);
  const cw = SIZE / cols;
  const ch = SIZE / rows;
  const lx = fx * cw;
  const ly = fy * ch;
  const ex = Math.min(lx, cw - lx);
  const ey = Math.min(ly, ch - ly);
  const d = Math.min(ex, ey);
  const cellA = hash2(ix, iy, seed + 17);
  const cellB = hash2(ix, iy, seed + 53);
  const seam = 1 - sstep(1.5, 5.2, d);
  const bevel = sstep(3.5, 15.0, d);
  const rivetOff = Math.min(13, cw * 0.16);
  let rv = 99;
  if (cellB > 0.28) {
    rv = Math.min(
      Math.hypot(lx - rivetOff, ly - rivetOff),
      Math.hypot(lx - (cw - rivetOff), ly - rivetOff),
      Math.hypot(lx - rivetOff, ly - (ch - rivetOff)),
      Math.hypot(lx - (cw - rivetOff), ly - (ch - rivetOff)),
    );
  }
  const rivet = 1 - sstep(2.2, 5.4, rv);
  const seamBand = sstep(3.3, 4.6, d) * (1 - sstep(5.7, 7.2, d));
  const along = ex < ey ? ly : lx;
  const dash = sstep(-0.35, 0.15, Math.sin(along * 0.19 + cellA * 19.0));
  const rim = sstep(5.2, 8.0, d) * (1 - sstep(8.0, 12.5, d));
  const n1 = fbm(u, v, seed + 5, 4, 3);
  const n2 = fbm(u, v, seed + 137, 16, 2);
  return { ix, iy, fx, fy, lx, ly, cw, ch, d, seam, bevel, rivet, seamBand, dash, rim, cellA, cellB, n1, n2, along };
}

function hullTexel(u: number, v: number, seed: number, t: Texel): void {
  const p = plate(u, v, 4, 4, seed);
  const accent = p.cellB > 0.83;
  t.h = p.bevel * (0.34 + p.cellA * 0.14) + p.n1 * 0.1 + p.n2 * 0.045 + p.rivet * 0.22;

  let tone = 0.56 + p.cellA * 0.22 - p.seam * 0.34 + (p.n1 - 0.5) * 0.25 + (p.n2 - 0.5) * 0.1 + p.bevel * 0.06;
  tone -= p.rivet * 0.07;
  const base = accent ? [46, 122, 138] : [76, 98, 136];
  const groove = 1 - p.seam * 0.52;
  t.r = base[0] * (tone + 0.44) * groove + p.rim * 30 + p.rivet * 14;
  t.g = base[1] * (tone + 0.44) * groove + p.rim * 36 + p.rivet * 16;
  t.b = base[2] * (tone + 0.44) * groove + p.rim * 42 + p.rivet * 18;

  t.rough = 0.32 + p.n2 * 0.22 + p.seam * 0.34 + p.cellA * 0.06 - (accent ? 0.03 : 0) - p.rivet * 0.05;
  t.metal = 0.82 - p.seam * 0.34 - p.rivet * 0.05;
  t.ao = 1 - p.seam * 0.5 - p.rivet * 0.14;

  const glow = p.seamBand * p.dash * (p.cellA > 0.66 ? 1 : 0);
  addGlow(t, accent ? AMBER_E : CYAN_E, glow * (accent ? 0.9 : 0.78));
  if (accent) addGlow(t, CYAN_E, p.seamBand * (1 - p.dash) * 0.2);
}

function xenoTexel(u: number, v: number, seed: number, t: Texel): void {
  const p = plate(u, v, 3, 3, seed);
  const veinField = Math.abs(fbm(u + 0.13, v + 0.41, seed + 301, 5, 3) - 0.5) * 2;
  const vein = 1 - sstep(0.025, 0.125, veinField);
  const purple = p.cellB > 0.62;

  t.h = p.bevel * (0.28 + p.cellA * 0.16) + p.n1 * 0.22 + p.n2 * 0.07 + vein * 0.16 + p.rivet * 0.14;

  const tone = 0.46 + p.cellA * 0.26 - p.seam * 0.28 + (p.n1 - 0.5) * 0.38 + vein * 0.2 + (p.n2 - 0.5) * 0.1;
  const base = purple ? [104, 56, 130] : [48, 72, 126];
  const groove = 1 - p.seam * 0.34;
  t.r = base[0] * (tone + 0.46) * groove + vein * 26 + p.rim * 20;
  t.g = base[1] * (tone + 0.46) * groove + vein * 8 + p.rim * 24;
  t.b = base[2] * (tone + 0.46) * groove + vein * 34 + p.rim * 30;

  const cdx = p.lx - p.cw * 0.5;
  const cdy = p.ly - p.ch * 0.5;
  const cr = Math.hypot(cdx, cdy);
  const coreSel = p.cellA > 0.52 || purple;
  const core = coreSel ? 1 - sstep(4.5, 11.0, cr) : 0;
  const coreRing = coreSel ? 1 - sstep(1.4, 3.4, Math.abs(cr - 25.0)) : 0;
  t.h += core * 0.24 + coreRing * 0.14;

  t.rough = 0.36 + p.n2 * 0.26 + p.seam * 0.24 - vein * 0.1 - core * 0.08;
  t.metal = 0.46 + p.cellA * 0.16 - p.seam * 0.22 + core * 0.2;
  t.ao = 1 - p.seam * 0.46 - vein * 0.12 - coreRing * 0.15;

  const coreColor = purple ? MAGENTA_E : CYAN_E;
  addGlow(t, coreColor, core * 0.88 + coreRing * 0.58);
  const veinGlow = (1 - sstep(0.008, 0.05, veinField)) * sstep(0.44, 0.68, fbm(u, v, seed + 777, 3, 2));
  addGlow(t, MAGENTA_E, veinGlow * 0.85);
  addGlow(t, coreColor, p.seamBand * p.dash * (p.cellA > 0.6 ? 0.55 : 0));
}

function deckTexel(u: number, v: number, seed: number, t: Texel): void {
  const p = plate(u, v, 4, 2, seed);
  const puddleField = fbm(u, v, seed + 911, 3, 3);
  const puddle = sstep(0.57, 0.73, puddleField);
  const hazard = p.cellB > 0.86;

  t.h = p.bevel * (0.3 + p.cellA * 0.1) + p.n1 * 0.08 + p.n2 * 0.05 + p.rivet * 0.2 - puddle * 0.06;

  const tone = 0.54 + p.cellA * 0.2 - p.seam * 0.36 + (p.n1 - 0.5) * 0.28 + (p.n2 - 0.5) * 0.09;
  const base = p.cellB > 0.7 ? [42, 86, 114] : [36, 58, 92];
  let r = base[0] * (tone + 0.44);
  let g = base[1] * (tone + 0.44);
  let b = base[2] * (tone + 0.44);

  if (hazard) {
    const band = Math.sin((p.lx + p.ly) * 0.115) > 0;
    if (band) {
      r = 178 * (tone + 0.34);
      g = 102 * (tone + 0.34);
      b = 28 * (tone + 0.28);
    }
  }

  const groove = 1 - p.seam * 0.5;
  const wet = 1 - puddle * 0.28;
  t.r = (r * groove + p.rim * 22) * wet;
  t.g = (g * groove + p.rim * 26) * wet;
  t.b = (b * groove + p.rim * 32) * wet;

  t.rough = 0.34 + p.n2 * 0.25 + p.seam * 0.3 + p.cellA * 0.08;
  t.rough = mix(t.rough, 0.08, puddle * 0.82);
  t.metal = mix(0.66 - p.seam * 0.34, 0.36, puddle * 0.55);
  t.ao = 1 - p.seam * 0.46 - p.rivet * 0.12;

  const conduitMask = p.cellA > 0.56 ? 1 : 0;
  const conduit = conduitMask * (1 - sstep(1.6, 4.0, Math.abs(p.ly - p.ch * 0.5))) * sstep(-0.3, 0.15, Math.sin(p.lx * 0.27 + p.cellB * 12));
  addGlow(t, CYAN_E, conduit * (0.52 + p.cellA * 0.3));
  if (hazard) {
    const edge = 1 - sstep(1.6, 4.5, Math.min(p.ly, p.ch - p.ly));
    addGlow(t, AMBER_E, edge * sstep(-0.4, 0.2, Math.sin(p.lx * 0.16)));
  }
  addGlow(t, CYAN_E, p.seamBand * p.dash * (p.cellA > 0.74 ? 0.3 : 0));
}

function obsidianTexel(u: number, v: number, seed: number, t: Texel): void {
  const p = plate(u, v, 2, 2, seed);
  const crackField = fbm(u, v, seed + 401, 6, 2);
  const crack = p.seam * (0.55 + 0.45 * sstep(0.34, 0.66, crackField));

  t.h = p.bevel * 0.32 + p.n1 * 0.09 + p.n2 * 0.04 + p.rivet * 0.15;

  const tone = 0.5 + p.cellA * 0.3 - p.seam * 0.4 + (p.n1 - 0.5) * 0.22;
  const base = p.cellB > 0.78 ? [84, 48, 110] : [44, 48, 78];
  const groove = 1 - p.seam * 0.56;
  t.r = base[0] * (tone + 0.47) * groove + p.rim * 28 + p.rivet * 12;
  t.g = base[1] * (tone + 0.47) * groove + p.rim * 30 + p.rivet * 13;
  t.b = base[2] * (tone + 0.47) * groove + p.rim * 38 + p.rivet * 16;

  t.rough = 0.24 + p.n2 * 0.2 + p.seam * 0.34 + p.cellA * 0.05;
  t.metal = 0.86 - p.seam * 0.34;
  t.ao = 1 - p.seam * 0.65 - p.rivet * 0.1;

  const crackNoise = fbm(u, v, seed + 509, 4, 2);
  const crackGlow = (1 - sstep(0.9, 4.0, p.d)) * sstep(0.4, 0.58, crackNoise) * (p.cellA > 0.22 ? 1 : 0);
  addGlow(t, MAGENTA_E, crackGlow * 0.95);

  const cdx = p.lx - p.cw * 0.5;
  const cdy = p.ly - p.ch * 0.5;
  const cr = Math.hypot(cdx, cdy);
  if (p.cellB > 0.52) {
    const ring = 1 - sstep(1.4, 4.0, Math.abs(cr - 52.0));
    const core = 1 - sstep(5.0, 13.0, cr);
    addGlow(t, p.cellA > 0.62 ? AMBER_E : CYAN_E, ring * 0.72 + core * 0.36);
    t.h += ring * 0.12 + core * 0.16;
  }
  addGlow(t, CYAN_E, p.seamBand * p.dash * (p.cellA > 0.7 ? 0.5 : 0));
  addGlow(t, MAGENTA_E, crack * 0.25);
}

function generatePBR(kind: PBRKind, seed: number, anisotropy: number): PBRSet {
  const height = new Float32Array(SIZE * SIZE);
  const albedo = new Uint8ClampedArray(SIZE * SIZE * 4);
  const orm = new Uint8ClampedArray(SIZE * SIZE * 4);
  const emissive = new Uint8ClampedArray(SIZE * SIZE * 4);
  const texel: Texel = { h: 0, r: 0, g: 0, b: 0, rough: 0.5, metal: 0.5, ao: 1, er: 0, eg: 0, eb: 0 };

  for (let y = 0; y < SIZE; y++) {
    const v = (y + 0.5) / SIZE;
    for (let x = 0; x < SIZE; x++) {
      const u = (x + 0.5) / SIZE;
      texel.h = 0;
      texel.r = 0;
      texel.g = 0;
      texel.b = 0;
      texel.rough = 0.5;
      texel.metal = 0.5;
      texel.ao = 1;
      texel.er = 0;
      texel.eg = 0;
      texel.eb = 0;

      if (kind === 'hull') hullTexel(u, v, seed, texel);
      else if (kind === 'xeno') xenoTexel(u, v, seed, texel);
      else if (kind === 'deck') deckTexel(u, v, seed, texel);
      else obsidianTexel(u, v, seed, texel);

      const i = y * SIZE + x;
      height[i] = texel.h;
      const c = i * 4;
      albedo[c] = texel.r;
      albedo[c + 1] = texel.g;
      albedo[c + 2] = texel.b;
      albedo[c + 3] = 255;

      orm[c] = texel.ao * 255;
      orm[c + 1] = clamp01(texel.rough) * 255;
      orm[c + 2] = clamp01(texel.metal) * 255;
      orm[c + 3] = 255;

      emissive[c] = texel.er;
      emissive[c + 1] = texel.eg;
      emissive[c + 2] = texel.eb;
      emissive[c + 3] = 255;
    }
  }

  const normal = new Uint8ClampedArray(SIZE * SIZE * 4);
  const strength = kind === 'xeno' ? 4.4 : kind === 'obsidian' ? 4.8 : 5.4;
  const at = (x: number, y: number): number => height[((y + SIZE) % SIZE) * SIZE + ((x + SIZE) % SIZE)];
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const dx = (at(x + 1, y) - at(x - 1, y)) * strength;
      const dy = (at(x, y + 1) - at(x, y - 1)) * strength;
      const nx = -dx;
      const ny = dy;
      const nz = 1;
      const inv = 1 / Math.hypot(nx, ny, nz);
      const c = (y * SIZE + x) * 4;
      normal[c] = (nx * inv * 0.5 + 0.5) * 255;
      normal[c + 1] = (ny * inv * 0.5 + 0.5) * 255;
      normal[c + 2] = (nz * inv * 0.5 + 0.5) * 255;
      normal[c + 3] = 255;
    }
  }

  const make = (data: Uint8ClampedArray, srgb: boolean, label: string): THREE.CanvasTexture => {
    const canvas = document.createElement('canvas');
    canvas.width = SIZE;
    canvas.height = SIZE;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('2D canvas context unavailable');
    const pixels = new Uint8ClampedArray(data.length);
    pixels.set(data);
    ctx.putImageData(new ImageData(pixels, SIZE, SIZE), 0, 0);
    const texture = new THREE.CanvasTexture(canvas);
    texture.name = `${kind}:${label}`;
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    texture.anisotropy = anisotropy;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.needsUpdate = true;
    return texture;
  };

  return {
    map: make(albedo, true, 'albedo'),
    normalMap: make(normal, false, 'normal'),
    ormMap: make(orm, false, 'orm'),
    emissiveMap: make(emissive, true, 'emissive'),
  };
}

export function createPBRTextureLibrary(maxAnisotropy: number): Record<PBRKind, PBRSet> {
  const anisotropy = Math.min(8, maxAnisotropy);
  return {
    hull: generatePBR('hull', 1701, anisotropy),
    xeno: generatePBR('xeno', 2718, anisotropy),
    deck: generatePBR('deck', 3141, anisotropy),
    obsidian: generatePBR('obsidian', 4242, anisotropy),
  };
}

export function withRepeat(set: PBRSet, rx: number, ry: number, label = ''): PBRSet {
  const clone = (texture: THREE.CanvasTexture): THREE.CanvasTexture => {
    const t = texture.clone();
    t.repeat.set(rx, ry);
    t.name = `${texture.name}:${label}@${rx}x${ry}`;
    t.needsUpdate = true;
    return t;
  };
  return {
    map: clone(set.map),
    normalMap: clone(set.normalMap),
    ormMap: clone(set.ormMap),
    emissiveMap: clone(set.emissiveMap),
  };
}
