import * as THREE from 'three';

export const CHUNK_LENGTH = 44;
export const CHUNK_COUNT = 4;
export const TOTAL_LENGTH = CHUNK_LENGTH * CHUNK_COUNT;
export const WRAP_LIMIT = CHUNK_LENGTH + 2;

export const DECK_CAP = 16;
export const BLOCK_CAP = 40;
export const PYLON_CAP = 14;
export const NEON_CAP = 46;
export const ROCK_CAP = 14;
export const CRYSTAL_CAP = 12;
export const PLATE_CAP = 28;
export const DOME_CAP = 10;
export const HATCH_CAP = 12;
export const CORE_CAP = 12;
export const CITY_TRIM_CAP = 30;
export const CITY_BEACON_CAP = 30;

export const CITY_TILE = 2.35;

export interface DeckInfo {
  side: number;
  innerX: number;
  outerX: number;
  z0: number;
  z1: number;
  top: number;
  far: boolean;
}

export interface PylonTop {
  x: number;
  y: number;
  z: number;
  side: number;
}

export interface ChunkBeam {
  mesh: THREE.Mesh;
  apex: THREE.Vector3;
  targetX: number;
  targetZ: number;
  phase: number;
  sway: number;
  radius: number;
  hasAnchor: boolean;
}

export interface SceneryChunk {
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

export interface Searchlight {
  mesh: THREE.Mesh;
  apex: THREE.Vector3;
  baseX: number;
  baseZ: number;
  phase: number;
  sweepX: number;
  sweepZ: number;
  radius: number;
}

export interface PreparedMaterials {
  deck: THREE.MeshStandardMaterial;
  block: THREE.MeshStandardMaterial;
  pylon: THREE.MeshStandardMaterial;
  neon: THREE.MeshBasicMaterial;
}

