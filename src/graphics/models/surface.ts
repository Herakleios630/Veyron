import * as THREE from 'three';
import type { MaterialLibrary } from '../materials';

// ---------------------------------------------------------------------------
// Oberflächenziele (nur im Bodenmodus wirksam)
// ---------------------------------------------------------------------------

/** Gepanzerter Bodenturm: achteckiger Sockel, Drehkopf und Amber-Ziellinse. */
export function createTurretModel(lib: MaterialLibrary): THREE.Group {
  const group = new THREE.Group();
  group.name = 'SurfaceTurret';
  const base = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.3, 0.5, 8), lib.classicSteel);
  base.position.y = 0.25;
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.86, 0.3, 8), lib.darkMetal);
  collar.position.y = 0.6;
  const head = new THREE.Group();
  head.name = 'TurretHead';
  const dome = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.72, 0.5, 8), lib.enemyAccent);
  dome.position.y = 0.92;
  const barrelA = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 1.5), lib.gunMetal);
  barrelA.position.set(-0.24, 0.92, 0.95);
  const barrelB = barrelA.clone();
  barrelB.position.x = 0.24;
  const eye = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 0.16), lib.glowAmberSolid);
  eye.position.set(0, 1.02, 0.58);
  head.add(dome, barrelA, barrelB, eye);
  group.add(base, collar, head);
  group.userData.refs = { head };
  return group;
}

/** Schwerer Oberflächenpanzer: flache Wanne, Ketten, Geschützturm und Amber-Streifen. */
export function createTankModel(lib: MaterialLibrary): THREE.Group {
  const group = new THREE.Group();
  group.name = 'SurfaceTank';
  const hull = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.55, 2.9), lib.classicSteel);
  hull.position.y = 0.42;
  const glacis = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.35, 0.8), lib.enemyAccent);
  glacis.position.set(0, 0.38, -1.72);
  const turret = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.78, 0.42, 8), lib.darkMetal);
  turret.position.set(0, 0.86, 0.08);
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.17, 1.9, 8), lib.gunMetal);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.88, -1.42);
  const strip = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.08, 1.1), lib.glowAmberSolid);
  strip.position.set(0, 0.72, 0.85);
  group.add(hull, glacis, turret, barrel, strip);
  for (const side of [-1, 1]) {
    const tread = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.48, 3.1), lib.darkMetal);
    tread.position.set(side * 1.08, 0.24, 0);
    const treadGlow = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 0.34), lib.glowAmberSolid);
    treadGlow.position.set(side * 1.12, 0.5, -0.95);
    group.add(tread, treadGlow);
  }
  return group;
}
