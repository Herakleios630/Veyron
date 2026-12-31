import * as THREE from 'three';
import type { Rgb } from '../../game/constants';
import { mulberry32 } from '../InstancedMotes';
import {
  CITY_BEACON_CAP,
  CITY_TILE,
  CITY_TRIM_CAP,
  CORE_CAP,
  DOME_CAP,
  HATCH_CAP,
  PLATE_CAP,
  type SceneryChunk,
} from './sceneryTypes';

  /**
   * Xenon-Stadt (Welt 1): blaue Platten werden von der CitySurface geliefert;
   * hier entstehen die grauen, genieteten Metallstraßen, octagonalen Pads,
   * Kuppeln, dunklen Schächte, Warnmarkierungen und Beacons im Stil von 1988.
   */
export interface CityChunkContext {
  dummy: THREE.Object3D;
  tmpColor: THREE.Color;
}

export function buildCityChunk(ctx: CityChunkContext, chunk: SceneryChunk, seed: number): void {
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
      ctx.tmpColor.setRGB(rgb[0] * mul, rgb[1] * mul, rgb[2] * mul);
      mesh.setColorAt(index, ctx.tmpColor);
    };
    const aligned = (v: number): number => Math.round(v / (CITY_TILE * 0.5)) * (CITY_TILE * 0.5);
    const pickPlate = (): Rgb => plateTints[Math.floor(rng() * plateTints.length)];

    const placePlate = (x: number, y: number, z: number, sx: number, sy: number, sz: number, rotY: number, tint: Rgb, mul = 1): void => {
      if (plateCount >= PLATE_CAP) return;
      ctx.dummy.position.set(x, y, z);
      ctx.dummy.rotation.set(0, rotY, 0);
      ctx.dummy.scale.set(sx, sy, sz);
      ctx.dummy.updateMatrix();
      chunk.plateMesh.setMatrixAt(plateCount, ctx.dummy.matrix);
      tintAt(chunk.plateMesh, plateCount, tint, mul);
      plateCount++;
    };
    const placeTrim = (x: number, y: number, z: number, sx: number, sy: number, sz: number, rgb: Rgb, mul = 1): void => {
      if (trimCount >= CITY_TRIM_CAP) return;
      ctx.dummy.position.set(x, y, z);
      ctx.dummy.rotation.set(0, 0, 0);
      ctx.dummy.scale.set(sx, sy, sz);
      ctx.dummy.updateMatrix();
      chunk.trimMesh.setMatrixAt(trimCount, ctx.dummy.matrix);
      tintAt(chunk.trimMesh, trimCount, rgb, mul);
      trimCount++;
    };
    const placeBeacon = (x: number, y: number, z: number, size: number, rgb: Rgb = beaconAmber, mul = 1): void => {
      if (beaconCount >= CITY_BEACON_CAP) return;
      ctx.dummy.position.set(x, y, z);
      ctx.dummy.rotation.set(0, Math.PI * 0.25, 0);
      ctx.dummy.scale.set(size, size * 1.15, size);
      ctx.dummy.updateMatrix();
      chunk.beaconMesh.setMatrixAt(beaconCount, ctx.dummy.matrix);
      tintAt(chunk.beaconMesh, beaconCount, rgb, mul);
      beaconCount++;
    };
    const placeOct = (x: number, baseY: number, z: number, radius: number, height: number, tint: Rgb, mul = 1): void => {
      if (hatchCount >= HATCH_CAP) return;
      ctx.dummy.position.set(x, baseY + height * 0.5, z);
      ctx.dummy.rotation.set(0, Math.PI / 8, 0);
      ctx.dummy.scale.set(radius, height, radius);
      ctx.dummy.updateMatrix();
      chunk.hatchMesh.setMatrixAt(hatchCount, ctx.dummy.matrix);
      tintAt(chunk.hatchMesh, hatchCount, tint, mul);
      hatchCount++;
    };
    const placeCore = (x: number, baseY: number, z: number, radius: number): void => {
      if (coreCount >= CORE_CAP) return;
      ctx.dummy.position.set(x, baseY + 0.035, z);
      ctx.dummy.rotation.set(0, Math.PI / 8, 0);
      ctx.dummy.scale.set(radius, 0.085, radius);
      ctx.dummy.updateMatrix();
      chunk.coreMesh.setMatrixAt(coreCount, ctx.dummy.matrix);
      coreCount++;
    };
    const placeDome = (x: number, baseY: number, z: number, radius: number): number => {
      if (domeCount >= DOME_CAP) return 0;
      const ry = 0.62 + rng() * 0.22;
      ctx.dummy.position.set(x, baseY, z);
      ctx.dummy.rotation.set(0, rng() * Math.PI * 2, 0);
      ctx.dummy.scale.set(radius, radius * ry, radius);
      ctx.dummy.updateMatrix();
      chunk.domeMesh.setMatrixAt(domeCount, ctx.dummy.matrix);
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

