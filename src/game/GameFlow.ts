import { MAX_ARMOR_LEVEL, MAX_OVERDRIVE_LEVEL, MAX_SECONDARY_LEVELS, MAX_WEAPON_LEVEL, type SecondaryId, type WeaponId } from './weapons';
import { LEVELS_PER_WORLD, TOTAL_WORLDS, clampStage, getWorld, type WorldDef } from './campaign';
import { SHIP_SKINS, getShipSkin } from './cosmetics';
import { STORAGE_MUTE } from './gameConfig';
import { GameRuntime } from './GameRuntime';

export abstract class GameFlow extends GameRuntime {
  protected abstract syncHud(): void;
  protected abstract beginSlowmo(duration: number, minScale: number): void;

  protected enterTitle(): void {
    this.state = 'title';
    this.endingTimer = 0;
    this.effects.clear();
    this.tracers.clear();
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

  /** Setzt den Run auf dem Level fort, auf dem er begonnen wurde (Game-Over-Retry). */
  protected retryRun(): void {
    this.startRun(this.runStartWorld, this.runStartLevel, true);
  }

  /** Startet einen frischen Run auf dem gewählten bzw. gespeicherten Level. */
  startRun(worldIndex: number = this.progressWorld, levelIndex: number = this.progressLevel, preserveRunStart = false): void {
    const stage = clampStage(worldIndex, levelIndex);
    if (!preserveRunStart) {
      this.runStartWorld = stage.world;
      this.runStartLevel = stage.level;
    }
    this.audio.ensure();
    this.audio.click();
    this.saveBest();

    this.effects.clear();
    this.tracers.clear();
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
    this.flakBurstActive = false;
    this.flakBurstRemaining = 0;
    this.flakAimValid = false;
    this.empTimer = 2.2;
    this.upgradeRerolls = 1;
    this.hazardSigTimer = 5.5;
    this.arenaHazardTimer = 0;
    this.onboardSurfaceShown = false;
    this.onboardArcShown = false;
    this.onboardUpgradeShown = false;
    this.grazeScore = 0;
    this.weakHits = 0;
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
  protected rollStarterLoadout(worldIndex: number): {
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

  protected handleStageStart(world: WorldDef, levelIndex: number): void {
    this.applyWorld(world);
    // Zweites Kapitel einer Welt (L6–10): dichterer Nebel, tieferer Kapitel-Tint.
    if (levelIndex >= 6) this.applyChapterTint(world, 1);
    this.progressWorld = world.index;
    this.progressLevel = levelIndex;
    this.unlockAtLeast(world.index, levelIndex);
    this.runBaselinePrimary = Math.min(MAX_WEAPON_LEVEL, 1 + world.index);
    this.runBaselineSecondary = 1 + Math.floor(world.index / 2);
    this.saveProgress();
    this.flakShells.length = 0;
    this.pendingEmpPulses.length = 0;
    this.flakTimer = 0.5;
    this.flakBurstActive = false;
    this.flakBurstRemaining = 0;
    this.flakAimValid = false;
    this.ciwsTimer = 0.35;
    this.empTimer = 2.2;
    this.flakIntercepted = 0;
    this.levelUpgradeTarget = Math.random() < 0.5 ? 2 : 3;
    this.levelUpgradeDrops = 0;
    this.levelKills = 0;
    this.hazards.clear();
    this.hazardTimer = 3.2;
    this.hazardSigTimer = 5.5;
    this.hazardIndex = 0;
    this.arenaHazardTimer = 0;
    this.upgradeRerolls = 1;
    this.onboardSurfaceShown = false;
    this.onboardArcShown = false;
    this.onboardUpgradeShown = false;
    if (levelIndex > 1 && this.player.alive) this.player.heal(8);
    this.hud.setProgress(this.progressWorld, this.progressLevel, this.unlockedWorld, this.unlockedLevel);
    this.hud.setStage(world, levelIndex);
    this.updateDockUi();
    this.syncHud();
  }

  protected handleStageCleared(world: WorldDef, levelIndex: number, kind: 'normal' | 'miniboss' | 'boss'): void {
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

  protected handleCampaignComplete(): void {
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

  protected selectPrimarySlot(slot: number): void {
    if (this.state !== 'playing') return;
    if (this.player.switchPrimary(slot)) {
      this.audio.click();
      this.updateDockUi();
      this.syncHud();
    }
  }

  protected cyclePrimarySlot(direction: number): void {
    if (this.state !== 'playing') return;
    this.player.cyclePrimary(direction);
    this.audio.click();
    this.updateDockUi();
    this.syncHud();
  }

  protected togglePlayerMode(): void {
    if (this.state !== 'playing') return;
    if (this.player.toggleMode()) {
      this.syncHud();
    }
  }

  protected selectWorldLevel(worldIndex: number, levelIndex: number): void {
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

  protected updateDockUi(): void {
    this.hud.setDock(
      this.player.primarySlots,
      this.player.weaponLevels,
      this.player.activeSlot,
      this.player.secondarySlots,
      this.player.secondaryLevels,
    );
  }

  protected pause(): void {
    if (this.state !== 'playing') return;
    this.state = 'paused';
    this.input.clearHeld();
    this.hud.showPauseBuild(this.player.getBuildSnapshot(), {
      worldName: this.zone.name,
      levelIndex: this.waves.levelIndex,
      worldIndex: this.waves.worldIndex,
      protocol: this.enemies.boss?.boss?.protocol ?? null,
      worldMod: this.enemies.boss?.boss?.worldMod ?? '',
    });
    this.hud.setMode('paused');
    this.audio.click();
  }

  protected resume(): void {
    if (this.state !== 'paused') return;
    this.state = 'playing';
    this.input.clearHeld();
    this.hud.setMode('playing');
    this.audio.click();
  }

  protected toggleMute(): void {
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

  protected openShop(): void {
    this.audio.ensure();
    this.audio.click();
    this.hud.openShop(this.credits, this.ownedSkins, this.equippedSkin);
  }

  protected buySkin(id: string): void {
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

  protected equipSkin(id: string): void {
    if (!this.ownedSkins.includes(id)) return;
    this.equippedSkin = id;
    this.saveShop();
    this.player.applySkin(getShipSkin(id));
    this.hud.openShop(this.credits, this.ownedSkins, this.equippedSkin);
    this.audio.click();
  }

  protected handleGlobalKeys(): void {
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
        else if (this.input.wasPressed('KeyR')) this.rerollUpgrade();
        break;
      case 'gameover':
        if (this.input.confirm) this.retryRun();
        break;
    }
  }

  // -------------------------------------------------------------------------
  // Hauptschleife
  // -------------------------------------------------------------------------
}
