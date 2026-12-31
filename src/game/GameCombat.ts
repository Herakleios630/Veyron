import { HDR, WORLD, clamp } from './constants';
import { type PlayerBullet } from './ProjectileSystem';
import { type PickupKind } from './PickupSystem';
import { type HazardKind, worldHazardKind } from './HazardSystem';
import { type Enemy } from './EnemySystem';
import { type GameOverStats } from '../ui/Hud';
import { COMBO_WINDOW } from './gameConfig';
import { GameUpgrades } from './GameUpgrades';
import { computeArmorScale, computePlayerPowerLevel } from './combatMath';
import { EMP_LEVELS, FLAK_LEVELS } from './weapons';

export abstract class GameCombat extends GameUpgrades {
  protected updateRun(dt: number, rawDt: number): void {
    const boss = this.enemies.boss;
    const cycle = this.waves.cycle;
    const primaryLevels = this.player.primarySlots
      .filter((id): id is NonNullable<typeof id> => id !== null)
      .map((id) => this.player.weaponLevels[id] ?? 1);
    const secondaryLevels = this.player.secondarySlots
      .filter((id): id is NonNullable<typeof id> => id !== null)
      .map((id) => this.player.secondaryLevels[id] ?? 0);
    this.enemies.armorScale = computeArmorScale(
      this.waves.worldIndex,
      this.waves.levelIndex,
      computePlayerPowerLevel(primaryLevels, secondaryLevels),
    );
    this.enemies.playerArmorPen = this.player.armorPenetration;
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
        if (kind === 'arc' && this.waves.worldIndex === 0 && this.waves.levelIndex <= 3 && !this.onboardArcShown) {
          this.onboardArcShown = true;
          this.hud.popup('F → FLUG', this.viewWidth * 0.5, this.viewHeight * 0.42, 'repair');
          this.hud.pulseModeSwitch();
        }
      }
      // Welten-Signaturgefahr (eine pro Welt, mit Telegraph).
      this.hazardSigTimer -= dt;
      if (this.hazardSigTimer <= 0) {
        this.hazardSigTimer = 7.6;
        const sig = worldHazardKind(this.waves.worldIndex);
        const x = (Math.random() * 2 - 1) * Math.max(1.2, this.fieldHalfWidth - 2.8);
        this.hazards.spawn(sig, x, -27);
      }
    }
    // Boss-Arena: phasengekoppelte Hindernisse (Bodenphase Barrikaden, Flugphase Arcs, Phase III offen).
    const arenaBoss = this.enemies.boss;
    if (arenaBoss && arenaBoss.boss && arenaBoss.hittable && !arenaBoss.boss.dying && arenaBoss.boss.phaseGrace <= 0.35) {
      this.arenaHazardTimer -= dt;
      if (this.arenaHazardTimer <= 0 && this.hazards.hazards.length < 5) {
        this.arenaHazardTimer = 3.4;
        const req = this.enemies.requiredMode(arenaBoss);
        const kind: HazardKind =
          req === 'ground'
            ? this.hazardIndex++ % 3 === 0
              ? worldHazardKind(this.waves.worldIndex)
              : 'barricade'
            : req === 'flight'
              ? this.hazardIndex++ % 3 === 0
                ? worldHazardKind(this.waves.worldIndex)
                : 'arc'
              : this.hazardIndex++ % 2 === 0
                ? 'barricade'
                : 'arc';
        const x = (Math.random() * 2 - 1) * Math.max(1.2, this.fieldHalfWidth - 2.7);
        this.hazards.spawn(kind, x, -26);
      }
    }
    this.hazards.update(dt, this.visualTime, scrollDelta, this.player, (kind, hx, hz) => {
      if (!this.player.alive) return;
      const color = kind === 'barricade' || kind === 'sand' ? HDR.amber : kind === 'ice' ? HDR.ice : HDR.magenta;
      this.effects.hitSpark(hx, kind === 'barricade' || kind === 'acid' || kind === 'ice' || kind === 'bio' ? 3.9 : 5.9, hz, color, 1.6);
      this.effects.shockwaves.spawn(hx, 0.18, hz, 0.45, 4.2, 0.3, color, 1.2);
      const dmg = kind === 'barricade' || kind === 'arc' ? 12 : kind === 'ice' ? 6 : 9;
      this.damagePlayer(dmg);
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
    if (this.player.alive && this.state === 'playing') this.updateGraze();
    this.handleMissileHits();

    // Onboarding Welt 1 (L1–3): Kontextprompt beim ersten Oberflächenziel.
    if (this.waves.worldIndex === 0 && this.waves.levelIndex <= 3 && !this.onboardSurfaceShown) {
      const list = this.enemies.enemies;
      for (let i = 0; i < list.length; i++) {
        const e = list[i];
        if (e.state === 'active' && e.hittable && e.domain === 'surface') {
          this.onboardSurfaceShown = true;
          this.popupWorld('F → BODEN', e.x, e.y + 1.4, e.z, 'repair', true);
          this.hud.pulseModeSwitch();
          this.audio.click();
          break;
        }
      }
    }

    if (this.player.alive) {
      this.handlePlayerBulletHits();
      if (this.state === 'playing') {
        this.handlePickupCollisions();
        if (this.player.alive) this.handleEnemyBulletHits();
        if (this.player.alive) this.handleBodyCollisions();
      }
    }

    if (this.pendingGameOver <= 0) this.waves.update(dt);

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
        // Respawn im geforderten Boss-Modus (sonst bleibt der zuletzt genutzte Modus erhalten).
        const bossNow = this.enemies.boss;
        const req = bossNow ? this.enemies.requiredMode(bossNow) : 'any';
        this.player.respawn(req === 'ground' ? 'ground' : req === 'flight' ? 'flight' : this.player.mode);
        this.hud.announce('RESERVE-INTERZEPTOR', 'ONLINE', 'Schild aktiv', 'normal', 1.25);
      }
    }

    this.effects.update(dt);
    this.tracers.update(dt);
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

  protected comboMultiplier(combo = this.combo): number {
    return 1 + Math.min(30, Math.max(0, combo - 1)) * 0.05;
  }

  protected registerKill(enemy: Enemy): void {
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

  protected rollBulletDamage(b: PlayerBullet, enemy: Enemy, playerX: number, playerZ: number): number {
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

  protected spawnClusterFragments(b: PlayerBullet, hitX: number, hitY: number, hitZ: number): void {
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

  protected updateGraze(): void {
    const p = this.player;
    if (!p.alive || p.invulnerable > 0) return;
    const bullets = this.projectiles.enemyBullets;
    for (let i = 0; i < bullets.length; i++) {
      const b = bullets[i];
      if (b.life <= 0 || b.grazed) continue;
      const dx = b.x - p.x;
      const dz = b.z - p.z;
      const inner = b.radius + 0.42 + 0.42;
      const outer = inner + 0.72;
      const d2 = dx * dx + dz * dz;
      if (d2 >= inner * inner && d2 <= outer * outer) {
        b.grazed = true;
        this.comboTimer = Math.min(COMBO_WINDOW, this.comboTimer + 0.25);
        this.score += 15;
        this.grazeScore += 15;
        if (this.score > this.highscore) this.highscore = this.score;
        if (Math.random() < 0.22) this.popupWorld('GRAZE +15', b.x, b.y, b.z, 'score', false);
      }
    }
  }

  protected handleWeakHit(_enemy: Enemy, x: number, y: number, z: number): void {
    this.weakHits++;
    this.popupWorld('KERN 2×', x, y + 0.6, z, 'power', false);
    this.tmpVec.set(x, y, z).project(this.camera);
    const sx = (this.tmpVec.x * 0.5 + 0.5) * this.viewWidth;
    const sy = (-this.tmpVec.y * 0.5 + 0.5) * this.viewHeight;
    if (this.tmpVec.z < 1 && sx > 10 && sx < this.viewWidth - 10 && sy > 20 && sy < this.viewHeight - 20) {
      this.hud.hitMarker(sx, sy);
    }
    this.audio.hit(clamp(x / 14, -1, 1));
  }

  protected showImmuneHint(enemy: Enemy, x: number, y: number, z: number): void {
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

  protected handlePlayerBulletHits(): void {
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
        this.effects.hitSpark(hitX, hitY, hitZ, [b.r * 0.8, b.g * 0.8, b.b * 0.8], 0.55);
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
            for (let sIdx = 1; sIdx <= 4; sIdx++) {
              const f = sIdx / 5;
              this.effects.hitSpark(srcX + (next.x - srcX) * f, next.y, srcZ + (next.z - srcZ) * f, HDR.cyan, 0.55 + 0.09 * sIdx);
            }
            this.effects.hitSpark(next.x, next.y, next.z, HDR.cyan, 0.9);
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

  protected handleMissileHits(): void {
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

  protected handleEnemyBulletHits(): void {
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
        // Modi-Verteidigungsprofil: Flug nimmt 40 % weniger Oberflaechenbeschuss, Boden 25 % weniger Luftbeschuss (Bosse ausgenommen).
        const source = b.surface ? 'surface' : this.enemies.boss ? 'boss' : 'air';
        const destroyed = this.damagePlayer(18, source);
        if (destroyed || player.invulnerable > 0) break;
      }
    }
  }

  protected handleBodyCollisions(): void {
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
        const bodySource = isBoss ? 'boss' : e.domain === 'surface' ? 'surface' : 'air';
        const destroyed = this.damagePlayer(isBoss ? 42 : 24, bodySource);
        if (!destroyed && !isBoss && e.state === 'active') {
          const absorbedByShield = shieldBefore > 0 && invulnerableBefore <= 0;
          // Schildabsorb: Gegner nimmt nur begrenzten Schaden (kein kostenloser Instant-Kill)
          this.enemies.hitEnemy(e, absorbedByShield ? 32 : 9999, e.x, e.y, e.z + 1.2, this.player.mode);
        }
        break;
      }
    }
  }

  protected handlePickupCollisions(): void {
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

  protected damagePlayer(amount: number, source: 'surface' | 'air' | 'boss' = 'boss'): boolean {
    if (this.debugGod || this.pendingGameOver > 0) return false;
    let adjusted = amount;
    if (source === 'surface' && this.player.mode === 'flight') adjusted *= 0.6;
    else if (source === 'air' && this.player.mode === 'ground') adjusted *= 0.75;
    const result = this.player.takeDamage(adjusted);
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

  protected handleBossPhase(enemy: Enemy, phase: number): void {
    this.arenaHazardTimer = 2.6;
    const required = enemy.boss?.weakDomains?.[Math.min((enemy.boss?.weakDomains.length ?? 1) - 1, phase - 1)] ?? 'any';
    const modeHint = required === 'surface' ? 'NUR BODENMODUS' : required === 'air' ? 'NUR FLUGMODUS' : 'ALLE MODI WIRKSAM';
    const variant = enemy.boss?.variant ?? 'bastion';
    const variantLabel = variant === 'raptor' ? 'RAPTOR' : variant === 'hive' ? 'HIVE' : variant === 'leviathan' ? 'LEVIATHAN' : 'BASTION';
    const title = phase === 2 ? 'ZORN ERWACHT' : 'LETZTE RESONANZ';
    const sub = `${variantLabel} · ${modeHint} · neue Angriffsmuster`;
    this.hud.announce(`PHASE ${phase === 2 ? 'II' : 'III'}`, title, sub, 'danger', 1.85);
  }

  protected handleBossDying(enemy: Enemy): void {
    const name = enemy.boss?.name ?? 'Der Boss';
    this.effects.kick(0.9);
    this.audio.explosion(2.0);
    this.beginSlowmo(0.95, 0.34);
    this.hud.announce('STRUKTURKOLLAPS', 'SELBSTZERSTÖRUNG', `${name} kollabiert`, 'danger', 2.0);
  }

  protected handleBossDefeated(enemy: Enemy): void {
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

  protected beginSlowmo(duration: number, minScale: number): void {
    this.slowmoDuration = duration;
    this.slowmoTimer = duration;
    this.slowmoMin = minScale;
  }

  protected finishGameOver(): void {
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
    this.tracers.clear();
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

  protected secondaryChipStates(): { state: 'ready' | 'charging' | 'empty'; frac: number }[] {
    const p = this.player;
    const out: { state: 'ready' | 'charging' | 'empty'; frac: number }[] = [];
    for (let i = 0; i < 3; i++) {
      const id = p.secondarySlots[i] ?? null;
      const lvl = id ? p.getSecondaryLevel(id) : 0;
      if (!id || lvl <= 0) {
        out.push({ state: 'empty', frac: 0 });
        continue;
      }
      if (id === 'shield') {
        const frac = Math.max(0, Math.min(1, p.shieldCharges / Math.max(1, lvl)));
        out.push({ state: p.shieldCharges > 0 ? 'ready' : 'charging', frac });
      } else if (id === 'emp') {
        const spec = EMP_LEVELS[Math.min(lvl, EMP_LEVELS.length) - 1];
        const frac = Math.max(0, Math.min(1, 1 - this.empTimer / spec.interval));
        out.push({ state: this.empTimer <= 0 ? 'ready' : 'charging', frac });
      } else if (id === 'flak') {
        const spec = FLAK_LEVELS[Math.min(lvl, FLAK_LEVELS.length) - 1];
        const frac = this.flakBurstActive ? 1 : Math.max(0, Math.min(1, 1 - this.flakTimer / Math.max(0.1, spec.burstCooldown)));
        out.push({ state: this.flakBurstActive || this.flakTimer <= 0 ? 'ready' : 'charging', frac });
      } else if (id === 'nano') {
        if (lvl >= 2 && p.nanoEmergencyCd > 0) {
          const total = lvl >= 5 ? 15 : 18;
          out.push({ state: 'charging', frac: Math.max(0, Math.min(1, 1 - p.nanoEmergencyCd / total)) });
        } else {
          out.push({ state: 'ready', frac: 1 });
        }
      } else {
        out.push({ state: 'ready', frac: 1 });
      }
    }
    return out;
  }

  protected syncHud(): void {
    this.hud.setScore(this.score, this.highscore);
    this.hud.setCredits(this.credits);
    this.hud.setStage(this.zone, this.waves.levelIndex);
    this.hud.setHull(this.player.hull, this.player.maxHull);
    this.hud.setShield(this.player.shieldCharges, this.player.shieldLevel);
    this.hud.setLives(this.player.lives);
    this.hud.setCombo(this.combo, this.comboMultiplier(), this.comboTimer / COMBO_WINDOW, false);
    this.hud.setSecondaryStates(this.secondaryChipStates());

    const boss = this.enemies.boss;
    let recommended: 'flight' | 'ground' | 'any' = 'any';
    if (boss && boss.boss) {
      this.audio.setBossMini(boss.boss.mini);
      recommended = this.enemies.requiredMode(boss);
      this.hud.setBoss({
        hpFrac: boss.hp / boss.maxHp,
        phase: boss.boss.phase,
        cycle: this.waves.cycle,
        name: boss.boss.name,
        requiredMode: recommended,
        mini: boss.boss.mini,
        maxPhases: boss.boss.maxPhases,
        coreExposed: boss.boss.weakFlash > 0,
        protocol: boss.boss.protocol,
        worldMod: boss.boss.worldMod,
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
}
