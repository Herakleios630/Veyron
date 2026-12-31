import type * as THREE from 'three';
import { clamp, damp, HDR, type Rgb } from '../constants';
import type { Player } from '../Player';
import type { ProjectileSystem } from '../ProjectileSystem';
import type { Effects } from '../Effects';
import type { AudioSystem } from '../AudioSystem';
import { BULLET_AMBER, BULLET_PINK, BULLET_ROSE, type Enemy } from './types';

export interface RegularBehaviorContext {
  projectiles: ProjectileSystem;
  effects: Effects;
  audio: AudioSystem;
  fieldHalfWidth: number;
  enemies: Enemy[];
}

export function updateWasp(ctx: RegularBehaviorContext, e: Enemy, dt: number, time: number, scrollDelta: number): void {
    e.z += scrollDelta + e.ownVz * dt;
    const sway = Math.sin(e.age * e.freq + e.phase);
    e.x = clamp(e.baseX + sway * e.amplitude, -ctx.fieldHalfWidth - 1.0, ctx.fieldHalfWidth + 1.0);
    e.y = e.baseY + Math.sin(e.age * 2.2 + e.phase) * 0.3;

    e.group.position.set(e.x, e.y, e.z);
    e.group.rotation.set(
      Math.sin(e.age * 2.0 + e.phase) * 0.07,
      Math.cos(e.age * e.freq + e.phase) * 0.24,
      -Math.cos(e.age * e.freq + e.phase) * Math.min(0.42, 0.12 + e.amplitude * 0.08),
    );
    // dezente Triebwerksspur
    if (Math.sin(time * 31 + e.phase * 9) > 0.82) {
      ctx.effects.engineTrail(e.x, e.y + 0.02, e.z - 1.05, HDR.magenta, 0.55, 0.22);
    }
  }

export function updateLancer(ctx: RegularBehaviorContext, e: Enemy, dt: number, time: number, scrollDelta: number, player: Player): void {
    if (e.substate === 'enter') {
      e.z += scrollDelta + e.ownVz * dt;
      e.x = damp(e.x, clamp(e.baseX + Math.sin(e.age * 1.3 + e.phase) * e.strafeAmp * 0.45, -ctx.fieldHalfWidth - 0.15, ctx.fieldHalfWidth + 0.15), 3, dt);
      e.y = e.baseY + Math.sin(e.age * 2.1 + e.phase) * 0.25;
      if (e.z >= e.hoverZ) {
        e.substate = 'hover';
        e.stateTimer = 0;
        e.fireTimer = 0.75;
      }
      e.group.rotation.set(0, Math.cos(e.age * 1.3 + e.phase) * 0.12, -Math.cos(e.age * 1.3 + e.phase) * 0.2);
    } else if (e.substate === 'hover') {
      e.stateTimer += dt;
      const strafe = Math.sin(e.stateTimer * e.strafeFreq + e.phase);
      e.x = clamp(damp(e.x, e.baseX + strafe * e.strafeAmp, 3.8, dt), -ctx.fieldHalfWidth - 0.15, ctx.fieldHalfWidth + 0.15);
      e.z = damp(e.z, e.hoverZ + Math.sin(e.age * 1.5 + e.phase) * 1.1, 4.5, dt);
      e.y = e.baseY + Math.sin(e.age * 2.4 + e.phase) * 0.3;

      e.group.rotation.set(
        Math.sin(e.age * 1.7) * 0.04,
        Math.cos(e.stateTimer * e.strafeFreq + e.phase) * 0.16,
        -Math.cos(e.stateTimer * e.strafeFreq + e.phase) * 0.24,
      );

      // Salvenfeuer
      if (e.burstLeft > 0) {
        e.burstTimer -= dt;
        let guard = 0;
        while (e.burstTimer <= 0 && e.burstLeft > 0 && guard < 3) {
          guard++;
          const side = e.burstIndex % 2 === 0 ? -1 : 1;
          e.burstIndex++;
          const ox = e.x + side * 0.94;
          const oz = e.z + 2.1;
          fireAimedFrom(ctx, ox, e.y, oz, player, 17.0 * e.bulletSpeedMul, 0.05, BULLET_ROSE, 0.32);
          e.burstLeft--;
          e.burstTimer += 0.14;
        }
        if (e.burstLeft === 0) e.fireTimer = 1.75 + Math.random() * 0.5;
      } else {
        e.fireTimer -= dt;
        if (e.fireTimer <= 0) {
          e.burstLeft = e.cycle >= 3 ? 3 : 2;
          e.burstTimer = 0;
        }
      }

      if (e.stateTimer >= e.hoverTime) {
        e.substate = 'dive';
        e.ownVz = 14.5;
      }
    } else {
      e.z += scrollDelta + e.ownVz * dt;
      e.x = clamp(e.x + Math.sin(e.age * 2.1 + e.phase) * dt * 0.7, -ctx.fieldHalfWidth - 0.3, ctx.fieldHalfWidth + 0.3);
      e.group.rotation.set(damp(e.group.rotation.x, 0.38, 5, dt), 0, damp(e.group.rotation.z, 0, 4, dt));
      if (Math.sin(time * 28 + e.phase * 7) > 0.76) {
        ctx.effects.engineTrail(e.x, e.y, e.z - 1.6, HDR.rose, 0.75, 0.28);
      }
    }

    e.group.position.set(e.x, e.y, e.z);
  }

export function updateManta(ctx: RegularBehaviorContext, e: Enemy, dt: number, time: number, scrollDelta: number, player: Player): void {
    e.z += scrollDelta + e.ownVz * dt;
    const sway = Math.sin(e.age * e.freq + e.phase);
    e.x = clamp(e.baseX + sway * e.strafeAmp, -ctx.fieldHalfWidth - 0.6, ctx.fieldHalfWidth + 0.6);
    e.y = e.baseY + Math.sin(e.age * 1.8 + e.phase) * 0.35;

    e.group.position.set(e.x, e.y, e.z);
    e.group.rotation.set(
      -Math.sin(e.age * e.freq + e.phase) * 0.06,
      Math.cos(e.age * e.freq + e.phase) * 0.12,
      Math.cos(e.age * e.freq + e.phase) * 0.36,
    );

    if (e.z < 8.0) {
      e.fireTimer -= dt;
      if (e.fireTimer <= 0) {
        e.fireTimer = 1.95 - Math.min(0.45, (e.bulletSpeedMul - 1) * 1.5);
        const ox = e.x;
        const oz = e.z + 1.8;
        const dx = player.x - ox;
        const dz = Math.max(3.5, player.z - oz);
        const base = Math.atan2(dx, dz);
        const speed = 15.8 * e.bulletSpeedMul;
        const count = 5;
        for (let i = 0; i < count; i++) {
          const angle = base + (i - (count - 1) / 2) * 0.17;
          ctx.projectiles.spawnEnemy(
            ox + Math.sin(angle) * 1.1,
            e.y - 0.35,
            oz,
            Math.sin(angle) * speed,
            0,
            Math.cos(angle) * speed,
            0.35,
            i % 2 === 0 ? BULLET_AMBER : BULLET_ROSE,
          );
        }
      }
    }

    if (Math.sin(time * 26 + e.phase * 5) > 0.86) {
      ctx.effects.engineTrail(e.x, e.y, e.z - 1.6, HDR.amber, 0.55, 0.3);
    }
  }

export function updateSaucer(ctx: RegularBehaviorContext, e: Enemy, dt: number, time: number, scrollDelta: number, player: Player): void {
    const bound = ctx.fieldHalfWidth + 0.2;
    if (e.substate === 'enter') {
      e.z += scrollDelta + e.ownVz * dt;
      e.x = damp(e.x, clamp(e.baseX, -bound, bound), 3, dt);
      e.y = e.baseY + Math.sin(e.age * 2.0 + e.phase) * 0.25;
      e.group.rotation.set(0, e.age * 1.4 + e.phase, Math.sin(e.age * 2.2 + e.phase) * 0.12);
      if (e.z >= e.hoverZ) {
        e.substate = 'hover';
        e.stateTimer = 0;
        e.fireTimer = 0.55;
      }
    } else if (e.substate === 'hover') {
      e.stateTimer += dt;
      const strafe = Math.sin(e.stateTimer * e.strafeFreq + e.phase);
      e.x = clamp(damp(e.x, e.baseX + strafe * e.strafeAmp, 3.4, dt), -bound, bound);
      e.z = damp(e.z, e.hoverZ + Math.sin(e.age * 1.4 + e.phase) * 0.8, 4.2, dt);
      e.y = e.baseY + Math.sin(e.age * 2.3 + e.phase) * 0.32;
      e.group.rotation.set(
        Math.sin(e.age * 1.6) * 0.06,
        e.age * 1.8 + e.phase,
        Math.cos(e.stateTimer * e.strafeFreq + e.phase) * 0.14,
      );

      e.fireTimer -= dt;
      if (e.fireTimer <= 0) {
        e.fireTimer = Math.max(1.5, 2.1 - Math.min(0.45, (e.bulletSpeedMul - 1) * 1.4));
        const ox = e.x;
        const oy = e.y - 0.15;
        const oz = e.z + 1.0;
        const base = Math.atan2(player.x - ox, Math.max(3.5, player.z - oz));
        const speed = 14.8 * e.bulletSpeedMul;
        const count = 5;
        for (let i = 0; i < count; i++) {
          const angle = base + (i - (count - 1) / 2) * 0.21;
          ctx.projectiles.spawnEnemy(
            ox + Math.sin(angle) * 0.5,
            oy,
            oz,
            Math.sin(angle) * speed,
            0,
            Math.cos(angle) * speed,
            0.33,
            i % 2 === 0 ? BULLET_ROSE : BULLET_AMBER,
          );
        }
        for (let i = 0; i < 2; i++) {
          const angle = base + 0.1 + (i - 0.5) * 0.42;
          ctx.projectiles.spawnEnemy(
            ox + Math.sin(angle) * 0.4,
            oy + 0.1,
            oz,
            Math.sin(angle) * speed * 0.84,
            0,
            Math.cos(angle) * speed * 0.84,
            0.3,
            BULLET_PINK,
          );
        }
        ctx.audio.enemyShoot(e.x / 14);
      }

      if (e.stateTimer >= e.hoverTime) {
        e.substate = 'dive';
        e.ownVz = 15.5;
      }
    } else {
      e.z += scrollDelta + e.ownVz * dt;
      e.x = clamp(e.x + Math.sin(e.age * 1.8 + e.phase) * dt * 0.6, -ctx.fieldHalfWidth - 0.3, ctx.fieldHalfWidth + 0.3);
      e.group.rotation.set(damp(e.group.rotation.x, 0.3, 5, dt), e.age * 2.2, damp(e.group.rotation.z, 0, 4, dt));
      if (Math.sin(time * 27 + e.phase * 7) > 0.8) {
        ctx.effects.engineTrail(e.x, e.y - 0.1, e.z - 1.2, HDR.amber, 0.65, 0.26);
      }
    }
    e.group.position.set(e.x, e.y, e.z);
  }

export function updateTurret(ctx: RegularBehaviorContext, e: Enemy, dt: number, time: number, scrollDelta: number, player: Player): void {
    const head = (e.group.userData.refs as { head?: THREE.Group } | undefined)?.head;
    e.y = e.baseY + Math.sin(time * 1.4 + e.phase) * 0.05;
    if (e.substate === 'enter') {
      e.z += scrollDelta + e.ownVz * dt;
      if (e.z >= e.hoverZ) {
        e.substate = 'hover';
        e.stateTimer = 0;
        e.fireTimer = 0.8;
      }
      e.group.rotation.set(0, 0, 0);
    } else if (e.substate === 'hover') {
      e.stateTimer += dt;
      e.z = damp(e.z, e.hoverZ, 3.2, dt);
      const angle = Math.atan2(player.x - e.x, player.z - e.z);
      if (head) head.rotation.y = damp(head.rotation.y, angle, 5, dt);
      e.fireTimer -= dt;
      if (!e.aimTelegraph && e.fireTimer <= 0.38) {
        e.aimTelegraph = true;
        ctx.effects.hitSpark(e.x, e.y + 0.9, e.z + 0.65, HDR.amber, 1.15);
      }
      if (e.fireTimer <= 0) {
        e.fireTimer = 1.9 + Math.random() * 0.45;
        e.aimTelegraph = false;
        const ox = e.x;
        const oz = e.z + 0.8;
        const speed = 11.5 * e.bulletSpeedMul;
        fireAimedFrom(ctx, ox, e.y + 0.3, oz, player, speed, 0.03, BULLET_AMBER, 0.34, true);
        ctx.audio.enemyShoot(clamp(e.x / 12, -1, 1));
      }
      if (e.stateTimer >= e.hoverTime) {
        e.substate = 'dive';
        e.ownVz = 7.0;
      }
    } else {
      e.z += scrollDelta + e.ownVz * dt;
    }
    e.group.position.set(e.x, e.y, e.z);
  }

export function updateTank(ctx: RegularBehaviorContext, e: Enemy, dt: number, time: number, scrollDelta: number, player: Player): void {
    e.z += scrollDelta + e.ownVz * dt;
    const bound = ctx.fieldHalfWidth + 0.8;
    e.x = clamp(e.baseX + Math.sin(e.age * e.strafeFreq * 0.55 + e.phase) * e.strafeAmp, -bound, bound);
    e.y = e.baseY + Math.sin(e.age * 2.1 + e.phase) * 0.04;
    // Panzerwanne schwenkt leicht in Fahrtrichtung, Turm zielt auf den Spieler
    e.group.rotation.set(0, 0, Math.cos(e.age * e.strafeFreq * 0.55 + e.phase) * 0.08);
    e.fireTimer -= dt;
    if (e.z > -13 && e.z < 2.5 && !e.aimTelegraph && e.fireTimer <= 0.42) {
      e.aimTelegraph = true;
      ctx.effects.hitSpark(e.x, e.y + 0.9, e.z + 0.7, HDR.amber, 1.2);
    }
    if (e.z > -13 && e.z < 2.5 && e.fireTimer <= 0) {
      e.fireTimer = 2.5 + Math.random() * 0.45;
      e.aimTelegraph = false;
      const ox = e.x;
      const oz = e.z + 0.9;
      const dx = player.x - ox;
      const dz = Math.max(3.0, player.z - oz);
      const base = Math.atan2(dx, dz);
      const speed = 11.0 * e.bulletSpeedMul;
      const shells = e.cycle >= 6 ? 5 : 3;
      for (let i = 0; i < shells; i++) {
        const angle = base + (i - (shells - 1) / 2) * 0.22;
        ctx.projectiles.spawnEnemy(
          ox + Math.sin(angle) * 0.8,
          e.y + 0.3,
          oz,
          Math.sin(angle) * speed,
          0,
          Math.cos(angle) * speed,
          0.34,
          i === Math.floor(shells / 2) ? BULLET_ROSE : BULLET_AMBER,
          1,
          true,
        );
      }
      ctx.audio.enemyShoot(clamp(e.x / 12, -1, 1));
    }
    if (Math.sin(time * 22 + e.phase * 5) > 0.96) {
      ctx.effects.engineTrail(e.x + Math.sin(time * 3 + e.phase) * 0.9, 3.6, e.z + 1.4, HDR.amber, 0.55, 0.22);
    }
    e.group.position.set(e.x, e.y, e.z);
  }

export function updateMortar(ctx: RegularBehaviorContext, e: Enemy, dt: number, time: number, scrollDelta: number, player: Player): void {
  e.y = e.baseY + Math.sin(time * 1.3 + e.phase) * 0.05;
  if (e.substate === 'enter') {
    e.z += scrollDelta + e.ownVz * dt;
    if (e.z >= e.hoverZ) {
      e.substate = 'hover';
      e.stateTimer = 0;
      e.fireTimer = 1.1;
    }
    e.group.rotation.set(0, 0, 0);
  } else if (e.substate === 'hover') {
    e.stateTimer += dt;
    e.z = damp(e.z, e.hoverZ, 2.8, dt);
    e.group.rotation.set(0, Math.atan2(player.x - e.x, player.z - e.z) * 0.25, 0);
    e.fireTimer -= dt;
    if (!e.aimTelegraph && e.fireTimer <= 0.55) {
      e.aimTelegraph = true;
      // Markierte Flaeche, auf die der Moerser feuert (klar telegraphiert).
      ctx.effects.shockwaves.spawn(player.x, 0.28, player.z, 0.3, 2.1, 0.62, HDR.amber, 1.15);
      ctx.effects.hitSpark(e.x, e.y + 1.2, e.z + 0.8, HDR.amber, 1.2);
    }
    if (e.fireTimer <= 0) {
      e.fireTimer = 2.7 + Math.random() * 0.5;
      e.aimTelegraph = false;
      const speed = 9.5 * e.bulletSpeedMul;
      const shells = e.cycle >= 5 ? 2 : 1;
      for (let i = 0; i < shells; i++) {
        const side = shells === 1 ? 0 : i === 0 ? -1 : 1;
        const tx = clamp(player.x + side * 1.7, -ctx.fieldHalfWidth + 0.6, ctx.fieldHalfWidth - 0.6);
        const tz = player.z;
        const dx = tx - e.x;
        const dz = Math.max(2.5, tz - e.z);
        const angle = Math.atan2(dx, dz);
        ctx.projectiles.spawnEnemy(
          e.x + Math.sin(angle) * 0.7,
          e.y + 0.3,
          e.z + 0.9,
          Math.sin(angle) * speed,
          0,
          Math.cos(angle) * speed,
          0.42,
          BULLET_ROSE,
          1,
          true,
        );
      }
      ctx.audio.enemyShoot(clamp(e.x / 12, -1, 1));
    }
    if (e.stateTimer >= e.hoverTime) {
      e.substate = 'dive';
      e.ownVz = 6.5;
    }
  } else {
    e.z += scrollDelta + e.ownVz * dt;
  }
  e.group.position.set(e.x, e.y, e.z);
}

export function updateStrafer(ctx: RegularBehaviorContext, e: Enemy, dt: number, time: number, scrollDelta: number, player: Player): void {
  e.z += scrollDelta + e.ownVz * dt;
  const bound = ctx.fieldHalfWidth + 0.8;
  const strafe = Math.sin(e.age * e.strafeFreq * 1.25 + e.phase);
  e.x = clamp(e.baseX + strafe * e.strafeAmp, -bound, bound);
  e.y = e.baseY + Math.sin(e.age * 2.6 + e.phase) * 0.06;
  e.group.rotation.set(0, 0, -Math.cos(e.age * e.strafeFreq * 1.25 + e.phase) * 0.16);
  e.fireTimer -= dt;
  if (e.z > -13 && e.z < 3.0 && !e.aimTelegraph && e.fireTimer <= 0.36) {
    e.aimTelegraph = true;
    ctx.effects.hitSpark(e.x, e.y + 0.9, e.z + 0.6, HDR.amber, 1.1);
  }
  if (e.z > -13 && e.z < 3.0 && e.fireTimer <= 0) {
    e.fireTimer = 2.0 + Math.random() * 0.4;
    e.aimTelegraph = false;
    const base = Math.atan2(player.x - e.x, Math.max(3.0, player.z - e.z));
    const speed = 13.2 * e.bulletSpeedMul;
    for (let i = 0; i < 3; i++) {
      const angle = base + (i - 1) * 0.12;
      ctx.projectiles.spawnEnemy(
        e.x + Math.sin(angle) * 0.6 + (i - 1) * 0.45,
        e.y + 0.3,
        e.z + 0.8,
        Math.sin(angle) * speed,
        0,
        Math.cos(angle) * speed,
        0.3,
        i === 1 ? BULLET_ROSE : BULLET_AMBER,
        1,
        true,
      );
    }
    ctx.audio.enemyShoot(clamp(e.x / 12, -1, 1));
  }
  if (Math.sin(time * 24 + e.phase * 5) > 0.95) {
    ctx.effects.engineTrail(e.x, 3.55, e.z + 1.1, HDR.amber, 0.5, 0.2);
  }
  e.group.position.set(e.x, e.y, e.z);
}

export function updateSupport(ctx: RegularBehaviorContext, e: Enemy, dt: number, time: number, scrollDelta: number): void {
  e.z += scrollDelta + e.ownVz * dt;
  e.x = clamp(e.baseX + Math.sin(e.age * 0.9 + e.phase) * 1.4, -ctx.fieldHalfWidth - 0.4, ctx.fieldHalfWidth + 0.4);
  e.z = damp(e.z, e.hoverZ + Math.sin(e.age * 0.7 + e.phase) * 1.2, 2.2, dt);
  e.y = e.baseY + Math.sin(e.age * 2.4 + e.phase) * 0.24;
  e.group.rotation.set(Math.sin(e.age * 1.3) * 0.08, e.age * 0.8 + e.phase, Math.cos(e.age * 1.1) * 0.1);

  // Schild-/Reparaturlink auf bis zu 2 verbuendete Ziele (max. 8.5 Einheiten).
  e.supportTimer -= dt;
  let linked = 0;
  let bestA: Enemy | null = null;
  let bestB: Enemy | null = null;
  let bestDa = Infinity;
  let bestDb = Infinity;
  for (let i = 0; i < ctx.enemies.length; i++) {
    const o = ctx.enemies[i];
    if (o.uid === e.uid || o.state !== 'active' || o.kind === 'boss' || o.kind === 'support') continue;
    const dx = o.x - e.x;
    const dz = o.z - e.z;
    const d2 = dx * dx + dz * dz;
    if (d2 > 8.5 * 8.5) continue;
    if (d2 < bestDa) {
      bestB = bestA;
      bestDb = bestDa;
      bestA = o;
      bestDa = d2;
    } else if (d2 < bestDb) {
      bestB = o;
      bestDb = d2;
    }
  }
  for (const target of [bestA, bestB]) {
    if (!target) continue;
    target.linked = true;
    target.hp = Math.min(target.maxHp, target.hp + target.maxHp * 0.012 * dt);
    linked++;
  }
  if (linked > 0 && e.supportTimer <= 0) {
    e.supportTimer = 0.42;
    for (const target of [bestA, bestB]) {
      if (!target) continue;
      ctx.effects.hitSpark((e.x + target.x) * 0.5, (e.y + target.y) * 0.5, (e.z + target.z) * 0.5, HDR.cyan, 0.45);
    }
  }
  if (linked === 0 && Math.sin(time * 22 + e.phase * 4) > 0.9) {
    ctx.effects.engineTrail(e.x, e.y, e.z - 0.8, HDR.cyan, 0.5, 0.22);
  }
  e.group.position.set(e.x, e.y, e.z);
}

export function updateAsteroid(ctx: RegularBehaviorContext, e: Enemy, dt: number, time: number, scrollDelta: number): void {
    e.z += scrollDelta + e.ownVz * dt;
    const bound = ctx.fieldHalfWidth + 1.2;
    e.x = clamp(e.baseX + Math.sin(e.age * e.freq + e.phase) * e.amplitude, -bound, bound);
    e.y = e.baseY + Math.sin(e.age * 1.15 + e.phase) * 0.25;
    e.group.position.set(e.x, e.y, e.z);
    e.group.rotation.set(e.age * 0.65 + e.phase, e.age * 0.42 + e.phase * 1.7, e.age * 0.5 + e.phase * 0.6);
    if (Math.sin(time * 19 + e.phase * 5) > 0.985) {
      ctx.effects.hitSpark(e.x + Math.sin(e.phase) * 0.4, e.y + 0.2, e.z + 0.3, HDR.amber, 0.35);
    }
  }

export function fireAimedFrom(ctx: RegularBehaviorContext, 
    ox: number,
    oy: number,
    oz: number,
    player: Player,
    speed: number,
    spread: number,
    color: Rgb,
    radius: number,
    surface = false,
  ): void {
    const dx = player.x - ox;
    const dz = Math.max(2.5, player.z - oz);
    const angle = Math.atan2(dx, dz) + (Math.random() - 0.5) * spread * 2;
    ctx.projectiles.spawnEnemy(
      ox,
      oy,
      oz,
      Math.sin(angle) * speed,
      0,
      Math.cos(angle) * speed,
      radius,
      color,
      1,
      surface,
    );
  }

  // -------------------------------------------------------------------------
  // Boss
  // -------------------------------------------------------------------------

