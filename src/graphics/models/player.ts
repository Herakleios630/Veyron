import * as THREE from 'three';
import type { MaterialLibrary } from '../materials';
import { planform, mirrorPlanform, stripBetween, makeMesh, type Pt } from './common';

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

