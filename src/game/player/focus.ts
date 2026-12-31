import * as THREE from 'three';

/** Sichtbarer Fokus-Kern: markiert im Praezisionsflug die echte Trefferzone. */
export class FocusMarker {
  readonly mesh: THREE.Mesh;
  private readonly mat: THREE.MeshBasicMaterial;

  constructor(scene: THREE.Scene) {
    const geo = new THREE.RingGeometry(0.36, 0.48, 22);
    geo.rotateX(-Math.PI / 2);
    this.mat = new THREE.MeshBasicMaterial({
      color: 0x9fefff,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
      fog: false,
      side: THREE.DoubleSide,
    });
    this.mesh = new THREE.Mesh(geo, this.mat);
    this.mesh.name = 'FocusCore';
    this.mesh.visible = false;
    this.mesh.renderOrder = 23;
    scene.add(this.mesh);
  }

  update(x: number, y: number, z: number, time: number, active: boolean): void {
    this.mesh.visible = active;
    if (!active) return;
    const pulse = 1 + 0.14 * Math.sin(time * 12);
    this.mesh.position.set(x, y - 0.25, z);
    this.mesh.scale.setScalar(pulse);
    this.mesh.rotation.y = time * 2.6;
  }
}
