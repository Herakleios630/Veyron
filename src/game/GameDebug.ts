import { clamp, type PlayerMode } from './constants';
import { type PickupKind } from './PickupSystem';
import { type HazardKind } from './HazardSystem';
import { type EnemyKind } from './EnemySystem';
import { WEAPONS, type SecondaryId, type WeaponId } from './weapons';
import { detectInitialQuality, type QualityPreference } from './quality';
import { LEVELS_PER_WORLD, TOTAL_LEVELS, clampStage } from './campaign';
import { GameCombat } from './GameCombat';
import { BALANCE_TUNING, resetBalanceTuning, setBalanceTuning, type BalanceTuning } from './combatMath';

export abstract class GameDebug extends GameCombat {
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
      chapter: this.waves.levelIndex >= 6 ? 2 : 1,
      fogDensity: Number(((this.scene.fog as { density?: number }).density ?? 0).toFixed(5)),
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
      flakBurstActive: this.flakBurstActive,
      flakBurstRemaining: this.flakBurstRemaining,
      flakIntercepted: this.flakIntercepted,
      enemyArmorScale: this.enemies.armorScale,
      armorPenetration: this.player.armorPenetration,
      weakHits: this.weakHits,
      grazeScore: this.grazeScore,
      upgradeRerolls: this.upgradeRerolls,
      eliteEnemies: this.enemies.enemies.filter((e) => e.state === 'active' && e.elite).length,
      linkedEnemies: this.enemies.enemies.filter((e) => e.state === 'active' && e.linked).length,
      empPulses: this.pendingEmpPulses.length,
      hazards: this.hazards.hazards.length,
      hazardKinds: this.hazards.hazards.map((h) => h.kind),
      worldHazard: this.waves.worldIndex,
      onboardSurfaceShown: this.onboardSurfaceShown,
      onboardArcShown: this.onboardArcShown,
      onboardUpgradeShown: this.onboardUpgradeShown,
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
      bossProtocol: boss?.boss?.protocol ?? '',
      bossWorldMod: boss?.boss?.worldMod ?? '',
      bossCoreExposed: boss?.boss ? boss.boss.weakFlash > 0 : false,
      bossWeakOffsetX: boss?.boss?.weakOffsetX ?? 0,
      bossSpecialIndex: boss?.boss?.specialIndex ?? 0,
      hazardArmed: this.hazards.hazards.filter((h) => h.armTimer <= 0).length,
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
    this.flakBurstActive = false;
    this.flakBurstRemaining = 0;
    this.flakAimValid = false;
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

  debugSpawnEnemy(kind: Exclude<EnemyKind, 'boss'>, x = 0, z?: number, elite?: 'armored' | 'regenerator' | 'shielded' | 'phased' | 'cryo'): void {
    this.enemies.spawn({
      kind,
      x,
      z,
      hpMul: 1,
      scoreMul: 1,
      cycle: 0,
      drop: kind === 'wasp' ? undefined : 'upgrade',
      elite,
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
      this.enemies.hitEnemy(boss, boss.hp + 1, boss.x, boss.y, boss.z, undefined, 1);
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

  /** Balancing-Simulation (Variante 1/2): Laufzeit-Tuning setzen (nur fuer Tests/Sweeps). */
  debugSetBalanceTuning(partial: Partial<BalanceTuning>): BalanceTuning {
    return setBalanceTuning(partial);
  }

  debugGetBalanceTuning(): BalanceTuning {
    return { ...BALANCE_TUNING };
  }

  debugResetBalanceTuning(): BalanceTuning {
    return resetBalanceTuning();
  }
}
