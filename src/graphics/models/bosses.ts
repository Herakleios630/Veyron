import * as THREE from 'three';
import type { MaterialLibrary } from '../materials';
import { planform, makeMesh, type Pt } from './common';

// ---------------------------------------------------------------------------
// Boss
// ---------------------------------------------------------------------------

export type BossVariant = 'bastion' | 'raptor' | 'hive' | 'leviathan';

export interface BossRefs {
  ringA: THREE.Group;
  ringB: THREE.Group;
  eye: THREE.Mesh;
  light: THREE.PointLight;
  pods?: THREE.Object3D[];
  tail?: THREE.Object3D[];
  weakPoint?: THREE.Group;
  weakMaterial?: THREE.MeshBasicMaterial;
  tintables?: {
    glowA: THREE.MeshBasicMaterial;
    glowB: THREE.MeshBasicMaterial;
    eye: THREE.MeshBasicMaterial;
    extra?: THREE.MeshBasicMaterial[];
  };
}

export interface BossModel {
  group: THREE.Group;
  refs: BossRefs;
}

function createWeakPoint(group: THREE.Group, y: number, z: number): { weakPoint: THREE.Group; weakMaterial: THREE.MeshBasicMaterial } {
  const material = new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(3.4, 2.7, 0.9), fog: false });
  const wp = new THREE.Group();
  wp.name = 'BossWeakPoint';
  wp.position.set(0, y, z);
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.46, 1), material);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.92, 0.075, 8, 28), material);
  const ringB = new THREE.Mesh(new THREE.TorusGeometry(1.12, 0.045, 6, 24, Math.PI * 1.4), material);
  ringB.rotation.z = 0.7;
  const tickA = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.1, 0.1), material);
  tickA.position.x = 1.32;
  const tickB = tickA.clone();
  tickB.position.x = -1.32;
  const tickC = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.2, 0.1), material);
  tickC.position.y = 1.32;
  const tickD = tickC.clone();
  tickD.position.y = -1.32;
  wp.add(core, ring, ringB, tickA, tickB, tickC, tickD);
  group.add(wp);
  return { weakPoint: wp, weakMaterial: material };
}

export function createBossModel(lib: MaterialLibrary, light: THREE.PointLight, variant: BossVariant = 'bastion'): BossModel {
  if (variant === 'raptor') return createRaptorBossModel(lib, light);
  if (variant === 'hive') return createHiveBossModel(lib, light);
  if (variant === 'leviathan') return createLeviathanBossModel(lib, light);
  const group = new THREE.Group();
  group.name = 'VeyronCore';

  // Eigene, etwas gedämpftere HDR-Materialien für die vielen Boss-Leuchtelemente
  const arcPink = new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(1.2, 0.1, 0.6), fog: false });
  const arcCyan = new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(0.14, 0.98, 1.42), fog: false });
  const eyeMat = new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(1.65, 0.2, 0.88), fog: false });
  const podEyeMat = new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(0.2, 1.15, 1.6), fog: false });

  const pts: Pt[] = [
    [0, 1.75],
    [1.1, 1.45],
    [2.3, 1.05],
    [4.0, 0.35],
    [6.0, -0.7],
    [5.75, -1.55],
    [4.2, -1.35],
    [2.7, -0.7],
    [1.55, -1.1],
    [0, -1.05],
    [-1.55, -1.1],
    [-2.7, -0.7],
    [-4.2, -1.35],
    [-5.75, -1.55],
    [-6.0, -0.7],
    [-4.0, 0.35],
    [-2.3, 1.05],
    [-1.1, 1.45],
  ];
  const wingGeo = planform(pts, 0.55, 0.18);
  wingGeo.rotateY(Math.PI);
  const wings = makeMesh(wingGeo, lib.bossHull, 'BossWings');
  wings.position.y = 0.35;
  group.add(wings);

  const carapace = makeMesh(new THREE.DodecahedronGeometry(1.45, 0), lib.bossHull, 'BossCarapace');
  carapace.scale.set(1.32, 0.82, 1.05);
  carapace.position.set(0, 0.95, -0.2);
  carapace.rotation.y = 0.4;
  group.add(carapace);

  const core = makeMesh(new THREE.SphereGeometry(1.5, 30, 22), lib.bossCore, 'BossCore');
  core.scale.set(1.15, 1.0, 0.9);
  core.position.set(0, 0.35, 0.3);
  group.add(core);

  const eyeSocket = makeMesh(new THREE.TorusGeometry(0.92, 0.17, 12, 36), lib.ringMetal, 'BossEyeSocket');
  eyeSocket.position.set(0, 0.34, 1.6);
  group.add(eyeSocket);

  const eye = makeMesh(new THREE.SphereGeometry(0.82, 26, 18), eyeMat, 'BossEye');
  eye.scale.set(1.0, 0.68, 0.56);
  eye.position.set(0, 0.34, 1.42);
  group.add(eye);

  const pupil = makeMesh(new THREE.BoxGeometry(0.62, 0.11, 0.12), lib.glowWhite, 'BossPupil');
  pupil.position.set(0, 0.34, 1.86);
  group.add(pupil);

  const slit = makeMesh(new THREE.BoxGeometry(0.11, 0.5, 0.14), lib.darkMetal, 'BossSlit');
  slit.position.set(0, 0.34, 1.88);
  group.add(slit);

  // Seitenkapseln mit Glühaugen
  for (const side of [1, -1]) {
    const outer = makeMesh(new THREE.OctahedronGeometry(0.95, 0), lib.bossHull, 'BossPodOuter');
    outer.scale.set(1.1, 0.8, 1.25);
    outer.position.set(side * 4.65, 0.55, 0.5);
    outer.rotation.y = side * 0.3;
    group.add(outer);
    const outerEye = makeMesh(new THREE.SphereGeometry(0.28, 14, 10), eyeMat, 'BossPodEye');
    outerEye.scale.set(1, 0.72, 0.7);
    outerEye.position.set(side * 4.65, 0.6, 1.62);
    group.add(outerEye);

    const inner = makeMesh(new THREE.OctahedronGeometry(0.72, 0), lib.bossCore, 'BossPodInner');
    inner.scale.set(1.0, 0.86, 1.3);
    inner.position.set(side * 2.72, 0.9, 1.0);
    group.add(inner);
    const innerEye = makeMesh(new THREE.SphereGeometry(0.24, 12, 10), podEyeMat, 'BossPodEyeInner');
    innerEye.scale.set(1, 0.75, 0.7);
    innerEye.position.set(side * 2.72, 0.96, 1.92);
    group.add(innerEye);

    const hornGeo = new THREE.ConeGeometry(0.24, 2.0, 6);
    hornGeo.rotateX(Math.PI / 2);
    const horn = makeMesh(hornGeo, lib.bossHull, 'BossHorn');
    horn.position.set(side * 5.15, 0.55, 1.36);
    horn.rotation.y = side * 0.12;
    group.add(horn);
  }

  // Horizontaler Neon-Ring (rotierend)
  const ringA = new THREE.Group();
  ringA.position.set(0, 0.28, 0.1);
  const torusA = makeMesh(new THREE.TorusGeometry(4.25, 0.27, 12, 72), lib.ringMetal, 'BossRingA');
  torusA.geometry.rotateX(Math.PI / 2);
  ringA.add(torusA);
  for (let i = 0; i < 3; i++) {
    const arcGeo = new THREE.TorusGeometry(4.27, 0.27, 12, 36, 0.98);
    arcGeo.rotateX(Math.PI / 2);
    const arc = makeMesh(arcGeo, arcPink, 'BossRingArc');
    arc.rotation.y = (i / 3) * Math.PI * 2;
    ringA.add(arc);
  }
  group.add(ringA);

  // Tilted Gyro-Ring (rotierend)
  const ringB = new THREE.Group();
  ringB.position.set(0, 0.38, 0.25);
  ringB.rotation.set(1.12, 0, 0.34);
  const torusB = makeMesh(new THREE.TorusGeometry(2.9, 0.12, 10, 60), lib.ringMetal, 'BossRingB');
  ringB.add(torusB);
  for (let i = 0; i < 2; i++) {
    const arcGeo = new THREE.TorusGeometry(2.92, 0.13, 10, 24, 0.8);
    const arc = makeMesh(arcGeo, arcCyan, 'BossRingArcB');
    arc.rotation.z = i * Math.PI + 0.4;
    ringB.add(arc);
  }
  group.add(ringB);

  // Das Punktlicht wird vom EnemySystem dauerhaft in der Szene gehalten,
  // damit beim Boss-Spawn keine Lichtanzahl-Änderung (Shader-Recompile) entsteht.
  const weak = createWeakPoint(group, 1.0, 2.85);
  group.scale.setScalar(1.08);
  return { group, refs: { ringA, ringB, eye, light, weakPoint: weak.weakPoint, weakMaterial: weak.weakMaterial } };
}


// ---------------------------------------------------------------------------
// Boss-Varianten (andere Silhouetten, Materialien & Mechanik-Refs)
// ---------------------------------------------------------------------------

function createRaptorBossModel(lib: MaterialLibrary, light: THREE.PointLight): BossModel {
  const group = new THREE.Group();
  group.name = 'BossRaptor';
  const arcPink = new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(1.4, 0.12, 0.7), fog: false });
  const arcCyan = new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(0.16, 1.15, 1.65), fog: false });
  const eyeMat = new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(1.55, 0.24, 0.95), fog: false });

  const pts: Pt[] = [
    [0, 2.2],
    [0.7, 1.4],
    [1.5, 0.25],
    [3.9, -1.55],
    [2.3, -1.95],
    [0.95, -1.05],
    [0, -1.3],
    [-0.95, -1.05],
    [-2.3, -1.95],
    [-3.9, -1.55],
    [-1.5, 0.25],
    [-0.7, 1.4],
  ];
  const wingGeo = planform(pts, 0.5, 0.16);
  wingGeo.rotateY(Math.PI);
  const wings = makeMesh(wingGeo, lib.bossHull, 'RaptorWings');
  wings.position.y = 0.35;
  group.add(wings);

  const fuselage = makeMesh(new THREE.BoxGeometry(1.55, 0.75, 3.6), lib.bossHull, 'RaptorFuselage');
  fuselage.position.set(0, 0.72, 0.1);
  const nose = makeMesh(new THREE.ConeGeometry(0.78, 2.3, 6), lib.ringMetal, 'RaptorNose');
  nose.rotation.x = Math.PI / 2;
  nose.position.set(0, 0.72, 2.1);
  group.add(fuselage, nose);

  for (const side of [-1, 1]) {
    const prong = makeMesh(new THREE.ConeGeometry(0.27, 2.7, 6), lib.darkMetal, 'RaptorProng');
    prong.rotation.x = Math.PI / 2;
    prong.position.set(side * 1.38, 0.6, 1.75);
    const tip = makeMesh(new THREE.SphereGeometry(0.22, 12, 8), arcCyan, 'RaptorTip');
    tip.position.set(side * 1.38, 0.6, 3.05);
    const nacelle = makeMesh(new THREE.CylinderGeometry(0.54, 0.68, 2.5, 10), lib.bossHull, 'RaptorNacelle');
    nacelle.rotation.x = Math.PI / 2;
    nacelle.position.set(side * 2.38, 0.56, 0.05);
    const nacelleGlow = makeMesh(new THREE.TorusGeometry(0.62, 0.11, 8, 20), arcPink, 'RaptorNacelleGlow');
    nacelleGlow.position.set(side * 2.38, 0.56, 1.32);
    group.add(prong, tip, nacelle, nacelleGlow);
  }

  const eye = makeMesh(new THREE.SphereGeometry(0.82, 22, 16), eyeMat, 'RaptorEye');
  eye.scale.set(1.0, 0.68, 0.56);
  eye.position.set(0, 0.78, 1.35);
  eye.geometry.scale(1.2, 0.7, 0.7);
  group.add(eye);
  const visor = makeMesh(new THREE.BoxGeometry(1.45, 0.16, 0.25), lib.glowWhite, 'RaptorVisor');
  visor.position.set(0, 0.8, 1.72);
  group.add(visor);

  const ringA = new THREE.Group();
  ringA.position.set(0, 0.42, 0.1);
  const torusA = makeMesh(new THREE.TorusGeometry(3.15, 0.16, 10, 56), lib.ringMetal, 'RaptorRingA');
  torusA.geometry.rotateX(Math.PI / 2);
  ringA.add(torusA);
  for (let i = 0; i < 2; i++) {
    const arcGeo = new THREE.TorusGeometry(3.17, 0.18, 8, 28, 1.1);
    arcGeo.rotateX(Math.PI / 2);
    const arc = makeMesh(arcGeo, arcPink, 'RaptorRingArc');
    arc.rotation.y = (i / 2) * Math.PI * 2;
    ringA.add(arc);
  }
  group.add(ringA);

  const ringB = new THREE.Group();
  ringB.position.set(0, 0.55, 0.25);
  ringB.rotation.set(1.05, 0, -0.35);
  const torusB = makeMesh(new THREE.TorusGeometry(2.0, 0.09, 8, 40), lib.ringMetal, 'RaptorRingB');
  ringB.add(torusB);
  for (let i = 0; i < 2; i++) {
    const arcGeo = new THREE.TorusGeometry(2.02, 0.1, 8, 20, 0.95);
    const arc = makeMesh(arcGeo, arcCyan, 'RaptorRingArcB');
    arc.rotation.z = i * Math.PI + 0.3;
    ringB.add(arc);
  }
  group.add(ringB);
  const weak = createWeakPoint(group, 0.86, 2.55);
  group.scale.setScalar(1.08);
  return { group, refs: { ringA, ringB, eye, light, weakPoint: weak.weakPoint, weakMaterial: weak.weakMaterial, tintables: { glowA: arcPink, glowB: arcCyan, eye: eyeMat } } };
}

function createHiveBossModel(lib: MaterialLibrary, light: THREE.PointLight): BossModel {
  const group = new THREE.Group();
  group.name = 'BossHive';
  const acid = new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(0.55, 2.3, 0.8), fog: false });
  const violet = new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(1.5, 0.4, 1.9), fog: false });
  const eyeMat = new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(1.8, 0.55, 1.2), fog: false });

  const sack = makeMesh(new THREE.DodecahedronGeometry(2.1, 0), lib.enemyXeno, 'HiveSack');
  sack.scale.set(1.25, 0.95, 1.05);
  sack.position.set(0, 0.75, -0.25);
  const core = makeMesh(new THREE.SphereGeometry(1.45, 24, 18), lib.bossCore, 'HiveCore');
  core.scale.set(1.05, 0.9, 0.92);
  core.position.set(0, 0.62, 0.35);
  group.add(sack, core);

  const eye = makeMesh(new THREE.SphereGeometry(0.86, 22, 16), eyeMat, 'HiveEye');
  eye.scale.set(1.0, 0.68, 0.56);
  eye.position.set(0, 0.66, 1.55);
  group.add(eye);
  const iris = makeMesh(new THREE.SphereGeometry(0.34, 14, 10), lib.glowWhite, 'HiveIris');
  iris.position.set(0, 0.66, 2.05);
  iris.scale.set(0.6, 1, 0.4);
  group.add(iris);

  const ringA = new THREE.Group();
  ringA.position.set(0, 0.25, 0.05);
  const torusA = makeMesh(new THREE.TorusGeometry(3.35, 0.14, 8, 48), lib.ringMetal, 'HiveRingA');
  torusA.geometry.rotateX(Math.PI / 2);
  ringA.add(torusA);
  const pods: THREE.Object3D[] = [];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.3;
    const podGroup = new THREE.Group();
    podGroup.position.set(Math.cos(a) * 3.15, 0.45, Math.sin(a) * 3.15);
    const pod = makeMesh(new THREE.IcosahedronGeometry(0.78, 0), lib.enemyXeno, 'HivePod');
    pod.scale.set(1, 0.92, 1.05);
    pod.userData.baseScale = 1;
    const podEye = makeMesh(new THREE.SphereGeometry(0.28, 12, 8), acid, 'HivePodEye');
    podEye.position.set(0, 0.16, 0.68);
    const podSpike = makeMesh(new THREE.ConeGeometry(0.18, 0.9, 6), lib.ringMetal, 'HivePodSpike');
    podSpike.rotation.x = Math.PI / 2;
    podSpike.position.set(0, 0.05, 0.95);
    podGroup.add(pod, podEye, podSpike);
    ringA.add(podGroup);
    pods.push(pod);
  }
  group.add(ringA);

  const ringB = new THREE.Group();
  ringB.position.set(0, 0.52, 0.15);
  ringB.rotation.set(1.15, 0, 0.4);
  const torusB = makeMesh(new THREE.TorusGeometry(2.2, 0.1, 8, 40), lib.ringMetal, 'HiveRingB');
  ringB.add(torusB);
  for (let i = 0; i < 3; i++) {
    const arcGeo = new THREE.TorusGeometry(2.24, 0.12, 8, 18, 0.7);
    const arc = makeMesh(arcGeo, violet, 'HiveRingArc');
    arc.rotation.z = (i / 3) * Math.PI * 2;
    ringB.add(arc);
  }
  group.add(ringB);

  // Tentakel-Anhänge unter dem Kern
  for (const side of [-1, 1]) {
    for (let j = 0; j < 2; j++) {
      const tent = makeMesh(new THREE.ConeGeometry(0.26, 2.3, 6), lib.enemyXeno, 'HiveTentacle');
      tent.position.set(side * (1.3 + j * 0.7), -0.35, -1.0 - j * 0.5);
      tent.rotation.z = side * (0.35 + j * 0.2);
      tent.rotation.x = -0.4;
      group.add(tent);
    }
  }
  const weak = createWeakPoint(group, 0.85, 2.7);
  group.scale.setScalar(1.02);
  return { group, refs: { ringA, ringB, eye, light, pods, weakPoint: weak.weakPoint, weakMaterial: weak.weakMaterial, tintables: { glowA: acid, glowB: violet, eye: eyeMat } } };
}

function createLeviathanBossModel(lib: MaterialLibrary, light: THREE.PointLight): BossModel {
  const group = new THREE.Group();
  group.name = 'BossLeviathan';
  const arcAmber = new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(2.1, 1.05, 0.35), fog: false });
  const arcTeal = new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(0.2, 1.4, 1.25), fog: false });
  const eyeMat = new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(2.0, 0.75, 0.28), fog: false });

  const skull = makeMesh(new THREE.SphereGeometry(1.7, 24, 18), lib.bossHull, 'LeviathanSkull');
  skull.scale.set(1.32, 0.82, 1.55);
  skull.position.set(0, 0.68, 0.1);
  const snout = makeMesh(new THREE.ConeGeometry(1.15, 2.3, 8), lib.ringMetal, 'LeviathanSnout');
  snout.rotation.x = Math.PI / 2;
  snout.position.set(0, 0.62, 1.85);
  const crest = makeMesh(new THREE.BoxGeometry(1.15, 0.35, 2.8), lib.bossHull, 'LeviathanCrest');
  crest.position.set(0, 1.32, -0.25);
  group.add(skull, snout, crest);

  const eye = makeMesh(new THREE.SphereGeometry(0.82, 22, 16), eyeMat, 'LeviathanEye');
  eye.scale.set(1.0, 0.68, 0.56);
  eye.position.set(0, 0.88, 1.25);
  group.add(eye);
  const jaw = makeMesh(new THREE.BoxGeometry(1.4, 0.2, 1.1), lib.darkMetal, 'LeviathanJaw');
  jaw.position.set(0, 0.16, 1.65);
  group.add(jaw);
  for (const side of [-1, 1]) {
    const fang = makeMesh(new THREE.ConeGeometry(0.16, 0.95, 6), lib.glowWhite, 'LeviathanFang');
    fang.rotation.x = Math.PI;
    fang.position.set(side * 0.42, 0.28, 2.35);
    group.add(fang);
  }

  const ringA = new THREE.Group();
  ringA.position.set(0, 0.45, 0.05);
  const torusA = makeMesh(new THREE.TorusGeometry(3.0, 0.16, 10, 52), lib.ringMetal, 'LeviathanRingA');
  torusA.geometry.rotateX(Math.PI / 2);
  ringA.add(torusA);
  for (let i = 0; i < 3; i++) {
    const arcGeo = new THREE.TorusGeometry(3.02, 0.18, 8, 24, 0.95);
    arcGeo.rotateX(Math.PI / 2);
    const arc = makeMesh(arcGeo, arcAmber, 'LeviathanRingArc');
    arc.rotation.y = (i / 3) * Math.PI * 2;
    ringA.add(arc);
  }
  group.add(ringA);

  const ringB = new THREE.Group();
  ringB.position.set(0, 0.58, 0.15);
  ringB.rotation.set(1.1, 0, 0.3);
  const torusB = makeMesh(new THREE.TorusGeometry(1.95, 0.09, 8, 36), lib.ringMetal, 'LeviathanRingB');
  ringB.add(torusB);
  for (let i = 0; i < 2; i++) {
    const arcGeo = new THREE.TorusGeometry(1.98, 0.1, 8, 18, 0.85);
    const arc = makeMesh(arcGeo, arcTeal, 'LeviathanRingArcB');
    arc.rotation.z = i * Math.PI + 0.5;
    ringB.add(arc);
  }
  group.add(ringB);

  const tail: THREE.Object3D[] = [];
  for (let i = 0; i < 7; i++) {
    const r = 0.95 - i * 0.09;
    const seg = makeMesh(new THREE.SphereGeometry(r, 12, 9), i % 2 === 0 ? lib.bossHull : lib.enemyXeno, 'LeviathanTail');
    seg.scale.set(1.15, 0.72, 1.25);
    const baseX = 0;
    const baseZ = -2.0 - i * 1.32;
    seg.position.set(baseX, 0.55, baseZ);
    seg.userData.baseX = baseX;
    seg.userData.baseZ = baseZ;
    seg.userData.index = i;
    const fin = makeMesh(new THREE.ConeGeometry(0.22 + r * 0.16, 1.0, 5), arcTeal, 'LeviathanTailFin');
    fin.position.set(0, 0.55, 0);
    fin.rotation.x = -Math.PI / 2;
    seg.add(fin);
    group.add(seg);
    tail.push(seg);
  }
  const weak = createWeakPoint(group, 0.9, 2.95);
  group.scale.setScalar(1.06);
  return { group, refs: { ringA, ringB, eye, light, tail, weakPoint: weak.weakPoint, weakMaterial: weak.weakMaterial, tintables: { glowA: arcAmber, glowB: arcTeal, eye: eyeMat } } };
}

