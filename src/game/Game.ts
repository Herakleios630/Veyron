import * as THREE from 'three';
import {
  CAMERA,
  HDR,
  WORLD,
  clamp,
  damp,
  easeInOutQuad,
  type GameMode,
} from './constants';
import { Input } from './Input';
import { AudioSystem } from './AudioSystem';
import { Effects } from './Effects';
import { ProjectileSystem } from './ProjectileSystem';
import { PickupSystem, type Pickup, type PickupKind } from './PickupSystem';
import { Player } from './Player';
import { EnemySystem, type Enemy, type EnemyKind } from './EnemySystem';
import { WaveDirector } from './WaveDirector';
import { MissileSystem } from './MissileSystem';
import { rollUpgradeChoices, type UpgradeChoice, type WeaponId } from './weapons';
import {
  QUALITY_PREFERENCES,
  QUALITY_PROFILES,
  detectInitialQuality,
  qualityPreferenceLabel,
  type QualityLevel,
  type QualityPreference,
  type QualityProfile,
} from './quality';
import { ZONES, type ZoneDef } from './zones';
import { RenderPipeline, type VolumetricSource } from '../graphics/RenderPipeline';
import { createPBRTextureLibrary } from '../graphics/textures';
import { MaterialLibrary } from '../graphics/materials';
import { createEnvironmentMap } from '../graphics/environment';
import { WaterSurface } from '../graphics/WaterSurface';
import { CitySurface } from '../graphics/CitySurface';
import { MoteField } from '../graphics/InstancedMotes';
import { ScenerySystem } from '../graphics/ScenerySystem';
import { Hud, type GameOverStats } from '../ui/Hud';

const STORAGE_BEST = 'veyron-best-v1';
const STORAGE_MUTE = 'veyron-muted-v1';
const STORAGE_QUALITY = 'veyron-quality-v1';
const COMBO_WINDOW = 2.9;

export class Game {
  state: GameMode = 'title';
  debugGod = false;

  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(CAMERA.fov, 16 / 9, CAMERA.near, CAMERA.far);
  private readonly pipeline: RenderPipeline;
  private readonly input: Input;
  private readonly audio = new AudioSystem();
  private readonly hud: Hud;
  private readonly effects: Effects;
  private readonly projectiles: ProjectileSystem;
  private readonly missiles: MissileSystem;
  private readonly pickups: PickupSystem;
  private readonly enemies: EnemySystem;
  private readonly waves: WaveDirector;
  private readonly player: Player;
  private readonly scenery: ScenerySystem;
  private readonly motes: MoteField;
  private readonly water: WaterSurface;
  private readonly citySurface: CitySurface;
  private readonly lib: MaterialLibrary;

  private readonly scatterSources: [VolumetricSource, VolumetricSource] = [
    {
      position: new THREE.Vector3(0, 48, -70),
      color: new THREE.Color().setRGB(0.32, 0.78, 1.0),
      strength: 0.75,
      ambient: 0.016,
    },
    {
      position: new THREE.Vector3(0, 8, -14),
      color: new THREE.Color().setRGB(1.0, 0.36, 0.68),
      strength: 0,
      ambient: 0.007,
    },
  ];

  private readonly raycaster = new THREE.Raycaster();
  private readonly pointerPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -WORLD.playerY);
  private readonly tmpVec = new THREE.Vector3();
  private readonly tmpNdc = new THREE.Vector2();
  private readonly tmpHit = new THREE.Vector3();

  private viewWidth = 1;
  private viewHeight = 1;
  private scroll = 0;
  private visualTime = 0;
  private camX = 0;
  private camHeight: number = CAMERA.height;
  private camDistance: number = CAMERA.distance;
  private camLookZ: number = CAMERA.lookZ;
  private portrait = false;
  private fieldHalfWidth: number = WORLD.halfWidth;
  private zone: ZoneDef = ZONES[0];
  private hemiLight!: THREE.HemisphereLight;
  private keyLight!: THREE.DirectionalLight;
  private rimLight!: THREE.DirectionalLight;
  private fillLight!: THREE.DirectionalLight;

  private qualityPreference: QualityPreference = 'auto';
  private autoBaseQuality: QualityLevel = 'high';
  private qualityLevel: QualityLevel = 'high';
  private qualityProfile: QualityProfile = QUALITY_PROFILES.high;
  private renderScale = 1;
  private adaptiveTimer = 0;
  private lowFpsStreak = 0;
  private highFpsStreak = 0;

  private score = 0;
  private highscore = 0;
  private previousBest = 0;
  private kills = 0;
  private shotsHit = 0;
  private combo = 0;
  private comboTimer = 0;
  private maxComboMultiplier = 1;
  private bossesDefeated = 0;
  private bossDefeatedThisRun = false;

  private upgradeChoices: UpgradeChoice[] = [];
  private respawnTimer = 0;
  private pendingGameOver = 0;
  private slowmoTimer = 0;
  private slowmoDuration = 1;
  private slowmoMin = 0.34;
  private damageFlash = 0;

  private running = false;
  private frameHandle = 0;
  private lastFrame = 0;
  private bootHidden = false;
  private smoothedFps = 60;

  constructor(canvas: HTMLCanvasElement) {
    this.input = new Input(canvas);
    this.loadPreferences();
    this.autoBaseQuality = detectInitialQuality();
    this.qualityLevel = this.qualityPreference === 'auto' ? this.autoBaseQuality : this.qualityPreference;
    this.qualityProfile = QUALITY_PROFILES[this.qualityLevel];

    this.scene.background = new THREE.Color(ZONES[0].skyColor);
    this.scene.fog = new THREE.FogExp2(ZONES[0].fogColor, ZONES[0].fogDensity);

    this.pipeline = new RenderPipeline(canvas, this.scene, this.camera);
    this.pipeline.setQuality(this.qualityProfile);
    const envMap = createEnvironmentMap(this.pipeline.renderer);
    this.scene.environment = envMap;
    this.scene.environmentIntensity = 1.12;
    this.setupLights();

    const anisotropyCap = this.qualityLevel === 'high' ? 8 : this.qualityLevel === 'medium' ? 4 : 1;
    const textures = createPBRTextureLibrary(
      Math.min(this.pipeline.renderer.capabilities.getMaxAnisotropy(), anisotropyCap),
    );
    this.lib = new MaterialLibrary(textures);

    this.water = new WaterSurface(this.pipeline.reflection.textureMatrix, this.pipeline.reflection.target.texture);
    this.scene.add(this.water.mesh);
    this.pipeline.reflection.hidden.add(this.water.mesh);

    this.citySurface = new CitySurface(this.pipeline.reflection.textureMatrix, this.pipeline.reflection.target.texture);
    this.scene.add(this.citySurface.mesh);
    this.pipeline.reflection.hidden.add(this.citySurface.mesh);

    this.motes = new MoteField(420, 90210);
    this.scene.add(this.motes.mesh);
    this.pipeline.reflection.hidden.add(this.motes.mesh);

    this.effects = new Effects(this.scene);
    this.projectiles = new ProjectileSystem(this.scene);
    this.missiles = new MissileSystem(this.scene);
    this.pickups = new PickupSystem(this.scene);
    this.scenery = new ScenerySystem(this.scene, this.lib, 881988);

    this.enemies = new EnemySystem(this.scene, this.lib, this.projectiles, this.effects, this.audio, {
      onEnemyKilled: (enemy) => this.registerKill(enemy),
      onBossPhase: (enemy, phase) => this.handleBossPhase(enemy, phase),
      onBossDying: (enemy) => this.handleBossDying(enemy),
      onBossDefeated: (enemy) => this.handleBossDefeated(enemy),
    });

    this.waves = new WaveDirector(this.enemies, {
      onWaveStart: (wave, zone) => {
        this.applyZone(zone);
        this.hud.setWave(wave, this.waves.variant, zone.name);
      },
      onAnnounce: (kicker, title, subtitle, variant) => {
        if (variant === 'danger') this.audio.alarm();
        this.hud.announce(kicker, title, subtitle, variant, 2.45);
      },
    });

    this.player = new Player(this.scene, this.lib, this.projectiles, this.effects, this.audio, this.missiles);

    this.hud = new Hud({
      onStart: () => this.startRun(),
      onPause: () => this.pause(),
      onResume: () => this.resume(),
      onRetry: () => this.startRun(),
      onPauseRestart: () => this.startRun(),
      onBackToTitle: () => this.enterTitle(),
      onToggleMute: () => this.toggleMute(),
      onCycleQuality: () => this.cycleQuality(),
      onChooseUpgrade: (index) => this.chooseUpgrade(index),
    });
    this.hud.setMuted(this.audio.muted);
    this.hud.updateTitleScore(this.highscore);
    this.hud.setWave(1, 0, ZONES[0].name);
    this.applyZone(ZONES[0]);
    this.applyQuality(this.qualityLevel);
    this.resize();
  }

  // -------------------------------------------------------------------------
  // Setup
  // -------------------------------------------------------------------------

  private setupLights(): void {
    this.hemiLight = new THREE.HemisphereLight(0x78bcff, 0x201030, 0.86);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xb6e9ff, 3.05);
    this.keyLight.position.set(-16, 28, 8);
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight(0xff66b8, 1.55);
    this.rimLight.position.set(20, 12, -8);
    this.scene.add(this.rimLight);

    this.fillLight = new THREE.DirectionalLight(0x5a7dff, 0.85);
    this.fillLight.position.set(4, 10, 24);
    this.scene.add(this.fillLight);
  }

  private loadPreferences(): void {
    try {
      const best = window.localStorage.getItem(STORAGE_BEST);
      const parsed = best ? Number.parseInt(best, 10) : 0;
      this.highscore = Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
      const muted = window.localStorage.getItem(STORAGE_MUTE) === '1';
      this.audio.muted = muted;
      const storedQuality = window.localStorage.getItem(STORAGE_QUALITY) as QualityPreference | null;
      if (storedQuality && QUALITY_PREFERENCES.includes(storedQuality)) {
        this.qualityPreference = storedQuality;
      }
    } catch {
      this.highscore = 0;
    }
  }

  private saveBest(): void {
    try {
      window.localStorage.setItem(STORAGE_BEST, String(Math.max(this.highscore, this.score)));
    } catch {
      // Storage kann in privaten Kontexten blockiert sein.
    }
  }

  resize(): void {
    const width = Math.max(320, window.innerWidth);
    const height = Math.max(240, window.innerHeight);
    const aspect = width / height;
    this.viewWidth = width;
    this.viewHeight = height;

    // Hochformat: Kamera rückt höher/weiter zurück und der Spielbereich wird
    // schmaler, damit das komplette Geschehen auch vertikal sichtbar bleibt.
    this.portrait = aspect < 0.92;
    this.camHeight = this.portrait ? 48 : CAMERA.height;
    this.camDistance = this.portrait ? 24 : CAMERA.distance;
    this.camLookZ = this.portrait ? -10 : CAMERA.lookZ;
    const fov = this.portrait ? 54 : CAMERA.fov;
    this.camera.fov = fov;
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();

    const approxDist = Math.hypot(this.camHeight - WORLD.playerY, this.camDistance - 2);
    const visibleHalf = approxDist * Math.tan(THREE.MathUtils.degToRad(fov / 2)) * aspect;
    const fieldHalf = clamp(visibleHalf * 0.84, 7.4, WORLD.halfWidth);
    this.fieldHalfWidth = fieldHalf;
    this.player.halfWidth = fieldHalf;
    this.enemies.fieldHalfWidth = fieldHalf;
    this.pickups.halfWidth = fieldHalf;
    if (this.player.x > fieldHalf) this.player.x = fieldHalf;
    else if (this.player.x < -fieldHalf) this.player.x = -fieldHalf;

    this.hud.setRotateHint(false);
    this.pipeline.setSize(width, height);
  }

  private applyZone(zone: ZoneDef): void {
    this.zone = zone;
    this.audio.setZone(zone.id);
    const background = this.scene.background as THREE.Color;
    background.setHex(zone.skyColor);
    const fog = this.scene.fog as THREE.FogExp2;
    fog.color.setHex(zone.fogColor);
    fog.density = zone.fogDensity;
    this.pipeline.renderer.setClearColor(zone.fogColor, 1);
    this.water.setTheme({
      deep: zone.water.deep,
      lane: zone.water.lane,
      accent: zone.water.accent,
      fogColor: zone.fogColor,
      fogDensity: zone.fogDensity,
    });
    this.water.setFarEdge(zone.id === 'asteroid' ? -22 : zone.id === 'planet' ? -20 : null);
    const isCity = zone.id === 'city';
    this.water.mesh.visible = !isCity;
    this.citySurface.mesh.visible = isCity;
    this.citySurface.setTheme({ fogColor: zone.fogColor, fogDensity: zone.fogDensity });
    this.hemiLight.color.setHex(zone.lights.hemiSky);
    this.hemiLight.groundColor.setHex(zone.lights.hemiGround);
    this.keyLight.color.setHex(zone.lights.key);
    this.rimLight.color.setHex(zone.lights.rim);
    this.fillLight.color.setHex(zone.lights.fill);
    this.scatterSources[0].color.setRGB(zone.orbitalColor[0], zone.orbitalColor[1], zone.orbitalColor[2]);
    this.scenery.setZone(zone);
    this.scenery.setEffectsQuality(this.qualityProfile.chunkBeams, this.qualityProfile.searchlights);
  }

  private applyQuality(level: QualityLevel): void {
    const profile = QUALITY_PROFILES[level];
    this.qualityLevel = level;
    this.qualityProfile = profile;
    this.renderScale = 1;
    this.adaptiveTimer = 0;
    this.lowFpsStreak = 0;
    this.highFpsStreak = 0;
    this.pipeline.setQuality(profile);
    this.pipeline.setRenderScale(1);
    this.scenery.setEffectsQuality(profile.chunkBeams, profile.searchlights);
    this.motes.mesh.visible = profile.motes;
    this.effects.density = profile.particleScale;
    this.water.setReflectionAmount(profile.reflection ? 1 : 0);
    this.citySurface.setReflectionAmount(profile.reflection ? 1 : 0);
    document.documentElement.dataset.quality = level;
    this.hud.setQuality(qualityPreferenceLabel(this.qualityPreference, level));
  }

  private cycleQuality(): void {
    const index = QUALITY_PREFERENCES.indexOf(this.qualityPreference);
    this.qualityPreference = QUALITY_PREFERENCES[(index + 1) % QUALITY_PREFERENCES.length];
    try {
      window.localStorage.setItem(STORAGE_QUALITY, this.qualityPreference);
    } catch {
      // ignorieren
    }
    if (this.qualityPreference === 'auto') {
      this.autoBaseQuality = detectInitialQuality();
      this.applyQuality(this.autoBaseQuality);
    } else {
      this.applyQuality(this.qualityPreference);
    }
    this.audio.click();
  }

  private setRenderScale(scale: number): void {
    this.renderScale = scale;
    this.pipeline.setRenderScale(scale);
  }

  private updateAdaptiveQuality(rawDt: number): void {
    if (this.qualityPreference !== 'auto' || document.hidden) return;
    this.adaptiveTimer += rawDt;
    if (this.adaptiveTimer < 1.4) return;
    this.adaptiveTimer = 0;
    const fps = this.smoothedFps;

    if (fps < 42) {
      this.lowFpsStreak++;
      this.highFpsStreak = 0;
    } else if (fps > 56) {
      this.highFpsStreak++;
      this.lowFpsStreak = 0;
    } else {
      this.lowFpsStreak = 0;
      this.highFpsStreak = 0;
    }

    if (this.lowFpsStreak >= 2) {
      this.lowFpsStreak = 0;
      if (this.renderScale > 0.66) {
        this.setRenderScale(Math.max(0.65, this.renderScale - 0.17));
      } else if (this.qualityLevel !== 'low') {
        this.applyQuality(this.qualityLevel === 'high' ? 'medium' : 'low');
      } else if (this.renderScale > 0.52) {
        this.setRenderScale(0.5);
      }
    } else if (this.highFpsStreak >= 5) {
      this.highFpsStreak = 0;
      if (this.qualityLevel !== this.autoBaseQuality) {
        const order: QualityLevel[] = ['low', 'medium', 'high'];
        const next = order[Math.min(order.length - 1, order.indexOf(this.qualityLevel) + 1)];
        this.applyQuality(next);
      } else if (this.renderScale < 0.99) {
        this.setRenderScale(Math.min(1, this.renderScale + 0.17));
      }
    }
  }

  start(): void {
    if (this.running) return;
    this.running = true;

    const unlock = (): void => this.audio.ensure();
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock);

    window.addEventListener('resize', () => this.resize());
    window.addEventListener('blur', () => {
      if (this.state === 'playing') this.pause();
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.state === 'playing') this.pause();
    });

    this.resize();
    this.enterTitle();
    this.lastFrame = performance.now();

    const frame = (now: number): void => {
      if (!this.running) return;
      const rawDt = Math.min(0.05, Math.max(0.0001, (now - this.lastFrame) / 1000));
      this.lastFrame = now;
      this.smoothedFps = this.smoothedFps * 0.92 + (1 / rawDt) * 0.08;
      try {
        this.tick(rawDt);
        this.render(rawDt);
        this.updateAdaptiveQuality(rawDt);
        if (!this.bootHidden) {
          this.bootHidden = true;
          this.hud.hideBoot();
        }
      } catch (error) {
        console.error('[VEYRON] Frame-Fehler:', error);
      }
      this.frameHandle = window.requestAnimationFrame(frame);
    };
    this.frameHandle = window.requestAnimationFrame(frame);
  }

  stop(): void {
    this.running = false;
    window.cancelAnimationFrame(this.frameHandle);
  }

  // -------------------------------------------------------------------------
  // Native Host (Android WebView)
  // -------------------------------------------------------------------------

  handleHostBack(): 'handled' | 'exit' {
    switch (this.state) {
      case 'title':
        return 'exit';
      case 'playing':
        this.pause();
        return 'handled';
      case 'paused':
      case 'gameover':
        this.enterTitle();
        return 'handled';
      case 'upgrade':
        return 'handled';
    }
  }

  handleHostBackground(): void {
    if (this.state === 'playing') this.pause();
    this.audio.suspendContext();
  }

  handleHostForeground(): void {
    this.audio.resumeContext();
  }

  // -------------------------------------------------------------------------
  // Modussteuerung
  // -------------------------------------------------------------------------

  private enterTitle(): void {
    this.state = 'title';
    this.effects.clear();
    this.projectiles.clear();
    this.missiles.clear();
    this.pickups.clear();
    this.enemies.clear();
    this.upgradeChoices = [];
    this.player.reset();
    this.player.setWeapon('pulse', 2);
    this.player.invulnerable = 0;
    this.player.setVisible(true);
    this.respawnTimer = 0;
    this.pendingGameOver = 0;
    this.slowmoTimer = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.damageFlash = 0;
    this.camX = 0;
    this.hud.clearAnnounce();
    this.hud.setBoss(null);
    this.hud.setMode('title');
    this.hud.updateTitleScore(this.highscore);
    this.hud.setWave(1, 0, ZONES[0].name);
    this.applyZone(ZONES[0]);
    this.audio.update('title', false);
  }

  startRun(): void {
    this.audio.ensure();
    this.audio.click();
    this.saveBest();

    this.effects.clear();
    this.projectiles.clear();
    this.missiles.clear();
    this.pickups.clear();
    this.enemies.clear();
    this.upgradeChoices = [];
    this.input.clearHeld();

    this.state = 'playing';
    this.score = 0;
    this.previousBest = this.highscore;
    this.kills = 0;
    this.shotsHit = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.maxComboMultiplier = 1;
    this.bossesDefeated = 0;
    this.bossDefeatedThisRun = false;
    this.respawnTimer = 0;
    this.pendingGameOver = 0;
    this.slowmoTimer = 0;
    this.damageFlash = 0;

    this.player.reset();
    this.player.setVisible(true);
    this.scenery.reseed((Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0);

    this.hud.clearAnnounce();
    this.hud.setBoss(null);
    this.hud.setMode('playing');
    this.hud.setMuted(this.audio.muted);
    this.waves.begin();
    this.syncHud();
  }

  private pause(): void {
    if (this.state !== 'playing') return;
    this.state = 'paused';
    this.input.clearHeld();
    this.hud.setMode('paused');
    this.audio.click();
  }

  private resume(): void {
    if (this.state !== 'paused') return;
    this.state = 'playing';
    this.input.clearHeld();
    this.hud.setMode('playing');
    this.audio.click();
  }

  private toggleMute(): void {
    this.audio.ensure();
    const next = !this.audio.muted;
    this.audio.setMuted(next);
    this.hud.setMuted(next);
    try {
      window.localStorage.setItem(STORAGE_MUTE, next ? '1' : '0');
    } catch {
      // ignorieren
    }
  }

  private handleGlobalKeys(): void {
    if (this.input.wasPressed('KeyM')) this.toggleMute();
    switch (this.state) {
      case 'title':
        if (this.input.confirm) this.startRun();
        break;
      case 'playing':
        if (this.input.wasPressed('KeyP') || this.input.wasPressed('Escape')) this.pause();
        break;
      case 'paused':
        if (this.input.wasPressed('KeyP') || this.input.wasPressed('Escape') || this.input.confirm) this.resume();
        break;
      case 'upgrade':
        if (this.input.wasPressed('Digit1') || this.input.wasPressed('Numpad1')) this.chooseUpgrade(0);
        else if (this.input.wasPressed('Digit2') || this.input.wasPressed('Numpad2')) this.chooseUpgrade(1);
        else if (this.input.wasPressed('Digit3') || this.input.wasPressed('Numpad3')) this.chooseUpgrade(2);
        break;
      case 'gameover':
        if (this.input.confirm) this.startRun();
        break;
    }
  }

  // -------------------------------------------------------------------------
  // Hauptschleife
  // -------------------------------------------------------------------------

  private tick(rawDt: number): void {
    this.handleGlobalKeys();

    if (this.state === 'paused' || this.state === 'upgrade') {
      this.audio.update('paused', false);
      this.input.endFrame();
      return;
    }

    let dtScale = 1;
    if (this.slowmoTimer > 0) {
      this.slowmoTimer = Math.max(0, this.slowmoTimer - rawDt);
      const progress = 1 - this.slowmoTimer / Math.max(0.001, this.slowmoDuration);
      dtScale = this.slowmoMin + (1 - this.slowmoMin) * easeInOutQuad(progress);
    }
    const dt = rawDt * dtScale;
    this.visualTime += dt;

    if (this.state === 'title') this.updateAttract(dt);
    else if (this.state === 'playing') this.updateRun(dt, rawDt);
    else this.updateAmbient(dt, 7.5);

    this.updateCamera(dt);
    this.audio.update(this.state, this.state === 'playing' && this.enemies.boss !== null && this.player.alive);
    this.input.endFrame();
  }

  private updateAttract(dt: number): void {
    const speed = 8.6;
    const scrollDelta = speed * dt;
    this.scroll += scrollDelta;
    this.scenery.update(dt, this.visualTime, scrollDelta);
    this.motes.update(this.visualTime, this.scroll);

    const target = {
      x: clamp(this.fieldHalfWidth * 0.53 + Math.sin(this.visualTime * 0.42) * 1.9, -this.fieldHalfWidth + 1.4, this.fieldHalfWidth - 1.4),
      z: 2.2 + Math.cos(this.visualTime * 0.36) * 1.25,
    };
    this.player.update(dt, this.visualTime, { moveX: 0, moveZ: 0, pointerTarget: target, fire: true, focus: false });
    this.projectiles.update(dt, this.visualTime);
    this.effects.update(dt);
    this.damageFlash = 0;
  }

  private updateAmbient(dt: number, speed: number): void {
    const scrollDelta = speed * dt;
    this.scroll += scrollDelta;
    this.scenery.update(dt, this.visualTime, scrollDelta);
    this.motes.update(this.visualTime, this.scroll);
    this.effects.update(dt);
    this.projectiles.update(dt, this.visualTime);
    this.damageFlash = Math.max(0, this.damageFlash - dt * 2.5);
  }

  private updateRun(dt: number, rawDt: number): void {
    const boss = this.enemies.boss;
    const cycle = this.waves.cycle;
    const scrollSpeed = WORLD.scrollBase * (1 + Math.min(0.18, cycle * 0.04)) * (boss ? 0.82 : 1);
    const scrollDelta = scrollSpeed * dt;
    this.scroll += scrollDelta;

    this.scenery.update(dt, this.visualTime, scrollDelta);
    this.motes.update(this.visualTime, this.scroll);

    const canControl = this.player.alive && this.respawnTimer <= 0 && this.pendingGameOver <= 0;
    const pointerTarget = canControl ? this.getPointerTarget() : null;
    const stick = this.input.stickActive;
    const control = {
      moveX: canControl && !pointerTarget ? this.input.moveX + (stick ? this.input.stickX : 0) : 0,
      moveZ: canControl && !pointerTarget ? this.input.moveZ + (stick ? this.input.stickY : 0) : 0,
      pointerTarget,
      fire: canControl && this.input.firing,
      focus: this.input.focusing,
    };
    this.player.update(dt, this.visualTime, control);

    this.pickups.update(
      dt,
      this.visualTime,
      scrollDelta,
      this.player.alive ? this.player.x : 1e9,
      this.player.alive ? this.player.z : 1e9,
    );
    this.enemies.update(dt, this.visualTime, scrollDelta, this.player);
    this.missiles.update(dt, this.visualTime, this.enemies.enemies, this.effects);
    this.projectiles.update(dt, this.visualTime);
    this.handleMissileHits();

    if (this.player.alive) {
      this.handlePlayerBulletHits();
      if (this.state === 'playing') {
        this.handlePickupCollisions();
        if (this.player.alive) this.handleEnemyBulletHits();
        if (this.player.alive) this.handleBodyCollisions();
      }
    }

    this.waves.update(dt);

    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) {
        this.comboTimer = 0;
        this.combo = 0;
      }
    }

    if (this.respawnTimer > 0) {
      this.respawnTimer -= rawDt;
      if (this.respawnTimer <= 0 && this.pendingGameOver <= 0) {
        this.respawnTimer = 0;
        this.player.respawn();
        this.hud.announce('RESERVE-INTERZEPTOR', 'ONLINE', 'Schild aktiv', 'normal', 1.25);
      }
    }

    this.effects.update(dt);
    this.damageFlash = Math.max(0, this.damageFlash - rawDt * 2.2);

    if (this.pendingGameOver > 0) {
      this.pendingGameOver -= rawDt;
      if (this.pendingGameOver <= 0) {
        this.finishGameOver();
        return;
      }
    }

    this.syncHud();
  }

  private updateCamera(dt: number): void {
    let targetX = 0;
    if (this.state === 'title' || this.state === 'playing' || this.state === 'paused' || this.state === 'upgrade') {
      targetX = this.player.x * CAMERA.parallaxX;
    }

    this.camX = damp(this.camX, targetX, 2.8, dt);
    const shake = this.effects.shake;
    const sx = (Math.random() - 0.5) * shake * 1.15;
    const sy = (Math.random() - 0.5) * shake * 0.85;
    const sz = (Math.random() - 0.5) * shake * 0.6;

    this.camera.position.set(this.camX + sx, this.camHeight + sy, this.camDistance + sz);
    this.camera.lookAt(
      this.camX * (this.portrait ? 0.7 : 1.67) + sx * 0.55,
      CAMERA.lookY + Math.abs(sy) * 0.25,
      this.camLookZ,
    );
    this.camera.updateMatrixWorld();
  }

  private render(rawDt: number): void {
    const orbital = this.scatterSources[0];
    const bossSource = this.scatterSources[1];
    orbital.position.set(this.camX * 0.4, 48, -70);
    orbital.strength = 0.75;
    orbital.ambient = 0.016;

    const boss = this.enemies.boss;
    if (boss && boss.boss) {
      bossSource.position.set(boss.x, boss.y + 0.4, boss.z + 1.8);
      if (boss.state === 'dying') {
        bossSource.strength = 0.65;
      } else if (boss.boss.entering) {
        bossSource.strength = 0.16;
      } else {
        bossSource.strength = 0.3 + boss.boss.phase * 0.06;
      }
      bossSource.ambient = 0.007;
    } else {
      bossSource.strength = 0;
    }

    const lowHull = this.state === 'playing' && this.player.alive && this.player.hull / this.player.maxHull < 0.35;
    const pulse = lowHull ? 0.06 + 0.045 * Math.sin(this.visualTime * 5.2) : 0;
    const damage = clamp(this.damageFlash * 0.85 + pulse, 0, 1);

    this.water.update(this.visualTime, this.scroll);
    this.citySurface.update(this.visualTime, this.scroll);
    this.pipeline.render(
      this.scene,
      this.camera,
      { time: this.visualTime, damage, scatterSources: this.scatterSources },
      rawDt,
    );
  }

  // -------------------------------------------------------------------------
  // Gameplay-Helfer
  // -------------------------------------------------------------------------

  private getPointerTarget(): { x: number; z: number } | null {
    if (!this.input.pointerDown) return null;
    this.tmpNdc.set(this.input.pointerNdcX, this.input.pointerNdcY);
    this.raycaster.setFromCamera(this.tmpNdc, this.camera);
    const hit = this.raycaster.ray.intersectPlane(this.pointerPlane, this.tmpHit);
    if (!hit) return null;
    return {
      x: clamp(hit.x, -this.fieldHalfWidth, this.fieldHalfWidth),
      z: clamp(hit.z, WORLD.playerMinZ, WORLD.playerMaxZ),
    };
  }

  private comboMultiplier(combo = this.combo): number {
    return 1 + Math.min(30, Math.max(0, combo - 1)) * 0.05;
  }

  private registerKill(enemy: Enemy): void {
    this.kills++;
    this.combo = this.comboTimer > 0 ? this.combo + 1 : 1;
    this.comboTimer = COMBO_WINDOW;
    const mult = this.comboMultiplier();
    this.maxComboMultiplier = Math.max(this.maxComboMultiplier, mult);
    const points = Math.round(enemy.scoreValue * mult);

    this.score += points;
    if (this.score > this.highscore) this.highscore = this.score;

    this.popupWorld(`+${points}`, enemy.x, enemy.y + 0.8, enemy.z, 'score', false);
    this.hud.setCombo(this.combo, mult, 1, true);

    if (enemy.drop) {
      this.pickups.spawn(enemy.drop, enemy.x, clamp(enemy.y - 0.4, 4.8, 7.0), enemy.z);
    } else if (enemy.kind !== 'wasp') {
      if (this.player.hull < this.player.maxHull * 0.55 && Math.random() < 0.22) {
        this.pickups.spawn('repair', enemy.x, clamp(enemy.y - 0.4, 4.8, 7.0), enemy.z);
      } else if (Math.random() < 0.05) {
        this.pickups.spawn('upgrade', enemy.x, clamp(enemy.y - 0.4, 4.8, 7.0), enemy.z);
      }
    }
  }

  private addPickupScore(points: number, pickup: Pickup, variant: 'power' | 'repair', label: string): void {
    this.score += points;
    if (this.score > this.highscore) this.highscore = this.score;
    this.popupWorld(label, pickup.x, pickup.y + 0.8, pickup.z, variant, false);
  }

  private handlePlayerBulletHits(): void {
    const bullets = this.projectiles.playerBullets;
    const list = this.enemies.enemies;
    for (let i = 0; i < bullets.length; i++) {
      const b = bullets[i];
      if (b.life <= 0) continue;
      for (let j = 0; j < list.length; j++) {
        const e = list[j];
        if (e.state !== 'active' || !e.hittable) continue;
        if (b.hitUids.includes(e.uid)) continue;
        const dx = b.x - e.x;
        const dz = b.z - e.z;
        const rr = e.radius + 0.32;
        if (dx * dx + dz * dz > rr * rr) continue;

        const firstHit = b.hitUids.length === 0;
        b.hitUids.push(e.uid);
        if (firstHit) this.shotsHit++;

        const hitX = b.x;
        const hitY = b.y;
        const hitZ = b.z;
        this.enemies.hitEnemy(e, b.damage, hitX, hitY, hitZ);
        this.audio.hit(e.x / 14);

        if (b.chain > 0) {
          // Kettenblitz: springt auf das jeweils nächste noch nicht getroffene Ziel über
          let jumpsLeft = b.chain;
          let jumpDamage = b.damage * 0.72;
          let srcX = e.x;
          let srcZ = e.z;
          while (jumpsLeft > 0) {
            let next: Enemy | null = null;
            let bestDistSq = Infinity;
            for (let k = 0; k < list.length; k++) {
              const other = list[k];
              if (other.state !== 'active' || !other.hittable) continue;
              if (b.hitUids.includes(other.uid)) continue;
              const ddx = other.x - srcX;
              const ddz = other.z - srcZ;
              const distSq = ddx * ddx + ddz * ddz;
              if (distSq <= b.chainRange * b.chainRange && distSq < bestDistSq) {
                bestDistSq = distSq;
                next = other;
              }
            }
            if (!next) break;
            b.hitUids.push(next.uid);
            jumpsLeft--;
            this.effects.hitSpark((srcX + next.x) * 0.5, next.y, (srcZ + next.z) * 0.5, HDR.cyan, 0.85);
            this.effects.hitSpark(next.x, next.y, next.z, HDR.cyan, 0.8);
            this.enemies.hitEnemy(next, jumpDamage, next.x, next.y, next.z);
            srcX = next.x;
            srcZ = next.z;
            jumpDamage *= 0.72;
          }
          b.life = 0;
          break;
        }

        if (b.splash > 0) {
          // Nova-Werfer: Plasmadetonation mit Flächenschaden
          b.life = 0;
          this.effects.explosion(hitX, hitY, hitZ, {
            scale: 0.62,
            palette: [HDR.violet, HDR.cyan, HDR.ice, HDR.amber],
            ringColor: HDR.violet,
            kick: 0.06,
            flashIntensity: 30,
          });
          for (let k = 0; k < list.length; k++) {
            const other = list[k];
            if (other.uid === e.uid || other.state !== 'active' || !other.hittable) continue;
            const sdx = hitX - other.x;
            const sdz = hitZ - other.z;
            const srr = b.splash + other.radius * 0.8;
            if (sdx * sdx + sdz * sdz <= srr * srr) {
              this.enemies.hitEnemy(other, b.damage * 0.5, other.x, other.y, other.z + 0.5);
            }
          }
          break;
        }

        if (b.pierce > 0) {
          // Laser-Lanze: Bolzen durchbohrt weitere Ziele
          b.pierce -= 1;
        } else {
          b.life = 0;
          break;
        }
      }
    }
  }

  private handleMissileHits(): void {
    const missiles = this.missiles.missiles;
    if (missiles.length === 0) return;
    const list = this.enemies.enemies;
    for (let i = 0; i < missiles.length; i++) {
      const m = missiles[i];
      if (m.life <= 0) continue;
      for (let j = 0; j < list.length; j++) {
        const e = list[j];
        if (e.state !== 'active' || !e.hittable) continue;
        const dx = m.x - e.x;
        const dz = m.z - e.z;
        const rr = m.radius + e.radius;
        if (dx * dx + dz * dz > rr * rr) continue;

        m.life = 0;
        this.effects.explosion(m.x, m.y, m.z, {
          scale: 0.82,
          palette: [HDR.amber, HDR.ice, [2.8, 0.9, 0.3], HDR.cyan],
          ringColor: HDR.amber,
          kick: 0.14,
          flashIntensity: 48,
        });
        this.audio.explosion(0.55);
        this.enemies.hitEnemy(e, m.damage, m.x, m.y, m.z);

        // Raketen-Flächenschaden auf umliegende Gegner
        for (let k = 0; k < list.length; k++) {
          const other = list[k];
          if (other.uid === e.uid || other.state !== 'active' || !other.hittable) continue;
          const sdx = m.x - other.x;
          const sdz = m.z - other.z;
          const srr = m.splash + other.radius * 0.8;
          if (sdx * sdx + sdz * sdz <= srr * srr) {
            this.enemies.hitEnemy(other, m.damage * 0.5, other.x, other.y, other.z + 0.5);
          }
        }
        break;
      }
    }
  }

  private handleEnemyBulletHits(): void {
    const player = this.player;
    if (!player.alive || player.invulnerable > 0) return;
    const bullets = this.projectiles.enemyBullets;
    for (let i = 0; i < bullets.length; i++) {
      const b = bullets[i];
      if (b.life <= 0) continue;
      const dx = b.x - player.x;
      const dz = b.z - player.z;
      const rr = b.radius + 0.42;
      if (dx * dx + dz * dz <= rr * rr) {
        b.life = 0;
        const destroyed = this.damagePlayer(18);
        if (destroyed || player.invulnerable > 0) break;
      }
    }
  }

  private handleBodyCollisions(): void {
    const player = this.player;
    if (!player.alive || player.invulnerable > 0) return;
    const list = this.enemies.enemies;
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      if (e.state !== 'active') continue;
      const dx = player.x - e.x;
      const dz = player.z - e.z;
      const rr = e.radius + player.radius + 0.1;
      if (dx * dx + dz * dz <= rr * rr) {
        const isBoss = e.kind === 'boss';
        const destroyed = this.damagePlayer(isBoss ? 42 : 24);
        if (!destroyed && !isBoss && e.state === 'active') {
          this.enemies.hitEnemy(e, 9999, e.x, e.y, e.z + 1.2);
        }
        break;
      }
    }
  }

  private handlePickupCollisions(): void {
    const list = this.pickups.pickups;
    const player = this.player;
    for (let i = list.length - 1; i >= 0; i--) {
      const p = list[i];
      const dx = p.x - player.x;
      const dz = p.z - player.z;
      const rr = 1.5;
      if (dx * dx + dz * dz <= rr * rr) {
        this.applyPickup(p);
        if (this.state !== 'playing') break;
      }
    }
  }

  private applyPickup(pickup: Pickup): void {
    this.pickups.collect(pickup);
    if (pickup.kind === 'upgrade') {
      this.effects.pickupBurst(pickup.x, pickup.y, pickup.z, HDR.amber);
      this.hud.flashPickup();
      this.openUpgradeChoice();
      return;
    }

    if (this.player.hull < this.player.maxHull) {
      const healed = this.player.heal(40);
      this.popupWorld(`+${healed} HÜLLE`, pickup.x, pickup.y + 0.8, pickup.z, 'repair', true);
    } else {
      this.addPickupScore(300, pickup, 'repair', '+300');
    }
    this.audio.repair();
    this.effects.pickupBurst(pickup.x, pickup.y, pickup.z, HDR.green);
    this.hud.flashPickup();
  }

  private openUpgradeChoice(): void {
    if (this.state !== 'playing') return;
    this.upgradeChoices = rollUpgradeChoices(this.player.getBuildSnapshot());
    this.state = 'upgrade';
    this.input.clearHeld();
    this.hud.showUpgrade(this.upgradeChoices);
    this.hud.setMode('upgrade');
    this.audio.upgradeOpen();
  }

  private chooseUpgrade(index: number): void {
    if (this.state !== 'upgrade') return;
    const choice = this.upgradeChoices[index];
    if (!choice) return;

    this.applyUpgrade(choice);
    this.upgradeChoices = [];
    this.state = 'playing';
    this.input.clearHeld();
    this.hud.hideUpgrade();
    this.hud.setMode('playing');
    this.audio.powerup();
    this.effects.pickupBurst(this.player.x, this.player.y, this.player.z - 0.5, HDR.amber);
    this.popupWorld(choice.title, this.player.x, this.player.y + 1.5, this.player.z - 1.0, 'power', true);
    this.syncHud();
  }

  private applyUpgrade(choice: UpgradeChoice): void {
    switch (choice.kind) {
      case 'weapon':
        if (choice.weapon) this.player.setWeapon(choice.weapon, choice.level);
        break;
      case 'missile':
        this.player.setMissileLevel(choice.level);
        break;
      case 'wing':
        this.player.setWingLevel(choice.level);
        break;
      case 'shield':
        this.player.setShieldLevel(choice.level);
        break;
      case 'overdrive':
        this.player.setOverdriveLevel(choice.level);
        break;
      case 'armor':
        this.player.applyArmorUpgrade();
        break;
      case 'repair':
        this.player.heal(50);
        break;
      case 'bonus':
        this.score += 750;
        if (this.score > this.highscore) this.highscore = this.score;
        break;
    }
  }

  private damagePlayer(amount: number): boolean {
    if (this.debugGod || this.pendingGameOver > 0) return false;
    const result = this.player.takeDamage(amount);
    if (result === 'ignored') return false;

    this.combo = 0;
    this.comboTimer = 0;
    this.damageFlash = 1;
    this.hud.flashDamage();

    if (result === 'destroyed') {
      const { x, y, z } = this.player;
      this.effects.playerExplosion(x, y, z);
      this.audio.explosion(2.2);
      this.effects.kick(1.5);
      this.projectiles.clearEnemyBullets();

      if (this.player.lives > 0) {
        this.respawnTimer = 1.35;
        this.hud.announce('INTERZEPTOR VERLOREN', `RESERVE ${this.player.lives}`, 'Neustart in Kürze', 'danger', 1.5);
      } else {
        this.pendingGameOver = 1.05;
        this.hud.announce('SIGNAL VERLOREN', 'INTERZEPTOR AUSGEFALLEN', 'Keine Reserve mehr', 'danger', 1.8);
      }
      return true;
    }
    return false;
  }

  private handleBossPhase(_enemy: Enemy, phase: number): void {
    const title = phase === 2 ? 'ZORN DES KERNELS' : 'LETZTE RESONANZ';
    const sub = phase === 2 ? 'Der Kern beschleunigt seine Angriffe' : 'Alle Waffen entfesselt – weiche den Spiralen aus';
    this.hud.announce(`PHASE ${phase === 2 ? 'II' : 'III'}`, title, sub, 'danger', 1.85);
  }

  private handleBossDying(_enemy: Enemy): void {
    this.effects.kick(0.9);
    this.audio.explosion(2.0);
    this.beginSlowmo(0.95, 0.34);
    this.hud.announce('KERNINSTABILITÄT', 'SELBSTZERSTÖRUNG', 'Der Veyron-Kern kollabiert', 'danger', 2.0);
  }

  private handleBossDefeated(enemy: Enemy): void {
    this.bossesDefeated++;
    this.bossDefeatedThisRun = true;
    this.kills++;

    this.combo = this.comboTimer > 0 ? this.combo + 1 : 1;
    this.comboTimer = COMBO_WINDOW;
    const mult = this.comboMultiplier();
    this.maxComboMultiplier = Math.max(this.maxComboMultiplier, mult);
    const points = Math.round(enemy.scoreValue * mult);
    this.score += points;
    if (this.score > this.highscore) this.highscore = this.score;

    this.popupWorld(`+${points}`, enemy.x, enemy.y + 1.5, enemy.z, 'power', true);
    this.hud.setCombo(this.combo, mult, 1, true);

    const drops: PickupKind[] = ['upgrade', 'repair', 'upgrade', 'repair'];
    drops.forEach((kind, index) => {
      this.pickups.spawn(
        kind,
        clamp(enemy.x + (index - 1.5) * 2.5, -this.fieldHalfWidth + 0.8, this.fieldHalfWidth - 0.8),
        5.7 + (index % 2) * 0.7,
        enemy.z + 2.4 + Math.abs(index - 1.5) * 0.7,
      );
    });

    this.waves.notifyBossDefeated();
    this.hud.announce('SEKTOR GESICHERT', 'KERN ZERSTÖRT', `+${points} PUNKTE`, 'gold', 2.8);
    this.audio.powerup();
    this.beginSlowmo(0.55, 0.45);
  }

  private beginSlowmo(duration: number, minScale: number): void {
    this.slowmoDuration = duration;
    this.slowmoTimer = duration;
    this.slowmoMin = minScale;
  }

  private finishGameOver(): void {
    this.state = 'gameover';
    this.respawnTimer = 0;
    this.pendingGameOver = 0;
    this.slowmoTimer = 0;
    this.effects.shake = 0;

    const finalScore = this.score;
    const newRecord = finalScore > this.previousBest;
    if (finalScore > this.highscore) this.highscore = finalScore;
    this.saveBest();

    const accuracy = this.player.shotsFired > 0 ? (this.shotsHit / this.player.shotsFired) * 100 : 0;
    const stats: GameOverStats = {
      score: finalScore,
      best: Math.max(this.highscore, finalScore),
      newRecord,
      wave: Math.max(1, this.waves.wave),
      kills: this.kills,
      accuracy: clamp(accuracy, 0, 100),
      maxComboMultiplier: this.maxComboMultiplier,
      bossDefeated: this.bossDefeatedThisRun,
    };

    this.enemies.clear();
    this.projectiles.clear();
    this.missiles.clear();
    this.pickups.clear();
    this.upgradeChoices = [];
    this.player.setVisible(false);
    this.hud.setBoss(null);
    this.hud.clearAnnounce();
    this.hud.showGameOver(stats);
    this.hud.setMode('gameover');
    this.audio.gameOver();
    this.damageFlash = 0;
  }

  private syncHud(): void {
    this.hud.setScore(this.score, this.highscore);
    this.hud.setWave(this.waves.wave, this.waves.variant, this.zone.name);
    this.hud.setHull(this.player.hull, this.player.maxHull);
    this.hud.setShield(this.player.shieldCharges, this.player.shieldLevel);
    this.hud.setLives(this.player.lives);
    this.hud.setWeapon(this.player.weaponText, this.player.weaponAccent);
    this.hud.setMissiles(this.player.missileText);
    this.hud.setWings(this.player.wingLevel);
    this.hud.setOverdrive(this.player.overdriveText);
    this.hud.setCombo(this.combo, this.comboMultiplier(), this.comboTimer / COMBO_WINDOW, false);

    const boss = this.enemies.boss;
    if (boss && boss.boss) {
      this.hud.setBoss({
        hpFrac: boss.hp / boss.maxHp,
        phase: boss.boss.phase,
        cycle: this.waves.cycle,
      });
    } else {
      this.hud.setBoss(null);
    }
  }

  private popupWorld(
    text: string,
    x: number,
    y: number,
    z: number,
    variant: 'score' | 'power' | 'repair' | 'hurt',
    fallbackCenter: boolean,
  ): void {
    this.tmpVec.set(x, y, z).project(this.camera);
    let sx = (this.tmpVec.x * 0.5 + 0.5) * this.viewWidth;
    let sy = (-this.tmpVec.y * 0.5 + 0.5) * this.viewHeight;
    const onScreen = this.tmpVec.z < 1 && sx > 20 && sx < this.viewWidth - 20 && sy > 40 && sy < this.viewHeight - 60;
    if (!onScreen) {
      if (!fallbackCenter) return;
      sx = this.viewWidth * 0.5;
      sy = this.viewHeight * 0.3;
    }
    this.hud.popup(text, clamp(sx, 60, this.viewWidth - 60), clamp(sy, 70, this.viewHeight - 90), variant);
  }

  // -------------------------------------------------------------------------
  // Debug-API (für Smoke-Tests / visuelle Inspektion)
  // -------------------------------------------------------------------------

  debugState(): Record<string, unknown> {
    const boss = this.enemies.boss;
    return {
      mode: this.state,
      score: this.score,
      highscore: this.highscore,
      wave: this.waves.wave,
      waveState: this.waves.state,
      cycle: this.waves.cycle,
      zone: this.zone.id,
      zoneName: this.zone.name,
      hull: this.player.hull,
      hullMax: this.player.maxHull,
      lives: this.player.lives,
      weapon: this.player.activeWeapon,
      weaponLevel: this.player.activeLevel,
      weaponLevels: { ...this.player.weaponLevels },
      missiles: this.player.missileLevel,
      wings: this.player.wingLevel,
      shieldLevel: this.player.shieldLevel,
      shieldCharges: this.player.shieldCharges,
      overdrive: this.player.overdriveLevel,
      armor: this.player.armorLevel,
      missileShots: this.missiles.missiles.length,
      alive: this.player.alive,
      invulnerable: Number(this.player.invulnerable.toFixed(2)),
      playerX: Number(this.player.x.toFixed(2)),
      playerZ: Number(this.player.z.toFixed(2)),
      enemies: this.enemies.aliveCount,
      bossHp: boss ? Math.round(boss.hp) : null,
      bossPhase: boss?.boss?.phase ?? null,
      bossDying: boss?.boss?.dying ?? false,
      bullets: this.projectiles.debugCounts,
      kills: this.kills,
      combo: this.combo,
      bossesDefeated: this.bossesDefeated,
      pickups: this.pickups.pickups.length,
      upgradeOpen: this.state === 'upgrade',
      fps: Math.round(this.smoothedFps),
      dpr: this.pipeline.pixelRatio,
      renderScale: this.renderScale,
      size: [this.viewWidth, this.viewHeight],
      portrait: this.portrait,
      fieldHalfWidth: Number(this.fieldHalfWidth.toFixed(2)),
      quality: this.qualityLevel,
      qualityPreference: this.qualityPreference,
      qualityProfile: {
        direct: this.qualityProfile.direct,
        pixelRatioCap: this.qualityProfile.pixelRatioCap,
        reflection: this.qualityProfile.reflection,
        bloom: this.qualityProfile.bloom,
        scatter: this.qualityProfile.scatter,
        msaa: this.qualityProfile.msaa,
        motes: this.qualityProfile.motes,
        particleScale: this.qualityProfile.particleScale,
      },
    };
  }

  debugJumpToWave(wave: number): void {
    if (this.state !== 'playing') this.startRun();
    this.enemies.clear();
    this.projectiles.clear();
    this.pickups.clear();
    this.waves.jumpTo(wave);
  }

  debugSpawnEnemy(kind: Exclude<EnemyKind, 'boss'>, x = 0, z?: number): void {
    this.enemies.spawn({
      kind,
      x,
      z,
      hpMul: 1,
      scoreMul: 1,
      cycle: 0,
      drop: kind === 'wasp' ? undefined : 'upgrade',
    });
  }

  debugSetWeapon(weapon: WeaponId, level: number): void {
    this.player.setWeapon(weapon, level);
    this.syncHud();
  }

  debugSetMissiles(level: number): void {
    this.player.setMissileLevel(level);
    this.syncHud();
  }

  debugSetWings(level: number): void {
    this.player.setWingLevel(level);
    this.syncHud();
  }

  debugSetShield(level: number): void {
    this.player.setShieldLevel(level);
    this.syncHud();
  }

  debugSetQuality(preference: QualityPreference): void {
    this.qualityPreference = preference;
    if (preference === 'auto') {
      this.autoBaseQuality = detectInitialQuality();
      this.applyQuality(this.autoBaseQuality);
    } else {
      this.applyQuality(preference);
    }
  }

  debugSetBossHpFraction(fraction: number): void {
    const boss = this.enemies.boss;
    if (!boss || !boss.boss || boss.state !== 'active') return;
    if (fraction <= 0) {
      this.enemies.hitEnemy(boss, boss.hp + 1, boss.x, boss.y, boss.z);
      return;
    }
    boss.hp = Math.max(1, boss.maxHp * clamp(fraction, 0.01, 1));
    this.enemies.hitEnemy(boss, 1, boss.x, boss.y, boss.z);
  }

  debugClearBullets(): void {
    this.projectiles.clearEnemyBullets();
  }

  debugBossPosition(): { x: number; y: number; z: number } | null {
    const boss = this.enemies.boss;
    return boss ? { x: boss.x, y: boss.y, z: boss.z } : null;
  }

  debugSpawnPickup(kind: PickupKind, x = 0): void {
    this.pickups.spawn(kind, x, 5.4, -6);
  }
}
