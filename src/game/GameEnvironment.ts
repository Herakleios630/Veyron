import { QUALITY_PREFERENCES, QUALITY_PROFILES, detectInitialQuality, qualityPreferenceLabel, type QualityLevel, type QualityPreference } from './quality';
import { clampStage, type WorldDef } from './campaign';
import { DEFAULT_SKIN_ID, SHIP_SKINS } from './cosmetics';
import * as THREE from 'three';
import { STORAGE_BEST, STORAGE_MUTE, STORAGE_QUALITY, STORAGE_PROGRESS, STORAGE_CREDITS, STORAGE_SHOP } from './gameConfig';
import { GameCore } from './GameCore';

export abstract class GameEnvironment extends GameCore {
  protected loadPreferences(): void {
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

  protected saveProgress(): void {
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

  protected saveCredits(): void {
    try {
      window.localStorage.setItem(STORAGE_CREDITS, String(Math.max(0, Math.floor(this.credits))));
    } catch {
      // ignorieren
    }
  }

  protected saveShop(): void {
    try {
      window.localStorage.setItem(
        STORAGE_SHOP,
        JSON.stringify({ owned: this.ownedSkins, equipped: this.equippedSkin }),
      );
    } catch {
      // ignorieren
    }
  }

  protected isStageUnlocked(worldIndex: number, levelIndex: number): boolean {
    if (worldIndex < this.unlockedWorld) return true;
    if (worldIndex > this.unlockedWorld) return false;
    return levelIndex <= this.unlockedLevel;
  }

  protected unlockAtLeast(worldIndex: number, levelIndex: number): void {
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

  protected saveBest(): void {
    try {
      window.localStorage.setItem(STORAGE_BEST, String(Math.max(this.highscore, this.score)));
    } catch {
      // Storage kann in privaten Kontexten blockiert sein.
    }
  }

  protected applyWorld(world: WorldDef): void {
    this.zone = world;
    this.audio.setZone(world.audioZone, world.index);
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
    this.hemiLight.intensity = 0.86;
    this.keyLight.color.setHex(world.lights.key);
    this.keyLight.intensity = 3.05;
    this.rimLight.color.setHex(world.lights.rim);
    this.rimLight.intensity = 1.55;
    this.fillLight.color.setHex(world.lights.fill);
    this.scatterSources[0].color.setRGB(world.orbitalColor[0], world.orbitalColor[1], world.orbitalColor[2]);
    this.scenery.setZone(world);
    this.scenery.setEffectsQuality(this.qualityProfile.chunkBeams, this.qualityProfile.searchlights);
    this.enemies.applyWorldTheme(world);
  }

  /** Zweites Kapitel einer Welt (Level 6–10): Nebel, Licht und Tint variieren fuer den Reise-Bogen. */
  protected applyChapterTint(world: WorldDef, chapter: number): void {
    if (chapter <= 0) return;
    const background = this.scene.background as THREE.Color;
    const fog = this.scene.fog as THREE.FogExp2;
    const accent = world.neonPalette[1] ?? [0.5, 0.7, 1];
    const accCol = new THREE.Color().setRGB(
      Math.min(1, accent[0] * 0.42),
      Math.min(1, accent[1] * 0.42),
      Math.min(1, accent[2] * 0.42),
    );
    background.lerp(accCol, 0.3);
    fog.color.lerp(accCol, 0.32);
    fog.density *= 1.16;
    this.hemiLight.intensity = 0.74;
    this.rimLight.intensity = 1.8;
    this.keyLight.intensity = 2.85;
    this.citySurface.setTheme({ fogColor: fog.color.getHex(), fogDensity: fog.density });
    this.water.setTheme({ ...world.water, fogColor: fog.color.getHex(), fogDensity: fog.density });
    this.scenery.setZone(world);
  }

  protected applyQuality(level: QualityLevel): void {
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

  protected cycleQuality(): void {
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

  protected setRenderScale(scale: number): void {
    this.renderScale = scale;
    this.pipeline.setRenderScale(scale);
  }

  protected updateAdaptiveQuality(rawDt: number): void {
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
}
