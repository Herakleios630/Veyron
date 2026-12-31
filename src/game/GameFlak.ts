import { clamp, HDR, type PlayerMode } from './constants';
import { type Enemy } from './EnemySystem';
import { EMP_LEVELS, FLAK_LEVELS, OVERDRIVE_DAMAGE_STEP, OVERDRIVE_RATE_FACTOR } from './weapons';
import { GameFlow } from './GameFlow';
import { type FlakThreat } from './flakTypes';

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

    // --- Flak: Phalanx-CIWS-Dauerfeuer in 2-5-Sekunden-Bursts -----------------
    const flakLevel = player.flakLevel;
    if (flakLevel > 0) {
      const spec = FLAK_LEVELS[Math.min(flakLevel, FLAK_LEVELS.length) - 1];
      const damageScale = 1 + player.overdriveLevel * OVERDRIVE_DAMAGE_STEP;
      const rateScale = Math.pow(OVERDRIVE_RATE_FACTOR, player.overdriveLevel * 0.5);
      const threats = this.collectFlakThreats(spec.envelope, spec.threatTime);

      let aimX = 0;
      let aimZ = 0;
      let hasTarget = false;
      if (threats.length > 0) {
        // Phalanx-Prioritaet: Projektile auf Kollisionskurs zuerst abfangen.
        const threat = threats[0];
        const lead = Math.min(0.45, threat.dist / 170);
        aimX = clamp(threat.x + threat.vx * lead, -this.fieldHalfWidth - 1, this.fieldHalfWidth + 1);
        aimZ = threat.z + threat.vz * lead;
        hasTarget = true;
      } else {
        let target: Enemy | null = null;
        let best = Infinity;
        const list = this.enemies.enemies;
        for (let i = 0; i < list.length; i++) {
          const e = list[i];
          if (e.state !== 'active' || !e.hittable || !this.enemies.canDamage(e, player.mode)) continue;
          const dx = e.x - player.x;
          const dz = e.z - player.z;
          const d = dx * dx + dz * dz;
          if (d < best) {
            best = d;
            target = e;
          }
        }
        if (target) {
          aimX = target.x;
          aimZ = target.z;
          hasTarget = true;
        }
      }

      if (!this.flakBurstActive) {
        this.flakTimer = Math.max(0, this.flakTimer - dt * rateScale);
        if (this.flakTimer <= 0 && hasTarget) {
          this.flakBurstActive = true;
          this.flakBurstRemaining = spec.burstDuration;
          this.flakTickAcc = 0;
          this.flakStreamAcc = 0;
          this.flakAudioAcc = 0;
          this.flakBurstIndex = 0;
          this.flakAimX = aimX;
          this.flakAimZ = aimZ;
          this.flakAimValid = true;
          this.audio.flak();
        }
      } else {
        this.flakBurstRemaining -= dt * (hasTarget ? 1 : 4);
        if (hasTarget) {
          if (!this.flakAimValid) {
            this.flakAimX = aimX;
            this.flakAimZ = aimZ;
            this.flakAimValid = true;
          } else {
            const k = 1 - Math.exp(-14 * dt);
            this.flakAimX += (aimX - this.flakAimX) * k;
            this.flakAimZ += (aimZ - this.flakAimZ) * k;
          }
          this.flakAudioAcc += dt;
          if (this.flakAudioAcc >= 0.27) {
            this.flakAudioAcc -= 0.27;
            this.audio.flak();
          }

          // Dichter Leuchtspur-Strom (rein visuell, drehzahlabhaengig ~50-90 Schuss/s)
          const density = this.effects.density >= 0.99 ? 1 : this.effects.density >= 0.6 ? 0.55 : 0.32;
          const emitInterval = (density >= 1 ? 0.011 : density >= 0.55 ? 0.018 : 0.03);
          this.flakStreamAcc += dt;
          while (this.flakStreamAcc >= emitInterval) {
            this.flakStreamAcc -= emitInterval;
            const side = this.flakBurstIndex % 2 === 0 ? -1 : 1;
            const ground = player.mode === 'ground';
            const ox = player.x + side * 0.52;
            const oy = ground ? player.y - 0.86 : player.y + 0.12;
            const oz = player.z - (ground ? 2.0 : 1.2);
            const sweep = Math.sin(this.visualTime * 41 + this.flakBurstIndex * 0.6) * 0.34 + (Math.random() - 0.5) * 0.42;
            const tx = this.flakAimX + sweep;
            const tz = this.flakAimZ + (Math.random() - 0.5) * 0.34;
            const dist = Math.hypot(tx - ox, tz - oz);
            const travel = Math.max(0.03, dist / 150);
            const palette: [number, number, number][] = [
              [2.25, 0.65, 0.2],
              [2.15, 1.5, 0.98],
              [2.25, 0.98, 0.3],
              [1.95, 0.52, 0.18],
            ];
            const color = palette[this.flakBurstIndex % palette.length];
            this.tracers.fireBurst(ox, oy, oz, tx, 5.3, tz, travel, 1, color, 0.16, 0);
            if (this.flakBurstIndex % 3 === 0) {
              this.effects.hitSpark(ox, oy, oz, [3.3, 1.4, 0.45], 0.5);
            }
            this.flakBurstIndex++;
          }

          // Spiel-Ticks (10 Hz, mit Overdrive schneller): Schaden + Abfangen entlang der Linie
          const tickInterval = 0.1 * rateScale;
          this.flakTickAcc += dt;
          let ticks = 0;
          while (this.flakTickAcc >= tickInterval && ticks < 3) {
            ticks++;
            this.flakTickAcc -= tickInterval;
            const ox = player.x;
            const oz = player.z;
            let cleared = this.projectiles.clearEnemyBulletsAlongLine(
              ox,
              oz,
              this.flakAimX,
              this.flakAimZ,
              spec.streamRadius,
            );
            cleared += this.projectiles.clearEnemyBulletsInRadius(
              this.flakAimX,
              this.flakAimZ,
              spec.clearRadius * 0.55,
            );
            this.flakIntercepted += cleared;

            const list = this.enemies.enemies;
            let nearest: Enemy | null = null;
            let nearestDist = Infinity;
            for (let k = list.length - 1; k >= 0; k--) {
              const e = list[k];
              if (e.state !== 'active' || !e.hittable) continue;
              const dx = e.x - this.flakAimX;
              const dz = e.z - this.flakAimZ;
              const rr = spec.radius + e.radius;
              const d2 = dx * dx + dz * dz;
              if (d2 <= rr * rr && d2 < nearestDist) {
                nearestDist = d2;
                nearest = e;
              }
            }
            if (nearest) {
              for (let k = list.length - 1; k >= 0; k--) {
                const e = list[k];
                if (e.state !== 'active' || !e.hittable) continue;
                const dx = e.x - this.flakAimX;
                const dz = e.z - this.flakAimZ;
                const rr = spec.radius + e.radius;
                if (dx * dx + dz * dz <= rr * rr) {
                  const result = this.enemies.hitEnemy(
                    e,
                    spec.tickDamage * damageScale * (e === nearest ? 1 : 0.5),
                    this.flakAimX,
                    6.2,
                    this.flakAimZ,
                    player.mode,
                  );
                  if (spec.mark > 0 && e.state === 'active' && result !== 'immune' && result !== 'ignored') {
                    this.applyStatus(e, spec.mark, 0);
                  }
                }
              }
            }
          }
        } else {
          this.flakAimValid = false;
        }
        if (this.flakBurstRemaining <= 0) {
          this.flakBurstActive = false;
          this.flakBurstRemaining = 0;
          this.flakAimValid = false;
          this.flakTimer = spec.burstCooldown;
        }
      }
    } else if (this.flakBurstActive) {
      this.flakBurstActive = false;
      this.flakBurstRemaining = 0;
      this.flakAimValid = false;
    }

    // --- EMP: Impulswelle löscht Projektile, schädigt & markiert Gegner -------
    const empLevel = player.empLevel;
    if (empLevel > 0) {
      this.empTimer = Math.max(0, this.empTimer - dt);
      const spec = EMP_LEVELS[Math.min(empLevel, EMP_LEVELS.length) - 1];
      // Bedarfsgesteuert: Ladung halten, bis min. 1 Gegner oder 2 Projektile im Radius sind (oder ein Boss aktiv ist).
      let empNeeded = Boolean(this.enemies.boss);
      if (!empNeeded) {
        const list = this.enemies.enemies;
        for (let i = 0; i < list.length; i++) {
          const e = list[i];
          if (e.state !== 'active' || !e.hittable || !this.enemies.canDamage(e, player.mode)) continue;
          const dx = e.x - player.x;
          const dz = e.z - player.z;
          const rr = spec.radius + e.radius;
          if (dx * dx + dz * dz <= rr * rr) {
            empNeeded = true;
            break;
          }
        }
      }
      if (!empNeeded) {
        let nearBullets = 0;
        const bullets = this.projectiles.enemyBullets;
        for (let i = 0; i < bullets.length; i++) {
          const b = bullets[i];
          if (b.life <= 0) continue;
          const dx = b.x - player.x;
          const dz = b.z - player.z;
          if (dx * dx + dz * dz <= spec.radius * spec.radius) {
            nearBullets++;
            if (nearBullets >= 2) {
              empNeeded = true;
              break;
            }
          }
        }
      }
      if (empNeeded) {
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
