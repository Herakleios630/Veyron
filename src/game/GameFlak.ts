import { HDR, WORLD, clamp, type PlayerMode } from './constants';
import { type Enemy } from './EnemySystem';
import { EMP_LEVELS, FLAK_LEVELS, OVERDRIVE_DAMAGE_STEP, OVERDRIVE_RATE_FACTOR } from './weapons';
import { GameFlow } from './GameFlow';
import { type FlakThreat } from './flakTypes';

const FLAK_PALETTE = [HDR.gold, HDR.amber, [3.2, 1.85, 0.55], HDR.ice] as [number, number, number][];

export abstract class GameFlak extends GameFlow {
  /** FLAK-Geschütz und EMP-Impuls (automatische Sekundärwaffen). */
  protected collectFlakThreats(envelope: number, threatTime: number): FlakThreat[] {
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

  protected fireFlakShell(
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
      trailAcc: 0,
    });
    // Sichtbare Vulcan-/CIWS-Leuchtspursalve (rein visuell, Logik unveraendert).
    const density = this.effects.density >= 0.99 ? 1 : this.effects.density >= 0.6 ? 0.55 : 0.32;
    const flakLevel = Math.max(1, player.flakLevel);
    const burstCount = Math.max(2, Math.round((kind === 'ciws' ? 8 + flakLevel * 2 : 5 + flakLevel) * density));
    const tracerColor: [number, number, number] = kind === 'ciws' ? [1.5, 2.8, 3.6] : [3.4, 1.8, 0.45];
    this.tracers.fireBurst(
      sx,
      player.y + (kind === 'ciws' ? 0.5 : 0.1),
      sz,
      targetX,
      5.2,
      targetZ,
      travel,
      burstCount,
      tracerColor,
      kind === 'ciws' ? 0.3 : 0.55,
      kind === 'ciws' ? 0.16 : 0.2,
    );
    this.effects.hitSpark(sx, player.y + (kind === 'ciws' ? 0.5 : 0.1), sz, tracerColor, kind === 'ciws' ? 0.8 : 1.0);
  }

  protected applyEmpPulse(cx: number, cz: number, radius: number, damage: number, mark: number, slow: number, slowFrac: number, sourceMode: PlayerMode): void {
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

  protected updateSecondaries(dt: number): void {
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
      shell.trailAcc += dt;
      const trailStep = shell.kind === 'ciws' ? 0.018 : 0.024;
      while (shell.trailAcc >= trailStep) {
        shell.trailAcc -= trailStep;
        const trailColor: [number, number, number] = shell.kind === 'ciws' ? [1.5, 2.5, 3.0] : [3.0, 1.8, 0.5];
        this.effects.engineTrail(shell.x, 5.35, shell.z, trailColor, shell.kind === 'ciws' ? 0.62 : 0.82, shell.kind === 'ciws' ? 0.17 : 0.22);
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
          scale: shell.kind === 'ciws' ? 0.34 : 0.52,
          palette: FLAK_PALETTE,
          ringColor: shell.kind === 'ciws' ? HDR.ice : HDR.amber,
          flashIntensity: shell.kind === 'ciws' ? 14 : 22,
          kick: 0.03,
        });
        this.effects.shockwaves.spawn(
          shell.x,
          4.4,
          shell.z,
          shell.kind === 'ciws' ? 0.14 : 0.2,
          shell.kind === 'ciws' ? 2.7 : 3.8,
          0.22,
          shell.kind === 'ciws' ? HDR.ice : HDR.amber,
          1.3,
        );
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

  protected applyStatus(enemy: Enemy, markSeconds: number, slowSeconds: number, slowFrac = 0.45): void {
    if (enemy.state !== 'active') return;
    if (markSeconds > 0) enemy.markTimer = Math.max(enemy.markTimer, markSeconds);
    if (slowSeconds > 0 && enemy.kind !== 'boss') {
      enemy.slowTimer = Math.max(enemy.slowTimer, slowSeconds);
      enemy.slowFactor = Math.min(enemy.slowFactor, clamp(slowFrac, 0.15, 1));
    }
  }

  protected popupWorld(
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
}
