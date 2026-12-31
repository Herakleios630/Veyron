import { CAMERA, WORLD, clamp, type GameMode } from './constants';
import { Input } from './Input';
import { TracerSystem } from './TracerSystem';
import { AudioSystem } from './AudioSystem';
import { Effects } from './Effects';
import { ProjectileSystem } from './ProjectileSystem';
import { PickupSystem } from './PickupSystem';
import { HazardSystem } from './HazardSystem';
import { Player, type PlayerControl } from './Player';
import { EnemySystem, type Enemy } from './EnemySystem';
import { WaveDirector } from './WaveDirector';
import { MissileSystem } from './MissileSystem';
import { type UpgradeChoice } from './weapons';
import { QUALITY_PROFILES, detectInitialQuality, type QualityLevel, type QualityPreference, type QualityProfile } from './quality';
import { getWorld, type WorldDef } from './campaign';
import { RenderPipeline, type VolumetricSource } from '../graphics/RenderPipeline';
import { createPBRTextureLibrary } from '../graphics/textures';
import { MaterialLibrary } from '../graphics/materials';
import { createEnvironmentMap } from '../graphics/environment';
import { WaterSurface } from '../graphics/WaterSurface';
import { CitySurface } from '../graphics/CitySurface';
import { MoteField } from '../graphics/InstancedMotes';
import { ScenerySystem } from '../graphics/ScenerySystem';
import { Hud } from '../ui/Hud';
import { DEFAULT_SKIN_ID, getShipSkin } from './cosmetics';
import * as THREE from 'three';
import { type FlakShell, type PendingEmpPulse } from './flakTypes';

export abstract class GameCore {
  state: GameMode = 'title';
  debugGod = false;

  protected readonly scene = new THREE.Scene();
  protected readonly camera = new THREE.PerspectiveCamera(CAMERA.fov, 16 / 9, CAMERA.near, CAMERA.far);
  protected readonly pipeline: RenderPipeline;
  protected readonly input: Input;
  protected readonly audio = new AudioSystem();
  protected readonly hud: Hud;
  protected readonly effects: Effects;
  protected readonly tracers: TracerSystem;
  protected readonly projectiles: ProjectileSystem;
  protected readonly missiles: MissileSystem;
  protected readonly pickups: PickupSystem;
  protected readonly enemies: EnemySystem;
  protected readonly waves: WaveDirector;
  protected readonly player: Player;
  protected readonly scenery: ScenerySystem;
  protected readonly motes: MoteField;
  protected readonly water: WaterSurface;
  protected readonly citySurface: CitySurface;
  protected readonly lib: MaterialLibrary;

  protected readonly scatterSources: [VolumetricSource, VolumetricSource] = [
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

  protected readonly raycaster = new THREE.Raycaster();
  protected readonly pointerPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -WORLD.playerY);
  protected readonly tmpVec = new THREE.Vector3();
  protected readonly tmpNdc = new THREE.Vector2();
  protected readonly tmpHit = new THREE.Vector3();

  protected viewWidth = 1;
  protected viewHeight = 1;
  protected scroll = 0;
  protected visualTime = 0;
  protected camX = 0;
  protected readonly attractControl: PlayerControl = { moveX: 0, moveZ: 0, pointerTarget: { x: 0, z: 0 }, fire: true, focus: false };
  protected readonly runControl: PlayerControl = { moveX: 0, moveZ: 0, pointerTarget: null, fire: false, focus: false };
  protected readonly pointerTargetScratch = { x: 0, z: 0 };
  protected camHeight: number = CAMERA.height;
  protected camDistance: number = CAMERA.distance;
  protected camLookZ: number = CAMERA.lookZ;
  protected portrait = false;
  protected fieldHalfWidth: number = WORLD.halfWidth;
  protected zone: WorldDef = getWorld(0);
  protected progressWorld = 0;
  protected progressLevel = 1;
  protected runStartWorld = 0;
  protected runStartLevel = 1;
  protected unlockedWorld = 0;
  protected unlockedLevel = 1;
  protected runBaselinePrimary = 1;
  protected runBaselineSecondary = 1;
  protected flakTimer = 0.6;
  protected ciwsTimer = 0.4;
  protected flakBurstActive = false;
  protected flakBurstRemaining = 0;
  protected flakTickAcc = 0;
  protected flakStreamAcc = 0;
  protected flakAudioAcc = 0;
  protected flakAimX = 0;
  protected flakAimZ = -8;
  protected flakAimValid = false;
  protected flakBurstIndex = 0;
  protected empTimer = 2.4;
  protected flakIntercepted = 0;
  protected readonly flakShells: FlakShell[] = [];
  protected readonly pendingEmpPulses: PendingEmpPulse[] = [];
  protected readonly hazards: HazardSystem;
  protected hazardTimer = 3.2;
  protected hazardIndex = 0;
  protected hazardSigTimer = 5.5;
  protected arenaHazardTimer = 0;
  protected upgradeRerolls = 1;
  protected onboardSurfaceShown = false;
  protected onboardArcShown = false;
  protected onboardUpgradeShown = false;
  protected grazeScore = 0;
  protected weakHits = 0;
  protected endingTimer = 0;
  protected hemiLight!: THREE.HemisphereLight;
  protected keyLight!: THREE.DirectionalLight;
  protected rimLight!: THREE.DirectionalLight;
  protected fillLight!: THREE.DirectionalLight;

  protected qualityPreference: QualityPreference = 'auto';
  protected autoBaseQuality: QualityLevel = 'high';
  protected qualityLevel: QualityLevel = 'high';
  protected qualityProfile: QualityProfile = QUALITY_PROFILES.high;
  protected renderScale = 1;
  protected adaptiveTimer = 0;
  protected lowFpsStreak = 0;
  protected highFpsStreak = 0;

  protected score = 0;
  protected highscore = 0;
  protected previousBest = 0;
  protected kills = 0;
  protected shotsHit = 0;
  protected combo = 0;
  protected comboTimer = 0;
  protected maxComboMultiplier = 1;
  protected bossesDefeated = 0;
  protected bossDefeatedThisRun = false;
  protected credits = 0;
  protected ownedSkins: string[] = [DEFAULT_SKIN_ID];
  protected equippedSkin: string = DEFAULT_SKIN_ID;
  protected levelUpgradeTarget = 2;
  protected levelUpgradeDrops = 0;
  protected levelKills = 0;

  protected upgradeChoices: UpgradeChoice[] = [];
  protected swapTargetChoice: UpgradeChoice | null = null;
  protected respawnTimer = 0;
  protected pendingGameOver = 0;
  protected slowmoTimer = 0;
  protected slowmoDuration = 1;
  protected slowmoMin = 0.34;
  protected damageFlash = 0;
  protected immuneHintTimer = 0;

  protected running = false;
  protected frameHandle = 0;
  protected lastFrame = 0;
  protected bootHidden = false;
  protected smoothedFps = 60;


  protected abstract loadPreferences(): void;
  protected abstract updateDockUi(): void;
  protected abstract applyWorld(world: WorldDef): void;
  protected abstract applyQuality(level: QualityLevel): void;
  protected abstract registerKill(enemy: Enemy): void;
  protected abstract handleWeakHit(enemy: Enemy, x: number, y: number, z: number): void;
  protected abstract handleBossPhase(enemy: Enemy, phase: number): void;
  protected abstract handleBossDying(enemy: Enemy): void;
  protected abstract handleBossDefeated(enemy: Enemy): void;
  protected abstract handleStageStart(world: WorldDef, levelIndex: number): void;
  protected abstract handleStageCleared(world: WorldDef, levelIndex: number, kind: 'normal' | 'miniboss' | 'boss'): void;
  protected abstract handleCampaignComplete(): void;
  public abstract startRun(worldIndex?: number, levelIndex?: number, preserveRunStart?: boolean): void;
  protected abstract retryRun(): void;
  protected abstract pause(): void;
  protected abstract resume(): void;
  protected abstract enterTitle(): void;
  protected abstract toggleMute(): void;
  protected abstract cycleQuality(): void;
  protected abstract chooseUpgrade(index: number): void;
  protected abstract rerollUpgrade(): void;
  protected abstract chooseSwapTarget(slot: number): void;
  protected abstract cancelSwapTarget(): void;
  protected abstract cyclePrimarySlot(direction: number): void;
  protected abstract togglePlayerMode(): void;
  protected abstract selectWorldLevel(worldIndex: number, levelIndex: number): void;
  protected abstract openShop(): void;
  protected abstract buySkin(id: string): void;
  protected abstract equipSkin(id: string): void;

  constructor(canvas: HTMLCanvasElement) {
    this.input = new Input(canvas);
    this.loadPreferences();
    this.autoBaseQuality = detectInitialQuality();
    this.qualityLevel = this.qualityPreference === 'auto' ? this.autoBaseQuality : this.qualityPreference;
    this.qualityProfile = QUALITY_PROFILES[this.qualityLevel];

    this.scene.background = new THREE.Color(getWorld(0).skyColor);
    this.scene.fog = new THREE.FogExp2(getWorld(0).fogColor, getWorld(0).fogDensity);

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
    this.tracers = new TracerSystem(this.scene);
    this.projectiles = new ProjectileSystem(this.scene);
    this.missiles = new MissileSystem(this.scene);
    this.pickups = new PickupSystem(this.scene);
    this.hazards = new HazardSystem(this.scene, this.lib);
    this.scenery = new ScenerySystem(this.scene, this.lib, 881988);

    this.enemies = new EnemySystem(this.scene, this.lib, this.projectiles, this.effects, this.audio, {
      onEnemyKilled: (enemy) => this.registerKill(enemy),
      onWeakHit: (enemy, x, y, z) => this.handleWeakHit(enemy, x, y, z),
      onBossPhase: (enemy, phase) => this.handleBossPhase(enemy, phase),
      onBossDying: (enemy) => this.handleBossDying(enemy),
      onBossDefeated: (enemy) => this.handleBossDefeated(enemy),
    });

    this.waves = new WaveDirector(this.enemies, {
      onStageStart: (world, levelIndex) => this.handleStageStart(world, levelIndex),
      onAnnounce: (kicker, title, subtitle, variant) => {
        if (variant === 'danger') this.audio.alarm();
        this.hud.announce(kicker, title, subtitle, variant, 2.45);
      },
      onStageCleared: (world, levelIndex, kind) => this.handleStageCleared(world, levelIndex, kind),
      onCampaignComplete: () => this.handleCampaignComplete(),
    });

    this.player = new Player(this.scene, this.lib, this.projectiles, this.effects, this.audio, this.missiles);

    this.hud = new Hud({
      onStart: () => this.startRun(),
      onPause: () => this.pause(),
      onResume: () => this.resume(),
      onRetry: () => this.retryRun(),
      onPauseRestart: () => this.retryRun(),
      onBackToTitle: () => this.enterTitle(),
      onToggleMute: () => this.toggleMute(),
      onCycleQuality: () => this.cycleQuality(),
      onChooseUpgrade: (index) => this.chooseUpgrade(index),
      onRerollUpgrade: () => this.rerollUpgrade(),
      onChooseSwapTarget: (slot) => this.chooseSwapTarget(slot),
      onCancelSwap: () => this.cancelSwapTarget(),
      onCyclePrimary: () => this.cyclePrimarySlot(1),
      onToggleMode: () => this.togglePlayerMode(),
      onSelectWorldLevel: (worldIndex, levelIndex) => this.selectWorldLevel(worldIndex, levelIndex),
      onOpenShop: () => this.openShop(),
      onShopBuy: (id) => this.buySkin(id),
      onShopEquip: (id) => this.equipSkin(id),
    });
    this.player.applySkin(getShipSkin(this.equippedSkin));
    this.hud.setMuted(this.audio.muted);
    this.hud.setCredits(this.credits);
    this.hud.updateTitleScore(this.highscore);
    this.hud.setCredits(this.credits);
    this.hud.setProgress(this.progressWorld, this.progressLevel, this.unlockedWorld, this.unlockedLevel);
    this.hud.setStage(getWorld(this.progressWorld), this.progressLevel);
    this.updateDockUi();
    this.applyWorld(getWorld(0));
    this.applyQuality(this.qualityLevel);
    this.resize();
    // Shader aller (auch unsichtbarer, gepoolter) Materialien einmalig
    // vorkompilieren – verhindert Ruckler beim ersten Boss/Gegnertyp.
    this.scene.updateMatrixWorld(true);
    this.pipeline.renderer.compile(this.scene, this.camera);
  }

  // -------------------------------------------------------------------------
  // Setup
  // -------------------------------------------------------------------------

  protected setupLights(): void {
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
}
