import * as THREE from 'three';
import type { MaterialLibrary } from './materials';

type Pt = readonly [number, number];

const V_Z = new THREE.Vector3(0, 0, 1);

/**
 * Planform (Draufsicht) in der XZ-Ebene. Punkte sind (x, forward);
 * forward zeigt zunächst nach -Z. Für +Z-Flugrichtung wird die Geometrie
 * anschließend um 180° um Y gedreht.
 */
function planform(points: readonly Pt[], depth: number, bevel: number): THREE.ExtrudeGeometry {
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

function mirrorPlanform(points: readonly Pt[]): Pt[] {
  return points.map(([x, f]) => [-x, f] as Pt).reverse();
}

function stripBetween(a: THREE.Vector3, b: THREE.Vector3, thickness: number, material: THREE.Material, width = 1): THREE.Mesh {
  const dir = b.clone().sub(a);
  const length = dir.length();
  const geometry = new THREE.BoxGeometry(thickness * width, thickness, length);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.copy(a).addScaledVector(dir, 0.5);
  mesh.quaternion.setFromUnitVectors(V_Z, dir.normalize());
  return mesh;
}

function makeMesh(geometry: THREE.BufferGeometry, material: THREE.Material, name: string): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = name;
  return mesh;
}

// ---------------------------------------------------------------------------
// Player
// ---------------------------------------------------------------------------

const PLAYER_HULL: Pt[] = [
  [0, 2.65],
  [0.22, 2.15],
  [0.48, 1.35],
  [0.58, 0.2],
  [0.54, -0.85],
  [0.38, -1.55],
  [0.2, -1.9],
  [0.2, -2.05],
  [-0.2, -2.05],
  [-0.2, -1.9],
  [-0.38, -1.55],
  [-0.54, -0.85],
  [-0.58, 0.2],
  [-0.48, 1.35],
  [-0.22, 2.15],
];

const PLAYER_WING_R: Pt[] = [
  [0.4, 0.86],
  [2.2, -0.25],
  [2.33, -0.9],
  [0.6, -1.36],
  [0.28, -0.6],
];

const SHIELD_VERTEX = /* glsl */ `
  varying vec3 vNormalW;
  varying vec3 vViewW;
  varying vec3 vLocal;

  void main() {
    vLocal = position;
    vec4 world = modelMatrix * vec4(position, 1.0);
    mat3 normalMatrixW = transpose(inverse(mat3(modelMatrix)));
    vNormalW = normalize(normalMatrixW * normal);
    vViewW = normalize(cameraPosition - world.xyz);
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const SHIELD_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uOpacity;

  varying vec3 vNormalW;
  varying vec3 vViewW;
  varying vec3 vLocal;

  void main() {
    float rim = pow(1.0 - abs(dot(normalize(vNormalW), normalize(vViewW))), 2.2);
    float lon = atan(vLocal.z, vLocal.x);
    float gridA = smoothstep(0.8, 0.98, abs(sin(lon * 9.0 + uTime * 0.7)));
    float gridB = smoothstep(0.8, 0.98, abs(sin(vLocal.y * 12.5 - uTime * 0.9)));
    float grid = max(gridA, gridB) * (0.35 + 0.65 * rim);
    float pulse = 0.86 + 0.14 * sin(uTime * 5.0);
    float intensity = (rim * 0.95 + grid * 0.38 + 0.012) * uOpacity * pulse;
    gl_FragColor = vec4(vec3(0.16, 1.15, 1.75) * intensity, 1.0);
  }
`;

export interface PlayerModel {
  group: THREE.Group;
  thrusters: THREE.Mesh[];
  hullMaterial: THREE.MeshStandardMaterial;
  wingMaterial: THREE.MeshStandardMaterial;
  glowMaterial: THREE.MeshBasicMaterial;
  glowSolidMaterial: THREE.MeshBasicMaterial;
  groundGroup: THREE.Group;
  flameMaterial: THREE.MeshBasicMaterial;
  shield: THREE.Mesh;
  shieldMaterial: THREE.ShaderMaterial;
  haloGroup: THREE.Group;
  haloMaterial: THREE.MeshBasicMaterial;
  engineLight: THREE.PointLight;
  engineAnchors: THREE.Object3D[];
}

export function createPlayerModel(lib: MaterialLibrary): PlayerModel {
  const group = new THREE.Group();
  group.name = 'PlayerInterceptor';

  // Eigene Materialkopien, damit Ship-Skins nur den Spieler umfärben.
  const hullMaterial = lib.hull.clone();
  const wingMaterial = lib.hullWing.clone();
  const glowMaterial = lib.glowCyan.clone();
  const glowSolidMaterial = lib.glowCyanSolid.clone();

  const hull = makeMesh(planform(PLAYER_HULL, 0.3, 0.085), hullMaterial, 'Hull');
  group.add(hull);

  for (const side of [1, -1]) {
    const wingPoints = side > 0 ? PLAYER_WING_R : mirrorPlanform(PLAYER_WING_R);
    const wing = makeMesh(planform(wingPoints, 0.15, 0.055), wingMaterial, `Wing${side > 0 ? 'R' : 'L'}`);
    wing.position.y = -0.045;
    group.add(wing);

    // Leuchtende Vorderkanten
    group.add(
      stripBetween(
        new THREE.Vector3(side * 0.44, 0.13, -0.82),
        new THREE.Vector3(side * 2.22, 0.1, 0.27),
        0.062,
        glowMaterial,
        1.15,
      ),
    );

    // Leitwerksflossen
    const fin = makeMesh(new THREE.BoxGeometry(0.07, 0.5, 0.86), lib.darkMetal, 'Fin');
    fin.position.set(side * 0.5, 0.3, 1.08);
    fin.rotation.set(-0.14, 0, -side * 0.28);
    group.add(fin);

    // Flügelkanonen
    const barrelGeo = new THREE.CylinderGeometry(0.06, 0.075, 1.75, 10);
    barrelGeo.rotateX(Math.PI / 2);
    const barrel = makeMesh(barrelGeo, lib.gunMetal, 'WingCannon');
    barrel.position.set(side * 1.46, -0.025, 0.14);
    group.add(barrel);
    const cannonTip = makeMesh(new THREE.SphereGeometry(0.085, 10, 8), glowSolidMaterial, 'CannonTip');
    cannonTip.position.set(side * 1.46, -0.025, -0.75);
    group.add(cannonTip);
  }

  // Nase: leuchtende Schwerter + heller Bug-Punkt als Wiedererkennungsmerkmal
  group.add(stripBetween(new THREE.Vector3(0.06, 0.235, -2.25), new THREE.Vector3(0.34, 0.225, -1.02), 0.055, glowMaterial, 1.1));
  group.add(stripBetween(new THREE.Vector3(-0.06, 0.235, -2.25), new THREE.Vector3(-0.34, 0.225, -1.02), 0.055, glowMaterial, 1.1));
  const noseTip = makeMesh(new THREE.SphereGeometry(0.095, 12, 8), lib.glowWhite, 'NoseBeacon');
  noseTip.scale.set(1, 0.8, 1.5);
  noseTip.position.set(0, 0.05, -2.58);
  group.add(noseTip);

  // Cockpit
  const cockpit = makeMesh(new THREE.SphereGeometry(0.32, 20, 14), lib.cockpit, 'Cockpit');
  cockpit.scale.set(0.85, 0.55, 1.82);
  cockpit.position.set(0, 0.245, -0.38);
  group.add(cockpit);

  // Rückenkamm mit Lüftung
  const spine = makeMesh(new THREE.BoxGeometry(0.26, 0.14, 1.15), lib.darkMetal, 'Spine');
  spine.position.set(0, 0.275, 1.0);
  group.add(spine);
  const spineGlow = makeMesh(new THREE.BoxGeometry(0.07, 0.035, 0.56), glowMaterial, 'SpineGlow');
  spineGlow.position.set(0, 0.355, 0.98);
  group.add(spineGlow);

  // Triebwerke
  const thrusters: THREE.Mesh[] = [];
  const engineAnchors: THREE.Object3D[] = [];
  const flameGeometry = new THREE.ConeGeometry(0.145, 1.3, 12, 1, true);
  flameGeometry.rotateX(Math.PI / 2);
  flameGeometry.translate(0, 0, 0.65);
  const flameMaterial = new THREE.MeshBasicMaterial({
    color: new THREE.Color().setRGB(0.12, 1.2, 2.1),
    blending: THREE.AdditiveBlending,
    transparent: true,
    opacity: 0.66,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: false,
  });

  for (const side of [1, -1]) {
    const podGeo = new THREE.CylinderGeometry(0.28, 0.2, 1.72, 18, 1);
    podGeo.rotateX(Math.PI / 2);
    const pod = makeMesh(podGeo, lib.gunMetal, 'EnginePod');
    pod.position.set(side * 0.64, -0.02, 0.96);
    group.add(pod);

    const nozzle = makeMesh(new THREE.TorusGeometry(0.26, 0.045, 10, 24), glowMaterial, 'NozzleRing');
    nozzle.position.set(side * 0.64, -0.02, 1.83);
    group.add(nozzle);

    const core = makeMesh(new THREE.CircleGeometry(0.15, 20), glowSolidMaterial, 'EngineCore');
    core.position.set(side * 0.64, -0.02, 1.84);
    group.add(core);

    const flame = makeMesh(flameGeometry, flameMaterial, 'ThrusterFlame');
    flame.position.set(side * 0.64, -0.02, 1.9);
    flame.renderOrder = 16;
    group.add(flame);
    thrusters.push(flame);

    const anchor = new THREE.Object3D();
    anchor.position.set(side * 0.64, -0.02, 2.15);
    group.add(anchor);
    engineAnchors.push(anchor);
  }

  const engineLight = new THREE.PointLight(0x62eaff, 34, 20, 2);
  engineLight.position.set(0, 0.35, 2.6);
  group.add(engineLight);

  // Schutzschild (bei Unverwundbarkeit sichtbar)
  const shieldMaterial = new THREE.ShaderMaterial({
    name: 'PlayerShield',
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
    },
    vertexShader: SHIELD_VERTEX,
    fragmentShader: SHIELD_FRAGMENT,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.FrontSide,
  });
  const shield = makeMesh(new THREE.SphereGeometry(2.0, 32, 20), shieldMaterial, 'ShieldBubble');
  shield.scale.set(1.16, 0.54, 1.46);
  shield.position.y = 0.05;
  shield.visible = false;
  shield.renderOrder = 15;
  group.add(shield);

  // Freundschafts-Halo: drei leuchtende Segmente um das Schiff, damit der Spieler
  // auch in hektischen Szenen sofort von Gegnern und Hintergrund unterscheidbar bleibt.
  const haloMaterial = new THREE.MeshBasicMaterial({
    color: new THREE.Color().setRGB(0.14, 1.25, 1.85),
    blending: THREE.AdditiveBlending,
    transparent: true,
    opacity: 0.38,
    depthWrite: false,
    fog: false,
    side: THREE.DoubleSide,
  });
  const haloGroup = new THREE.Group();
  haloGroup.name = 'PlayerHalo';
  const haloArc = new THREE.RingGeometry(2.58, 2.7, 28, 1, 0, Math.PI * 0.5);
  haloArc.rotateX(-Math.PI / 2);
  for (let i = 0; i < 3; i++) {
    const arc = makeMesh(haloArc, haloMaterial, 'PlayerHaloArc');
    arc.rotation.y = (i / 3) * Math.PI * 2;
    arc.renderOrder = 14;
    haloGroup.add(arc);
  }
  haloGroup.position.y = -0.03;
  group.add(haloGroup);

  // Bodenmodus: kompakter Hover-Panzer (nur sichtbar, wenn der Spieler in den Bodenmodus wechselt).
  const groundGroup = new THREE.Group();
  groundGroup.name = 'GroundHoverTank';
  groundGroup.visible = false;
  groundGroup.position.y = -0.9;
  const chassis = makeMesh(new THREE.BoxGeometry(1.5, 0.42, 2.35), hullMaterial, 'GroundChassis');
  chassis.position.y = 0.02;
  const glacis = makeMesh(new THREE.BoxGeometry(1.22, 0.26, 0.78), hullMaterial, 'GroundGlacis');
  glacis.position.set(0, 0.16, -1.25);
  groundGroup.add(chassis, glacis);
  for (const side of [-1, 1]) {
    const skirt = makeMesh(new THREE.BoxGeometry(0.32, 0.34, 2.5), wingMaterial, 'GroundSkirt');
    skirt.position.set(side * 0.94, 0.02, 0.02);
    const tread = makeMesh(new THREE.BoxGeometry(0.26, 0.32, 2.72), lib.darkMetal, 'GroundTread');
    tread.position.set(side * 1.17, -0.24, 0.02);
    const rearGlow = makeMesh(new THREE.BoxGeometry(0.3, 0.12, 0.1), glowMaterial, 'GroundRearGlow');
    rearGlow.position.set(side * 0.46, 0.06, 1.22);
    groundGroup.add(skirt, tread, rearGlow);
  }
  const turret = makeMesh(new THREE.CylinderGeometry(0.5, 0.68, 0.34, 8), wingMaterial, 'GroundTurret');
  turret.rotation.y = Math.PI / 8;
  turret.position.set(0, 0.38, 0.08);
  const barrel = makeMesh(new THREE.CylinderGeometry(0.085, 0.12, 1.75, 8), hullMaterial, 'GroundBarrel');
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.39, -1.16);
  const muzzle = makeMesh(new THREE.BoxGeometry(0.28, 0.16, 0.18), glowSolidMaterial, 'GroundMuzzle');
  muzzle.position.set(0, 0.39, -2.02);
  for (const [px, pz] of [[-0.78, -1.02], [0.78, -1.02], [-0.78, 0.94], [0.78, 0.94]] as [number, number][]) {
    const pad = makeMesh(new THREE.CylinderGeometry(0.22, 0.26, 0.1, 10), glowSolidMaterial, 'GroundHoverPad');
    pad.position.set(px, -0.27, pz);
    groundGroup.add(pad);
  }
  groundGroup.add(turret, barrel, muzzle);
  group.add(groundGroup);

  group.scale.setScalar(0.95);
  return {
    group,
    groundGroup,
    thrusters,
    hullMaterial,
    wingMaterial,
    glowMaterial,
    glowSolidMaterial,
    flameMaterial,
    shield,
    shieldMaterial,
    haloGroup,
    haloMaterial,
    engineLight,
    engineAnchors,
  };
}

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
  group.scale.setScalar(1.08);
  return { group, refs: { ringA, ringB, eye, light } };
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
  group.scale.setScalar(1.08);
  return { group, refs: { ringA, ringB, eye, light, tintables: { glowA: arcPink, glowB: arcCyan, eye: eyeMat } } };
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
  group.scale.setScalar(1.02);
  return { group, refs: { ringA, ringB, eye, light, pods, tintables: { glowA: acid, glowB: violet, eye: eyeMat } } };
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
  group.scale.setScalar(1.06);
  return { group, refs: { ringA, ringB, eye, light, tail, tintables: { glowA: arcAmber, glowB: arcTeal, eye: eyeMat } } };
}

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
