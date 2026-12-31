import * as THREE from 'three';

export type Pt = readonly [number, number];

const V_Z = new THREE.Vector3(0, 0, 1);

/**
 * Planform (Draufsicht) in der XZ-Ebene. Punkte sind (x, forward);
 * forward zeigt zunächst nach -Z. Für +Z-Flugrichtung wird die Geometrie
 * anschließend um 180° um Y gedreht.
 */
export function planform(points: readonly Pt[], depth: number, bevel: number): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  points.forEach(([x, f], index) => {
    if (index === 0) shape.moveTo(x, f);
    else shape.lineTo(x, f);
  });
  shape.closePath();

  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth,
    steps: 1,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments: 4,
  });
  geometry.rotateX(-Math.PI / 2);
  geometry.computeBoundingBox();
  const bb = geometry.boundingBox;
  if (bb) geometry.translate(0, -(bb.min.y + bb.max.y) * 0.5, 0);
  geometry.computeVertexNormals();
  return geometry;
}

export function mirrorPlanform(points: readonly Pt[]): Pt[] {
  return points.map(([x, f]) => [-x, f] as Pt).reverse();
}

export function stripBetween(a: THREE.Vector3, b: THREE.Vector3, thickness: number, material: THREE.Material, width = 1): THREE.Mesh {
  const dir = b.clone().sub(a);
  const length = dir.length();
  const geometry = new THREE.BoxGeometry(thickness * width, thickness, length);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.copy(a).addScaledVector(dir, 0.5);
  mesh.quaternion.setFromUnitVectors(V_Z, dir.normalize());
  return mesh;
}

export function makeMesh(geometry: THREE.BufferGeometry, material: THREE.Material, name: string): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = name;
  return mesh;
}

