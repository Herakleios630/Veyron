import * as THREE from 'three';
import type { MaterialLibrary } from '../materials';
import { planform, stripBetween, makeMesh, type Pt } from './common';

// ---------------------------------------------------------------------------
// Enemies
// ---------------------------------------------------------------------------

/**
 * Klassischer Xenon-1988-Dart: gelb-orange Teardrop-Jäger mit grauen Flossen,
 * orangem Rückenstreifen und amberfarbenem Triebwerk.
 */
export function createWaspModel(lib: MaterialLibrary): THREE.Group {
  const group = new THREE.Group();
  group.name = 'Dart';

  const dartPts: Pt[] = [
    [0, 1.3],
    [0.22, 0.64],
    [0.5, -0.06],
    [0.39, -0.62],
    [0.16, -0.98],
    [-0.16, -0.98],
    [-0.39, -0.62],
    [-0.5, -0.06],
    [-0.22, 0.64],
  ];
  const bodyGeo = planform(dartPts, 0.24, 0.07);
  bodyGeo.rotateY(Math.PI);
  group.add(makeMesh(bodyGeo, lib.classicGold, 'DartBody'));

  const spinePts: Pt[] = [
    [0, 1.08],
    [0.12, 0.5],
    [0.16, -0.1],
    [0.1, -0.74],
    [-0.1, -0.74],
    [-0.16, -0.1],
    [-0.12, 0.5],
  ];
  const spineGeo = planform(spinePts, 0.12, 0.035);
  spineGeo.rotateY(Math.PI);
  const spine = makeMesh(spineGeo, lib.classicOrange, 'DartSpine');
  spine.position.set(0, 0.21, 0);
  group.add(spine);

  const nose = makeMesh(new THREE.SphereGeometry(0.16, 12, 8), lib.gunMetal, 'DartNose');
  nose.scale.set(0.85, 0.55, 1.35);
  nose.position.set(0, 0.24, 0.68);
  group.add(nose);
  const noseGlint = makeMesh(new THREE.SphereGeometry(0.075, 10, 8), lib.glowAmberSolid, 'DartNoseGlint');
  noseGlint.scale.set(1, 0.6, 1.1);
  noseGlint.position.set(0, 0.31, 0.8);
  group.add(noseGlint);

  for (const side of [1, -1]) {
    const wing = makeMesh(new THREE.BoxGeometry(0.84, 0.07, 0.34), lib.classicOrange, 'DartWing');
    wing.position.set(side * 0.58, 0.0, -0.45);
    wing.rotation.y = side * 0.52;
    wing.rotation.z = -side * 0.12;
    group.add(wing);

    const fin = makeMesh(new THREE.BoxGeometry(0.055, 0.34, 0.42), lib.classicSteel, 'DartFin');
    fin.position.set(side * 0.42, 0.16, -0.58);
    fin.rotation.z = -side * 0.34;
    group.add(fin);

    const tipLight = makeMesh(new THREE.BoxGeometry(0.07, 0.06, 0.28), lib.glowAmber, 'DartWingLight');
    tipLight.position.set(side * 0.8, 0.055, -0.35);
    tipLight.rotation.y = side * 0.52;
    group.add(tipLight);
  }

  const nozzle = makeMesh(new THREE.CylinderGeometry(0.16, 0.2, 0.24, 10, 1), lib.darkMetal, 'DartNozzle');
  nozzle.rotation.x = Math.PI / 2;
  nozzle.position.set(0, 0.08, -0.96);
  group.add(nozzle);
  const exhaust = makeMesh(new THREE.SphereGeometry(0.15, 12, 8), lib.glowAmberSolid, 'DartExhaust');
  exhaust.scale.set(1.0, 0.62, 1.15);
  exhaust.position.set(0, 0.08, -1.08);
  group.add(exhaust);

  group.scale.setScalar(1.04);
  return group;
}

/**
 * Klassischer grauer Xenon-Gleiter/Turret: octagonale Stahlschale mit orangem
 * Sensorkern, Markierungsstreifen und zwei schweren Kanonen.
 */
export function createLancerModel(lib: MaterialLibrary): THREE.Group {
  const group = new THREE.Group();
  group.name = 'Lancer';

  const hullGeo = new THREE.CylinderGeometry(1.15, 1.36, 0.46, 8, 1);
  hullGeo.rotateY(Math.PI / 8);
  const hull = makeMesh(hullGeo, lib.classicSteel, 'LancerHull');
  hull.position.y = 0.05;
  group.add(hull);

  const under = makeMesh(new THREE.CylinderGeometry(1.3, 1.18, 0.2, 8, 1), lib.darkMetal, 'LancerBelly');
  under.rotation.y = Math.PI / 8;
  under.position.y = -0.2;
  group.add(under);

  const ring = makeMesh(new THREE.TorusGeometry(0.84, 0.13, 8, 24), lib.gunMetal, 'LancerRing');
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.33;
  group.add(ring);

  const cap = makeMesh(new THREE.CylinderGeometry(0.62, 0.78, 0.28, 16, 1), lib.classicSteel, 'LancerCap');
  cap.position.y = 0.42;
  group.add(cap);

  const socket = makeMesh(new THREE.BoxGeometry(0.62, 0.34, 0.42), lib.gunMetal, 'LancerSocket');
  socket.position.set(0, 0.34, 0.94);
  socket.rotation.x = 0.15;
  group.add(socket);
  const eye = makeMesh(new THREE.SphereGeometry(0.25, 14, 10), lib.glowAmberSolid, 'LancerEye');
  eye.scale.set(1.1, 0.62, 0.7);
  eye.position.set(0, 0.36, 1.12);
  group.add(eye);
  const pupil = makeMesh(new THREE.SphereGeometry(0.075, 10, 8), lib.glowWhite, 'LancerPupil');
  pupil.position.set(0, 0.36, 1.28);
  group.add(pupil);

  for (const side of [1, -1]) {
    const stripe = makeMesh(new THREE.BoxGeometry(0.24, 0.08, 0.92), lib.classicOrange, 'LancerStripe');
    stripe.position.set(side * 0.86, 0.24, 0.12);
    stripe.rotation.z = -side * 0.22;
    group.add(stripe);

    const podGeo = new THREE.CylinderGeometry(0.2, 0.27, 1.8, 12, 1);
    podGeo.rotateX(Math.PI / 2);
    const pod = makeMesh(podGeo, lib.classicSteel, 'LancerPod');
    pod.position.set(side * 0.92, -0.02, 0.62);
    group.add(pod);

    const band = makeMesh(new THREE.CylinderGeometry(0.24, 0.24, 0.22, 12, 1), lib.classicOrange, 'LancerBand');
    band.rotation.x = Math.PI / 2;
    band.position.set(side * 0.92, -0.02, 0.92);
    group.add(band);

    const gunGeo = new THREE.CylinderGeometry(0.06, 0.075, 0.95, 10, 1);
    gunGeo.rotateX(Math.PI / 2);
    const gun = makeMesh(gunGeo, lib.darkMetal, 'LancerCannon');
    gun.position.set(side * 0.92, -0.02, 1.82);
    group.add(gun);

    const tip = makeMesh(new THREE.SphereGeometry(0.1, 10, 8), lib.glowAmberSolid, 'LancerCannonGlow');
    tip.position.set(side * 0.92, -0.02, 2.32);
    group.add(tip);

    const thruster = makeMesh(new THREE.SphereGeometry(0.14, 12, 8), lib.glowAmber, 'LancerThruster');
    thruster.scale.set(1, 0.7, 1.2);
    thruster.position.set(side * 0.42, -0.02, -1.12);
    group.add(thruster);
  }

  return group;
}

export function createMantaModel(lib: MaterialLibrary): THREE.Group {
  const group = new THREE.Group();
  group.name = 'Manta';

  const pts: Pt[] = [
    [0, 1.95],
    [0.55, 1.45],
    [1.45, 0.75],
    [2.7, -0.1],
    [2.62, -0.62],
    [1.5, -0.25],
    [0.75, -0.65],
    [0.35, -1.05],
    [0, -1.15],
    [-0.35, -1.05],
    [-0.75, -0.65],
    [-1.5, -0.25],
    [-2.62, -0.62],
    [-2.7, -0.1],
    [-1.45, 0.75],
    [-0.55, 1.45],
  ];
  const bodyGeo = planform(pts, 0.26, 0.075);
  bodyGeo.rotateY(Math.PI);
  group.add(makeMesh(bodyGeo, lib.classicSteel, 'MantaWing'));

  const dome = makeMesh(new THREE.SphereGeometry(0.55, 18, 12), lib.classicGold, 'MantaDome');
  dome.scale.set(1.0, 0.56, 0.95);
  dome.position.set(0, 0.22, 0.05);
  group.add(dome);

  const eye = makeMesh(new THREE.SphereGeometry(0.34, 16, 12), lib.glowAmberSolid, 'MantaEye');
  eye.scale.set(1.25, 0.62, 0.95);
  eye.position.set(0, 0.3, 0.48);
  group.add(eye);
  const pupil = makeMesh(new THREE.SphereGeometry(0.1, 10, 8), lib.glowWhite, 'MantaPupil');
  pupil.position.set(0, 0.3, 0.82);
  group.add(pupil);

  for (const side of [1, -1]) {
    group.add(
      stripBetween(
        new THREE.Vector3(side * 0.6, 0.15, 1.38),
        new THREE.Vector3(side * 2.55, 0.11, -0.42),
        0.068,
        lib.glowAmber,
        1.1,
      ),
    );

    const fin = makeMesh(new THREE.BoxGeometry(0.08, 0.5, 0.92), lib.classicSteel, 'MantaFin');
    fin.position.set(side * 1.92, 0.2, -0.22);
    fin.rotation.set(0, 0, -side * 0.36);
    group.add(fin);

    const pod = makeMesh(new THREE.CylinderGeometry(0.09, 0.13, 1.1, 10, 1), lib.darkMetal, 'MantaPod');
    pod.rotation.x = Math.PI / 2;
    pod.position.set(side * 0.56, -0.05, 1.5);
    group.add(pod);
    const podTip = makeMesh(new THREE.SphereGeometry(0.11, 10, 8), lib.glowAmberSolid, 'MantaPodTip');
    podTip.position.set(side * 0.56, -0.05, 2.08);
    group.add(podTip);
  }

  const centerGun = makeMesh(new THREE.CylinderGeometry(0.1, 0.15, 1.2, 12, 1), lib.darkMetal, 'MantaCannon');
  centerGun.rotation.x = Math.PI / 2;
  centerGun.position.set(0, -0.04, 1.65);
  group.add(centerGun);
  const centerTip = makeMesh(new THREE.SphereGeometry(0.13, 12, 8), lib.glowAmberSolid, 'MantaCannonGlow');
  centerTip.position.set(0, -0.04, 2.28);
  group.add(centerTip);

  return group;
}

// ---------------------------------------------------------------------------
// Saucer (Alien-Patrouille)
// ---------------------------------------------------------------------------

export function createSaucerModel(lib: MaterialLibrary): THREE.Group {
  const group = new THREE.Group();
  group.name = 'Saucer';

  const hullGeometry = new THREE.SphereGeometry(1.15, 20, 12);
  hullGeometry.scale(1.56, 0.3, 1.0);
  const hull = makeMesh(hullGeometry, lib.enemyHull, 'SaucerHull');
  hull.position.y = 0.34;
  group.add(hull);

  const belly = makeMesh(new THREE.CylinderGeometry(0.8, 0.52, 0.32, 20, 1), lib.enemyXeno, 'SaucerBelly');
  belly.position.y = 0.12;
  group.add(belly);

  const dome = makeMesh(new THREE.SphereGeometry(0.58, 18, 12), lib.enemyXeno, 'SaucerDome');
  dome.scale.set(1.0, 0.74, 0.92);
  dome.position.y = 0.58;
  group.add(dome);

  const eye = makeMesh(new THREE.SphereGeometry(0.25, 14, 10), lib.glowMagentaSolid, 'SaucerEye');
  eye.scale.set(1.45, 0.58, 0.7);
  eye.position.set(0, 0.55, 0.93);
  group.add(eye);
  const pupil = makeMesh(new THREE.SphereGeometry(0.085, 10, 8), lib.glowWhite, 'SaucerPupil');
  pupil.position.set(0, 0.56, 1.11);
  group.add(pupil);

  const rim = makeMesh(new THREE.TorusGeometry(1.45, 0.07, 8, 40), lib.glowMagenta, 'SaucerRim');
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.33;
  group.add(rim);

  for (const side of [1, -1]) {
    const pod = makeMesh(new THREE.CylinderGeometry(0.2, 0.26, 0.46, 12, 1), lib.darkMetal, 'SaucerPod');
    pod.position.set(side * 1.06, 0.2, 0.2);
    group.add(pod);
    const podGlow = makeMesh(new THREE.SphereGeometry(0.13, 10, 8), lib.glowAmberSolid, 'SaucerPodGlow');
    podGlow.position.set(side * 1.26, 0.34, 0.2);
    group.add(podGlow);

    const light = makeMesh(new THREE.SphereGeometry(0.12, 10, 8), lib.glowAmber, 'SaucerLight');
    light.position.set(side * 1.2, 0.36, 0.62);
    group.add(light);
  }

  const frontLight = makeMesh(new THREE.SphereGeometry(0.11, 10, 8), lib.glowAmber, 'SaucerFrontLight');
  frontLight.position.set(0, 0.3, 0.92);
  group.add(frontLight);

  return group;
}

// ---------------------------------------------------------------------------
// Asteroid (Gegnerischer Felsbrocken)
// ---------------------------------------------------------------------------

let asteroidGeometry: THREE.BufferGeometry | null = null;
let asteroidEdges: THREE.BufferGeometry | null = null;
let asteroidMaterial: THREE.MeshStandardMaterial | null = null;
let asteroidVeinMaterial: THREE.LineBasicMaterial | null = null;

function getAsteroidAssets(): {
  geometry: THREE.BufferGeometry;
  edges: THREE.BufferGeometry;
  material: THREE.MeshStandardMaterial;
  veinMaterial: THREE.LineBasicMaterial;
} {
  if (!asteroidGeometry) {
    const geometry = new THREE.IcosahedronGeometry(1.16, 1);
    const position = geometry.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i);
      const y = position.getY(i);
      const z = position.getZ(i);
      const n = 1 + 0.14 * Math.sin(x * 9.7 + y * 6.1 + z * 4.3) + 0.07 * Math.sin(x * 3.1 - y * 8.7 + z * 7.4);
      position.setXYZ(i, x * n, y * n, z * n);
    }
    position.needsUpdate = true;
    geometry.computeVertexNormals();
    geometry.computeBoundingSphere();
    asteroidGeometry = geometry;
    asteroidEdges = new THREE.EdgesGeometry(geometry, 22);
  }
  if (!asteroidMaterial) {
    asteroidMaterial = new THREE.MeshStandardMaterial({
      color: 0x8b7d84,
      roughness: 0.96,
      metalness: 0.12,
      flatShading: true,
      envMapIntensity: 0.7,
      emissive: 0x2b1610,
      emissiveIntensity: 0.5,
    });
  }
  if (!asteroidVeinMaterial) {
    asteroidVeinMaterial = new THREE.LineBasicMaterial({
      color: new THREE.Color().setRGB(2.2, 0.95, 0.32),
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    });
  }
  return {
    geometry: asteroidGeometry,
    edges: asteroidEdges as THREE.BufferGeometry,
    material: asteroidMaterial,
    veinMaterial: asteroidVeinMaterial,
  };
}

export function createAsteroidModel(_lib: MaterialLibrary): THREE.Group {
  const group = new THREE.Group();
  group.name = 'Asteroid';
  const assets = getAsteroidAssets();
  const body = makeMesh(assets.geometry, assets.material, 'AsteroidBody');
  const scaleX = 0.9 + Math.random() * 0.35;
  const scaleY = 0.72 + Math.random() * 0.35;
  const scaleZ = 0.88 + Math.random() * 0.35;
  body.scale.set(scaleX, scaleY, scaleZ);
  group.add(body);

  const veins = new THREE.LineSegments(assets.edges, assets.veinMaterial);
  veins.name = 'AsteroidVeins';
  veins.scale.set(scaleX * 1.01, scaleY * 1.01, scaleZ * 1.01);
  group.add(veins);

  // Ein paar eingelagerte Erzadern als kleine Glutpunkte
  const glowGeometry = new THREE.OctahedronGeometry(0.12, 0);
  for (let i = 0; i < 3; i++) {
    const angle = (i / 3) * Math.PI * 2 + Math.random();
    const glow = makeMesh(glowGeometry, _lib.glowAmberSolid, 'AsteroidOre');
    glow.position.set(Math.cos(angle) * 0.62 * scaleX, 0.52 * scaleY, Math.sin(angle) * 0.62 * scaleZ);
    group.add(glow);
  }

  return group;
}

