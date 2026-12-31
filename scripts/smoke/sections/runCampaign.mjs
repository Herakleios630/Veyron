export async function runCampaign(ctx) {
  const { page, state, waitState, isHidden, resetArena, resolveUpgradesAndAdvance, check, outDir } = ctx;
  let s = null;

  console.log('10) Zwischenboss (Level 5) & Aufstieg zu Level 6');
  await resetArena();
  await page.evaluate(() => {
    const g = window.__veyron;
    g.debugSetLoadout(['pulse', 'scatter', 'arc'], ['missile', 'drone', 'shield']);
    g.debugGod = true;
    g.debugJumpToStage(0, 5);
  });
  await page.waitForTimeout(350);
  s = await state();
  check('Level 5 ist ein Zwischenboss-Level', s.world === 0 && s.levelIndex === 5 && s.levelKind === 'miniboss' && s.stageDuration >= 48, JSON.stringify({ level: s.levelIndex, kind: s.levelKind, dur: s.stageDuration }));
  const scoreBeforeMini = s.score;
  await page.evaluate(() => window.__veyron.debugSkipToBoss());
  await page.waitForFunction(() => Boolean(window.__veyron.enemies.boss && window.__veyron.enemies.boss.hittable), null, { timeout: 9000, polling: 80 });
  s = await state();
  check('Zwischenboss IRON CRUSHER (Level-Variante) erscheint (Mini, Phase I)', s.bossName.startsWith('IRON CRUSHER') && s.bossMini === true && s.bossPhase === 1 && ((await page.textContent('#boss-name')) ?? '').startsWith('IRON CRUSHER'), JSON.stringify({ name: s.bossName, mini: s.bossMini }));
  check('Boss-Leiste fordert in Phase I den Bodenmodus', (await page.textContent('#boss-phase')) === 'PHASE I · BODEN', String(await page.textContent('#boss-phase')));
  const bossLayout = await page.evaluate(() => { const rect = (sel) => { const r = document.querySelector(sel).getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), width: Math.round(r.width), height: Math.round(r.height) }; }; return { bar: rect('#boss-bar'), dock: rect('#weapon-switch'), score: rect('.hud-score'), wave: rect('.hud-wave'), status: rect('.hud-status'), vh: innerHeight }; });
  check('Boss-Leiste sichtbar & kompakt unter dem oberen HUD', !(await isHidden('#boss-bar')) && bossLayout.bar.height <= 36 && bossLayout.bar.top >= Math.max(bossLayout.wave.bottom, bossLayout.status.bottom) - 1 && bossLayout.bar.bottom < bossLayout.vh * 0.2 && bossLayout.bar.bottom < bossLayout.dock.top, JSON.stringify(bossLayout));
  await page.evaluate(() => window.__veyron.debugSetBossHpFraction(0.4));
  await page.waitForTimeout(350);
  s = await state();
  check('Zwischenboss wechselt in Phase II', s.bossPhase === 2, JSON.stringify({ phase: s.bossPhase }));
  check('Phasenwechsel gibt eine Schonfrist ohne Boss-Projektile', s.bullets.enemy === 0, JSON.stringify(s.bullets));
  check('Boss-Leiste fordert in Phase II den Flugmodus', (await page.textContent('#boss-phase')) === 'PHASE II · FLUG', String(await page.textContent('#boss-phase')));
  await page.screenshot({ path: `${outDir}/05-miniboss.png` });
  await page.evaluate(() => window.__veyron.debugSetBossHpFraction(0));
  await waitState(() => window.__veyron.debugState().mode === 'upgrade' || window.__veyron.debugState().levelIndex === 6, 10000);
  const advanced6 = await resolveUpgradesAndAdvance(0, 6, 12000);
  s = await state();
  check('Level 6 startet nach Zwischenboss (wieder mit Mini-Boss)', advanced6 && s.levelIndex === 6 && s.levelKind === 'miniboss', JSON.stringify({ level: s.levelIndex, kind: s.levelKind, mode: s.mode }));
  check('Score nach Zwischenboss gestiegen', s.score > scoreBeforeMini, `${scoreBeforeMini} -> ${s.score}`);
  const progress6 = await page.evaluate(() => JSON.parse(localStorage.getItem('veyron-progress-v1') || '{}'));
  check('Fortschritt in localStorage (Welt 1, Level 6)', progress6.world === 0 && progress6.level === 6, JSON.stringify(progress6));

  console.log('11) Welt-Endboss (Level 10) & Weltenwechsel');
  await resetArena();
  await page.evaluate(() => { const g = window.__veyron; g.debugGod = true; g.debugJumpToStage(0, 10); });
  await page.waitForTimeout(350);
  s = await state();
  check('Level 10 ist ein Endboss-Level', s.levelKind === 'boss' && s.levelIndex === 10, JSON.stringify({ kind: s.levelKind }));
  await page.evaluate(() => window.__veyron.debugSkipToBoss());
  await page.waitForFunction(() => Boolean(window.__veyron.enemies.boss && window.__veyron.enemies.boss.hittable), null, { timeout: 9000, polling: 80 });
  s = await state();
  check('Welt-Endboss STEEL TYRANT erscheint (3 Phasen)', s.bossName === 'STEEL TYRANT' && s.bossMini === false && s.bossPhase === 1, JSON.stringify({ name: s.bossName, mini: s.bossMini }));
  await page.evaluate(() => window.__veyron.debugSetBossHpFraction(0.6));
  await page.waitForTimeout(300);
  s = await state();
  check('Endboss erreicht Phase II', s.bossPhase === 2);
  await page.evaluate(() => window.__veyron.debugSetBossHpFraction(0.3));
  await page.waitForTimeout(300);
  s = await state();
  check('Endboss erreicht Phase III', s.bossPhase === 3);
  await page.evaluate(() => window.__veyron.debugSetBossHpFraction(0));
  await waitState(() => window.__veyron.debugState().mode === 'upgrade' || window.__veyron.debugState().world === 1, 11000);
  const advancedWorld = await resolveUpgradesAndAdvance(1, 1, 18000);
  s = await state();
  check('Welt 2 (Crimson Dunes) startet nach Weltboss', advancedWorld && s.world === 1 && s.levelIndex === 1 && s.zoneName === 'CRIMSON DUNES', JSON.stringify({ world: s.world, level: s.levelIndex, zone: s.zoneName, mode: s.mode }));
  check('HUD zeigt WELT 02 · LEVEL 01', (await page.textContent('#wave-value')) === 'WELT 02 · LEVEL 01', await page.textContent('#wave-value'));
  check('Audio-Ambience folgt Welt 2 (Asteroiden)', (await page.evaluate(() => window.__veyron.audio.debugInfo().zone)) === 'asteroid');
  const progress1 = await page.evaluate(() => JSON.parse(localStorage.getItem('veyron-progress-v1') || '{}'));
  check('Fortschritt nach Weltboss gespeichert', progress1.world === 1 && progress1.level === 1, JSON.stringify(progress1));
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${outDir}/06-world2.png` });

  console.log('12) Alle 10 Welten, Balance-Eckdaten & Kampagnenende');
  const worlds = [];
  const audioZones = [];
  for (let w = 0; w < 10; w++) {
    await page.evaluate((wi) => { const g = window.__veyron; g.debugGod = true; g.debugJumpToStage(wi, 1); }, w);
    await page.waitForTimeout(90);
    worlds.push(await state());
    audioZones.push(await page.evaluate(() => window.__veyron.audio.debugInfo().zone));
  }
  check('Alle 10 Welten sind anspringbar', worlds.every((x, i) => x.world === i && x.levelIndex === 1 && x.zoneName.length > 0) && new Set(worlds.map((x) => x.zoneName)).size === 10, JSON.stringify(worlds.map((x) => x.zoneName)));
  check('Jedes Level in Welt 1/10 endet mit Boss & wird pro Welt länger', worlds[9].stageDuration > worlds[0].stageDuration && worlds[0].stageDuration >= 48 && worlds[0].stageDuration <= 51 && worlds.every((x) => x.levelKind === 'miniboss'), `${worlds[0].stageDuration} -> ${worlds[9].stageDuration}`);
  check('Audio-Zonen decken city/asteroid/planet ab', audioZones.includes('city') && audioZones.includes('asteroid') && audioZones.includes('planet'), JSON.stringify(audioZones));
  check('Welt 10 heißt OMEGA PRIME', worlds[9].zoneName === 'OMEGA PRIME', worlds[9].zoneName);
  const w1Kinds = [];
  for (let lvl = 1; lvl <= 10; lvl++) {
    await page.evaluate((level) => { const g = window.__veyron; g.debugGod = true; g.debugJumpToStage(0, level); }, lvl);
    await page.waitForTimeout(60);
    w1Kinds.push(await state());
  }
  check('Welt 1: Level 1–9 mit Mini-Boss, Level 10 mit Weltboss (je 48–51 s)', w1Kinds.slice(0, 9).every((x) => x.levelKind === 'miniboss') && w1Kinds[9].levelKind === 'boss' && w1Kinds.every((x) => x.stageDuration >= 48 && x.stageDuration <= 51), JSON.stringify(w1Kinds.map((x) => ({ l: x.levelIndex, k: x.levelKind, d: x.stageDuration }))));
  await resetArena();
  await page.evaluate(() => { const g = window.__veyron; g.debugGod = true; g.debugJumpToStage(9, 10); });
  await page.waitForTimeout(300);
  await page.evaluate(() => window.__veyron.debugSkipToBoss());
  await page.waitForFunction(() => Boolean(window.__veyron.enemies.boss && window.__veyron.enemies.boss.hittable), null, { timeout: 9000, polling: 80 });
  s = await state();
  check('Finaler Boss OMEGA PRIME erscheint', s.bossName === 'OMEGA PRIME' && s.bossMini === false && s.world === 9 && s.levelIndex === 10, JSON.stringify({ name: s.bossName, world: s.world }));
  await page.evaluate(() => window.__veyron.debugSetBossHpFraction(0));
  {
    const deadline = Date.now() + 26000;
    let ended = false;
    while (Date.now() < deadline) {
      const st = await state();
      if (st.mode === 'title') { ended = true; break; }
      if (st.mode === 'upgrade') {
        const inPicker = await page.evaluate(() => !document.getElementById('swap-picker').hidden);
        await page.evaluate((picker) => {
          if (picker) document.querySelector('.swap-target')?.click();
          else document.querySelector('.upgrade-card')?.click();
        }, inPicker);
        await page.waitForTimeout(240);
      } else await page.waitForTimeout(160);
    }
    check('Kampagne endet nach Level 100 im Titel (Sieg)', ended);
  }
  const titleAfterWin = (await page.textContent('#title-progress')) ?? '';
  check('Nach Kampagnensieg neuer Zyklus auf Welt 1, Level 1', titleAfterWin.includes('IRON FRONTIER') && titleAfterWin.includes('LEVEL 01'), titleAfterWin);
  s = await state();
  check('Nach Sieg: Fortschritt W1 L1, alle 100 Level freigeschaltet', s.progressWorld === 0 && s.progressLevel === 1 && s.unlockedWorld === 9 && s.unlockedLevel === 10, JSON.stringify({ prog: [s.progressWorld, s.progressLevel], unlocked: [s.unlockedWorld, s.unlockedLevel] }));
  const worldsBtnAfterWin = await page.evaluate(() => { const b = document.getElementById('btn-worlds'); return { hidden: b.hidden, disabled: b.disabled }; });
  check('Level-Auswahl bleibt nach Sieg sichtbar', !worldsBtnAfterWin.hidden && !worldsBtnAfterWin.disabled, JSON.stringify(worldsBtnAfterWin));
  await page.click('#btn-worlds'); await page.waitForTimeout(220);
  const winUnlock = await page.evaluate(() => { const btns = [...document.querySelectorAll('.world-level-btn')]; return { enabled: btns.filter((b) => !b.disabled).length, locked: btns.filter((b) => b.disabled).length }; });
  check('Alle 100 Level nach Kampagnensieg wählbar', winUnlock.enabled === 100 && winUnlock.locked === 0, JSON.stringify(winUnlock));
  await page.click('#btn-worlds-back'); await page.waitForTimeout(160);
  const persistentAfterWin = await page.evaluate(() => ({ loadout: localStorage.getItem('veyron-loadout-v1'), build: localStorage.getItem('veyron-build-v1') }));
  check('Kein persistenter Build/Loadout nach Sieg', persistentAfterWin.loadout === null && persistentAfterWin.build === null, JSON.stringify(persistentAfterWin));

  console.log('12b) Boss-Archetypen, Welt-Paletten & Phasenmuster');
  const variantReport = await page.evaluate(() => {
    const g = window.__veyron;
    const out = [];
    g.debugGod = true;
    for (let w = 0; w < 10; w++) {
      g.enemies.clear();
      g.debugJumpToStage(w, 1);
      g.debugSkipToBoss();
      const mini = g.debugState().bossVariant;
      const colors = {
        gold: g.enemies.lib.classicGold.color.getHexString(),
        hull: g.enemies.lib.bossHull.color.getHexString(),
        ring: g.enemies.lib.ringMetal.color.getHexString(),
      };
      g.enemies.clear();
      g.debugJumpToStage(w, 10);
      g.debugSkipToBoss();
      const world = g.debugState().bossVariant;
      g.enemies.clear();
      out.push({ w, mini, world, colors });
    }
    g.projectiles.clearEnemyBullets();
    return out;
  });
  const expectedMini = ['bastion', 'leviathan', 'raptor', 'hive', 'bastion', 'leviathan', 'raptor', 'hive', 'bastion', 'leviathan'];
  const expectedWorld = ['bastion', 'leviathan', 'raptor', 'hive', 'bastion', 'leviathan', 'hive', 'bastion', 'leviathan', 'bastion'];
  check('Alle 10 Welten nutzen ihre eigenen Mini-/Weltboss-Archetypen', variantReport.every((r, i) => r.mini === expectedMini[i] && r.world === expectedWorld[i]), JSON.stringify(variantReport.map((r) => [r.w, r.mini, r.world])));
  check('Gegner-/Boss-Paletten unterscheiden sich pro Welt (W1 klassisch, Rest gethemt)', variantReport[0].colors.gold !== variantReport[2].colors.gold && variantReport[0].colors.hull !== variantReport[7].colors.hull && new Set(variantReport.map((r) => r.colors.gold)).size >= 6 && new Set(variantReport.map((r) => r.colors.hull)).size >= 6, JSON.stringify(variantReport.map((r) => r.colors)));
  const variantPatterns = await page.evaluate(async () => {
    const g = window.__veyron;
    const out = [];
    g.debugGod = true; g.waves.state = 'idle'; g.hazardTimer = 99;
    for (const variant of ['bastion', 'raptor', 'hive', 'leviathan']) {
      g.enemies.clear(); g.projectiles.clearEnemyBullets(); g.flakShells.length = 0;
      g.player.forceMode('flight'); g.player.x = 0; g.player.z = 2; g.player.hull = g.player.maxHull; g.player.invulnerable = 5;
      const b = g.enemies.spawn({ kind: 'boss', x: 0, z: -8, hpMul: 1, mini: false, bossName: 'TEST ' + variant, bossVariant: variant, cycle: 4 });
      b.hittable = true; b.state = 'active'; b.z = -8; b.boss.entering = false; b.boss.phase = 1; b.boss.phaseGrace = 0;
      const fireAll = () => { b.boss.fanTimer = 0; b.boss.aimedTimer = 0; b.boss.spiralTimer = 0; b.boss.wallTimer = 0; b.boss.sporeTimer = 0; b.boss.escortTimer = 99; };
      fireAll();
      await new Promise((r) => setTimeout(r, 650));
      const p1 = g.debugState().bullets.enemy;
      g.projectiles.clearEnemyBullets();
      b.boss.phase = 2; b.boss.phaseGrace = 0; fireAll();
      await new Promise((r) => setTimeout(r, 650));
      const p2 = g.debugState().bullets.enemy;
      g.projectiles.clearEnemyBullets();
      b.boss.phase = 3; b.boss.phaseGrace = 0; fireAll();
      await new Promise((r) => setTimeout(r, 650));
      const p3 = g.debugState().bullets.enemy;
      out.push({ variant, p1, p2, p3 });
    }
    g.enemies.clear(); g.projectiles.clearEnemyBullets(); g.hazards?.clear?.();
    g.player.forceMode('flight'); g.player.invulnerable = 0; g.syncHud();
    return out;
  });
  check('Alle 4 Boss-Archetypen erzeugen in jeder Phase Angriffe (keine Fehler)', variantPatterns.length === 4 && variantPatterns.every((v) => v.p1 > 0 && v.p2 > 0 && v.p3 > 0), JSON.stringify(variantPatterns));

  console.log('13) Game Over, Highscore & Retry');
  await page.evaluate(() => window.__veyron.debugStartRun(0, 2));
  await waitState(() => window.__veyron.debugState().mode === 'playing', 4000);
  await resetArena();
  await page.evaluate(() => {
    const g = window.__veyron;
    g.debugGod = false;
    g.score = 4321;
    g.highscore = Math.max(g.highscore, 4321);
    g.saveBest();
    g.player.lives = 1;
    g.player.hull = 10;
    g.player.invulnerable = 0;
    g.player.setSecondaryLevel('shield', 0);
    g.player.shieldCharges = 0;
    g.projectiles.clear(); g.enemies.clear(); g.pickups.clear(); g.waves.state = 'idle';
    g.projectiles.spawnEnemy(g.player.x, g.player.y, g.player.z - 1.2, 0, 0, 28, 0.36, [2.2, 0.3, 1.2]);
  });
  await waitState(() => window.__veyron.debugState().mode === 'gameover', 5000);
  s = await state();
  check('Game Over nach letztem Leben', s.mode === 'gameover' && s.lives === 0, JSON.stringify({ mode: s.mode, lives: s.lives }));
  check('Game-Over-Overlay & Statistik sichtbar', !(await isHidden('#overlay-gameover')) && (await page.textContent('#stat-score')) === '004321', await page.textContent('#stat-score'));
  const storedBest = await page.evaluate(() => Number.parseInt(localStorage.getItem('veyron-best-v1') || '0', 10));
  check('Highscore in localStorage gespeichert', storedBest >= 4321, String(storedBest));
  await page.keyboard.press('Enter');
  await waitState(() => window.__veyron.debugState().mode === 'playing', 4000);
  s = await state();
  check('Retry startet gespeichertes Level mit Highscore-Erhalt', s.levelIndex === 2 && s.world === 0 && s.highscore >= 4321, JSON.stringify({ world: s.world, level: s.levelIndex, high: s.highscore }));
  check('Game-Over-Overlay wieder verborgen', await isHidden('#overlay-gameover'));
  // Tod im Bosskampf: Retry muss am Run-Anfang (Level 1) starten, nicht ein Level spaeter.
  await page.evaluate(() => window.__veyron.debugStartRun(0, 1));
  await waitState(() => window.__veyron.debugState().mode === 'playing', 4000);
  await resetArena();
  await page.evaluate(() => {
    const g = window.__veyron;
    g.debugGod = false;
    g.player.lives = 1; g.player.hull = 10; g.player.invulnerable = 0;
    g.player.setSecondaryLevel('shield', 0); g.player.shieldCharges = 0;
    g.projectiles.clear(); g.enemies.clear(); g.pickups.clear();
    g.debugJumpToStage(0, 5);
    g.waves.state = 'idle';
    g.projectiles.spawnEnemy(g.player.x, g.player.y, g.player.z - 1.2, 0, 0, 28, 0.36, [2.2, 0.3, 1.2]);
  });
  await waitState(() => window.__veyron.debugState().mode === 'gameover', 5000);
  s = await state();
  check('Game Over im Boss-Level (Level 5) angekommen', s.mode === 'gameover' && s.levelIndex === 5, JSON.stringify({ mode: s.mode, level: s.levelIndex }));
  await page.keyboard.press('Enter');
  await waitState(() => window.__veyron.debugState().mode === 'playing', 4000);
  s = await state();
  check('Retry nach Boss-Tod startet am Run-Anfang (Level 1)', s.levelIndex === 1 && s.world === 0, JSON.stringify({ world: s.world, level: s.levelIndex, mode: s.mode }));
}
