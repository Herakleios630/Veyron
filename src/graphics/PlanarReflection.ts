import * as THREE from 'three';
import { LAYERS } from '../game/constants';

/**
 * Planare Spiegelung an der Ebene y = 0.
 *
 * Die Kamera wird an der Wasseroberfläche gespiegelt, die Szene (ohne Wasser
 * und ohne Nicht-Spiegel-Layer) in ein HDR-Render-Target gerendert und die
 * Projektionsmatrix für den Wasser-Shader bereitgestellt. Die eigentliche
 * Reflexion wird im Wasser-Shader mit wellenabhängiger UV-Verschiebung und
 * Fresnel-Mischung abgetastet.
 */
export class PlanarReflection {
  readonly target: THREE.WebGLRenderTarget;
  readonly camera: THREE.PerspectiveCamera;
  readonly textureMatrix = new THREE.Matrix4();
  readonly hidden = new Set<THREE.Object3D>();

  private readonly bias = new THREE.Matrix4().set(
    0.5, 0.0, 0.0, 0.5,
    0.0, 0.5, 0.0, 0.5,
    0.0, 0.0, 0.5, 0.5,
    0.0, 0.0, 0.0, 1.0,
  );
  private readonly clipPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0.03);
  private readonly camPos = new THREE.Vector3();
  private readonly camForward = new THREE.Vector3();
  private readonly camUp = new THREE.Vector3();
  private readonly virtualTarget = new THREE.Vector3();
  private resolutionScale = 0.55;

  constructor(width: number, height: number) {
    this.target = new THREE.WebGLRenderTarget(width, height, {
      type: THREE.HalfFloatType,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: true,
      stencilBuffer: false,
    });
    this.target.texture.name = 'PlanarReflection.hdr';
    this.camera = new THREE.PerspectiveCamera();
    this.camera.layers.set(LAYERS.main);
  }

  setResolutionScale(scale: number): void {
    this.resolutionScale = THREE.MathUtils.clamp(scale, 0.18, 0.75);
  }

  setSize(pixelWidth: number, pixelHeight: number): void {
    const w0 = Math.max(1, pixelWidth);
    const h0 = Math.max(1, pixelHeight);
    // Skalierung so wählen, dass das Seitenverhältnis erhalten bleibt und die
    // Reflexionsauflösung je nach Qualitätsstufe begrenzt ist.
    const scale = Math.min(this.resolutionScale, 1440 / w0, 900 / h0);
    const w = Math.max(192, Math.round(w0 * scale));
    const h = Math.max(108, Math.round(h0 * scale));
    this.target.setSize(w, h);
  }

  render(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera): void {
    camera.updateMatrixWorld();
    camera.getWorldPosition(this.camPos);
    camera.getWorldDirection(this.camForward);
    this.camUp.set(0, 1, 0).applyQuaternion(camera.quaternion);

    const virt = this.camera;
    virt.position.set(this.camPos.x, -this.camPos.y, this.camPos.z);
    this.virtualTarget.set(
      virt.position.x + this.camForward.x,
      virt.position.y - this.camForward.y,
      virt.position.z + this.camForward.z,
    );
    virt.up.set(this.camUp.x, -this.camUp.y, this.camUp.z);
    virt.lookAt(this.virtualTarget);
    virt.near = camera.near;
    virt.far = camera.far;
    virt.projectionMatrix.copy(camera.projectionMatrix);
    virt.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
    virt.updateMatrixWorld(true);

    this.textureMatrix.copy(this.bias).multiply(virt.projectionMatrix).multiply(virt.matrixWorldInverse);

    const visibility: Array<[THREE.Object3D, boolean]> = [];
    this.hidden.forEach((obj) => {
      visibility.push([obj, obj.visible]);
      obj.visible = false;
    });

    const previousTarget = renderer.getRenderTarget();
    const previousClipping = renderer.clippingPlanes;
    renderer.clippingPlanes = [this.clipPlane];
    renderer.setRenderTarget(this.target);
    renderer.clear(true, true, true);
    renderer.render(scene, virt);
    renderer.setRenderTarget(previousTarget);
    renderer.clippingPlanes = previousClipping;

    for (const [obj, visible] of visibility) obj.visible = visible;
  }
}
