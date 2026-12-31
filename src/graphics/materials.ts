import * as THREE from 'three';
import type { PBRKind, PBRSet } from './textures';
import { withRepeat } from './textures';

export function hdrColor(rgb: readonly [number, number, number]): THREE.Color {
  return new THREE.Color().setRGB(rgb[0], rgb[1], rgb[2]);
}

interface PbrOptions {
  tint?: number;
  emissiveIntensity?: number;
  normalScale?: number;
  envMapIntensity?: number;
  metalness?: number;
  roughness?: number;
}

export class MaterialLibrary {
  readonly textures: Record<PBRKind, PBRSet>;

  readonly hull: THREE.MeshStandardMaterial;
  readonly hullWing: THREE.MeshStandardMaterial;
  readonly enemyHull: THREE.MeshStandardMaterial;
  readonly enemyXeno: THREE.MeshStandardMaterial;
  readonly enemyAccent: THREE.MeshStandardMaterial;
  /** Klassische Xenon-1988-Gegner: gelb-orange Darts und grauer Stahl. */
  readonly classicGold: THREE.MeshStandardMaterial;
  readonly classicOrange: THREE.MeshStandardMaterial;
  readonly classicSteel: THREE.MeshStandardMaterial;
  readonly deck: THREE.MeshStandardMaterial;
  readonly block: THREE.MeshStandardMaterial;
  readonly pylon: THREE.MeshStandardMaterial;
  readonly bossHull: THREE.MeshStandardMaterial;
  readonly bossCore: THREE.MeshStandardMaterial;
  readonly ringMetal: THREE.MeshStandardMaterial;
  readonly darkMetal: THREE.MeshStandardMaterial;
  readonly gunMetal: THREE.MeshStandardMaterial;
  readonly cockpit: THREE.MeshPhysicalMaterial;

  readonly glowCyan: THREE.MeshBasicMaterial;
  readonly glowMagenta: THREE.MeshBasicMaterial;
  readonly glowAmber: THREE.MeshBasicMaterial;
  readonly glowWhite: THREE.MeshBasicMaterial;
  readonly glowGreen: THREE.MeshBasicMaterial;
  readonly glowViolet: THREE.MeshBasicMaterial;
  readonly glowCyanSolid: THREE.MeshBasicMaterial;
  readonly glowMagentaSolid: THREE.MeshBasicMaterial;
  readonly glowAmberSolid: THREE.MeshBasicMaterial;
  readonly glowGreenSolid: THREE.MeshBasicMaterial;
  readonly neonStrip: THREE.MeshBasicMaterial;

  constructor(textures: Record<PBRKind, PBRSet>) {
    this.textures = textures;

    this.hull = this.pbr('hull', 0.52, 0.52, {
      emissiveIntensity: 2.5,
      normalScale: 1.15,
      tint: 0xe9f1ff,
      envMapIntensity: 1.35,
      metalness: 0.85,
      roughness: 0.9,
    });
    this.hullWing = this.pbr('hull', 0.68, 0.68, {
      emissiveIntensity: 2.9,
      tint: 0xdde8ff,
      normalScale: 1.18,
      envMapIntensity: 1.4,
      metalness: 0.85,
    });
    this.enemyHull = this.pbr('hull', 1.0, 1.0, {
      emissiveIntensity: 2.0,
      tint: 0xe8e2fb,
      envMapIntensity: 1.3,
      metalness: 0.82,
      roughness: 0.9,
    });
    this.enemyXeno = this.pbr('xeno', 1.0, 1.0, {
      emissiveIntensity: 1.95,
      tint: 0xf1dcff,
      envMapIntensity: 1.3,
      metalness: 0.82,
      roughness: 0.92,
    });
    this.enemyAccent = this.pbr('xeno', 1.0, 1.0, {
      emissiveIntensity: 1.55,
      tint: 0xff7cc0,
      envMapIntensity: 1.25,
      metalness: 0.78,
    });

    // Klassische Gegner: lackiertes Metall ohne dunkle Albedo-Map, damit die
    // gelb-orangen Darts und grauen Gleiter wie im Original leuchten.
    const classicTex = withRepeat(this.textures.hull, 1.6, 1.6, 'hull');
    const classicBase = {
      normalMap: classicTex.normalMap,
      normalScale: new THREE.Vector2(1.05, 1.05),
      roughnessMap: classicTex.ormMap,
      metalnessMap: classicTex.ormMap,
      roughness: 1,
      metalness: 1,
      envMapIntensity: 1.15,
    };
    this.classicGold = new THREE.MeshStandardMaterial({
      ...classicBase,
      color: 0xffc133,
      emissive: 0x8a3600,
      emissiveIntensity: 0.45,
      metalness: 0.55,
      roughness: 0.62,
    });
    this.classicGold.name = 'classic-gold';
    this.classicOrange = new THREE.MeshStandardMaterial({
      ...classicBase,
      color: 0xff6d1a,
      emissive: 0x8f2600,
      emissiveIntensity: 0.5,
      metalness: 0.48,
      roughness: 0.56,
    });
    this.classicOrange.name = 'classic-orange';
    this.classicSteel = new THREE.MeshStandardMaterial({
      ...classicBase,
      color: 0xbfc9d8,
      emissive: 0x141c2c,
      emissiveIntensity: 0.25,
      metalness: 0.9,
      roughness: 0.46,
      envMapIntensity: 1.45,
    });
    this.classicSteel.name = 'classic-steel';

    // Szenarie bleibt kühl und tritt gegenüber Spieler (Cyan/Weiß) und Gegnern (Warmtöne) zurück.
    this.deck = this.pbr('deck', 0.95, 0.95, {
      emissiveIntensity: 1.55,
      tint: 0x9ab1d8,
      envMapIntensity: 1.0,
      metalness: 0.86,
      roughness: 0.95,
    });
    this.block = this.pbr('deck', 1.05, 1.05, {
      emissiveIntensity: 1.35,
      tint: 0x8598c2,
      envMapIntensity: 0.95,
      metalness: 0.86,
      roughness: 0.95,
    });
    this.pylon = this.pbr('hull', 1.25, 1.25, {
      emissiveIntensity: 1.5,
      tint: 0x90a6ce,
      envMapIntensity: 1.0,
      metalness: 0.86,
      roughness: 0.95,
    });

    this.bossHull = this.pbr('obsidian', 1.45, 1.05, {
      emissiveIntensity: 1.65,
      tint: 0xd7c9f0,
      normalScale: 1.2,
      envMapIntensity: 1.35,
      metalness: 0.84,
      roughness: 0.95,
    });
    this.bossCore = this.pbr('xeno', 1.8, 1.25, {
      emissiveIntensity: 1.9,
      tint: 0xffd7f2,
      normalScale: 1.15,
      envMapIntensity: 1.35,
      metalness: 0.82,
      roughness: 0.95,
    });
    this.ringMetal = this.pbr('obsidian', 3.2, 1.0, {
      emissiveIntensity: 1.45,
      tint: 0xd0c4f0,
      envMapIntensity: 1.4,
      metalness: 0.84,
      roughness: 0.95,
    });

    this.darkMetal = new THREE.MeshStandardMaterial({
      color: 0x16233a,
      metalness: 0.9,
      roughness: 0.3,
      envMapIntensity: 1.35,
    });
    this.gunMetal = new THREE.MeshStandardMaterial({
      color: 0x2a3a52,
      metalness: 0.86,
      roughness: 0.34,
      envMapIntensity: 1.3,
    });
    this.cockpit = new THREE.MeshPhysicalMaterial({
      color: 0x082235,
      metalness: 0.45,
      roughness: 0.06,
      clearcoat: 1,
      clearcoatRoughness: 0.04,
      envMapIntensity: 1.9,
      emissive: 0x1c7fa6,
      emissiveIntensity: 0.55,
    });

    this.glowCyan = this.glow([0.28, 2.3, 3.2], true);
    this.glowMagenta = this.glow([3.2, 0.35, 1.7], true);
    this.glowAmber = this.glow([3.6, 1.45, 0.32], true);
    this.glowWhite = this.glow([2.6, 3.1, 3.5], false);
    this.glowGreen = this.glow([0.45, 2.7, 1.35], true);
    this.glowViolet = this.glow([1.35, 0.55, 3.4], true);
    this.glowCyanSolid = this.solid([0.35, 2.35, 3.1]);
    this.glowMagentaSolid = this.solid([3.25, 0.45, 1.7]);
    this.glowAmberSolid = this.solid([3.6, 1.5, 0.34]);
    this.glowGreenSolid = this.solid([0.5, 2.8, 1.4]);
    this.neonStrip = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      blending: THREE.AdditiveBlending,
      transparent: true,
      depthWrite: false,
      fog: false,
    });
  }

  private pbr(kind: PBRKind, repeatX: number, repeatY: number, options: PbrOptions = {}): THREE.MeshStandardMaterial {
    const t = withRepeat(this.textures[kind], repeatX, repeatY, kind);
    const ns = options.normalScale ?? 1;
    const material = new THREE.MeshStandardMaterial({
      map: t.map,
      normalMap: t.normalMap,
      normalScale: new THREE.Vector2(ns, ns),
      roughnessMap: t.ormMap,
      metalnessMap: t.ormMap,
      aoMap: t.ormMap,
      aoMapIntensity: 0.9,
      roughness: options.roughness ?? 1,
      metalness: options.metalness ?? 1,
      color: options.tint ?? 0xffffff,
      emissive: 0xffffff,
      emissiveMap: t.emissiveMap,
      emissiveIntensity: options.emissiveIntensity ?? 2.5,
      envMapIntensity: options.envMapIntensity ?? 1.05,
    });
    material.name = `${kind}-pbr-${repeatX}`;
    return material;
  }

  private glow(rgb: readonly [number, number, number], additive: boolean): THREE.MeshBasicMaterial {
    const material = new THREE.MeshBasicMaterial({
      color: hdrColor(rgb),
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      transparent: additive,
      depthWrite: !additive,
      toneMapped: true,
      fog: false,
    });
    material.name = additive ? 'hdr-glow-additive' : 'hdr-glow-solid';
    return material;
  }

  private solid(rgb: readonly [number, number, number]): THREE.MeshBasicMaterial {
    const material = new THREE.MeshBasicMaterial({
      color: hdrColor(rgb),
      toneMapped: true,
    });
    material.name = 'hdr-emissive-solid';
    return material;
  }
}
