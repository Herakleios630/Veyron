import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { PlanarReflection } from './PlanarReflection';
import { VolumetricScatterPass } from './VolumetricScatterPass';
import { ColorGradePass } from './ColorGradePass';
import { FOG_COLOR, LAYERS } from '../game/constants';
import { QUALITY_PROFILES, type QualityProfile } from '../game/quality';

export interface VolumetricSource {
  position: THREE.Vector3;
  color: THREE.Color;
  strength: number;
  ambient: number;
}

export interface RenderFrameOptions {
  time: number;
  damage: number;
  scatterSources: VolumetricSource[];
}

/**
 * Qualitätsabhängige HDR-Grafikpipeline:
 *
 *  HOCH:   Planare Reflexion (jeden Frame) → HDR + 4× MSAA → Bloom →
 *          Volumetric Scatter → ACES-Output → Color Grade.
 *  MITTEL: Reflexion nur jeden 2. Frame in niedriger Auflösung, Bloom ohne
 *          MSAA/Scatter, reduzierte Pixeldichte.
 *  NIEDRIG: Direktes Rendering ohne EffectComposer, Bloom, Scatter, Reflexion
 *          und Color Grade – ACES-Tonemapping übernimmt der WebGLRenderer.
 */
export class RenderPipeline {
  readonly renderer: THREE.WebGLRenderer;
  readonly composer: EffectComposer;
  readonly renderPass: RenderPass;
  readonly bloomPass: UnrealBloomPass;
  readonly scatterPass: VolumetricScatterPass;
  readonly outputPass: OutputPass;
  readonly gradePass: ColorGradePass;
  readonly reflection: PlanarReflection;

  private readonly scatterUniforms: VolumetricScatterPass['uniforms'];
  private readonly projected = new THREE.Vector3();
  private width = 1;
  private height = 1;
  private quality: QualityProfile = QUALITY_PROFILES.high;
  private renderScale = 1;
  private effectivePixelRatio = 1;
  private frameIndex = 0;

  constructor(canvas: HTMLCanvasElement, scene: THREE.Scene, camera: THREE.PerspectiveCamera) {
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: false,
      alpha: false,
      stencil: false,
      powerPreference: 'high-performance',
    });
    this.renderer.setClearColor(FOG_COLOR, 1);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.shadowMap.enabled = false;
    camera.layers.enable(LAYERS.fx);

    const hdrTarget = new THREE.WebGLRenderTarget(1, 1, {
      type: THREE.HalfFloatType,
      samples: 4,
      depthBuffer: true,
      stencilBuffer: false,
    });
    hdrTarget.texture.name = 'HDRScene';

    this.composer = new EffectComposer(this.renderer, hdrTarget);
    this.renderPass = new RenderPass(scene, camera);
    this.composer.addPass(this.renderPass);

    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.64, 0.52, 0.8);
    this.composer.addPass(this.bloomPass);

    this.scatterPass = new VolumetricScatterPass();
    this.scatterUniforms = this.scatterPass.uniforms;
    this.composer.addPass(this.scatterPass);

    this.outputPass = new OutputPass();
    this.composer.addPass(this.outputPass);

    this.gradePass = new ColorGradePass();
    this.composer.addPass(this.gradePass);

    this.reflection = new PlanarReflection(640, 360);
  }

  get currentProfile(): QualityProfile {
    return this.quality;
  }

  get pixelRatio(): number {
    return this.effectivePixelRatio;
  }

  get scale(): number {
    return this.renderScale;
  }

  setQuality(profile: QualityProfile): void {
    this.applyQuality(profile, this.renderScale);
  }

  /** Setzt Qualitätsprofil und Render-Skalierung in einem Schritt (nur ein Resize). */
  applyQuality(profile: QualityProfile, renderScale = 1): void {
    const nextScale = THREE.MathUtils.clamp(renderScale, 0.5, 1);
    const levelChanged = profile.level !== this.quality.level;
    if (!levelChanged) {
      this.setRenderScale(nextScale);
      return;
    }
    this.quality = profile;
    for (const target of [this.composer.renderTarget1, this.composer.renderTarget2]) {
      target.samples = profile.msaa;
      target.dispose();
    }
    this.bloomPass.enabled = profile.bloom;
    this.scatterPass.enabled = profile.scatter;
    this.reflection.setResolutionScale(profile.reflectionScale);
    this.frameIndex = 0;
    this.renderScale = nextScale;
    if (this.width > 1 && this.height > 1) this.setSize(this.width, this.height, true);
  }

  setRenderScale(scale: number): void {
    const next = THREE.MathUtils.clamp(scale, 0.5, 1);
    if (Math.abs(next - this.renderScale) < 0.001) return;
    this.renderScale = next;
    if (this.width > 1 && this.height > 1) this.setSize(this.width, this.height);
  }

  setSize(width: number, height: number, force = false): void {
    const w = Math.max(1, Math.round(width));
    const h = Math.max(1, Math.round(height));
    const pixelRatio = Math.max(
      0.5,
      Math.min(window.devicePixelRatio || 1, this.quality.pixelRatioCap) * this.renderScale,
    );
    const dimChanged = force || w !== this.width || h !== this.height;
    const ratioChanged = force || Math.abs(pixelRatio - this.effectivePixelRatio) > 0.001;
    if (!dimChanged && !ratioChanged) return;
    this.width = w;
    this.height = h;
    this.effectivePixelRatio = pixelRatio;

    // Nur das ändern, was sich wirklich geändert hat: adaptive Auflösung
    // ändert meist nur die Pixeldichte, nicht die CSS-Dimension.
    if (ratioChanged) this.renderer.setPixelRatio(pixelRatio);
    if (dimChanged) this.renderer.setSize(w, h, false);
    if (!this.quality.direct) {
      if (ratioChanged) this.composer.setPixelRatio(pixelRatio);
      if (dimChanged) this.composer.setSize(w, h);
    }
    if (this.quality.reflection) {
      const effectiveW = Math.round(w * pixelRatio);
      const effectiveH = Math.round(h * pixelRatio);
      this.reflection.setSize(effectiveW, effectiveH);
    }
  }

  render(scene: THREE.Scene, camera: THREE.PerspectiveCamera, options: RenderFrameOptions, deltaTime: number): void {
    this.frameIndex++;
    camera.updateMatrixWorld();

    const doReflection =
      this.quality.reflection &&
      this.quality.reflectionInterval > 0 &&
      this.frameIndex % this.quality.reflectionInterval === 0;
    if (doReflection) this.reflection.render(this.renderer, scene, camera);

    if (this.quality.direct) {
      const previousTarget = this.renderer.getRenderTarget();
      this.renderer.setRenderTarget(null);
      this.renderer.render(scene, camera);
      this.renderer.setRenderTarget(previousTarget);
      return;
    }

    if (this.quality.scatter) {
      const uv = this.scatterUniforms.uLightUV.value as THREE.Vector2[];
      const colors = this.scatterUniforms.uLightColor.value as THREE.Color[];
      const strengths = this.scatterUniforms.uStrength.value as number[];
      const ambients = this.scatterUniforms.uAmbient.value as number[];

      for (let i = 0; i < 2; i++) {
        const source = options.scatterSources[i];
        if (source) {
          this.projected.copy(source.position).project(camera);
          uv[i].set(this.projected.x * 0.5 + 0.5, this.projected.y * 0.5 + 0.5);
          colors[i].copy(source.color);
          strengths[i] = source.strength;
          ambients[i] = source.ambient;
        } else {
          strengths[i] = 0;
        }
      }
      this.scatterUniforms.uTime.value = options.time;
    }

    this.gradePass.uniforms.uTime.value = options.time;
    this.gradePass.uniforms.uDamage.value = options.damage;

    this.composer.render(deltaTime);
  }
}
