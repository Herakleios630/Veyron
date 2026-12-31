import * as THREE from 'three';
import {
  CAMERA,
  HDR,
  WORLD,
  clamp,
  damp,
  easeInOutQuad,
  type GameMode,
  type PlayerMode,
} from './constants';
import { Input } from './Input';
import { AudioSystem } from './AudioSystem';
import { Effects } from './Effects';
import { ProjectileSystem, type PlayerBullet } from './ProjectileSystem';
import { PickupSystem, type Pickup, type PickupKind } from './PickupSystem';
import { HazardSystem, type HazardKind } from './HazardSystem';
import { Player, type PlayerControl } from './Player';
import { EnemySystem, type Enemy, type EnemyKind } from './EnemySystem';
import { WaveDirector } from './WaveDirector';
import { MissileSystem } from './MissileSystem';
import {
  EMP_LEVELS,
  FLAK_LEVELS,
  MAX_ARMOR_LEVEL,
  MAX_OVERDRIVE_LEVEL,
  MAX_SECONDARY_LEVELS,
  MAX_WEAPON_LEVEL,
  OVERDRIVE_DAMAGE_STEP,
  OVERDRIVE_RATE_FACTOR,
  WEAPONS,
  rollUpgradeChoices,
  type SecondaryId,
  type UpgradeChoice,
  type WeaponId,
} from './weapons';
import {
  QUALITY_PREFERENCES,
  QUALITY_PROFILES,
  detectInitialQuality,
  qualityPreferenceLabel,
  type QualityLevel,
  type QualityPreference,
  type QualityProfile,
} from './quality';
import {
  LEVELS_PER_WORLD,
  TOTAL_LEVELS,
  TOTAL_WORLDS,
  clampStage,
  getWorld,
  type WorldDef,
} from './campaign';
import { RenderPipeline, type VolumetricSource } from '../graphics/RenderPipeline';
import { createPBRTextureLibrary } from '../graphics/textures';
import { MaterialLibrary } from '../graphics/materials';
import { createEnvironmentMap } from '../graphics/environment';
import { WaterSurface } from '../graphics/WaterSurface';
import { CitySurface } from '../graphics/CitySurface';
import { MoteField } from '../graphics/InstancedMotes';
import { ScenerySystem } from '../graphics/ScenerySystem';
import { Hud, type GameOverStats } from '../ui/Hud';
import { DEFAULT_SKIN_ID, SHIP_SKINS, getShipSkin } from './cosmetics';

const STORAGE_BEST = 'veyron-best-v1';
const STORAGE_MUTE = 'veyron-muted-v1';
const STORAGE_QUALITY = 'veyron-quality-v1';
const STORAGE_PROGRESS = 'veyron-progress-v1';
const STORAGE_CREDITS = 'veyron-credits-v1';
const STORAGE_SHOP = 'veyron-shop-v1';
const COMBO_WINDOW = 2.9;
const FLAK_PALETTE = [HDR.gold, HDR.amber, [3.2, 1.85, 0.55], HDR.ice] as [number, number, number][];

interface FlakShell {
  x: number;
  z: number;
  vx: number;
  vz: number;
  t: number;
  travel: number;
  damage: number;
  radius: number;
  clearRadius: number;
  mark: number;
  fuse: boolean;
  kind: 'main' | 'ciws';
  sourceMode: PlayerMode;
}

interface FlakThreat {
  x: number;
  z: number;
  vx: number;
  vz: number;
  t: number;
  dist: number;
  radius: number;
}

interface PendingEmpPulse {
  x: number;
  z: number;
  timer: number;
  radius: number;
  damage: number;
  mark: number;
  slow: number;
  slowFrac: number;
  sourceMode: PlayerMode;
}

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
  private readonly attractControl: PlayerControl = { moveX: 0, moveZ: 0, pointerTarget: { x: 0, z: 0 }, fire: true, focus: false };
  private readonly runControl: PlayerControl = { moveX: 0, moveZ: 0, pointerTarget: null, fire: false, focus: false };
  private readonly pointerTargetScratch = { x: 0, z: 0 };
  private camHeight: number = CAMERA.height;
  private camDistance: number = CAMERA.distance;
  private camLookZ: number = CAMERA.lookZ;
  private portrait = false;
  private fieldHalfWidth: number = WORLD.halfWidth;
  private zone: WorldDef = getWorld(0);
  private progressWorld = 0;
  private progressLevel = 1;
  private unlockedWorld = 0;
  private unlockedLevel = 1;
  private runBaselinePrimary = 1;
  private runBaselineSecondary = 1;
  private flakTimer = 0.6;
  private ciwsTimer = 0.4;
  private empTimer = 2.4;
  private flakIntercepted = 0;
  private readonly flakShells: FlakShell[] = [];
  private readonly pendingEmpPulses: PendingEmpPulse[] = [];
  private readonly hazards: HazardSystem;
  private hazardTimer = 3.2;
  private hazardIndex = 0;
  private endingTimer = 0;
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
  private credits = 0;
  private ownedSkins: string[] = [DEFAULT_SKIN_ID];
  private equippedSkin: string = DEFAULT_SKIN_ID;
  private levelUpgradeTarget = 2;
  private levelUpgradeDrops = 0;
  private levelKills = 0;

  private upgradeChoices: UpgradeChoice[] = [];
  private swapTargetChoice: UpgradeChoice | null = null;
  private respawnTimer = 0;
  private pendingGameOver = 0;
  private slowmoTimer = 0;
  private slowmoDuration = 1;
  private slowmoMin = 0.34;
  private damageFlash = 0;
  private immuneHintTimer = 0;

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
    this.projectiles = new ProjectileSystem(this.scene);
    this.missiles = new MissileSystem(this.scene);
    this.pickups = new PickupSystem(this.scene);
    this.hazards = new HazardSystem(this.scene, this.lib);
    this.scenery = new ScenerySystem(this.scene, this.lib, 881988);

    this.enemies = new EnemySystem(this.scene, this.lib, this.projectiles, this.effects, this.audio, {
      onEnemyKilled: (enemy) => this.registerKill(enemy),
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
      onRetry: () => this.startRun(),
      onPauseRestart: () => this.startRun(),
      onBackToTitle: () => this.enterTitle(),
      onToggleMute: () => this.toggleMute(),
      onCycleQuality: () => this.cycleQuality(),
      onChooseUpgrade: (index) => this.chooseUpgrade(index),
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
      // Alte Menü-Loadout-/Build-Keys früherer Versionen aufräumen (nicht mehr verwendet).
      window.localStorage.removeItem('veyron-loadout-v1');
      window.localStorage.removeItem('veyron-build-v1');
      const storedCredits = Number.parseInt(window.localStorage.getItem(STORAGE_CREDITS) ?? '0', 10);
      this.credits = Number.isFinite(storedCredits) && storedCredits > 0 ? Math.min(999999, Math.floor(storedCredits)) : 0;
      this.ownedSkins = [DEFAULT_SKIN_ID];
      this.equippedSkin = DEFAULT_SKIN_ID;
      const storedShop = window.localStorage.getItem(STORAGE_SHOP);
      if (storedShop) {
        const parsedShop = JSON.parse(storedShop) as { owned?: string[]; equipped?: string };
        for (const id of parsedShop.owned ?? []) {
          if (SHIP_SKINS.some((skin) => skin.id === id) && !this.ownedSkins.includes(id)) this.ownedSkins.push(id);
        }
        if (parsedShop.equipped && this.ownedSkins.includes(parsedShop.equipped)) this.equippedSkin = parsedShop.equipped;
      }
      const storedProgress = window.localStorage.getItem(STORAGE_PROGRESS);
      this.progressWorld = 0;
      this.progressLevel = 1;
      this.unlockedWorld = 0;
      this.unlockedLevel = 1;
      if (storedProgress) {
        const parsedProgress = JSON.parse(storedProgress) as {
          world?: number;
          level?: number;
          unlockedWorld?: number;
          unlockedLevel?: number;
        };
        const stage = clampStage(Number(parsedProgress.world ?? 0), Number(parsedProgress.level ?? 1));
        this.progressWorld = stage.world;
        this.progressLevel = stage.level;
        const hasUnlocked = parsedProgress.unlockedWorld !== undefined || parsedProgress.unlockedLevel !== undefined;
        if (hasUnlocked) {
          const unlocked = clampStage(Number(parsedProgress.unlockedWorld ?? 0), Number(parsedProgress.unlockedLevel ?? 1));
          this.unlockedWorld = unlocked.world;
          this.unlockedLevel = unlocked.level;
        }
        // Frische oder alte Spielstände: aktueller Fortschritt ist immer freigeschaltet.
        if (
          stage.world > this.unlockedWorld ||
          (stage.world === this.unlockedWorld && stage.level > this.unlockedLevel)
        ) {
          this.unlockedWorld = stage.world;
          this.unlockedLevel = stage.level;
        }
      }
    } catch {
      this.highscore = 0;
    }
  }

  private saveProgress(): void {
    try {
      window.localStorage.setItem(
        STORAGE_PROGRESS,
        JSON.stringify({
          world: this.progressWorld,
          level: this.progressLevel,
          unlockedWorld: this.unlockedWorld,
          unlockedLevel: this.unlockedLevel,
        }),
      );
    } catch {
      // Storage kann blockiert sein.
    }
  }

  private saveCredits(): void {
    try {
      window.localStorage.setItem(STORAGE_CREDITS, String(Math.max(0, Math.floor(this.credits))));
    } catch {
      // ignorieren
    }
  }

  private saveShop(): void {
    try {
      window.localStorage.setItem(
        STORAGE_SHOP,
        JSON.stringify({ owned: this.ownedSkins, equipped: this.equippedSkin }),
      );
    } catch {
      // ignorieren
    }
  }

  private isStageUnlocked(worldIndex: number, levelIndex: number): boolean {
    if (worldIndex < this.unlockedWorld) return true;
    if (worldIndex > this.unlockedWorld) return false;
    return levelIndex <= this.unlockedLevel;
  }

  private unlockAtLeast(worldIndex: number, levelIndex: number): void {
    const stage = clampStage(worldIndex, levelIndex);
    if (
      stage.world > this.unlockedWorld ||
      (stage.world === this.unlockedWorld && stage.level > this.unlockedLevel)
    ) {
      this.unlockedWorld = stage.world;
      this.unlockedLevel = stage.level;
      this.saveProgress();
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

  private applyWorld(world: WorldDef): void {
    this.zone = world;
    this.audio.setZone(world.audioZone);
    const background = this.scene.background as THREE.Color;
    background.setHex(world.skyColor);
    const fog = this.scene.fog as THREE.FogExp2;
    fog.color.setHex(world.fogColor);
    fog.density = world.fogDensity;
    this.pipeline.renderer.setClearColor(world.fogColor, 1);
    this.water.setTheme({
      deep: world.water.deep,
      lane: world.water.lane,
      accent: world.water.accent,
      fogColor: world.fogColor,
      fogDensity: world.fogDensity,
    });
    this.water.setFarEdge(world.sceneryFamily === 'asteroid' ? -22 : world.sceneryFamily === 'planet' ? -20 : null);
    const isCity = world.sceneryFamily === 'city';
    this.water.mesh.visible = !isCity;
    this.citySurface.mesh.visible = isCity;
    this.citySurface.setTheme({ fogColor: world.fogColor, fogDensity: world.fogDensity });
    this.citySurface.setColors(world.city);
    this.hemiLight.color.setHex(world.lights.hemiSky);
    this.hemiLight.groundColor.setHex(world.lights.hemiGround);
    this.keyLight.color.setHex(world.lights.key);
    this.rimLight.color.setHex(world.lights.rim);
    this.fillLight.color.setHex(world.lights.fill);
    this.scatterSources[0].color.setRGB(world.orbitalColor[0], world.orbitalColor[1], world.orbitalColor[2]);
    this.scenery.setZone(world);
    this.scenery.setEffectsQuality(this.qualityProfile.chunkBeams, this.qualityProfile.searchlights);
    this.enemies.applyWorldTheme(world);
  }

  private applyQuality(level: QualityLevel): void {
    const profile = QUALITY_PROFILES[level];
    this.qualityLevel = level;
    this.qualityProfile = profile;
    this.renderScale = 1;
    this.adaptiveTimer = 0;
    this.lowFpsStreak = 0;
    this.highFpsStreak = 0;
    this.pipeline.applyQuality(profile, 1);
    this.scenery.setEffectsQuality(profile.chunkBeams, profile.searchlights);
    this.motes.mesh.visible = profile.motes;
    this.effects.density = profile.particleScale;
    this.water.setReflectionAmount(profile.reflection ? 1 : 0);
    this.citySurface.setReflectionAmount(profile.reflection ? 1 : 0);
    this.citySurface.setDetail(level === 'low' ? 0 : 1);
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
    this.endingTimer = 0;
    this.effects.clear();
    this.projectiles.clear();
    this.missiles.clear();
    this.pickups.clear();
    this.enemies.clear();
    this.flakShells.length = 0;
    this.upgradeChoices = [];
    this.swapTargetChoice = null;
    this.hazards.clear();
    this.player.setLoadout();
    this.player.reset();
    this.player.switchPrimary(0);
    this.player.setWeapon(this.player.activeWeapon, 2);
    this.player.invulnerable = 0;
    this.player.setVisible(true);
    this.respawnTimer = 0;
    this.pendingGameOver = 0;
    this.slowmoTimer = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.damageFlash = 0;
    this.camX = 0;
    this.hud.closeSelectOverlays();
    this.hud.clearAnnounce();
    this.hud.setBoss(null);
    this.hud.setMode('title');
    this.hud.updateTitleScore(this.highscore);
    this.hud.setProgress(this.progressWorld, this.progressLevel, this.unlockedWorld, this.unlockedLevel);
    this.hud.setStage(getWorld(this.progressWorld), this.progressLevel);
    this.updateDockUi();
    this.applyWorld(getWorld(this.progressWorld));
    this.audio.update('title', false);
  }

  /** Startet einen frischen Run auf dem gewählten bzw. gespeicherten Level. */
  startRun(worldIndex: number = this.progressWorld, levelIndex: number = this.progressLevel): void {
    const stage = clampStage(worldIndex, levelIndex);
    this.audio.ensure();
    this.audio.click();
    this.saveBest();

    this.effects.clear();
    this.projectiles.clear();
    this.missiles.clear();
    this.pickups.clear();
    this.enemies.clear();
    this.flakShells.length = 0;
    this.upgradeChoices = [];
    this.swapTargetChoice = null;
    this.input.clearHeld();

    this.state = 'playing';
    this.endingTimer = 0;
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
    this.flakTimer = 0.5;
    this.empTimer = 2.2;
    this.progressWorld = stage.world;
    this.progressLevel = stage.level;

    // Jeder Run startet mit einem frisch ausgelosten 3+3-Loadout auf Welten-Niveau.
    const starter = this.rollStarterLoadout(stage.world);
    this.player.setLoadout(starter.primaries, starter.secondaries);
    this.player.reset();
    this.player.applyProgression(starter.progression);
    this.runBaselinePrimary = Math.min(MAX_WEAPON_LEVEL, 1 + stage.world);
    this.runBaselineSecondary = 1 + Math.floor(stage.world / 2);
    this.player.setVisible(true);
    this.hud.clearAnnounce();
    this.hud.setBoss(null);
    this.hud.setMode('playing');
    this.hud.setMuted(this.audio.muted);
    this.waves.begin(stage.world, stage.level);
    this.scenery.reseed((Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0);
    this.updateDockUi();
    this.syncHud();
  }

  /** Jeder Run beginnt mit 1 zufälligen Kern-Primärwaffe und 1 zufälligen Kern-Sekundärwaffe. */
  private rollStarterLoadout(worldIndex: number): {
    primaries: WeaponId[];
    secondaries: SecondaryId[];
    progression: {
      weaponLevels: Partial<Record<WeaponId, number>>;
      secondaryLevels: Partial<Record<SecondaryId, number>>;
      overdriveLevel: number;
      armorLevel: number;
    };
  } {
    const corePrimaries: WeaponId[] = ['pulse', 'scatter', 'lance'];
    const coreSecondaries: SecondaryId[] = ['missile', 'drone', 'shield'];
    const primaryPick = corePrimaries[Math.floor(Math.random() * corePrimaries.length)];
    const secondaryPick = coreSecondaries[Math.floor(Math.random() * coreSecondaries.length)];
    const basePrimary = Math.min(MAX_WEAPON_LEVEL, 1 + worldIndex);
    const baseSecondary = 1 + Math.floor(worldIndex / 2);
    const weaponLevels: Partial<Record<WeaponId, number>> = { [primaryPick]: basePrimary };
    const secondaryLevels: Partial<Record<SecondaryId, number>> = {
      [secondaryPick]: Math.min(MAX_SECONDARY_LEVELS[secondaryPick], baseSecondary),
    };
    return {
      primaries: [primaryPick],
      secondaries: [secondaryPick],
      progression: {
        weaponLevels,
        secondaryLevels,
        overdriveLevel: Math.min(MAX_OVERDRIVE_LEVEL, Math.floor((worldIndex + 1) / 2)),
        armorLevel: Math.min(MAX_ARMOR_LEVEL, Math.floor(worldIndex / 3)),
      },
    };
  }

  private handleStageStart(world: WorldDef, levelIndex: number): void {
    this.applyWorld(world);
    this.progressWorld = world.index;
    this.progressLevel = levelIndex;
    this.unlockAtLeast(world.index, levelIndex);
    this.runBaselinePrimary = Math.min(MAX_WEAPON_LEVEL, 1 + world.index);
    this.runBaselineSecondary = 1 + Math.floor(world.index / 2);
    this.saveProgress();
    this.flakShells.length = 0;
    this.pendingEmpPulses.length = 0;
    this.flakTimer = 0.5;
    this.ciwsTimer = 0.35;
    this.empTimer = 2.2;
    this.flakIntercepted = 0;
    this.levelUpgradeTarget = Math.random() < 0.5 ? 2 : 3;
    this.levelUpgradeDrops = 0;
    this.levelKills = 0;
    this.hazards.clear();
    this.hazardTimer = 3.2;
    this.hazardIndex = 0;
    if (levelIndex > 1 && this.player.alive) this.player.heal(8);
    this.hud.setProgress(this.progressWorld, this.progressLevel, this.unlockedWorld, this.unlockedLevel);
    this.hud.setStage(world, levelIndex);
    this.updateDockUi();
    this.syncHud();
  }

  private handleStageCleared(world: WorldDef, levelIndex: number, kind: 'normal' | 'miniboss' | 'boss'): void {
    const bonus = 150 + world.index * 45 + (kind !== 'normal' ? 300 : 0);
    this.score += bonus;
    if (this.score > this.highscore) this.highscore = this.score;
    this.saveBest();
    const creditBonus = 40 + world.index * 10 + levelIndex * 4 + (kind === 'boss' ? 60 : 15);
    this.credits += creditBonus;
    this.saveCredits();
    this.hud.setCredits(this.credits);
    // Nächstes Level (bzw. Welt 1 des Folgezyklus) freischalten; Endboss schaltet Welt 10 komplett frei.
    if (world.index === TOTAL_WORLDS - 1 && levelIndex === LEVELS_PER_WORLD) {
      this.unlockAtLeast(world.index, LEVELS_PER_WORLD);
    } else if (levelIndex >= LEVELS_PER_WORLD) {
      this.unlockAtLeast(world.index + 1, 1);
    } else {
      this.unlockAtLeast(world.index, levelIndex + 1);
    }
    this.hud.announce(
      'LEVEL GESCHAFFT',
      `+${bonus} BONUS · +${creditBonus} CR`,
      `${world.name} · Level ${levelIndex.toString().padStart(2, '0')}`,
      'gold',
      1.35,
    );
    this.audio.powerup();
  }

  private handleCampaignComplete(): void {
    this.endingTimer = 4.4;
    this.beginSlowmo(3.4, 0.32);
    // Nach dem Sieg beginnt ein frischer Kampagnenzyklus auf Welt 1, Level 1;
    // alle einmal freigeschalteten Level bleiben für die Level-Auswahl erhalten.
    this.progressWorld = 0;
    this.progressLevel = 1;
    this.saveProgress();
    this.hud.announce(
      'KAMPAGNE GESCHAFFT',
      'OMEGA PRIME ZERSTÖRT',
      'Alle 10 Welten gesichert – Veyron triumphiert',
      'gold',
      4.0,
    );
    this.audio.powerup();
    this.audio.bossPhase();
  }

  private selectPrimarySlot(slot: number): void {
    if (this.state !== 'playing') return;
    if (this.player.switchPrimary(slot)) {
      this.audio.click();
      this.updateDockUi();
      this.syncHud();
    }
  }

  private cyclePrimarySlot(direction: number): void {
    if (this.state !== 'playing') return;
    this.player.cyclePrimary(direction);
    this.audio.click();
    this.updateDockUi();
    this.syncHud();
  }

  private togglePlayerMode(): void {
    if (this.state !== 'playing') return;
    if (this.player.toggleMode()) {
      this.syncHud();
    }
  }

  private selectWorldLevel(worldIndex: number, levelIndex: number): void {
    const stage = clampStage(worldIndex, levelIndex);
    if (!this.isStageUnlocked(stage.world, stage.level)) return;
    this.progressWorld = stage.world;
    this.progressLevel = stage.level;
    this.saveProgress();
    const world = getWorld(stage.world);
    this.applyWorld(world);
    this.hud.setProgress(this.progressWorld, this.progressLevel, this.unlockedWorld, this.unlockedLevel);
    this.hud.setStage(world, stage.level);
    this.audio.ensure();
    this.audio.click();
  }

  private updateDockUi(): void {
    this.hud.setDock(
      this.player.primarySlots,
      this.player.weaponLevels,
      this.player.activeSlot,
      this.player.secondarySlots,
      this.player.secondaryLevels,
    );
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

  private openShop(): void {
    this.audio.ensure();
    this.audio.click();
    this.hud.openShop(this.credits, this.ownedSkins, this.equippedSkin);
  }

  private buySkin(id: string): void {
    const skin = SHIP_SKINS.find((entry) => entry.id === id);
    if (!skin || this.ownedSkins.includes(id) || this.credits < skin.price) return;
    this.credits -= skin.price;
    this.ownedSkins.push(id);
    this.equippedSkin = id;
    this.saveCredits();
    this.saveShop();
    this.player.applySkin(skin);
    this.hud.setCredits(this.credits);
    this.hud.openShop(this.credits, this.ownedSkins, this.equippedSkin);
    this.audio.powerup();
  }

  private equipSkin(id: string): void {
    if (!this.ownedSkins.includes(id)) return;
    this.equippedSkin = id;
    this.saveShop();
    this.player.applySkin(getShipSkin(id));
    this.hud.openShop(this.credits, this.ownedSkins, this.equippedSkin);
    this.audio.click();
  }

  private handleGlobalKeys(): void {
    if (this.input.wasPressed('KeyM')) this.toggleMute();
    switch (this.state) {
      case 'title':
        if (this.input.confirm) this.startRun();
        break;
      case 'playing':
        if (this.input.wasPressed('KeyP') || this.input.wasPressed('Escape')) this.pause();
        else if (this.input.wasPressed('Digit1') || this.input.wasPressed('Numpad1')) this.selectPrimarySlot(0);
        else if (this.input.wasPressed('Digit2') || this.input.wasPressed('Numpad2')) this.selectPrimarySlot(1);
        else if (this.input.wasPressed('Digit3') || this.input.wasPressed('Numpad3')) this.selectPrimarySlot(2);
        else if (this.input.wasPressed('KeyQ')) this.cyclePrimarySlot(-1);
        else if (this.input.wasPressed('KeyE')) this.cyclePrimarySlot(1);
        else if (this.input.wasPressed('KeyF')) this.togglePlayerMode();
        break;
      case 'paused':
        if (this.input.wasPressed('KeyP') || this.input.wasPressed('Escape') || this.input.confirm) this.resume();
        break;
      case 'upgrade':
        if (this.swapTargetChoice) {
          if (this.input.wasPressed('Digit1') || this.input.wasPressed('Numpad1')) this.chooseSwapTarget(0);
          else if (this.input.wasPressed('Digit2') || this.input.wasPressed('Numpad2')) this.chooseSwapTarget(1);
          else if (this.input.wasPressed('Digit3') || this.input.wasPressed('Numpad3')) this.chooseSwapTarget(2);
          else if (this.input.wasPressed('Escape') || this.input.wasPressed('Backspace') || this.input.wasPressed('KeyQ')) this.cancelSwapTarget();
        } else if (this.input.wasPressed('Digit1') || this.input.wasPressed('Numpad1')) this.chooseUpgrade(0);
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
    if (this.motes.mesh.visible) this.motes.update(this.visualTime, this.scroll);

    const attractTarget = this.attractControl.pointerTarget as { x: number; z: number };
    attractTarget.x = clamp(this.fieldHalfWidth * 0.53 + Math.sin(this.visualTime * 0.42) * 1.9, -this.fieldHalfWidth + 1.4, this.fieldHalfWidth - 1.4);
    attractTarget.z = 2.2 + Math.cos(this.visualTime * 0.36) * 1.25;
    this.player.update(dt, this.visualTime, this.attractControl);
    this.projectiles.update(dt, this.visualTime);
    this.effects.update(dt);
    this.damageFlash = 0;
  }

  private updateAmbient(dt: number, speed: number): void {
    const scrollDelta = speed * dt;
    this.scroll += scrollDelta;
    this.scenery.update(dt, this.visualTime, scrollDelta);
    if (this.motes.mesh.visible) this.motes.update(this.visualTime, this.scroll);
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
    if (this.motes.mesh.visible) this.motes.update(this.visualTime, this.scroll);

    const canControl = this.player.alive && this.respawnTimer <= 0 && this.pendingGameOver <= 0;
    const pointerTarget = canControl ? this.getPointerTarget() : null;
    const stick = this.input.stickActive;
    const control = this.runControl;
    control.moveX = canControl && !pointerTarget ? this.input.moveX + (stick ? this.input.stickX : 0) : 0;
    control.moveZ = canControl && !pointerTarget ? this.input.moveZ + (stick ? this.input.stickY : 0) : 0;
    control.pointerTarget = pointerTarget;
    control.fire = canControl && this.input.firing;
    control.focus = this.input.focusing;
    this.player.update(dt, this.visualTime, control);
    if (this.waves.state === 'spawning') {
      this.hazardTimer -= dt;
      if (this.hazardTimer <= 0) {
        this.hazardTimer = 4.3;
        const kind: HazardKind = this.hazardIndex % 2 === 0 ? 'barricade' : 'arc';
        this.hazardIndex++;
        const x = (Math.random() * 2 - 1) * Math.max(1.2, this.fieldHalfWidth - 2.7);
        this.hazards.spawn(kind, x, -27);
      }
    }
    this.hazards.update(dt, this.visualTime, scrollDelta, this.player, (kind, hx, hz) => {
      if (!this.player.alive) return;
      this.effects.hitSpark(hx, kind === 'barricade' ? 3.9 : 5.9, hz, kind === 'barricade' ? HDR.amber : HDR.magenta, 1.6);
      this.effects.shockwaves.spawn(hx, 0.18, hz, 0.45, 4.2, 0.3, kind === 'barricade' ? HDR.amber : HDR.magenta, 1.2);
      this.damagePlayer(12);
    });
    this.audio.setEngine(this.player.velX, this.player.velZ, control.focus, canControl);
    this.audio.setVitals(this.player.hull / Math.max(1, this.player.maxHull));

    this.pickups.update(
      dt,
      this.visualTime,
      scrollDelta,
      this.player.alive ? this.player.x : 1e9,
      this.player.alive ? this.player.z : 1e9,
    );
    this.enemies.update(dt, this.visualTime, scrollDelta, this.player);
    if (this.player.alive) this.updateSecondaries(dt);
    this.missiles.update(dt, this.visualTime, this.enemies.enemies, this.effects, (enemy) => this.enemies.canDamage(enemy, this.player.mode));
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
    if (this.immuneHintTimer > 0) this.immuneHintTimer = Math.max(0, this.immuneHintTimer - rawDt);

    if (this.pendingGameOver > 0) {
      this.pendingGameOver -= rawDt;
      if (this.pendingGameOver <= 0) {
        this.finishGameOver();
        return;
      }
    }

    if (this.endingTimer > 0) {
      this.endingTimer -= rawDt;
      if (this.endingTimer <= 0 && this.waves.state === 'cleared') {
        this.enterTitle();
        return;
      }
    }

    this.syncHud();
  }

  /** FLAK-Geschütz und EMP-Impuls (automatische Sekundärwaffen). */
  private collectFlakThreats(envelope: number, threatTime: number): FlakThreat[] {
    const player = this.player;
    const bullets = this.projectiles.enemyBullets;
    const threats: FlakThreat[] = [];
    const threatWidth = 1.5;
    for (let i = 0; i < bullets.length; i++) {
      const b = bullets[i];
      if (b.life <= 0) continue;
      const dx = b.x - player.x;
      const dz = b.z - player.z;
      const dist = Math.hypot(dx, dz);
      if (dist > envelope || b.z > player.z + 1.0) continue;
      const denom = b.vx * b.vx + b.vz * b.vz;
      let tClosest = 0;
      let closestD2 = dx * dx + dz * dz;
      if (denom > 1e-4) {
        tClosest = Math.max(0, -(dx * b.vx + dz * b.vz) / denom);
        const cx = dx + b.vx * tClosest;
        const cz = dz + b.vz * tClosest;
        closestD2 = cx * cx + cz * cz;
      }
      if (tClosest > threatTime) continue;
      const width = threatWidth + b.radius;
      if (closestD2 > width * width) continue;
      threats.push({ x: b.x, z: b.z, vx: b.vx, vz: b.vz, t: tClosest, dist, radius: b.radius });
    }
    threats.sort((a, b) => a.t - b.t || a.dist - b.dist);
    return threats;
  }

  private fireFlakShell(
    targetX: number,
    targetZ: number,
    offsetX: number,
    speed: number,
    damage: number,
    radius: number,
    clearRadius: number,
    mark: number,
    fuse: boolean,
    kind: 'main' | 'ciws',
    sourceMode: PlayerMode,
  ): void {
    const player = this.player;
    const sx = clamp(player.x + offsetX, -this.fieldHalfWidth - 0.5, this.fieldHalfWidth + 0.5);
    const sz = player.z - 1.3;
    const dx = targetX - sx;
    const dz = targetZ - sz;
    const travel = Math.max(0.05, Math.hypot(dx, dz) / speed);
    if (this.flakShells.length >= 48) this.flakShells.shift();
    this.flakShells.push({
      x: sx,
      z: sz,
      vx: dx / travel,
      vz: dz / travel,
      t: travel,
      travel,
      damage,
      radius,
      clearRadius,
      mark,
      fuse,
      kind,
      sourceMode,
    });
  }

  private applyEmpPulse(cx: number, cz: number, radius: number, damage: number, mark: number, slow: number, slowFrac: number, sourceMode: PlayerMode): void {
    const list = this.enemies.enemies;
    for (let k = list.length - 1; k >= 0; k--) {
      const e = list[k];
      if (e.state !== 'active' || !e.hittable) continue;
      const dx = e.x - cx;
      const dz = e.z - cz;
      const rr = radius + e.radius;
      if (dx * dx + dz * dz <= rr * rr) {
        const result = this.enemies.hitEnemy(e, damage, e.x, e.y, e.z, sourceMode);
        if (e.state === 'active' && result !== 'immune' && result !== 'ignored') this.applyStatus(e, mark, slow, slowFrac);
      }
    }
    this.projectiles.clearEnemyBulletsInRadius(cx, cz, radius);
  }

  private updateSecondaries(dt: number): void {
    const player = this.player;

    // --- EMP-Nachimpulse (Doppelimpuls ab MK III) ---
    for (let i = this.pendingEmpPulses.length - 1; i >= 0; i--) {
      const pulse = this.pendingEmpPulses[i];
      pulse.timer -= dt;
      if (pulse.timer <= 0) {
        this.applyEmpPulse(pulse.x, pulse.z, pulse.radius, pulse.damage, pulse.mark, pulse.slow, pulse.slowFrac, pulse.sourceMode);
        this.effects.shockwaves.spawn(pulse.x, 0.16, pulse.z, 1.1, pulse.radius * 2.1, 0.45, HDR.cyan, 1.3);
        this.effects.hitSpark(pulse.x, 5.2, pulse.z, HDR.cyan, 1.2);
        this.pendingEmpPulses.splice(i, 1);
      }
    }

    // --- Flak: Hauptgeschütz + CIWS-Abfangschirm gegen feindliche Projektile ---
    const flakLevel = player.flakLevel;
    if (flakLevel > 0) {
      const spec = FLAK_LEVELS[Math.min(flakLevel, FLAK_LEVELS.length) - 1];
      const damageScale = 1 + player.overdriveLevel * OVERDRIVE_DAMAGE_STEP;
      const rateScale = Math.pow(OVERDRIVE_RATE_FACTOR, player.overdriveLevel * 0.5);
      const threats = this.collectFlakThreats(spec.envelope, spec.threatTime);

      this.flakTimer -= dt;
      if (this.flakTimer <= 0) {
        if (threats.length > 0) {
          // Luftbursts auf die gefährlichsten Projektile: Abfangen vor dem Schiff
          this.flakTimer = spec.interval * rateScale;
          const count = Math.min(spec.count, Math.max(1, threats.length));
          for (let i = 0; i < count; i++) {
            const threat = threats[i % threats.length];
            const hitT = threat.dist / 96;
            const px = clamp(threat.x + threat.vx * hitT, -this.fieldHalfWidth - 1, this.fieldHalfWidth + 1);
            const pz = clamp(threat.z + threat.vz * hitT, WORLD.playerMinZ - 10, WORLD.playerMaxZ + 6);
            this.fireFlakShell(
              px,
              pz,
              (i - (count - 1) / 2) * 0.42,
              96,
              spec.damage * damageScale * 0.6,
              spec.radius,
              spec.clearRadius,
              spec.mark,
              spec.fuse,
              'main',
              player.mode,
            );
          }
          this.audio.flak();
        } else {
          let target: Enemy | null = null;
          let best = Infinity;
          const list = this.enemies.enemies;
          for (let i = 0; i < list.length; i++) {
            const e = list[i];
            if (e.state !== 'active' || !e.hittable) continue;
            if (!this.enemies.canDamage(e, player.mode)) continue;
            const dx = e.x - player.x;
            const dz = e.z - player.z;
            const d = dx * dx + dz * dz;
            if (d < best) {
              best = d;
              target = e;
            }
          }
          if (target && best <= 900) {
            this.flakTimer = spec.interval * rateScale;
            const dmg = spec.damage * damageScale;
            for (let i = 0; i < spec.count; i++) {
              const tx = clamp(target.x + (Math.random() - 0.5) * 1.8, -this.fieldHalfWidth - 1, this.fieldHalfWidth + 1);
              const tz = clamp(target.z + (Math.random() - 0.5) * 1.8, WORLD.playerMinZ - 10, WORLD.playerMaxZ + 6);
              this.fireFlakShell(
                tx,
                tz,
                (i - (spec.count - 1) / 2) * 0.42,
                96,
                dmg,
                spec.radius,
                spec.clearRadius,
                spec.mark,
                spec.fuse,
                'main',
                player.mode,
              );
            }
            this.audio.flak();
          } else {
            this.flakTimer = 0.2;
          }
        }
      }

      // CIWS: schnelle Punktverteidigung nur gegen Projektile auf Kollisionskurs
      if (spec.ciwsInterval > 0) {
        this.ciwsTimer -= dt;
        if (this.ciwsTimer <= 0) {
          if (threats.length > 0) {
            this.ciwsTimer = spec.ciwsInterval * rateScale;
            const shots = Math.min(spec.ciwsShots, threats.length);
            for (let i = 0; i < shots; i++) {
              const threat = threats[i];
              const hitT = threat.dist / 120;
              const px = clamp(threat.x + threat.vx * hitT, -this.fieldHalfWidth - 1, this.fieldHalfWidth + 1);
              const pz = clamp(threat.z + threat.vz * hitT, WORLD.playerMinZ - 10, WORLD.playerMaxZ + 6);
              this.fireFlakShell(
                px,
                pz,
                (i - (shots - 1) / 2) * 0.36,
                120,
                spec.damage * damageScale * 0.5,
                Math.max(1.1, spec.ciwsRadius * 0.75),
                spec.ciwsRadius,
                spec.mark,
                true,
                'ciws',
                player.mode,
              );
            }
            this.audio.flak();
          } else {
            this.ciwsTimer = 0.12;
          }
        }
      }
    }

    for (let i = this.flakShells.length - 1; i >= 0; i--) {
      const shell = this.flakShells[i];
      shell.t -= dt;
      shell.x += shell.vx * dt;
      shell.z += shell.vz * dt;
      if (Math.random() < 0.7) {
        const trailColor: [number, number, number] = shell.kind === 'ciws' ? [1.5, 2.5, 3.0] : [1.7, 2.1, 2.8];
        this.effects.engineTrail(shell.x, 5.35, shell.z, trailColor, 0.6, 0.18);
      }
      if (shell.fuse && shell.t > 0.015 && shell.clearRadius > 0) {
        // Annäherungszünder: früh zünden, wenn ein feindliches Projektil nahe genug ist
        const fuseR2 = Math.pow(shell.clearRadius * 0.8, 2);
        const bullets = this.projectiles.enemyBullets;
        for (let bi = 0; bi < bullets.length; bi++) {
          const bullet = bullets[bi];
          if (bullet.life <= 0) continue;
          const bx = bullet.x - shell.x;
          const bz = bullet.z - shell.z;
          if (bx * bx + bz * bz <= fuseR2 + bullet.radius * bullet.radius) {
            shell.t = 0;
            break;
          }
        }
      }
      if (shell.t <= 0) {
        if (shell.clearRadius > 0) {
          const cleared = this.projectiles.clearEnemyBulletsInRadius(shell.x, shell.z, shell.clearRadius);
          this.flakIntercepted += cleared;
        }
        const list = this.enemies.enemies;
        let nearest: Enemy | null = null;
        let nearestDist = Infinity;
        for (let k = list.length - 1; k >= 0; k--) {
          const e = list[k];
          if (e.state !== 'active' || !e.hittable) continue;
          const dx = e.x - shell.x;
          const dz = e.z - shell.z;
          const rr = shell.radius + e.radius;
          const d2 = dx * dx + dz * dz;
          if (d2 <= rr * rr && d2 < nearestDist) {
            nearestDist = d2;
            nearest = e;
          }
        }
        for (let k = list.length - 1; k >= 0; k--) {
          const e = list[k];
          if (e.state !== 'active' || !e.hittable) continue;
          const dx = e.x - shell.x;
          const dz = e.z - shell.z;
          const rr = shell.radius + e.radius;
          if (dx * dx + dz * dz <= rr * rr) {
            const result = this.enemies.hitEnemy(e, e === nearest ? shell.damage : shell.damage * 0.5, e.x, e.y, e.z, shell.sourceMode);
            if (shell.mark > 0 && e.state === 'active' && result !== 'immune' && result !== 'ignored') this.applyStatus(e, shell.mark, 0);
          }
        }
        this.effects.explosion(shell.x, 5.4, shell.z, {
          scale: shell.kind === 'ciws' ? 0.32 : 0.5,
          palette: FLAK_PALETTE,
          ringColor: HDR.amber,
          flashIntensity: shell.kind === 'ciws' ? 14 : 22,
          kick: 0.03,
        });
        this.audio.explosion(shell.kind === 'ciws' ? 0.3 : 0.5, shell.x / 14);
        this.flakShells.splice(i, 1);
      }
    }

    // --- EMP: Impulswelle löscht Projektile, schädigt & markiert Gegner -------
    const empLevel = player.empLevel;
    if (empLevel > 0) {
      this.empTimer -= dt;
      if (this.empTimer <= 0) {
        const spec = EMP_LEVELS[Math.min(empLevel, EMP_LEVELS.length) - 1];
        this.empTimer = spec.interval * Math.pow(OVERDRIVE_RATE_FACTOR, player.overdriveLevel * 0.5);
        const cx = player.x;
        const cz = player.z;
        const dmg = spec.damage * (1 + player.overdriveLevel * OVERDRIVE_DAMAGE_STEP);
        this.applyEmpPulse(cx, cz, spec.radius, dmg, spec.mark, spec.slow, spec.slowFrac, player.mode);
        if (spec.pulses > 1) {
          this.pendingEmpPulses.push({
            x: cx,
            z: cz,
            timer: 0.24,
            radius: spec.radius,
            damage: dmg * spec.secondMul,
            mark: spec.mark,
            slow: spec.slow,
            slowFrac: spec.slowFrac,
            sourceMode: player.mode,
          });
        }
        if (spec.shieldRestore > 0) player.grantShieldCharge();
        this.effects.shockwaves.spawn(cx, 0.15, cz, 1.4, spec.radius * 2.6, 0.55, HDR.cyan, 1.6);
        this.effects.hitSpark(cx, 5.2, cz, HDR.cyan, 1.6);
        this.effects.kick(0.25);
        this.audio.empPulse();
      }
    }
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

    if (this.water.mesh.visible) this.water.update(this.visualTime, this.scroll);
    if (this.citySurface.mesh.visible) this.citySurface.update(this.visualTime, this.scroll);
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
    this.pointerTargetScratch.x = clamp(hit.x, -this.fieldHalfWidth, this.fieldHalfWidth);
    this.pointerTargetScratch.z = clamp(hit.z, WORLD.playerMinZ, WORLD.playerMaxZ);
    return this.pointerTargetScratch;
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

    this.levelKills++;
    const eliteMul =
      enemy.kind === 'manta' || enemy.kind === 'saucer'
        ? 2.4
        : enemy.kind === 'tank'
          ? 2.2
          : enemy.kind === 'lancer' || enemy.kind === 'turret'
            ? 1.6
            : enemy.kind === 'asteroid'
              ? 0.8
              : 0.75;
    let drop: PickupKind | null = enemy.drop;
    if (!drop) {
      // Waffen-Upgrade: leicht erhöhte Chance, aber pro Level auf Ziel-1 gedeckelt
      // (der Boss füllt auf das Levelziel von 2–3 Waffen-Drops auf).
      const cap = Math.max(0, this.levelUpgradeTarget - 1);
      if (this.levelUpgradeDrops < cap && Math.random() < 0.010 * eliteMul) drop = 'upgrade';
      if (!drop && this.levelUpgradeDrops < cap && this.levelUpgradeDrops === 0 && this.levelKills >= 8) drop = 'upgrade';
      if (!drop && this.levelUpgradeDrops < cap && this.levelUpgradeDrops === 1 && this.levelUpgradeTarget >= 3 && this.levelKills >= 18) drop = 'upgrade';
    }
    if (!drop) {
      const smallRoll = Math.random();
      if (smallRoll < 0.10 * eliteMul) {
        const kindRoll = Math.random();
        if (kindRoll < 0.55) drop = 'credits';
        else if (kindRoll < 0.77) drop = 'shield';
        else if (kindRoll < 0.9) drop = 'repair';
        else drop = 'life';
      }
    }
    if (drop) {
      if (drop === 'upgrade') this.levelUpgradeDrops++;
      this.pickups.spawn(drop, enemy.x, clamp(enemy.y - 0.4, 4.8, 7.0), enemy.z);
    }
  }

  private addPickupScore(points: number, pickup: Pickup, variant: 'power' | 'repair', label: string): void {
    this.score += points;
    if (this.score > this.highscore) this.highscore = this.score;
    this.popupWorld(label, pickup.x, pickup.y + 0.8, pickup.z, variant, false);
  }

  private applyStatus(enemy: Enemy, markSeconds: number, slowSeconds: number, slowFrac = 0.45): void {
    if (enemy.state !== 'active') return;
    if (markSeconds > 0) enemy.markTimer = Math.max(enemy.markTimer, markSeconds);
    if (slowSeconds > 0 && enemy.kind !== 'boss') {
      enemy.slowTimer = Math.max(enemy.slowTimer, slowSeconds);
      enemy.slowFactor = Math.min(enemy.slowFactor, clamp(slowFrac, 0.15, 1));
    }
  }

  private rollBulletDamage(b: PlayerBullet, enemy: Enemy, playerX: number, playerZ: number): number {
    let damage = b.damage;
    const perks = b.perks;
    if (perks.pierceGain) damage *= 1 + perks.pierceGain * b.hitUids.length;
    if (perks.closeBonus) {
      const range = perks.closeRange ?? 9;
      if (Math.hypot(enemy.x - playerX, enemy.z - playerZ) <= range) damage *= 1 + perks.closeBonus;
    }
    if (perks.bossBonus && enemy.kind === 'boss') damage *= 1 + perks.bossBonus;
    if (perks.execute && enemy.hp <= enemy.maxHp * 0.35) damage *= 1 + perks.execute;
    if (perks.crit && Math.random() < perks.crit) {
      damage *= perks.critMul ?? 2;
      this.effects.hitSpark(enemy.x, enemy.y + 0.4, enemy.z, HDR.gold, 0.9);
    }
    return damage;
  }

  private spawnClusterFragments(b: PlayerBullet, hitX: number, hitY: number, hitZ: number): void {
    const count = Math.min(6, b.perks.cluster ?? 0);
    if (count <= 0 || this.projectiles.playerBullets.length >= 170) return;
    const color: [number, number, number] = [b.r, b.g, b.b];
    for (let i = 0; i < count; i++) {
      const angle = count === 1 ? 0 : -0.9 + (1.8 * i) / (count - 1);
      this.projectiles.spawnPlayer(
        hitX,
        hitY,
        hitZ,
        Math.sin(angle) * 46,
        0,
        -Math.cos(angle) * 46,
        b.damage * 0.4,
        color,
        0.62,
        {
          life: 0.4,
          splash: b.perks.fragSplash ?? 0,
          perks: b.perks.slow ? { slow: b.perks.slow * 0.5 } : {},
          sourceMode: b.sourceMode,
        },
      );
    }
  }

  private showImmuneHint(enemy: Enemy, x: number, y: number, z: number): void {
    if (this.immuneHintTimer > 0) return;
    this.immuneHintTimer = 1.0;
    const required = this.enemies.requiredMode(enemy);
    const label = required === 'ground' ? 'NUR BODENMODUS' : required === 'flight' ? 'NUR FLUGMODUS' : 'IMMUN';
    const points = this.tmpVec.set(x, y, z).project(this.camera);
    const sx = (points.x * 0.5 + 0.5) * this.viewWidth;
    const sy = (-points.y * 0.5 + 0.5) * this.viewHeight;
    this.hud.popup(label, sx, sy - 40, 'repair');
    this.hud.pulseModeSwitch();
    this.audio.click();
  }

  private handlePlayerBulletHits(): void {
    const bullets = this.projectiles.playerBullets;
    const list = this.enemies.enemies;
    // Nur die Bolzen verarbeiten, die zu Beginn des Frames existieren (Splitter entstehen währenddessen).
    const initialBulletCount = bullets.length;
    for (let i = 0; i < initialBulletCount; i++) {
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
        const damage = this.rollBulletDamage(b, e, this.player.x, this.player.z);
        b.hitUids.push(e.uid);
        if (firstHit) this.shotsHit++;

        const hitX = b.x;
        const hitY = b.y;
        const hitZ = b.z;
        const result = this.enemies.hitEnemy(e, damage, hitX, hitY, hitZ, b.sourceMode);
        if (result === 'immune') {
          b.life = 0;
          this.showImmuneHint(e, hitX, hitY, hitZ);
          break;
        }
        if (result === 'killed' && b.perks.killRush) this.player.triggerKillRush(b.perks.killRush);
        this.audio.hit(e.x / 14);
        this.applyStatus(e, b.perks.mark ?? 0, b.perks.slow ?? 0, b.perks.slowFrac);

        if (b.chain > 0) {
          // Kettenblitz: springt auf das jeweils nächste noch nicht getroffene Ziel über
          const falloff = b.perks.chainFalloff ?? 0.72;
          let jumpsLeft = b.chain;
          let jumpDamage = b.damage * falloff;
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
            if (b.perks.killRush) jumpDamage *= 1;
            this.effects.hitSpark((srcX + next.x) * 0.5, next.y, (srcZ + next.z) * 0.5, HDR.cyan, 0.85);
            this.effects.hitSpark(next.x, next.y, next.z, HDR.cyan, 0.8);
            const chainResult = this.enemies.hitEnemy(next, jumpDamage, next.x, next.y, next.z, b.sourceMode);
            if (chainResult === 'killed' && b.perks.killRush) this.player.triggerKillRush(b.perks.killRush);
            if (chainResult !== 'immune' && chainResult !== 'ignored') this.applyStatus(next, b.perks.mark ?? 0, b.perks.slow ?? 0, b.perks.slowFrac);
            srcX = next.x;
            srcZ = next.z;
            jumpDamage *= falloff;
          }
          b.life = 0;
          break;
        }

        if (b.splash > 0) {
          // Nova-Werfer: Plasmadetonation mit Flächenschaden, Slow und Projektil-Druckwelle
          b.life = 0;
          this.effects.explosion(hitX, hitY, hitZ, {
            scale: 0.62,
            palette: [HDR.violet, HDR.cyan, HDR.ice, HDR.amber],
            ringColor: HDR.violet,
            kick: 0.06,
            flashIntensity: 30,
          });
          if (b.perks.bulletClear) {
            this.projectiles.clearEnemyBulletsInRadius(hitX, hitZ, b.splash * b.perks.bulletClear);
          }
          if (b.perks.cluster) this.spawnClusterFragments(b, hitX, hitY, hitZ);
          for (let k = 0; k < list.length; k++) {
            const other = list[k];
            if (other.uid === e.uid || other.state !== 'active' || !other.hittable) continue;
            const sdx = hitX - other.x;
            const sdz = hitZ - other.z;
            const srr = b.splash + other.radius * 0.8;
            if (sdx * sdx + sdz * sdz <= srr * srr) {
              const splashResult = this.enemies.hitEnemy(other, b.damage * 0.5, other.x, other.y, other.z + 0.5, b.sourceMode);
              if (splashResult !== 'immune' && splashResult !== 'ignored') this.applyStatus(other, b.perks.mark ?? 0, b.perks.slow ?? 0, b.perks.slowFrac);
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
        const missileResult = this.enemies.hitEnemy(e, m.damage, m.x, m.y, m.z, m.sourceMode);
        if (m.mark > 0 && missileResult !== 'immune' && missileResult !== 'ignored') this.applyStatus(e, m.mark, 0);

        // Raketen-Flächenschaden auf umliegende Gegner
        for (let k = 0; k < list.length; k++) {
          const other = list[k];
          if (other.uid === e.uid || other.state !== 'active' || !other.hittable) continue;
          const sdx = m.x - other.x;
          const sdz = m.z - other.z;
          const srr = m.splash + other.radius * 0.8;
          if (sdx * sdx + sdz * sdz <= srr * srr) {
            const splashResult = this.enemies.hitEnemy(other, m.damage * 0.5, other.x, other.y, other.z + 0.5, m.sourceMode);
            if (m.mark > 0 && splashResult !== 'immune' && splashResult !== 'ignored') this.applyStatus(other, m.mark, 0);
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
        const shieldBefore = player.shieldCharges;
        const invulnerableBefore = player.invulnerable;
        const destroyed = this.damagePlayer(isBoss ? 42 : 24);
        if (!destroyed && !isBoss && e.state === 'active') {
          const absorbedByShield = shieldBefore > 0 && invulnerableBefore <= 0;
          // Schildabsorb: Gegner nimmt nur begrenzten Schaden (kein kostenloser Instant-Kill)
          this.enemies.hitEnemy(e, absorbedByShield ? 32 : 9999, e.x, e.y, e.z + 1.2, this.player.mode);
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
    switch (pickup.kind) {
      case 'upgrade':
        this.effects.pickupBurst(pickup.x, pickup.y, pickup.z, HDR.amber);
        this.hud.flashPickup();
        this.openUpgradeChoice();
        return;
      case 'repair': {
        if (this.player.hull < this.player.maxHull) {
          const healed = this.player.heal(40);
          this.popupWorld(`+${healed} HÜLLE`, pickup.x, pickup.y + 0.8, pickup.z, 'repair', true);
        } else {
          this.addPickupScore(300, pickup, 'repair', '+300');
        }
        this.audio.repair();
        this.effects.pickupBurst(pickup.x, pickup.y, pickup.z, HDR.green);
        this.hud.flashPickup();
        break;
      }
      case 'life': {
        if (this.player.grantLife()) {
          this.popupWorld('+1 LEBEN', pickup.x, pickup.y + 0.8, pickup.z, 'power', true);
          this.audio.powerup();
        } else {
          this.addPickupScore(500, pickup, 'power', '+500');
        }
        this.effects.pickupBurst(pickup.x, pickup.y, pickup.z, [2.2, 0.6, 1.0]);
        this.hud.flashPickup();
        break;
      }
      case 'shield': {
        if (this.player.grantShieldCharge()) {
          this.popupWorld('+1 SCHILD', pickup.x, pickup.y + 0.8, pickup.z, 'power', true);
          this.audio.shieldRestore();
        } else {
          this.addPickupScore(400, pickup, 'power', '+400');
          this.audio.click();
        }
        this.effects.pickupBurst(pickup.x, pickup.y, pickup.z, HDR.ice);
        this.hud.flashPickup();
        break;
      }
      case 'credits': {
        const gain = 15 + Math.floor(Math.random() * 11);
        this.credits += gain;
        this.saveCredits();
        this.addPickupScore(150, pickup, 'power', `+${gain} CR`);
        this.audio.click();
        this.effects.pickupBurst(pickup.x, pickup.y, pickup.z, HDR.gold);
        this.hud.flashPickup();
        this.hud.setCredits(this.credits);
        break;
      }
    }
    this.syncHud();
  }

  private openUpgradeChoice(): void {
    if (this.state !== 'playing') return;
    this.swapTargetChoice = null;
    this.upgradeChoices = rollUpgradeChoices(this.player.getBuildSnapshot(), Math.random, {
      primary: this.runBaselinePrimary,
      secondary: this.runBaselineSecondary,
    });
    this.state = 'upgrade';
    this.input.clearHeld();
    this.hud.showUpgrade(this.upgradeChoices);
    this.hud.setMode('upgrade');
    this.audio.upgradeOpen();
  }

  private chooseUpgrade(index: number): void {
    if (this.state !== 'upgrade' || this.swapTargetChoice) return;
    const choice = this.upgradeChoices[index];
    if (!choice) return;

    const isWeaponChoice = choice.kind === 'primary' || choice.kind === 'secondary';
    if (isWeaponChoice && choice.acquire) {
      const count = choice.kind === 'primary' ? this.player.primaryCount : this.player.secondaryCount;
      if (count >= 3) {
        // Bei 3/3 wird die neue Waffe zum Waffentausch: erst Ziel-Slot wählen lassen.
        this.swapTargetChoice = choice;
        this.hud.showSwapTarget(
          choice,
          this.player.primarySlots,
          this.player.weaponLevels,
          this.player.secondarySlots,
          this.player.secondaryLevels,
        );
        this.audio.click();
        return;
      }
    }
    this.applyUpgrade(choice);
    this.finishUpgrade(choice);
  }

  private chooseSwapTarget(slot: number): void {
    if (this.state !== 'upgrade' || !this.swapTargetChoice) return;
    const index = Math.floor(slot);
    if (index < 0 || index > 2) return;
    const choice = this.swapTargetChoice;
    if (choice.kind === 'primary' && !this.player.primarySlots[index]) return;
    if (choice.kind === 'secondary' && !this.player.secondarySlots[index]) return;
    if (choice.kind !== 'primary' && choice.kind !== 'secondary') return;
    this.swapTargetChoice = null;
    this.applyUpgrade(choice, index);
    this.finishUpgrade(choice);
  }

  private cancelSwapTarget(): void {
    if (!this.swapTargetChoice) return;
    this.swapTargetChoice = null;
    this.hud.showUpgrade(this.upgradeChoices);
    this.audio.click();
  }

  private finishUpgrade(choice: UpgradeChoice): void {
    this.upgradeChoices = [];
    this.swapTargetChoice = null;
    this.state = 'playing';
    this.input.clearHeld();
    this.hud.hideUpgrade();
    this.hud.setMode('playing');
    this.audio.powerup();
    this.effects.pickupBurst(this.player.x, this.player.y, this.player.z - 0.5, HDR.amber);
    this.popupWorld(choice.title, this.player.x, this.player.y + 1.5, this.player.z - 1.0, 'power', true);
    this.syncHud();
  }

  private applyUpgrade(choice: UpgradeChoice, targetSlot?: number): void {
    switch (choice.kind) {
      case 'primary':
        if (choice.primaryId) {
          if (choice.acquire) {
            this.player.acquirePrimary(choice.primaryId, choice.level, targetSlot);
          } else {
            this.player.setWeaponLevel(choice.primaryId, choice.level);
          }
        }
        break;
      case 'secondary':
        if (choice.secondaryId) {
          if (choice.acquire) {
            this.player.acquireSecondary(choice.secondaryId, choice.level, targetSlot);
          } else {
            this.player.setSecondaryLevel(choice.secondaryId, choice.level);
          }
        }
        break;
      case 'overdrive':
        this.player.setOverdriveLevel(choice.level);
        break;
      case 'armor':
        this.player.applyArmorUpgrade();
        break;
      case 'repair':
        this.player.heal(30);
        break;
      case 'bonus':
        this.score += 500;
        if (this.score > this.highscore) this.highscore = this.score;
        break;
    }
    this.updateDockUi();
  }

  private damagePlayer(amount: number): boolean {
    if (this.debugGod || this.pendingGameOver > 0) return false;
    const result = this.player.takeDamage(amount);
    if (result === 'ignored') return false;

    this.combo = 0;
    this.comboTimer = 0;
    this.damageFlash = 1;
    this.hud.flashDamage();
    if (result === 'hit' && this.player.hull / Math.max(1, this.player.maxHull) <= 0.3) this.audio.hullCritical();

    if (result === 'destroyed') {
      const { x, y, z } = this.player;
      this.effects.playerExplosion(x, y, z);
      this.audio.playerDeath();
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

  private handleBossPhase(enemy: Enemy, phase: number): void {
    const required = enemy.boss?.weakDomains?.[Math.min((enemy.boss?.weakDomains.length ?? 1) - 1, phase - 1)] ?? 'any';
    const modeHint = required === 'surface' ? 'NUR BODENMODUS' : required === 'air' ? 'NUR FLUGMODUS' : 'ALLE MODI WIRKSAM';
    const variant = enemy.boss?.variant ?? 'bastion';
    const variantLabel = variant === 'raptor' ? 'RAPTOR' : variant === 'hive' ? 'HIVE' : variant === 'leviathan' ? 'LEVIATHAN' : 'BASTION';
    const title = phase === 2 ? 'ZORN ERWACHT' : 'LETZTE RESONANZ';
    const sub = `${variantLabel} · ${modeHint} · neue Angriffsmuster`;
    this.hud.announce(`PHASE ${phase === 2 ? 'II' : 'III'}`, title, sub, 'danger', 1.85);
  }

  private handleBossDying(enemy: Enemy): void {
    const name = enemy.boss?.name ?? 'Der Boss';
    this.effects.kick(0.9);
    this.audio.explosion(2.0);
    this.beginSlowmo(0.95, 0.34);
    this.hud.announce('STRUKTURKOLLAPS', 'SELBSTZERSTÖRUNG', `${name} kollabiert`, 'danger', 2.0);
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

    const bossName = enemy.boss?.name ?? 'VEYRON-KERN';
    const mini = enemy.boss?.mini === true;
    // Levelziel 2–3 Waffen-Drops: was Gegner nicht geliefert haben, gibt der Boss (mind. 1) + 1 Reparatur.
    const remainingUpgrades = Math.max(1, this.levelUpgradeTarget - this.levelUpgradeDrops);
    const drops: PickupKind[] = [];
    for (let i = 0; i < remainingUpgrades; i++) drops.push('upgrade');
    drops.push('repair');
    drops.forEach((kind, index) => {
      const offset = (index - (drops.length - 1) / 2) * 1.7;
      this.pickups.spawn(
        kind,
        clamp(this.player.x + offset, -this.fieldHalfWidth + 0.8, this.fieldHalfWidth - 0.8),
        5.7 + (index % 2) * 0.45,
        0.8 + index * 0.55,
      );
      if (kind === 'upgrade') this.levelUpgradeDrops++;
    });

    this.waves.notifyBossDefeated();
    this.hud.announce(mini ? 'ZWISCHENBOSS BESIEGT' : 'WELT GESICHERT', bossName, `+${points} PUNKTE`, 'gold', 2.8);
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
    this.hud.setCredits(this.credits);
    this.hud.setStage(this.zone, this.waves.levelIndex);
    this.hud.setHull(this.player.hull, this.player.maxHull);
    this.hud.setShield(this.player.shieldCharges, this.player.shieldLevel);
    this.hud.setLives(this.player.lives);
    this.hud.setCombo(this.combo, this.comboMultiplier(), this.comboTimer / COMBO_WINDOW, false);

    const boss = this.enemies.boss;
    let recommended: 'flight' | 'ground' | 'any' = 'any';
    if (boss && boss.boss) {
      recommended = this.enemies.requiredMode(boss);
      this.hud.setBoss({
        hpFrac: boss.hp / boss.maxHp,
        phase: boss.boss.phase,
        cycle: this.waves.cycle,
        name: boss.boss.name,
        requiredMode: recommended,
      });
    } else {
      this.hud.setBoss(null);
      const list = this.enemies.enemies;
      for (let i = 0; i < list.length; i++) {
        const e = list[i];
        if (e.state === 'active' && e.hittable && this.enemies.requiredMode(e) === 'ground') {
          recommended = 'ground';
          break;
        }
      }
    }
    this.hud.setModeState(this.player.mode, this.player.modeCooldown, recommended);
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
      version: __APP_VERSION__,
      score: this.score,
      highscore: this.highscore,
      credits: this.credits,
      equippedSkin: this.equippedSkin,
      ownedSkins: [...this.ownedSkins],
      playerMode: this.player.mode,
      modeCooldown: this.player.modeCooldown,
      levelUpgradeTarget: this.levelUpgradeTarget,
      levelUpgradeDrops: this.levelUpgradeDrops,
      levelKills: this.levelKills,
      wave: this.waves.wave,
      waveState: this.waves.state,
      cycle: this.waves.cycle,
      world: this.waves.worldIndex,
      levelIndex: this.waves.levelIndex,
      levelKind: this.waves.levelKind,
      progressWorld: this.progressWorld,
      progressLevel: this.progressLevel,
      unlockedWorld: this.unlockedWorld,
      unlockedLevel: this.unlockedLevel,
      runBaselinePrimary: this.runBaselinePrimary,
      runBaselineSecondary: this.runBaselineSecondary,
      stageDuration: this.waves.stageDuration,
      stageTime: Number(this.waves.elapsed.toFixed(2)),
      totalLevels: TOTAL_LEVELS,
      zone: this.zone.id,
      zoneName: this.zone.name,
      hull: this.player.hull,
      hullMax: this.player.maxHull,
      lives: this.player.lives,
      weapon: this.player.activeWeapon,
      activeSlot: this.player.activeSlot,
      primarySlots: [...this.player.primarySlots],
      primaryCount: this.player.primaryCount,
      weaponLevel: this.player.activeLevel,
      activePerks: { ...WEAPONS[this.player.activeWeapon].levels[Math.max(0, this.player.activeLevel - 1)].perks },
      weaponLevels: { ...this.player.weaponLevels },
      secondarySlots: [...this.player.secondarySlots],
      secondaryCount: this.player.secondaryCount,
      secondaryLevels: { ...this.player.secondaryLevels },
      missiles: this.player.missileLevel,
      wings: this.player.wingLevel,
      flak: this.player.flakLevel,
      nano: this.player.nanoLevel,
      emp: this.player.empLevel,
      shieldLevel: this.player.shieldLevel,
      shieldCharges: this.player.shieldCharges,
      overdrive: this.player.overdriveLevel,
      armor: this.player.armorLevel,
      missileShots: this.missiles.missiles.length,
      flakShells: this.flakShells.length,
      flakIntercepted: this.flakIntercepted,
      empPulses: this.pendingEmpPulses.length,
      hazards: this.hazards.hazards.length,
      alive: this.player.alive,
      invulnerable: Number(this.player.invulnerable.toFixed(2)),
      playerX: Number(this.player.x.toFixed(2)),
      playerZ: Number(this.player.z.toFixed(2)),
      enemies: this.enemies.aliveCount,
      bossHp: boss ? Math.round(boss.hp) : null,
      bossPhase: boss?.boss?.phase ?? null,
      bossDying: boss?.boss?.dying ?? false,
      bossName: boss?.boss?.name ?? null,
      bossVariant: boss?.boss?.variant ?? '',
      bossMini: boss?.boss?.mini ?? false,
      bullets: this.projectiles.debugCounts,
      kills: this.kills,
      shots: this.player.shotsFired,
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

  /** Debug: globales Level 1..100 anspringen. */
  debugJumpToWave(wave: number): void {
    const absolute = Math.max(1, Math.min(TOTAL_LEVELS, Math.floor(wave)));
    this.debugJumpToStage(Math.floor((absolute - 1) / LEVELS_PER_WORLD), ((absolute - 1) % LEVELS_PER_WORLD) + 1);
  }

  /** Debug/Smoke: Welt (0..9) und Level (1..10) anspringen. */
  debugJumpToStage(worldIndex: number, levelIndex: number): void {
    const stage = clampStage(worldIndex, levelIndex);
    if (this.state !== 'playing') {
      this.startRun(stage.world, stage.level);
      return;
    }
    this.enemies.clear();
    this.projectiles.clear();
    this.pickups.clear();
    this.flakShells.length = 0;
    this.flakTimer = 0.5;
    this.empTimer = 2.2;
    this.waves.jumpTo(stage.world, stage.level);
  }

  debugStartRun(worldIndex: number, levelIndex: number): void {
    this.startRun(worldIndex, levelIndex);
  }

  debugSkipToBoss(): void {
    this.waves.debugSkipToBoss();
  }

  debugFinishStage(): void {
    this.waves.debugFinishStage();
  }

  debugSelectPrimary(slot: number): void {
    this.selectPrimarySlot(slot);
  }

  debugSetLoadout(primaries: (WeaponId | null)[], secondaries: (SecondaryId | null)[]): void {
    this.player.setLoadout(primaries, secondaries);
    this.updateDockUi();
    this.syncHud();
  }

  debugSetSecondary(id: SecondaryId, level: number): void {
    this.player.setSecondaryLevel(id, level);
    this.updateDockUi();
    this.syncHud();
  }

  debugSetFlak(level: number): void {
    this.player.setFlakLevel(level);
    this.updateDockUi();
    this.syncHud();
  }

  debugSetNano(level: number): void {
    this.player.setNanoLevel(level);
    this.updateDockUi();
    this.syncHud();
  }

  debugSetEmp(level: number): void {
    this.player.setEmpLevel(level);
    this.updateDockUi();
    this.syncHud();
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
    this.updateDockUi();
    this.syncHud();
  }

  debugSetMissiles(level: number): void {
    this.player.setMissileLevel(level);
    this.updateDockUi();
    this.syncHud();
  }

  debugSetWings(level: number): void {
    this.player.setWingLevel(level);
    this.updateDockUi();
    this.syncHud();
  }

  debugSetShield(level: number): void {
    this.player.setShieldLevel(level);
    this.updateDockUi();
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

  debugSpawnHazard(kind: HazardKind, x = 0, z = -6): void {
    this.hazards.spawn(kind, x, z);
  }

  debugSetPlayerMode(mode: PlayerMode): void {
    this.player.forceMode(mode);
    this.syncHud();
  }

  debugAddCredits(amount: number): void {
    this.credits = Math.max(0, this.credits + Math.floor(amount));
    this.saveCredits();
    this.hud.setCredits(this.credits);
  }

  debugSpawnPickup(kind: PickupKind, x = 0): void {
    this.pickups.spawn(kind, x, 5.4, -6);
  }
}
