import { clamp, damp, easeOutCubic, HDR, type Rgb } from '../constants';
import { getWorld } from '../campaign';
import type { MaterialLibrary } from '../../graphics/materials';
import type { ProjectileSystem } from '../ProjectileSystem';
import type { Effects } from '../Effects';
import type { AudioSystem } from '../AudioSystem';
import type { Player } from '../Player';
import {
  BOSS_WORLD_MODS,
  BULLET_AMBER,
  BULLET_CRIMSON,
  BULLET_PINK,
  WORLD_BOSS_CADENCE,
  WORLD_BOSS_FAN_BONUS,
  WORLD_BOSS_SPORE_FACTOR,
  WORLD_BOSS_WALL_FACTOR,
  type BossRuntime,
  type Enemy,
  type EnemyEvents,
  type SpawnOptions,
} from './types';

export interface BossContext {
  projectiles: ProjectileSystem;
  effects: Effects;
  audio: AudioSystem;
  lib: MaterialLibrary;
  events: EnemyEvents;
  enemies: Enemy[];
  fieldHalfWidth: number;
  spawn(options: SpawnOptions): Enemy | null;
  release(e: Enemy): void;
}

export function updateBoss(ctx: BossContext, e: Enemy, dt: number, time: number, player: Player): void {
    const boss = e.boss;
    if (!boss) return;
    const refs = boss.refs;

    if (boss.dying) {
      updateBossDying(ctx, e, boss, dt);
      return;
    }

    if (boss.entering) {
      const t = clamp(e.age / 2.35, 0, 1);
      const eased = easeOutCubic(t);
      e.x = 0;
      e.z = -46 + (boss.targetZ - -46) * eased;
      e.y = e.baseY + Math.sin(e.age * 3.2) * 0.12 * (1 - eased);
      e.group.position.set(e.x, e.y, e.z);
      refs.ringA.rotation.y += dt * 1.3;
      refs.ringB.rotation.y += dt * 1.9;
      if (t >= 1) {
        boss.entering = false;
        boss.time = 0;
        e.hittable = true;
        e.z = boss.targetZ;
        ctx.audio.alarm();
      }
      return;
    }

    boss.time += dt;
    const t = boss.time;
    const variant = boss.variant;
    const bossSway = Math.max(2.8, Math.min(6.3, ctx.fieldHalfWidth - 3.0));
    const swayFreq = variant === 'raptor' ? 0.92 : variant === 'hive' ? 0.44 : variant === 'leviathan' ? 0.48 : 0.52;
    const swayAmp = variant === 'hive' ? bossSway * 0.74 : variant === 'leviathan' ? bossSway * 1.04 : bossSway;
    const zAmp = variant === 'raptor' ? 1.7 : variant === 'hive' ? 1.0 : 1.25;
    e.x = Math.sin(t * swayFreq) * swayAmp;
    e.z = boss.targetZ + Math.sin(t * 0.8) * zAmp;
    e.y = e.baseY + Math.sin(t * 1.15) * (variant === 'leviathan' ? 0.2 : 0.35);
    // RAPTOR-Dash: kurzer Vorstoss in Richtung Spieler.
    if (boss.dashTimer > 0) {
      boss.dashTimer = Math.max(0, boss.dashTimer - dt);
      e.z = damp(e.z, boss.targetZ + 4.2, 9, dt);
      e.y += 0.28 * Math.sin((boss.dashTimer / 0.55) * Math.PI);
    }
    // Protokoll "Kern rotiert": Schwachpunkt wandert sichtbar ueber die Front.
    boss.weakOffsetX = boss.protocol === 'rotating' ? Math.sin(t * 1.5) * 1.5 : 0;

    const jitter = e.hitFlash > 0 ? 0.04 : 0;
    e.group.position.set(e.x + Math.sin(time * 61) * jitter, e.y, e.z);
    e.group.rotation.set(
      Math.sin(t * 0.9) * 0.025,
      variant === 'raptor' ? Math.sin(t * 0.9) * 0.12 : Math.sin(t * 0.5) * 0.05,
      variant === 'raptor' ? Math.sin(t * 1.1) * 0.2 : Math.sin(t * 0.7) * 0.035,
    );

    refs.ringA.rotation.y += dt * (variant === 'raptor' ? 2.1 : 0.62 + boss.phase * 0.24);
    refs.ringA.rotation.x = Math.sin(t * 0.8) * 0.1;
    refs.ringA.rotation.z = Math.sin(t * 0.65 + 1.0) * 0.09;
    refs.ringB.rotation.y += dt * (variant === 'raptor' ? -2.4 : 1.15 + boss.phase * 0.34);
    refs.ringB.rotation.z = 0.34 + Math.sin(t * 0.7) * 0.22;

    const pulse = 1 + 0.045 * Math.sin(t * 5.5) + boss.phase * 0.012;
    refs.eye.scale.set(pulse, 0.68 * pulse, 0.56 * pulse);
    refs.light.intensity = 44 + 14 * Math.sin(t * 5.0) + boss.phase * 12;
    refs.light.position.set(e.x, e.y + 0.9, e.z + 2.6);
    if (variant === 'bastion') ctx.lib.bossCore.emissiveIntensity = 1.9 + 0.6 * Math.sin(t * 4.2) + boss.phase * 0.18;

    if (boss.weakFlash > 0) boss.weakFlash = Math.max(0, boss.weakFlash - dt);
    if (refs.weakPoint) {
      const wpPulse = 0.92 + 0.12 * Math.sin(t * 5.2) + boss.weakFlash * 1.8 + (boss.phase - 1) * 0.06;
      refs.weakPoint.scale.setScalar(wpPulse);
      refs.weakPoint.rotation.z = t * 1.15;
      refs.weakPoint.position.y = (variant === 'raptor' ? 0.86 : variant === 'leviathan' ? 0.9 : variant === 'hive' ? 0.85 : 1.0) + Math.sin(t * 2.6) * 0.08;
      refs.weakPoint.position.x = boss.weakOffsetX;
    }
    if (refs.pods) {
      const shrink = 1 - (boss.phase - 1) * 0.11;
      for (let i = 0; i < refs.pods.length; i++) {
        const pod = refs.pods[i];
        const base = (pod.userData.baseScale as number | undefined) ?? 1;
        pod.scale.setScalar(base * shrink * (1 + 0.08 * Math.sin(t * 3.4 + i * 1.2)));
      }
    }
    if (refs.tail) {
      for (let i = 0; i < refs.tail.length; i++) {
        const seg = refs.tail[i];
        const baseX = (seg.userData.baseX as number | undefined) ?? 0;
        const idx = (seg.userData.index as number | undefined) ?? i;
        const wave = Math.sin(t * 2.3 - idx * 0.55 + boss.phase * 0.7) * (0.5 + idx * 0.34);
        seg.position.x = baseX + wave;
        seg.position.y = 0.55 + Math.sin(t * 1.9 - idx * 0.5) * 0.12;
      }
    }

    if (boss.phaseGrace > 0) {
      boss.phaseGrace = Math.max(0, boss.phaseGrace - dt);
      return;
    }

    updateBossAttacks(ctx, e, boss, dt, player);
  }

export function spawnBossFan(ctx: BossContext, e: Enemy, centerAngle: number, count: number, step: number, speed: number, radius: number, color: Rgb, y = 6.45): void {
    for (let i = 0; i < count; i++) {
      const angle = centerAngle + (i - (count - 1) / 2) * step;
      ctx.projectiles.spawnEnemy(
        e.x + Math.sin(angle) * 2.1,
        y,
        e.z + 1.6 + Math.cos(angle) * 1.1,
        Math.sin(angle) * speed,
        0,
        Math.cos(angle) * speed,
        radius,
        color,
      );
    }
  }

export function spawnBossAimed(ctx: BossContext, e: Enemy, centerAngle: number, count: number, step: number, speed: number, radius: number, color: Rgb, y = 6.2): void {
    for (let i = 0; i < count; i++) {
      const angle = centerAngle + (i - (count - 1) / 2) * step;
      ctx.projectiles.spawnEnemy(
        e.x + Math.sin(angle) * 1.9,
        y,
        e.z + 1.9,
        Math.sin(angle) * speed,
        0,
        Math.cos(angle) * speed,
        radius,
        color,
      );
    }
  }

  /** Lückenwand: Kugelreihe über die Feldbreite mit sicherer Lücke um gapCenterX. */
export function spawnBossGapWall(ctx: BossContext, e: Enemy, gapCenterX: number, slots: number, gapSlots: number, speed: number, color: Rgb): void {
    const span = Math.min(ctx.fieldHalfWidth * 1.86, 23.5);
    const left = -span / 2;
    const spacing = span / Math.max(1, slots - 1);
    const gx = clamp(gapCenterX, -ctx.fieldHalfWidth + 2.4, ctx.fieldHalfWidth - 2.4);
    const halfGap = (gapSlots / 2) * spacing + 0.25;
    for (let i = 0; i < slots; i++) {
      const x = left + i * spacing;
      if (Math.abs(x - gx) <= halfGap) continue;
      ctx.projectiles.spawnEnemy(x, 6.25, e.z + 1.2, 0, 0, speed, 0.32, color);
    }
    ctx.effects.shockwaves.spawn(gx, 0.35, e.z + 3.2, 0.45, spacing * gapSlots * 0.85, 0.4, HDR.amber, 1.0);
  }

export function updateBossAttacks(ctx: BossContext, e: Enemy, boss: BossRuntime, dt: number, player: Player): void {
    const playerAngle = Math.atan2(player.x - e.x, Math.max(3.0, player.z - e.z));
    const speedMul = Math.min(1.15, e.bulletSpeedMul);
    const phase = boss.phase;
    const mini = boss.mini;
    const variant = boss.variant;
    const miniFactor = mini ? 0.9 : 1;
    const capSpeed = (base: number, cap: number): number => Math.min(cap, base * speedMul * miniFactor);
    const wi = Math.max(0, Math.min(9, e.cycle));
    const cadence = WORLD_BOSS_CADENCE[wi] * BOSS_WORLD_MODS[wi].cadence;
    const fanBonus = WORLD_BOSS_FAN_BONUS[wi];
    const wallFactor = WORLD_BOSS_WALL_FACTOR[wi];
    const sporeFactor = WORLD_BOSS_SPORE_FACTOR[wi];
    const sidePairs = BOSS_WORLD_MODS[wi].sidePairs;
    const wWorld = getWorld(wi);
    const wA: Rgb = wWorld.neonPalette[0] ?? BULLET_PINK;
    const wB: Rgb = wWorld.neonPalette[1] ?? BULLET_AMBER;
    const wC: Rgb = wWorld.searchlightColors[0] ?? BULLET_CRIMSON;
    // Protokoll "Arena/Enrage": ab Phase II beschleunigte Angriffe.
    const enrage = boss.protocol === 'arena' && phase >= 2 ? 0.84 : 1;
    const tdt = enrage < 1 ? dt / enrage : dt;

    boss.fanTimer -= tdt;
    boss.aimedTimer -= tdt;
    boss.wallTimer -= tdt;
    boss.sporeTimer -= tdt;
    boss.specialTimer -= tdt;
    if (phase >= 2) boss.spiralTimer -= tdt;

    // --- Fächer / Pod-Salven ---
    const fanActive = variant === 'bastion' ? true : variant === 'raptor' ? phase >= 2 : variant === 'hive' ? phase === 3 : false;
    if (fanActive && boss.fanTimer <= 0) {
      if (variant === 'bastion') {
        boss.fanTimer = (phase === 1 ? 1.85 : phase === 2 ? 1.7 : 1.55) * (mini ? 1.25 : 1) * cadence;
        const count = (mini ? (phase === 1 ? 4 : 5) : phase === 1 ? 5 : 6) + (mini ? 0 : fanBonus);
        const step = phase === 1 ? 0.21 : 0.2;
        const speed = capSpeed(phase === 3 ? 17.5 : 16.5, 17.5);
        const color = [wA, wB, wC][boss.fanIndex % 3];
        boss.fanIndex++;
        spawnBossFan(ctx, e, playerAngle, count, step, speed, 0.33, color);
      } else if (variant === 'raptor') {
        boss.fanTimer = (phase === 2 ? 1.9 : 1.7) * (mini ? 1.25 : 1) * cadence;
        const count = (mini ? 3 : 5) + (mini ? 0 : fanBonus);
        const speed = capSpeed(16.2, 17);
        spawnBossFan(ctx, e, playerAngle, count, 0.21, speed, 0.32, boss.fanIndex++ % 2 === 0 ? wA : wB);
      } else {
        boss.fanTimer = 1.35 * (mini ? 1.25 : 1) * cadence;
        const count = (mini ? 4 : 6) + (mini ? 0 : fanBonus);
        const speed = capSpeed(13.5, 14.5);
        spawnBossFan(ctx, e, playerAngle, count, 0.25, speed, 0.34, [wA[0] * 0.7 + 0.1, wA[1] * 0.7 + 0.1, wA[2] * 0.7 + 0.1]);
      }
      // Welt-Modifikator: zusaetzliche Seitenpaare verändern die Fächergeometrie pro Welt.
      if (sidePairs > 0 && boss.fanIndex % 2 === 0) {
        const sideSpeed = capSpeed(12.4, 15.2);
        for (let s = 0; s < sidePairs; s++) {
          for (const side of [-1, 1]) {
            const sx = clamp(e.x + side * (3.0 + s * 1.1), -ctx.fieldHalfWidth + 0.4, ctx.fieldHalfWidth - 0.4);
            const ang = Math.atan2(player.x - sx, Math.max(3.2, player.z - (e.z + 1.4)));
            ctx.projectiles.spawnEnemy(sx, 6.3, e.z + 1.4, Math.sin(ang) * sideSpeed, 0, Math.cos(ang) * sideSpeed, 0.3, wB);
          }
        }
      }
      ctx.audio.bossShoot(e.x / 14);
    }

    // --- Archetyp-Signaturen (1.7.0): einmal pro Takt eine eigene Mechanik ---
    if (boss.specialTimer <= 0 && boss.phaseGrace <= 0) {
      boss.specialTimer = (mini ? 8.8 : 6.8) * cadence * (boss.protocol === 'arena' ? 0.86 : 1);
      const specialSpeed = capSpeed(12.2, 15.0);
      if (variant === 'bastion') {
        // Seitentürme: je ein Zwillingslauf von links und rechts.
        for (const side of [-1, 1]) {
          const sx = e.x + side * 2.4;
          const ang = Math.atan2(player.x - sx, Math.max(3.0, player.z - (e.z + 1.4)));
          for (let i = 0; i < 2; i++) {
            const a = ang + (i - 0.5) * 0.2;
            ctx.projectiles.spawnEnemy(sx, 6.2, e.z + 1.6, Math.sin(a) * specialSpeed, 0, Math.cos(a) * specialSpeed, 0.3, wA);
          }
        }
        ctx.effects.shockwaves.spawn(e.x, 0.2, e.z + 1.9, 0.5, 6.2, 0.4, wA, 1.0);
      } else if (variant === 'raptor') {
        // Dash nach vorn + praezise Zielsalve.
        boss.dashTimer = 0.55;
        spawnBossAimed(ctx, e, playerAngle, 3, 0.2, capSpeed(17.0, 18.2), 0.3, wC);
        ctx.effects.engineTrail(e.x, e.y, e.z - 1.6, wC, 1.6, 0.4);
      } else if (variant === 'hive') {
        // Brut-Pods: zwei Eskorten + zwei stationaere Sporen.
        for (const side of [-1, 1]) {
          ctx.spawn({
            kind: 'wasp',
            x: clamp(e.x + side * 3.2, -ctx.fieldHalfWidth, ctx.fieldHalfWidth),
            y: 5.5,
            z: e.z + 0.8,
            hpMul: 0.9,
            cycle: e.cycle,
          });
          const sx = clamp(player.x + side * 2.4, -ctx.fieldHalfWidth + 1.5, ctx.fieldHalfWidth - 1.5);
          const sz = -5.2 + Math.random() * 2.4;
          ctx.effects.shockwaves.spawn(sx, 0.3, sz, 0.35, 2.0, 0.5, HDR.green, 1.0);
          ctx.projectiles.spawnEnemy(sx, 6.1, sz, 0, 0, 0, 0.42, wB);
        }
      } else {
        // Schweif-Sweep: Fächer von links und rechts kreuzen das Feld.
        for (const side of [-1, 1]) {
          const sx = clamp(e.x + side * 4.4, -ctx.fieldHalfWidth + 1.0, ctx.fieldHalfWidth - 1.0);
          const base = Math.atan2(player.x - sx, Math.max(3.0, player.z - (e.z + 1.0)));
          for (let i = 0; i < 4; i++) {
            const a = base + (i - 1.5) * 0.17;
            ctx.projectiles.spawnEnemy(sx, 6.25, e.z + 1.2, Math.sin(a) * specialSpeed, 0, Math.cos(a) * specialSpeed, 0.3, wB);
          }
        }
        ctx.effects.shockwaves.spawn(e.x, 0.2, e.z + 2.0, 0.5, 9.0, 0.45, wB, 1.1);
      }
      boss.specialIndex++;
      ctx.audio.bossShoot(e.x / 14);
    }

    // --- Zielschüsse / Cluster ---
    const aimedActive =
      variant === 'bastion' || variant === 'raptor' || variant === 'leviathan'
        ? true
        : phase === 1 || phase === 3;
    if (aimedActive && boss.aimedTimer <= 0) {
      if (variant === 'bastion') {
        boss.aimedTimer = (phase === 1 ? 2.2 : phase === 2 ? 1.8 : 1.6) * (mini ? 1.2 : 1) * cadence;
        const count = mini ? 2 : phase === 3 ? 3 : 2;
        const speed = capSpeed(17.5, 19);
        spawnBossAimed(ctx, e, playerAngle, count, 0.16, speed, 0.31, wC);
      } else if (variant === 'raptor') {
        boss.aimedTimer = (phase === 1 ? 1.55 : phase === 2 ? 2.6 : 1.5) * (mini ? 1.2 : 1) * cadence;
        const count = mini ? 2 : phase === 3 ? 3 : 2;
        const speed = capSpeed(phase === 1 ? 17.8 : 17.0, 19);
        spawnBossAimed(ctx, e, playerAngle, count, 0.17, speed, 0.3, phase === 1 ? wB : wC);
      } else if (variant === 'hive') {
        if (phase === 1) {
          boss.aimedTimer = 2.15 * (mini ? 1.25 : 1) * cadence;
          const speed = capSpeed(11.0, 12);
          spawnBossAimed(ctx, e, playerAngle, 3, 0.32, speed, 0.36, [wA[0] * 0.7 + 0.1, wA[1] * 0.7 + 0.1, wA[2] * 0.7 + 0.1], 6.3);
        } else {
          boss.aimedTimer = 2.25 * (mini ? 1.2 : 1) * cadence;
          const count = mini ? 2 : 3;
          const speed = capSpeed(16.5, 18);
          spawnBossAimed(ctx, e, playerAngle, count, 0.17, speed, 0.31, wB);
        }
      } else {
        boss.aimedTimer = (phase === 1 ? 2.1 : phase === 2 ? 1.8 : 2.5) * (mini ? 1.2 : 1) * cadence;
        const count = mini ? 1 : phase === 3 ? 1 : 2;
        const speed = capSpeed(phase === 2 ? 16.5 : 15.5, 18);
        spawnBossAimed(ctx, e, playerAngle, count, 0.22, speed, 0.32, phase === 1 ? wB : wC);
      }
      ctx.audio.bossShoot(e.x / 14);
    }

    // --- Spiralen (fair: langsam, 1 Arm in Mini, max. 2 Arme) ---
    const spiralActive = phase >= 2 && !(variant === 'leviathan' && phase === 3) && !(variant === 'hive' && phase === 3) && !(variant === 'raptor' && phase === 3);
    if (spiralActive) {
      let guard = 0;
      while (boss.spiralTimer <= 0 && guard < 3) {
        guard++;
        const tick = (variant === 'hive' ? 0.24 : variant === 'raptor' ? 0.22 : 0.21) * (mini ? 1.35 : 1) * (phase === 3 ? 1.12 : 1) * Math.max(0.9, cadence);
        boss.spiralTimer += tick;
        boss.spiralAngle += mini ? 0.22 : 0.24;
        let arms = 1;
        if (!mini && ((variant === 'hive' && phase === 2) || (variant === 'leviathan' && phase === 2))) arms = 2;
        const speed = capSpeed(variant === 'hive' ? 9.6 : 10.8, 11.8);
        for (let arm = 0; arm < arms; arm++) {
          const angle = boss.spiralAngle + arm * Math.PI;
          ctx.projectiles.spawnEnemy(
            e.x + Math.cos(angle) * 2.2,
            6.8,
            e.z + 1.2 + Math.sin(angle) * 0.8,
            Math.sin(angle) * speed,
            0,
            Math.cos(angle) * speed,
            0.33,
            arm === 0 ? wA : wB,
          );
        }
        ctx.audio.bossShoot(e.x / 14);
      }
    }

    // --- Lückenwände (Leviathan P1/P3, Bastion P3, Raptor P3) ---
    const wallActive = (variant === 'leviathan' && phase !== 2) || (variant === 'bastion' && phase === 3) || (variant === 'raptor' && phase === 3);
    if (wallActive && boss.wallTimer <= 0) {
      if (variant === 'leviathan') {
        boss.wallTimer = (phase === 1 ? 3.0 : 2.15) * (mini ? 1.25 : 1) * cadence * wallFactor;
        const gx = player.x + Math.sin(boss.wallIndex * 1.3) * (phase === 1 ? 1.1 : 2.3);
        const speed = capSpeed(10.5, 11.5);
        spawnBossGapWall(ctx, e, gx, phase === 1 ? 9 : 11, 3, speed, phase === 1 ? wB : wC);
      } else if (variant === 'bastion') {
        boss.wallTimer = 3.1 * (mini ? 1.25 : 1) * cadence * wallFactor;
        spawnBossGapWall(ctx, e, player.x, 11, 3, capSpeed(10.2, 11.2), wB);
      } else {
        boss.wallTimer = 2.75 * (mini ? 1.25 : 1) * cadence * wallFactor;
        spawnBossGapWall(ctx, e, player.x + Math.sin(boss.wallIndex * 1.7) * 1.5, 11, 3, capSpeed(10.8, 11.6), wA);
      }
      boss.wallIndex++;
      ctx.audio.bossShoot(e.x / 14);
    }

    // --- HIVE-Sporen (Phase 2): langsame stationäre Hindernisse mit Warnring ---
    if (variant === 'hive' && phase === 2 && boss.sporeTimer <= 0) {
      boss.sporeTimer = 4.0 * (mini ? 1.25 : 1) * cadence * sporeFactor;
      for (const side of [-1, 1]) {
        const sx = clamp(player.x + side * (2.0 + Math.random() * 1.2), -ctx.fieldHalfWidth + 2.0, ctx.fieldHalfWidth - 2.0);
        const sz = -5.4 + Math.random() * 2.6;
        ctx.effects.shockwaves.spawn(sx, 0.3, sz, 0.35, 2.2, 0.5, HDR.green, 1.0);
        ctx.projectiles.spawnEnemy(sx, 6.1, sz, 0, 0, 0, 0.46, [wA[0] * 0.6 + 0.12, wA[1] * 0.6 + 0.12, wA[2] * 0.6 + 0.12]);
      }
      ctx.audio.bossShoot(e.x / 14);
    }

    // --- Eskorten (Phase 1 und 2, max. 2) ---
    if (phase <= 2) {
      boss.escortTimer -= dt;
      if (boss.escortTimer <= 0) {
        boss.escortTimer = (phase === 1 ? 5.8 : 7.4) * (boss.protocol === 'rotating' ? 0.8 : 1);
        let wasps = 0;
        for (const other of ctx.enemies) if (other.kind === 'wasp' && other.state === 'active') wasps++;
        if (wasps <= (boss.protocol === 'rotating' ? 3 : 2)) {
          const sides = mini && boss.protocol !== 'rotating' ? [Math.random() < 0.5 ? -1 : 1] : [-1, 1];
          for (const side of sides) {
            ctx.spawn({
              kind: 'wasp',
              x: clamp(e.x + side * Math.min(5.0, ctx.fieldHalfWidth * 0.5), -ctx.fieldHalfWidth - 0.2, ctx.fieldHalfWidth + 0.2),
              y: 5.4,
              z: e.z + 0.8,
              amplitude: 0.7,
              freq: 2.4,
              hpMul: 0.85 * (1 + e.cycle * 0.28),
              bulletSpeedMul: e.bulletSpeedMul,
              scoreMul: 0.8,
              cycle: e.cycle,
            });
          }
        }
      }
    }
  }

export function triggerBossPhase(ctx: BossContext, e: Enemy, boss: BossRuntime): void {
    ctx.projectiles.clearEnemyBullets();
    ctx.effects.bossExplosion(e.x - 2.4, e.y + 0.6, e.z + 1.2, 1.15);
    ctx.effects.bossExplosion(e.x + 2.6, e.y - 0.4, e.z + 1.0, 1.05);
    ctx.effects.shockwaves.spawn(e.x, e.y - 0.4, e.z + 1.0, 2.2, 19, 0.9, HDR.magenta, 1.5);
    ctx.effects.kick(0.95);
    ctx.audio.bossPhase();
    // Faires Atemfenster: kein Feuer während phaseGrace, danach erst nach kurzem Timing.
    boss.phaseGrace = boss.mini ? 1.1 : 1.3;
    boss.fanTimer = 0.9;
    boss.aimedTimer = 1.1;
    boss.spiralTimer = 1.5;
    boss.wallTimer = 1.8;
    boss.sporeTimer = 2.0;
    boss.escortTimer = 3.4;
    boss.specialTimer = 2.6;
    boss.dashTimer = 0;
    ctx.events.onBossPhase(e, boss.phase);
  }

export function startBossDying(ctx: BossContext, e: Enemy, boss: BossRuntime): void {
    boss.dying = true;
    boss.dyingTimer = boss.mini ? 2.0 : 2.75;
    boss.explosionTimer = 0.04;
    boss.explosions = 0;
    e.state = 'dying';
    e.hittable = false;
    ctx.projectiles.clearEnemyBullets();
    ctx.events.onBossDying(e);
  }

export function updateBossDying(ctx: BossContext, e: Enemy, boss: BossRuntime, dt: number): void {
    boss.dyingTimer -= dt;
    boss.time += dt;
    boss.explosionTimer -= dt;
    const refs = boss.refs;

    e.group.position.set(e.x + Math.sin(boss.time * 57) * 0.16, e.y + Math.sin(boss.time * 43) * 0.14, e.z);
    e.group.rotation.set(Math.sin(boss.time * 19) * 0.04, Math.sin(boss.time * 15) * 0.05, Math.sin(boss.time * 23) * 0.05);
    refs.ringA.rotation.y += dt * 4.2;
    refs.ringB.rotation.y += dt * 6.0;
    refs.light.intensity = 46 + Math.random() * 46;
    ctx.lib.bossCore.emissiveIntensity = 2.2 + Math.random() * 1.8;

    if (boss.explosionTimer <= 0 && boss.dyingTimer > 0.05) {
      boss.explosionTimer = 0.1 + Math.random() * 0.14;
      boss.explosions++;
      const ox = e.x + (Math.random() - 0.5) * 9.5;
      const oy = e.y + (Math.random() - 0.5) * 3.6;
      const oz = e.z + (Math.random() - 0.5) * 2.8;
      ctx.effects.bossExplosion(ox, oy, oz, 0.55 + Math.random() * 0.65);
      ctx.audio.explosion(0.9 + Math.random() * 0.6, (Math.random() * 2 - 1) * 0.45);
    }

    if (boss.dyingTimer <= 0) {
      const cx = e.x;
      const cy = e.y;
      const cz = e.z;
      ctx.effects.bossExplosion(cx, cy, cz + 1.0, 2.4);
      ctx.effects.bossExplosion(cx - 3.8, cy + 0.6, cz, 1.7);
      ctx.effects.bossExplosion(cx + 3.9, cy - 0.4, cz + 0.5, 1.8);
      ctx.effects.explosion(cx, cy, cz, { scale: 2.9, palette: [HDR.ice, HDR.cyan, HDR.amber, HDR.magenta], ringColor: HDR.cyan, kick: 1.6, flashIntensity: 220 });
      ctx.effects.shockwaves.spawn(cx, 0.16, cz, 2.0, 26, 1.1, HDR.cyan, 1.8);
      ctx.effects.kick(1.5);
      ctx.audio.explosion(2.4);

      const score = e.scoreValue;
      const drop = e.drop;
      ctx.release(e);
      e.state = 'dead';
      e.scoreValue = score;
      e.drop = drop;
      ctx.events.onBossDefeated(e);
    }
  }

  // -------------------------------------------------------------------------
  // Pooling / Lebenszyklus
  // -------------------------------------------------------------------------

