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

/** Mobiler Oberflächenmörser: Quad-Basis, steiler Werfer und Ziel-Linse. */
export function createMortarModel(lib: MaterialLibrary): THREE.Group {
  const group = new THREE.Group();
  group.name = 'SurfaceMortar';
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.15, 0.5, 6), lib.classicSteel);
  base.position.y = 0.28;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.02, 0.1, 6, 18), lib.darkMetal);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.42;
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.46, 2.0, 10), lib.enemyAccent);
  tube.rotation.x = -0.7;
  tube.position.set(0, 1.15, 0.55);
  const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.1, 6, 16), lib.glowAmberSolid);
  mouth.rotation.x = Math.PI / 2 - 0.7;
  mouth.position.set(0, 1.86, 1.2);
  const lens = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.12, 0.18), lib.glowAmberSolid);
  lens.position.set(0, 0.6, 0.92);
  group.add(base, ring, tube, mouth, lens);
  for (const [sx, sz] of [[-0.82, -0.6], [0.82, -0.6], [-0.82, 0.6], [0.82, 0.6]]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.34, 0.42), lib.darkMetal);
    leg.position.set(sx, 0.17, sz);
    group.add(leg);
  }
  return group;
}

/** Repositionierender Strafenläufer: flacher Hover-Rumpf mit Zwillingsrohren. */
export function createStraferModel(lib: MaterialLibrary): THREE.Group {
  const group = new THREE.Group();
  group.name = 'SurfaceStrafer';
  const hull = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.42, 2.2), lib.classicSteel);
  hull.position.y = 0.5;
  const wedge = new THREE.Mesh(new THREE.ConeGeometry(0.86, 1.3, 4), lib.enemyAccent);
  wedge.rotation.x = -Math.PI / 2;
  wedge.rotation.y = Math.PI / 4;
  wedge.scale.set(1, 1, 0.36);
  wedge.position.set(0, 0.52, -1.35);
  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.5, 0.9), lib.darkMetal);
  fin.position.set(0, 0.92, 0.7);
  group.add(hull, wedge, fin);
  for (const side of [-1, 1]) {
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 1.5, 8), lib.gunMetal);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(side * 0.62, 0.66, -1.25);
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 0.9), lib.glowAmberSolid);
    strip.position.set(side * 0.72, 0.58, 0.2);
    group.add(barrel, strip);
  }
  return group;
}

/** Support-Drohne: schwebender Schild-/Reparaturknoten mit drei Armen. */
export function createSupportModel(lib: MaterialLibrary): THREE.Group {
  const group = new THREE.Group();
  group.name = 'SupportDrone';
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.62, 1), lib.enemyAccent);
  const ringA = new THREE.Mesh(new THREE.TorusGeometry(0.92, 0.08, 6, 20), lib.glowCyan);
  ringA.rotation.x = Math.PI / 2;
  const ringB = new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.06, 6, 20), lib.glowCyan);
  ringB.rotation.y = Math.PI / 2;
  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), lib.glowAmberSolid);
  eye.position.set(0, 0.1, -0.5);
  group.add(core, ringA, ringB, eye);
  for (let i = 0; i < 3; i++) {
    const angle = (i / 3) * Math.PI * 2;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.9), lib.darkMetal);
    arm.position.set(Math.sin(angle) * 0.7, 0, Math.cos(angle) * 0.7);
    arm.rotation.y = angle;
    group.add(arm);
  }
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
