/* In-Page Balancing-Simulator (Variante 1): faehrt das echte Spiel synchron
 * ohne Rendering mit einem deterministischen Bot und sammelt Metriken.
 * Wird vom Node-Harness (scripts/balance/harness.mjs) per addScriptTag geladen. */
(function () {
  'use strict';

  const ORIGINAL_RANDOM = Math.random;

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function stubPrototypeMethods(obj) {
    if (!obj) return;
    const proto = Object.getPrototypeOf(obj);
    if (!proto) return;
    for (const key of Object.getOwnPropertyNames(proto)) {
      if (key === 'constructor') continue;
      const desc = Object.getOwnPropertyDescriptor(proto, key);
      if (desc && typeof desc.value === 'function') {
        obj[key] = function () {};
      }
    }
  }

  function installHooks(g) {
    if (g.__balanceHooked) return;
    g.__balanceHooked = true;

    const origDamage = g.damagePlayer.bind(g);
    g.damagePlayer = function (amount, source) {
      const st = g.__balanceState;
      if (st) {
        st.damageRaw += Number(amount) || 0;
        st.damageEvents++;
      }
      return origDamage(amount, source);
    };

    const origStageStart = g.handleStageStart.bind(g);
    g.handleStageStart = function (world, levelIndex) {
      const st = g.__balanceState;
      if (st) {
        st.levelStartTime = st.time;
        st.levelDamageStart = st.damageRaw;
        st.startLog.push({ world: world.index, level: levelIndex, t: Number(st.time.toFixed(2)) });
      }
      return origStageStart(world, levelIndex);
    };

    const origStageCleared = g.handleStageCleared.bind(g);
    g.handleStageCleared = function (world, levelIndex, kind) {
      const st = g.__balanceState;
      if (st) {
        st.clears++;
        st.clearLog.push({
          world: world.index,
          level: levelIndex,
          kind,
          t: Number(st.time.toFixed(2)),
          duration: Number((st.time - st.levelStartTime).toFixed(2)),
          damage: Math.round(st.damageRaw - st.levelDamageStart),
          lives: g.player.lives,
        });
      }
      return origStageCleared(world, levelIndex, kind);
    };

    const origBossDefeated = g.handleBossDefeated.bind(g);
    g.handleBossDefeated = function (enemy) {
      const st = g.__balanceState;
      if (st) {
        const engage = st.bossEngageTime;
        st.bossDefeats.push({
          level: g.waves.levelIndex,
          mini: Boolean(enemy.boss && enemy.boss.mini),
          fight: engage != null ? Number((st.time - engage).toFixed(2)) : null,
          t: Number(st.time.toFixed(2)),
        });
        st.bossEngageTime = null;
        st.lastBossHpFrac = 0;
      }
      return origBossDefeated(enemy);
    };

    const origGameOver = g.finishGameOver.bind(g);
    g.finishGameOver = function () {
      const st = g.__balanceState;
      if (st) {
        st.gameOver = true;
        st.gameOverTime = Number(st.time.toFixed(2));
        if (st.bossEngageTime != null) st.bossHpAtDeath = st.lastBossHpFrac;
      }
      return origGameOver();
    };

    const origTakeDamage = g.player.takeDamage.bind(g.player);
    g.player.takeDamage = function (amount) {
      const result = origTakeDamage(amount);
      if (result === 'destroyed') {
        const st = g.__balanceState;
        if (st) st.deaths++;
      }
      return result;
    };
  }

  function scoreChoice(g, c) {
    const p = g.player;
    if (c.kind === 'primary') {
      if (c.acquire) return p.primaryCount >= 3 ? 6 + c.level * 1.5 : 42 + c.level * 2;
      return (c.primaryId === p.activeWeapon ? 40 : 32) + c.level * 2;
    }
    if (c.kind === 'secondary') {
      if (c.acquire) return p.secondaryCount >= 3 ? 6 + c.level * 1.2 : 38 + c.level * 1.5;
      return 32 + c.level * 1.5;
    }
    if (c.kind === 'overdrive') return 34 + c.level * 2;
    if (c.kind === 'armor') return p.armorLevel < 2 ? 28 : 16;
    if (c.kind === 'repair') return p.hull < p.maxHull * 0.6 ? 26 : 4;
    return 3;
  }

  function handleUpgrade(g, st) {
    if (g.swapTargetChoice) {
      const choice = g.swapTargetChoice;
      const isPrimary = choice.kind === 'primary';
      const slots = isPrimary ? g.player.primarySlots : g.player.secondarySlots;
      const levels = isPrimary ? g.player.weaponLevels : g.player.secondaryLevels;
      let slot = 0;
      let worst = Infinity;
      for (let i = 0; i < slots.length; i++) {
        const id = slots[i];
        if (!id) continue;
        const lvl = levels[id] ?? 1;
        if (lvl < worst) {
          worst = lvl;
          slot = i;
        }
      }
      st.upgrades.push({ type: 'swap', level: g.waves.levelIndex, title: choice.title, slot, oldLevel: worst, newLevel: choice.level });
      g.chooseSwapTarget(slot);
      return;
    }
    const choices = g.upgradeChoices || [];
    if (!choices.length) {
      if (g.state === 'upgrade') g.chooseUpgrade(0);
      return;
    }
    let bestI = 0;
    let bestScore = -Infinity;
    let bestRaw = 0;
    for (let i = 0; i < choices.length; i++) {
      const raw = scoreChoice(g, choices[i]);
      const weighted = raw * 100 - i;
      if (weighted > bestScore) {
        bestScore = weighted;
        bestRaw = raw;
        bestI = i;
      }
    }
    if (bestRaw < 12 && g.upgradeRerolls > 0) {
      st.rerolls++;
      g.rerollUpgrade();
      return;
    }
    const best = choices[bestI];
    st.upgrades.push({ type: 'pick', level: g.waves.levelIndex, kind: best.kind, title: best.title, acquire: best.acquire === true });
    g.chooseUpgrade(bestI);
  }

  function botStep(g) {
    const p = g.player;
    const enemies = g.enemies.enemies;
    const boss = g.enemies.boss;

    // 1) Modus waehlen: Boss-Anforderung > Oberflaechenziele > Flug
    let want = null;
    if (boss && boss.boss && boss.hittable && !boss.boss.dying) {
      const req = g.enemies.requiredMode(boss);
      if (req === 'ground' || req === 'flight') want = req;
    }
    if (!want) {
      let surface = false;
      for (let i = 0; i < enemies.length; i++) {
        const e = enemies[i];
        if (e.state === 'active' && e.hittable && e.domain === 'surface' && e.z > -25 && e.z < 6) {
          surface = true;
          break;
        }
      }
      want = surface ? 'ground' : 'flight';
    }
    if (p.alive && p.mode !== want && p.modeCooldown <= 0) g.togglePlayerMode();
    const mode = p.mode;

    // 2) Ziel waehlen
    let target = null;
    let tx = p.x;
    let tz = -10;
    if (boss && boss.boss && boss.hittable && !boss.boss.dying && g.enemies.canDamage(boss, mode)) {
      target = boss;
      tx = boss.x + (boss.boss.weakOffsetX || 0);
      tz = boss.z;
    } else {
      let best = Infinity;
      for (let i = 0; i < enemies.length; i++) {
        const e = enemies[i];
        if (e.state !== 'active' || !e.hittable || !g.enemies.canDamage(e, mode)) continue;
        const dx = e.x - p.x;
        const dz = e.z - p.z;
        let d = dx * dx + dz * dz;
        if (e.kind === 'support') d *= 0.45;
        else if (e.elite) d *= 0.7;
        if (e.z > 3.5) d *= 0.35;
        if (d < best) {
          best = d;
          target = e;
          tx = e.x;
          tz = e.z;
        }
      }
    }

    // 3) Zielausrichtung + Ausweichen
    const homeZ = 2.2;
    let vx = clamp((tx - p.x) * 2.0, -1, 1);
    let vz = clamp((homeZ - p.z) * 1.2, -0.8, 0.8);
    if (target && target !== boss) {
      if (tz > -2.5) vz = 1;
    }
    let ax = 0;
    let az = 0;
    const bullets = g.projectiles.enemyBullets;
    for (let i = 0; i < bullets.length; i++) {
      const b = bullets[i];
      if (b.life <= 0) continue;
      const rx = p.x - b.x;
      const rz = p.z - b.z;
      if (Math.abs(rx) > 6 || Math.abs(rz) > 9) continue;
      const v2 = b.vx * b.vx + b.vz * b.vz;
      let t = v2 > 1e-4 ? -(rx * b.vx + rz * b.vz) / v2 : 0;
      t = t < 0 ? 0 : t > 0.75 ? 0.75 : t;
      const px = b.x + b.vx * t - p.x;
      const pz = b.z + b.vz * t - p.z;
      const d = Math.hypot(px, pz);
      const rr = 2.0 + (b.radius || 0.3);
      if (d < rr) {
        const k = (rr - d) / rr;
        const inv = d > 1e-3 ? 1 / d : 0;
        ax -= px * inv * k * 2.2;
        az -= pz * inv * k * 2.2;
      }
      if (d < rr * 0.55 && Math.abs(rx) < 1.6 && Math.abs(rz) < 3.2) {
        ax += (rx >= 0 ? 1 : -1) * 1.2;
      }
    }
    const hz = g.hazards.hazards;
    for (let i = 0; i < hz.length; i++) {
      const h = hz[i];
      const dx = p.x - h.x;
      const dz = p.z - h.z;
      const d = Math.hypot(dx, dz);
      const rr = (h.radius || 1.6) + 2.0;
      if (d < rr && Math.abs(dz) < 7) {
        const k = (rr - d) / rr;
        const inv = d > 1e-3 ? 1 / d : 0;
        ax += dx * inv * k * 2.0;
        az += dz * inv * k * 1.2;
      }
    }
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (e.state !== 'active') continue;
      const dx = p.x - e.x;
      const dz = p.z - e.z;
      const d = Math.hypot(dx, dz);
      const rr = (e.radius || 1) + 1.9;
      if (d < rr) {
        const k = (rr - d) / rr;
        const inv = d > 1e-3 ? 1 / d : 0;
        ax += dx * inv * k * 2.4;
        az += dz * inv * k * 1.8;
      }
    }
    vx += ax;
    vz += az;
    const mag = Math.hypot(vx, vz);
    if (mag > 1) {
      vx /= mag;
      vz /= mag;
    }
    if (p.x > g.fieldHalfWidth - 0.9 && vx > 0) vx = -0.4;
    if (p.x < -g.fieldHalfWidth + 0.9 && vx < 0) vx = 0.4;
    if (p.z > 4.8 && vz > 0) vz = -0.3;
    if (p.z < -5.5 && vz < 0) vz = 0.3;

    const input = g.input;
    input.keys.clear();
    input.pointerDown = false;
    input.stickActive = true;
    input.stickX = clamp(vx, -1, 1);
    input.stickY = clamp(vz, -1, 1);
    input.keys.add('Space');
  }

  function init() {
    const g = window.__veyron;
    if (!g) throw new Error('window.__veyron fehlt');
    if (!g.__balanceHooked) {
      g.stop();
      g.audio.ensure = function () {};
      stubPrototypeMethods(g.audio);
      stubPrototypeMethods(g.hud);
      g.syncHud = function () {};
      g.updateDockUi = function () {};
      stubPrototypeMethods(g.effects);
      g.scenery.update = function () {};
      g.motes.update = function () {};
      stubPrototypeMethods(g.tracers);
      installHooks(g);
    }
    return { ok: true, tuning: g.debugGetBalanceTuning() };
  }

  function run(config) {
    const g = window.__veyron;
    init();
    const world = (config.world ?? 0) | 0;
    const level = (config.level ?? 1) | 0;
    const maxLevels = Math.max(1, config.maxLevels ?? 1);
    const seed = (config.seed ?? 1) >>> 0;
    const dt = config.dt ?? 1 / 30;
    const maxSeconds = config.maxSeconds ?? 300;
    const maxSteps = config.maxSteps ?? Math.round(maxSeconds / dt);
    g.debugResetBalanceTuning();
    if (config.tuning) g.debugSetBalanceTuning(config.tuning);

    const st = {
      time: 0,
      clears: 0,
      clearLog: [],
      startLog: [],
      upgrades: [],
      bossDefeats: [],
      rerolls: 0,
      damageRaw: 0,
      damageEvents: 0,
      deaths: 0,
      gameOver: false,
      gameOverTime: null,
      levelStartTime: 0,
      levelDamageStart: 0,
      bossEngageTime: null,
      bossEngageLevel: null,
      lastBossHpFrac: null,
      bossHpAtDeath: null,
    };
    g.__balanceState = st;
    const rng = mulberry32(seed);
    Math.random = rng;
    let outcome = 'timeout';
    let error = null;
    try {
      g.input.clearHeld();
      g.pendingGameOver = 0;
      g.respawnTimer = 0;
      g.slowmoTimer = 0;
      g.endingTimer = 0;
      g.startRun(world, level);
      for (let step = 0; step < maxSteps; step++) {
        if (g.state === 'gameover') {
          outcome = 'gameover';
          break;
        }
        if (st.clears >= maxLevels) {
          outcome = 'cleared';
          break;
        }
        if (g.state === 'upgrade') {
          handleUpgrade(g, st);
          continue;
        }
        if (g.state !== 'playing') {
          g.tick(dt);
          st.time += dt;
          continue;
        }
        const boss = g.enemies.boss;
        if (boss && boss.boss && boss.hittable && !boss.boss.dying) {
          if (st.bossEngageTime == null) {
            st.bossEngageTime = st.time;
            st.bossEngageLevel = g.waves.levelIndex;
          }
          st.lastBossHpFrac = boss.hp / Math.max(1, boss.maxHp);
        }
        botStep(g);
        g.tick(dt);
        st.time += dt;
      }
    } catch (err) {
      error = String(err && err.stack ? err.stack : err);
      outcome = 'error';
    } finally {
      Math.random = ORIGINAL_RANDOM;
      g.input.clearHeld();
      g.__balanceState = null;
    }

    let ds = {};
    try {
      ds = g.debugState();
    } catch (err) {
      ds = {};
    }
    const boss = g.enemies.boss;
    return {
      seed,
      world,
      level,
      maxLevels,
      outcome,
      error,
      cleared: st.clears,
      clearedTarget: st.clears >= maxLevels,
      gameOver: st.gameOver,
      time: Number(st.time.toFixed(2)),
      damageRaw: Math.round(st.damageRaw),
      damageEvents: st.damageEvents,
      deaths: st.deaths,
      clears: st.clearLog,
      bossDefeats: st.bossDefeats,
      bossHpAtDeath: st.bossHpAtDeath != null ? Number(st.bossHpAtDeath.toFixed(3)) : null,
      bossRemainingHp: boss && boss.maxHp > 0 ? Number((boss.hp / boss.maxHp).toFixed(3)) : null,
      rerolls: st.rerolls,
      upgrades: st.upgrades,
      score: ds.score ?? 0,
      kills: ds.kills ?? 0,
      lives: ds.lives ?? 0,
      weakHits: ds.weakHits ?? 0,
      grazeScore: ds.grazeScore ?? 0,
      weaponLevels: ds.weaponLevels ?? {},
      secondaryLevels: ds.secondaryLevels ?? {},
      overdrive: ds.overdrive ?? 0,
      armor: ds.armor ?? 0,
    };
  }

  function runMany(configs) {
    return configs.map((cfg) => run(cfg));
  }

  window.__balanceSim = { init, run, runMany };
})();
