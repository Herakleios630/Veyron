export async function runCore(ctx) {
  const { page, state, waitState, isHidden, resetArena, activeDockText, check, outDir, baseUrl } = ctx;
  let s = null;

  console.log('1) Titel, Branding & kein Loadout-Menü vor dem Start');
  await page.goto(baseUrl, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => Boolean(window.__veyron && window.__veyron.debugState), null, { timeout: 30000 });
  await page.waitForTimeout(1100);
  s = await state();
  check('Titelmodus aktiv', s.mode === 'title', JSON.stringify({ mode: s.mode }));
  check('Build-Version 1.7.0', s.version === '1.7.0', String(s.version));
  check('Branding: VEYRON als Titel & Logo', (await page.title()) === 'VEYRON' && (await page.textContent('.title-logo')) === 'VEYRON' && (await page.textContent('.boot-mark')) === 'VEYRON');
  check('Titel-Overlay sichtbar, HUD verborgen', !(await isHidden('#overlay-title')) && (await isHidden('#hud')));
  check('Attract-Modus feuert (Spieler-Bolzen)', s.bullets.player > 0);
  check('Titel zeigt Fortschritt, aber keine Waffenauswahl', (await page.textContent('#title-progress')).includes('IRON FRONTIER') && !(await page.$('#title-loadout-summary')) && !(await page.$('#btn-loadout')) && !(await page.$('#overlay-loadout')));
  const freshMenu = await page.evaluate(() => { const b = document.getElementById('btn-worlds'); const shop = document.getElementById('btn-shop'); const menu = document.querySelector('.title-menu-buttons'); return { hidden: b.hidden, disabled: b.disabled, menuHidden: menu?.hidden ?? true, shopVisible: Boolean(shop) && !shop.hidden, loadoutKey: localStorage.getItem('veyron-loadout-v1'), buildKey: localStorage.getItem('veyron-build-v1'), credits: document.getElementById('title-credits-value')?.textContent ?? '' }; });
  check('Level-Auswahl verborgen, Shop sichtbar, keine Loadout-/Build-Keys', freshMenu.hidden && freshMenu.disabled && !freshMenu.menuHidden && freshMenu.shopVisible && freshMenu.loadoutKey === null && freshMenu.buildKey === null && freshMenu.credits === '0', JSON.stringify(freshMenu));
  await page.screenshot({ path: `${outDir}/01-title.png` });

  console.log('2) Erster Start, Freischaltung & Level-Auswahl');
  await page.click('#btn-start');
  await waitState(() => window.__veyron.debugState().mode === 'playing');
  await page.evaluate(() => { const g = window.__veyron; g.debugGod = true; g.player.invulnerable = 0; });
  await page.waitForTimeout(300);
  s = await state();
  check('Erster Start: Welt 1, Level 1 (Mini-Boss am Ende)', s.world === 0 && s.levelIndex === 1 && s.levelKind === 'miniboss', JSON.stringify({ world: s.world, level: s.levelIndex, kind: s.levelKind }));
  check('Start: HUD sichtbar, Titel verborgen', (await isHidden('#overlay-title')) && !(await isHidden('#hud')));
  await page.evaluate(() => window.__veyron.debugFinishStage());
  await waitState(() => { const st = window.__veyron.debugState(); return st.mode === 'playing' && st.levelIndex === 2; }, 5000);
  const progressAfterL1 = await page.evaluate(() => JSON.parse(localStorage.getItem('veyron-progress-v1') || '{}'));
  check('Level 1 abgeschlossen → Level 2 freigeschaltet & gespeichert', progressAfterL1.world === 0 && progressAfterL1.level === 2 && progressAfterL1.unlockedWorld === 0 && progressAfterL1.unlockedLevel === 2, JSON.stringify(progressAfterL1));
  await page.evaluate(() => window.__veyron.enterTitle());
  await waitState(() => window.__veyron.debugState().mode === 'title', 3000);
  await page.waitForTimeout(250);
  const unlockedMenu = await page.evaluate(() => { const b = document.getElementById('btn-worlds'); return { hidden: b.hidden, disabled: b.disabled }; });
  check('Level-Auswahl nach Freischaltung sichtbar', !unlockedMenu.hidden && !unlockedMenu.disabled && (await page.textContent('#title-progress')).includes('LEVEL 02'), JSON.stringify(unlockedMenu));
  await page.click('#btn-worlds');
  await page.waitForTimeout(250);
  check('Welten-Overlay zeigt 10 Welten mit je 10 Leveln', !(await isHidden('#overlay-worlds')) && (await page.evaluate(() => document.querySelectorAll('.world-card').length)) === 10 && (await page.evaluate(() => document.querySelectorAll('.world-level-btn').length)) === 100);
  const lockInfo = await page.evaluate(() => {
    const btns = [...document.querySelectorAll('.world-level-btn')];
    return {
      enabled: btns.filter((b) => !b.disabled).length,
      locked: btns.filter((b) => b.disabled).length,
      lockedWorlds: document.querySelectorAll('.world-card.is-locked-world').length,
      firstTwoEnabled: btns.slice(0, 2).every((b) => !b.disabled),
      thirdLocked: btns[2].disabled,
      world2Locked: document.querySelector('.world-card:nth-child(2) .world-level-btn').disabled,
    };
  });
  check('Nur Welt 1 Level 1–2 freigeschaltet, Rest gesperrt', lockInfo.enabled === 2 && lockInfo.locked === 98 && lockInfo.lockedWorlds === 9 && lockInfo.firstTwoEnabled && lockInfo.thirdLocked && lockInfo.world2Locked, JSON.stringify(lockInfo));
  await page.screenshot({ path: `${outDir}/03-worlds.png` });
  await page.click('.world-card:nth-child(1) .world-level-btn:nth-child(2)');
  await page.waitForTimeout(250);
  check('Freigeschaltetes Level wählbar (Welt 1, Level 2)', (await isHidden('#overlay-worlds')) && (await page.textContent('#title-progress')).includes('LEVEL 02'));
  await page.click('#btn-worlds');
  await page.waitForTimeout(200);
  await page.click('.world-card:nth-child(1) .world-level-btn:nth-child(1)');
  await page.waitForTimeout(250);
  s = await state();
  check('Zurück auf Welt 1, Level 1 (Freischaltung bleibt)', (await page.textContent('#title-progress')).includes('LEVEL 01') && s.unlockedWorld === 0 && s.unlockedLevel === 2, JSON.stringify({ prog: await page.textContent('#title-progress'), unlocked: [s.unlockedWorld, s.unlockedLevel] }));

  console.log('2b) Credits & Shop: Schiff-Skins kaufen, ausrüsten, sperren');
  await page.evaluate(() => { const g = window.__veyron; g.enterTitle(); });
  await waitState(() => window.__veyron.debugState().mode === 'title', 3000);
  const shopBase = (await state()).credits;
  const shopFull = shopBase + 400;
  const shopAfterBuyCredits = shopBase + 150;
  await page.evaluate(() => window.__veyron.debugAddCredits(400));
  check('Credits werden angezeigt (HUD + Titel)', (await page.textContent('#title-credits-value')) === String(shopFull) && (await page.textContent('#credits-value')) === String(shopFull), JSON.stringify({ title: await page.textContent('#title-credits-value'), hud: await page.textContent('#credits-value') }));
  await page.click('#btn-shop'); await page.waitForTimeout(250);
  check('Shop-Overlay zeigt 6 Skin-Karten', !(await isHidden('#overlay-shop')) && (await page.evaluate(() => document.querySelectorAll('.shop-card').length)) === 6 && (await page.textContent('#shop-credits')) === String(shopFull));
  const shopInit = await page.evaluate(() => ({
    arcticBuy: !document.querySelector('.shop-action[data-skin-id="arctic"]')?.disabled,
    gildedLocked: Boolean(document.querySelector('.shop-action[data-skin-id="gilded"]')?.disabled),
    classicActive: document.querySelector('.shop-action[data-skin-id="classic"]')?.textContent === 'AKTIV',
  }));
  check('Shop: Arctic kaufbar, Gilded gesperrt, Classic aktiv', shopInit.arcticBuy && shopInit.gildedLocked && shopInit.classicActive, JSON.stringify(shopInit));
  await page.screenshot({ path: `${outDir}/02c-shop.png` });
  await page.click('.shop-action[data-skin-id="arctic"]'); await page.waitForTimeout(220);
  s = await state();
  const shopAfterBuy = await page.evaluate(() => ({
    activeId: document.querySelector('.shop-action.is-active')?.getAttribute('data-skin-id') ?? '',
    shopCredits: document.getElementById('shop-credits').textContent ?? '',
    shopKey: JSON.parse(localStorage.getItem('veyron-shop-v1') || '{}'),
    creditsKey: localStorage.getItem('veyron-credits-v1'),
  }));
  check('Skin kaufen: 250 CR abgezogen, ausgerüstet & gespeichert', s.equippedSkin === 'arctic' && s.ownedSkins.includes('arctic') && s.credits === shopAfterBuyCredits && shopAfterBuy.shopCredits === String(shopAfterBuyCredits) && shopAfterBuy.activeId === 'arctic' && shopAfterBuy.shopKey.equipped === 'arctic' && shopAfterBuy.creditsKey === String(shopAfterBuyCredits), JSON.stringify({ s: { skin: s.equippedSkin, owned: s.ownedSkins, credits: s.credits }, ui: shopAfterBuy }));
  await page.click('.shop-action[data-skin-id="classic"]'); await page.waitForTimeout(220);
  s = await state();
  check('Gekauften Skin wechseln (Classic ausrüsten)', s.equippedSkin === 'classic' && s.credits === shopAfterBuyCredits && (await page.evaluate(() => JSON.parse(localStorage.getItem('veyron-shop-v1') || '{}').equipped)) === 'classic', JSON.stringify({ skin: s.equippedSkin, credits: s.credits }));
  await page.click('.shop-action[data-skin-id="arctic"]'); await page.waitForTimeout(220);
  s = await state();
  check('Arctic wieder ausrüsten ohne weitere Kosten', s.equippedSkin === 'arctic' && s.credits === shopAfterBuyCredits && (await page.evaluate(() => document.querySelector('.shop-action.is-active')?.getAttribute('data-skin-id'))) === 'arctic', JSON.stringify({ skin: s.equippedSkin, credits: s.credits }));
  await page.click('#btn-shop-back'); await page.waitForTimeout(200);
  check('Shop schließen führt zum Titel zurück', (await isHidden('#overlay-shop')) && !(await isHidden('#overlay-title')));

  console.log('3) Kompaktes HUD, langes Level & Run-Loadout');
  await page.click('#btn-start');
  await waitState(() => window.__veyron.debugState().mode === 'playing');
  await page.evaluate(() => { const g = window.__veyron; g.debugGod = true; g.player.invulnerable = 0; });
  await page.waitForTimeout(2300);
  s = await state();
  check('Welt 1 / Level 1 aktiv (Iron Frontier, Mini-Boss am Ende)', s.world === 0 && s.levelIndex === 1 && s.levelKind === 'miniboss' && s.zoneName === 'IRON FRONTIER', JSON.stringify({ world: s.world, level: s.levelIndex, kind: s.levelKind, zone: s.zoneName }));
  check('Level deutlich länger (Welt 1: 48–51 s vor dem Boss)', s.stageDuration >= 48 && s.stageDuration <= 51, String(s.stageDuration));
  check('Level läuft & spawnt Gegner', s.stageTime > 1 && s.enemies > 0, JSON.stringify({ time: s.stageTime, enemies: s.enemies }));
  check('HUD zeigt WELT 01 · LEVEL 01', (await page.textContent('#wave-value')) === 'WELT 01 · LEVEL 01', await page.textContent('#wave-value'));
  const hudLayout = await page.evaluate(() => {
    const rect = (sel) => { const node = document.querySelector(sel); if (!node) return null; const r = node.getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right), width: Math.round(r.width), height: Math.round(r.height) }; };
    const combo = document.getElementById('combo');
    const secondary = document.getElementById('secondary-dock');
    return {
      top: rect('.hud-top'), dock: rect('#weapon-switch'), score: rect('.hud-score'), wave: rect('.hud-wave'), status: rect('.hud-status'),
      comboParent: combo?.parentElement?.className ?? '', comboHidden: combo?.classList.contains('is-hidden') ?? false,
      secondaryParent: secondary?.closest('.hud-status') ? 'hud-status' : (secondary?.parentElement?.className ?? ''),
      vw: innerWidth, vh: innerHeight,
    };
  });
  check('Oberes HUD kompakt (< 16 % der Höhe)', hudLayout.top.bottom <= hudLayout.vh * 0.16, JSON.stringify(hudLayout.top));
  check('Kompakter Waffen-Umschalter unten am Bildschirmrand', hudLayout.dock.top >= hudLayout.vh * 0.85 && hudLayout.dock.bottom >= hudLayout.vh - 40, JSON.stringify(hudLayout.dock));
  check('Kombo & Sekundäranzeige kompakt im HUD (keine Overlays)', hudLayout.comboParent.includes('hud-score') && hudLayout.comboHidden && hudLayout.secondaryParent === 'hud-status', JSON.stringify({ combo: hudLayout.comboParent, sec: hudLayout.secondaryParent }));
  const dockInfo = await page.evaluate(() => ({
    switchExists: Boolean(document.getElementById('weapon-switch')),
    oldDockExists: Boolean(document.getElementById('loadout-dock')),
    switchText: document.getElementById('weapon-switch')?.textContent ?? '',
    switchDisabled: document.getElementById('weapon-switch')?.disabled ?? false,
    pips: [...document.querySelectorAll('#weapon-switch .ws-pips i')].map((p) => ({ occupied: p.classList.contains('is-occupied'), active: p.classList.contains('is-active'), empty: p.classList.contains('is-empty') })),
    secondary: [...document.querySelectorAll('.secondary-chip')].map((b) => ({ text: b.textContent ?? '', empty: b.classList.contains('is-empty') })),
  }));
  check('Kompakter Waffen-Umschalter: 1 von 3 Plätzen belegt, 2 frei', dockInfo.switchExists && !dockInfo.oldDockExists && dockInfo.switchText.length > 3 && dockInfo.switchDisabled && dockInfo.pips.length === 3 && dockInfo.pips[0].occupied && dockInfo.pips[0].active && !dockInfo.pips[0].empty && dockInfo.pips[1].empty && !dockInfo.pips[1].occupied && dockInfo.pips[2].empty, JSON.stringify(dockInfo));
  check('HUD zeigt 3 Sekundär-Slots (1 belegt, 2 FREI)', dockInfo.secondary.length === 3 && !dockInfo.secondary[0].empty && dockInfo.secondary[0].text.length > 2 && dockInfo.secondary[1].empty && dockInfo.secondary[2].empty, JSON.stringify(dockInfo.secondary));
  const lives5 = await page.evaluate(async () => {
    const g = window.__veyron;
    g.player.lives = 5; g.hud.setLives(5);
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    const text = document.getElementById('lives-value')?.textContent ?? '';
    g.player.lives = 3; g.hud.setLives(3);
    return { text, hearts: (text.match(/♥/g) ?? []).length };
  });
  check('HUD zeigt bis zu 5 Leben mit eigenem Herz-Icon', lives5.hearts === 5 && !lives5.text.includes('◆'), JSON.stringify(lives5));
  const activeP = s.primarySlots.find(Boolean);
  const activeS = s.secondarySlots.find(Boolean);
  check('Run startet mit 1 Kern-Primärwaffe & 1 Kern-Sekundärwaffe', s.primaryCount === 1 && s.secondaryCount === 1 && s.primarySlots.filter(Boolean).length === 1 && s.secondarySlots.filter(Boolean).length === 1 && ['pulse', 'scatter', 'lance'].includes(activeP) && ['missile', 'drone', 'shield'].includes(activeS), JSON.stringify({ p: s.primarySlots, s: s.secondarySlots }));
  check('Baseline Welt 1: nur die 2 Startwaffen auf Stufe 1', s.runBaselinePrimary === 1 && s.runBaselineSecondary === 1 && Object.values(s.weaponLevels).filter((v) => v > 0).length === 1 && Object.values(s.secondaryLevels).filter((v) => v > 0).length === 1 && s.weaponLevel === 1, JSON.stringify({ wl: s.weaponLevels, sl: s.secondaryLevels }));
  await page.evaluate(() => { const g = window.__veyron; g.combo = 5; g.comboTimer = 2; g.syncHud(); });
  await page.waitForTimeout(120);
  const comboBox = await page.evaluate(() => {
    const combo = document.getElementById('combo');
    const r = combo.getBoundingClientRect();
    const sc = document.querySelector('.hud-score').getBoundingClientRect();
    const top = document.querySelector('.hud-top').getBoundingClientRect();
    return { hidden: combo.classList.contains('is-hidden'), text: combo.textContent ?? '', inside: r.left >= sc.left - 2 && r.right <= sc.right + 2 && r.top >= sc.top - 2 && r.bottom <= sc.bottom + 2, headerFrac: top.bottom / innerHeight };
  });
  check('Kombo-Anzeige überdeckt das Spielfeld nicht (im Score-Feld)', !comboBox.hidden && comboBox.inside && comboBox.headerFrac < 0.16, JSON.stringify(comboBox));
  await page.evaluate(() => {
    const g = window.__veyron;
    g.score = 0; g.kills = 0; g.combo = 0; g.comboTimer = 0; g.syncHud();
    for (const dx of [-1, 0, 1]) g.enemies.spawn({ kind: 'wasp', x: g.player.x + dx, z: -5.5, hpMul: 0.2, amplitude: 0, strafeAmp: 0, cycle: 1 });
  });
  await page.keyboard.down('Space');
  try { await waitState(() => { const st = window.__veyron.debugState(); return st.shots > 0 && st.score > 0; }, 5000); } catch { /* Prüfung unten schlägt fehl */ }
  s = await state();
  await page.keyboard.up('Space');
  check('Spieler-Bolzen fliegen & Score steigt', s.shots > 0 && s.score > 0, JSON.stringify({ shots: s.shots, bullets: s.bullets, score: s.score }));
  await page.screenshot({ path: `${outDir}/04-action.png` });
  const rolled = [];
  for (let i = 0; i < 6; i++) {
    await page.evaluate(() => window.__veyron.debugStartRun(0, 1));
    await waitState(() => window.__veyron.debugState().mode === 'playing', 3000);
    await page.waitForTimeout(120);
    rolled.push(await page.evaluate(() => { const st = window.__veyron.debugState(); return { p: st.primarySlots.find((id) => id !== null) ?? '', s: st.secondarySlots.find((id) => id !== null) ?? '', pc: st.primaryCount, sc: st.secondaryCount }; }));
  }
  check('Jeder Run lost eine andere 1+1-Startwaffe aus', new Set(rolled.map((r) => r.p)).size > 1 || new Set(rolled.map((r) => r.s)).size > 1, JSON.stringify(rolled));
  check('Alle Runs starten mit genau 1 Primär- & 1 Sekundärwaffe', rolled.every((r) => r.pc === 1 && r.sc === 1 && ['pulse', 'scatter', 'lance'].includes(r.p) && ['missile', 'drone', 'shield'].includes(r.s)), JSON.stringify(rolled));

  console.log('4) Bewegung & Primär-Slot-Wechsel');
  await resetArena();
  await page.evaluate(() => { const g = window.__veyron; g.debugSetLoadout(['pulse'], ['missile']); g.debugSelectPrimary(0); g.player.x = 0; g.player.z = 2; g.player.invulnerable = 0; g.syncHud(); });
  await page.waitForTimeout(140);
  await page.keyboard.press('Digit2'); await page.waitForTimeout(130);
  s = await state();
  const emptyInfo = await page.evaluate(() => ({ disabled: document.getElementById('weapon-switch')?.disabled ?? false, pips: [...document.querySelectorAll('#weapon-switch .ws-pips i')].map((p) => p.classList.contains('is-occupied')) }));
  check('Freie Slots sind gesperrt (Taste 2 & Umschalter inaktiv)', s.activeSlot === 0 && s.weapon === 'pulse' && s.primaryCount === 1 && emptyInfo.disabled && emptyInfo.pips.filter(Boolean).length === 1, JSON.stringify({ slot: s.activeSlot, emptyInfo }));
  await page.evaluate(() => { const g = window.__veyron; g.debugSetLoadout(['pulse', 'scatter', 'arc'], ['missile', 'drone', 'shield']); g.debugSelectPrimary(0); g.player.x = 0; g.player.z = 2; g.player.invulnerable = 0; g.syncHud(); });
  await page.waitForTimeout(140);
  const x0 = (await state()).playerX;
  await page.keyboard.down('KeyD'); await page.waitForTimeout(420); await page.keyboard.up('KeyD');
  const xRight = (await state()).playerX;
  await page.keyboard.down('KeyA'); await page.waitForTimeout(900); await page.keyboard.up('KeyA');
  const xLeft = (await state()).playerX;
  check('Bewegung nach rechts (D)', xRight > x0 + 2.2, `${x0} -> ${xRight}`);
  check('Bewegung nach links (A)', xLeft < -2.5, `${xRight} -> ${xLeft}`);
  await page.keyboard.press('Digit2'); await page.waitForTimeout(150);
  s = await state();
  check('Taste 2 wechselt auf Primär-Slot 2 (STREU)', s.activeSlot === 1 && s.weapon === 'scatter' && s.weaponLevel === 1 && (await activeDockText()).includes('STREU') && (await activeDockText()).includes('I'), JSON.stringify({ slot: s.activeSlot, weapon: s.weapon, dock: await activeDockText() }));
  await page.click('#weapon-switch'); await page.waitForTimeout(150);
  s = await state();
  check('Klick auf den Waffen-Umschalter wechselt auf Slot 3 (BLITZ)', s.activeSlot === 2 && s.weapon === 'arc' && (await activeDockText()).includes('BLITZ') && (await activeDockText()).includes('I'), JSON.stringify({ slot: s.activeSlot, weapon: s.weapon, dock: await activeDockText() }));
  await page.click('#weapon-switch'); await page.waitForTimeout(150);
  s = await state();
  check('Waffen-Umschalter springt zyklisch zurück auf Slot 1 (PULS)', s.activeSlot === 0 && s.weapon === 'pulse' && (await activeDockText()).includes('PULS'), JSON.stringify({ slot: s.activeSlot, weapon: s.weapon }));
  check('Waffen-Slots behalten ihre Stufen (kein Tausch/Verlust)', s.weaponLevels.pulse === 1 && s.weaponLevels.scatter === 1 && s.weaponLevels.arc === 1, JSON.stringify(s.weaponLevels));
  await page.keyboard.press('Digit1'); await page.waitForTimeout(120);

  console.log('4b) Transformation: Flug <-> Boden, Ziel-Domänen & Boss-Phasen');
  await resetArena();
  await page.evaluate(() => {
    const g = window.__veyron;
    g.debugGod = true;
    g.debugSetLoadout(['pulse', 'scatter', 'arc'], ['missile', 'drone', 'shield']);
    g.player.x = 0; g.player.z = 2; g.player.forceMode('flight'); g.player.invulnerable = 0; g.player.modeCooldown = 0; g.syncHud();
  });
  await page.waitForTimeout(150);
  const modeStart = await page.evaluate(() => {
    const g = window.__veyron;
    return {
      mode: g.debugState().playerMode,
      button: Boolean(document.getElementById('mode-switch')),
      label: document.querySelector('#mode-switch .ms-label')?.textContent ?? '',
      groundVisible: g.player.model.groundGroup.visible,
    };
  });
  check('Start im Flugmodus mit sichtbarem Modus-Button (FLUG)', modeStart.button && modeStart.mode === 'flight' && modeStart.label === 'FLUG' && !modeStart.groundVisible, JSON.stringify(modeStart));

  await page.evaluate(() => { const g = window.__veyron; g.player.x = 0; g.player.z = 2; g.player.forceMode('flight'); });
  await page.keyboard.down('KeyD'); await page.waitForTimeout(430); await page.keyboard.up('KeyD');
  const flightDx = (await state()).playerX;
  await page.evaluate(() => { const g = window.__veyron; g.player.x = 0; g.player.z = 2; g.player.forceMode('ground'); });
  await page.keyboard.down('KeyD'); await page.waitForTimeout(430); await page.keyboard.up('KeyD');
  const groundDx = (await state()).playerX;
  check('Bodenmodus ist langsamer als Flugmodus', groundDx > 1.5 && groundDx < flightDx * 0.82, `flight=${flightDx.toFixed(2)} ground=${groundDx.toFixed(2)}`);

  await page.evaluate(() => { const g = window.__veyron; g.player.x = 0; g.player.z = 2; g.player.forceMode('flight'); g.player.modeCooldown = 0; g.player.invulnerable = 0; g.syncHud(); });
  await page.keyboard.press('KeyF'); await page.waitForTimeout(140);
  s = await state();
  const groundUi = await page.evaluate(() => { const g = window.__veyron; return { label: document.querySelector('#mode-switch .ms-label')?.textContent ?? '', cls: document.getElementById('mode-switch')?.className ?? '', groundVisible: g.player.model.groundGroup.visible, flightVisible: g.player.model.thrusters.some((t) => t.visible) }; });
  check('F transformiert in den Bodenmodus (Modell, HUD, Unverwundbarkeit, Cooldown)', s.playerMode === 'ground' && s.modeCooldown > 0 && s.invulnerable > 0 && groundUi.label === 'BODEN' && groundUi.cls.includes('is-ground') && groundUi.groundVisible && !groundUi.flightVisible, JSON.stringify({ mode: s.playerMode, cd: s.modeCooldown, inv: s.invulnerable, ui: groundUi }));
  await page.keyboard.press('KeyF'); await page.waitForTimeout(140);
  s = await state();
  check('Transformations-Cooldown blockiert sofortiges Zurückwechseln', s.playerMode === 'ground' && s.modeCooldown > 0, JSON.stringify({ mode: s.playerMode, cd: s.modeCooldown }));
  await page.waitForTimeout(1200);
  await page.keyboard.press('KeyF'); await page.waitForTimeout(160);
  s = await state();
  check('Nach Cooldown transformiert F zurück in den Flugmodus', s.playerMode === 'flight' && (await page.textContent('#mode-switch .ms-label')) === 'FLUG' && !(await page.evaluate(() => window.__veyron.player.model.groundGroup.visible)), JSON.stringify({ mode: s.playerMode }));

  await page.evaluate(() => {
    const g = window.__veyron;
    g.debugGod = true; g.waves.state = 'idle'; g.enemies.clear(); g.projectiles.clear(); g.pickups.clear();
    g.player.x = 0; g.player.z = 2; g.player.forceMode('ground'); g.player.invulnerable = 0; g.syncHud();
    g.enemies.spawn({ kind: 'turret', x: -2.8, z: -7, hoverZ: -7, hoverTime: 20, hpMul: 3.2, cycle: 0 });
    g.enemies.spawn({ kind: 'tank', x: 2.8, z: -8.5, strafeAmp: 0, strafeFreq: 0.75, hpMul: 3.2, cycle: 0 });
    g.debugSpawnHazard('barricade', 0.4, -8.2);
    g.debugSpawnHazard('arc', -4.8, -9.0);
  });
  await page.waitForTimeout(380);
  await page.screenshot({ path: `${outDir}/04b-ground-mode.png` });
  const domainTest = await page.evaluate(() => {
    const g = window.__veyron;
    g.waves.state = 'idle'; g.enemies.clear(); g.hazards.clear();
    const t = g.enemies.spawn({ kind: 'turret', x: -3, z: -4, hpMul: 2, cycle: 0, armor: 0 });
    const w = g.enemies.spawn({ kind: 'wasp', x: 3, z: -4, hpMul: 2, cycle: 0, armor: 0 });
    const t0 = t.hp; const w0 = w.hp;
    const r1 = g.enemies.hitEnemy(t, 10, 1, 5, -4, 'flight'); const t1 = t.hp;
    const r2 = g.enemies.hitEnemy(t, 10, 1, 5, -4, 'ground'); const t2 = t.hp;
    const r3 = g.enemies.hitEnemy(w, 10, 1, 5, -4, 'ground'); const w1 = w.hp;
    const r4 = g.enemies.hitEnemy(w, 10, 1, 5, -4, 'flight'); const w2 = w.hp;
    return { r1, t0, t1, r2, t2, r3, w0, w1, r4, w2, surfaceDomain: t.domain, airDomain: w.domain };
  });
  check('Oberflächenziele sind nur im Bodenmodus verwundbar (Flug = immun)', domainTest.surfaceDomain === 'surface' && domainTest.r1 === 'immune' && domainTest.t1 === domainTest.t0 && domainTest.r2 === 'hit' && Math.abs(domainTest.t0 - domainTest.t2 - 10) < 0.01, JSON.stringify(domainTest));
  check('Luftziele im Bodenmodus nur 35 % Schaden, im Flugmodus voll', domainTest.airDomain === 'air' && domainTest.r3 === 'hit' && Math.abs(domainTest.w0 - domainTest.w1 - 3.5) < 0.01 && domainTest.r4 === 'hit' && Math.abs(domainTest.w1 - domainTest.w2 - 10) < 0.01, JSON.stringify(domainTest));
  const visibleInfo = await page.evaluate(() => {
    const g = window.__veyron;
    g.waves.state = 'idle'; g.enemies.clear(); g.projectiles.clearEnemyBullets();
    g.enemies.spawn({ kind: 'wasp', x: -3, z: -6, hpMul: 1, cycle: 0 });
    g.enemies.spawn({ kind: 'turret', x: 3, z: -6, hpMul: 1, cycle: 0, hoverZ: -6 });
    g.projectiles.spawnEnemy(0, 6.2, -5, 0, 0, 14, 0.34, [2.6, 1.0, 0.3]);
    g.projectiles.spawnEnemy(1, 5.6, -5, 0, 0, 12, 0.34, [2.6, 1.0, 0.3], 1, true);
    return new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve({
      markers: g.enemies.markerMesh.count,
      orbsHalo: g.projectiles.enemyHaloMesh.count,
      shellsHalo: g.projectiles.shellHaloMesh.count,
      orbs: g.projectiles.enemyMesh.count,
      shells: g.projectiles.shellMesh.count,
    }))));
  });
  check('Gegner- & Projektil-Sichtbarkeit: Domänen-Ringe + Leucht-Halos aktiv', visibleInfo.markers >= 2 && visibleInfo.orbs >= 1 && visibleInfo.shells >= 1 && visibleInfo.orbsHalo >= 1 && visibleInfo.shellsHalo >= 1, JSON.stringify(visibleInfo));
  const armorTest = await page.evaluate(() => {
    const g = window.__veyron;
    g.waves.state = 'idle'; g.enemies.clear(); g.projectiles.clearEnemyBullets();
    const e1 = g.enemies.spawn({ kind: 'wasp', x: 0, z: -4, hpMul: 5, armor: 100, cycle: 0 }); e1.hp = 1000;
    const r1 = g.enemies.hitEnemy(e1, 100, 1, 5, -4, 'flight', 0); const h1 = e1.hp;
    g.enemies.clear();
    const e2 = g.enemies.spawn({ kind: 'wasp', x: 0, z: -4, hpMul: 5, armor: 100, cycle: 0 }); e2.hp = 1000;
    const r2 = g.enemies.hitEnemy(e2, 100, 1, 5, -4, 'flight', 0.5); const h2 = e2.hp;
    g.enemies.clear();
    return { r1, h1, r2, h2 };
  });
  check('Rüstung: hyperbolische Reduktion (100 Rüstung = 50 %, 50 % Penetration = 66,7 Schaden)', armorTest.r1 === 'hit' && Math.abs((1000 - armorTest.h1) - 50) < 0.01 && armorTest.r2 === 'hit' && Math.abs((1000 - armorTest.h2) - 66.67) < 0.05, JSON.stringify(armorTest));
  const tuningTest = await page.evaluate(() => {
    const g = window.__veyron;
    const before = g.debugGetBalanceTuning();
    g.debugSetBalanceTuning({ armorK: 200, worldHpScale: 1.1 });
    const mid = g.debugGetBalanceTuning();
    const reset = g.debugResetBalanceTuning();
    return { beforeK: before.armorK, midK: mid.armorK, midHp: mid.worldHpScale, resetK: reset.armorK, resetHp: reset.worldHpScale };
  });
  check('Balancing-Tuning zur Laufzeit setzbar und rücksetzbar (Simulations-API)', tuningTest.beforeK === 100 && tuningTest.midK === 200 && tuningTest.midHp === 1.1 && tuningTest.resetK === 100 && tuningTest.resetHp === 1, JSON.stringify(tuningTest));
  await page.evaluate(() => {
    const g = window.__veyron;
    g.debugSetLoadout(['pulse', 'scatter', 'arc'], ['missile', 'drone', 'shield']);
    for (const id of ['pulse', 'scatter', 'arc']) g.player.setWeaponLevel(id, 4);
    for (const id of ['missile', 'drone', 'shield']) g.player.setSecondaryLevel(id, 4);
    g.player.setOverdriveLevel(3);
    g.waves.state = 'idle';
  });
  await page.waitForTimeout(140);
  s = await state();
  check('Adaptive Rüstung (Überhang gedeckelt) & Rüstungsdurchdringung skalieren mit Ausrüstung/Overdrive', s.enemyArmorScale > 1.05 && s.enemyArmorScale <= 1.25 && s.armorPenetration >= 0.17 && s.armorPenetration <= 0.19, JSON.stringify({ scale: s.enemyArmorScale, pen: s.armorPenetration }));

  const bossDomain = await page.evaluate(() => {
    const g = window.__veyron;
    g.enemies.clear(); g.player.forceMode('flight');
    const b = g.enemies.spawn({ kind: 'boss', x: 0, z: -8, hpMul: 1, mini: true, bossName: 'TESTBOSS', armor: 0 });
    b.hittable = true; b.boss.entering = false; b.state = 'active'; b.z = -8;
    const res = {};
    res.weak = [...b.boss.weakDomains];
    res.p1 = g.enemies.requiredMode(b);
    res.flight1 = g.enemies.hitEnemy(b, 10, 0, 7, -8, 'flight'); res.hp1 = b.hp;
    res.ground1 = g.enemies.hitEnemy(b, 10, 0, 7, -8, 'ground'); res.hp2 = b.hp;
    b.boss.phase = 2;
    res.p2 = g.enemies.requiredMode(b);
    res.ground2 = g.enemies.hitEnemy(b, 10, 0, 7, -8, 'ground'); res.hp3 = b.hp;
    res.flight2 = g.enemies.hitEnemy(b, 10, 0, 7, -8, 'flight'); res.hp4 = b.hp;
    b.boss.phase = 1; b.hp = 12000;
    res.weakHit = g.enemies.hitEnemy(b, 10, 0, 7, b.z + b.radius * 0.6, 'ground'); res.hpWeak = b.hp;
    return res;
  });
  check('Boss-Phasen fordern Moduswechsel (Phase I Boden, Phase II Flug)', bossDomain.weak.join(',') === 'surface,air' && bossDomain.p1 === 'ground' && bossDomain.flight1 === 'immune' && bossDomain.hp1 === 12000 && bossDomain.ground1 === 'hit' && bossDomain.hp2 === 11990 && bossDomain.p2 === 'flight' && bossDomain.ground2 === 'immune' && bossDomain.hp3 === 11990 && bossDomain.flight2 === 'hit' && bossDomain.hp4 === 11980, JSON.stringify(bossDomain));
  check('Boss-Schwachstelle (Frontkern) verdoppelt den Schaden', bossDomain.weakHit === 'hit' && bossDomain.hpWeak === 11980, JSON.stringify({ result: bossDomain.weakHit, hp: bossDomain.hpWeak }));

  await resetArena();
  await page.evaluate(() => {
    const g = window.__veyron;
    g.debugGod = false; g.waves.state = 'idle'; g.enemies.clear(); g.projectiles.clearEnemyBullets(); g.pickups.clear(); g.hazards.clear();
    g.debugSetLoadout(['pulse'], ['missile']);
    g.player.forceMode('flight'); g.player.x = 0; g.player.z = 2; g.player.hull = g.player.maxHull; g.player.invulnerable = 0; g.player.alive = true; g.syncHud();
    g.debugSpawnHazard('barricade', g.player.x, g.player.z);
  });
  await page.waitForTimeout(240);
  s = await state();
  check('Bodenhindernis trifft im Flugmodus nicht (Flug überfliegt es)', s.hull === s.hullMax, JSON.stringify({ hull: s.hull, max: s.hullMax }));
  await page.evaluate(() => { const g = window.__veyron; g.hazards.clear(); g.player.hull = g.player.maxHull; g.player.invulnerable = 0; g.player.forceMode('ground'); g.player.x = 0; g.player.z = 2; g.debugSpawnHazard('barricade', g.player.x, g.player.z); });
  await page.waitForTimeout(240);
  s = await state();
  check('Bodenhindernis trifft im Bodenmodus (12 Schaden)', Math.abs(s.hullMax - s.hull - 12) < 0.01, JSON.stringify({ hull: s.hull, max: s.hullMax }));
  await page.evaluate(() => { const g = window.__veyron; g.hazards.clear(); g.player.hull = g.player.maxHull; g.player.invulnerable = 0; g.player.forceMode('ground'); g.player.x = 0; g.player.z = 2; g.debugSpawnHazard('arc', g.player.x, g.player.z); });
  await page.waitForTimeout(240);
  s = await state();
  check('Luftsperre trifft im Bodenmodus nicht (Boden fährt darunter)', s.hull === s.hullMax, JSON.stringify({ hull: s.hull, max: s.hullMax }));
  await page.evaluate(() => { const g = window.__veyron; g.hazards.clear(); g.player.hull = g.player.maxHull; g.player.invulnerable = 0; g.player.forceMode('flight'); g.player.x = 0; g.player.z = 2; g.debugSpawnHazard('arc', g.player.x, g.player.z); });
  await page.waitForTimeout(240);
  s = await state();
  check('Luftsperre trifft im Flugmodus (12 Schaden)', Math.abs(s.hullMax - s.hull - 12) < 0.01, JSON.stringify({ hull: s.hull, max: s.hullMax }));
  await page.evaluate(() => { const g = window.__veyron; g.hazards.clear(); g.debugGod = true; g.player.forceMode('flight'); g.player.hull = g.player.maxHull; g.player.invulnerable = 0; g.syncHud(); });

  await resetArena();
  await page.evaluate(() => { const g = window.__veyron; g.debugGod = true; g.debugJumpToStage(0, 1); });
  await page.waitForFunction(() => window.__veyron.enemies.enemies.some((e) => e.state === 'active' && (e.kind === 'turret' || e.kind === 'tank')), null, { timeout: 11000, polling: 100 });
  await page.waitForTimeout(140);
  const surfaceWave = await page.evaluate(() => {
    const g = window.__veyron;
    const enemies = g.enemies.enemies.filter((e) => e.state === 'active' && (e.kind === 'turret' || e.kind === 'tank'));
    return {
      count: enemies.length,
      domains: enemies.map((e) => e.domain),
      recommended: document.getElementById('mode-switch')?.classList.contains('is-required') ?? false,
      mode: g.debugState().playerMode,
    };
  });
  check('Oberflächen-Gegner erscheinen natürlich im Level & HUD empfiehlt Bodenmodus', surfaceWave.count >= 1 && surfaceWave.domains.every((d) => d === 'surface') && surfaceWave.recommended && surfaceWave.mode === 'flight', JSON.stringify(surfaceWave));

  await resetArena();
  await page.evaluate(() => {
    const g = window.__veyron;
    g.debugGod = true; g.waves.state = 'idle'; g.enemies.clear(); g.projectiles.clearEnemyBullets(); g.pickups.clear();
    g.player.forceMode('ground'); g.player.x = 0; g.player.z = 2; g.player.invulnerable = 0;
    g.enemies.spawn({ kind: 'turret', x: 0, z: -8, hoverZ: -8, hoverTime: 20, hpMul: 5, cycle: 0, bulletSpeedMul: 1 });
  });
  await page.waitForFunction(() => window.__veyron.projectiles.enemyBullets.some((b) => b.surface), null, { timeout: 3500, polling: 60 });
  const shellInfo = await page.evaluate(() => {
    const g = window.__veyron;
    const list = g.projectiles.enemyBullets.filter((b) => b.surface);
    return { count: list.length, maxSpeed: Math.max(...list.map((b) => Math.hypot(b.vx, b.vz))), shells: g.projectiles.shellMesh.count, orbs: g.projectiles.enemyMesh.count };
  });
  check('Bodengeschütze feuern langsame, als Tracer gerenderte Geschosse', shellInfo.count >= 1 && shellInfo.maxSpeed <= 14.2 && shellInfo.shells >= shellInfo.count && shellInfo.orbs === 0, JSON.stringify(shellInfo));

  console.log('8b) v1.7.0: Kernfläche, Modi-Verteidigung, Elite/Support, Fokus, Gefahren');
  const coreSmall = await page.evaluate(() => {
    const g = window.__veyron;
    g.waves.state = 'idle'; g.enemies.clear(); g.projectiles.clearEnemyBullets();
    const b = g.enemies.spawn({ kind: 'boss', x: 0, z: -8, hpMul: 1, mini: true, bossName: 'CORE', armor: 0 });
    b.hittable = true; b.boss.entering = false; b.boss.phase = 1; b.boss.weakOffsetX = 0; b.maxHp = 1000; b.hp = 1000; b.state = 'active';
    const off = g.enemies.hitEnemy(b, 10, 1.6, 7, b.z + b.radius * 0.6, 'ground', 1); const hpOff = b.hp;
    const on = g.enemies.hitEnemy(b, 10, 0, 7, b.z + b.radius * 0.6, 'ground', 1); const hpOn = b.hp;
    const weak = g.debugState().weakHits;
    g.enemies.clear();
    return { off, hpOff, on, hpOn, weak };
  });
  check('Schwachpunkt begrenzt auf sichtbare Kernfläche (außen normal, Kern 2×)', coreSmall.off === 'hit' && coreSmall.hpOff === 990 && coreSmall.on === 'hit' && coreSmall.hpOn === 970 && coreSmall.weak >= 1, JSON.stringify(coreSmall));

  await resetArena();
  const modeDef = await page.evaluate(async () => {
    const g = window.__veyron;
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    g.debugGod = false; g.waves.state = 'idle'; g.enemies.clear(); g.projectiles.clearEnemyBullets(); g.hazards.clear();
    g.player.forceMode('ground'); g.player.x = 0; g.player.z = 2; g.player.hull = g.player.maxHull; g.player.invulnerable = 0; g.player.alive = true;
    g.projectiles.spawnEnemy(g.player.x, g.player.y, g.player.z, 0, 0, 0, 0.36, [2.2, 0.3, 1.2], 1, false);
    await wait(150);
    const groundAirDelta = g.player.maxHull - g.player.hull;
    g.player.invulnerable = 0; g.player.hull = g.player.maxHull; g.player.forceMode('flight');
    g.projectiles.spawnEnemy(g.player.x, g.player.y, g.player.z, 0, 0, 0, 0.36, [2.2, 0.3, 1.2], 1, true);
    await wait(150);
    const flightSurfaceDelta = g.player.maxHull - g.player.hull;
    g.projectiles.clearEnemyBullets(); g.player.invulnerable = 0; g.player.hull = g.player.maxHull; g.debugGod = true;
    return { groundAirDelta, flightSurfaceDelta };
  });
  check('Modi-Verteidigung: Boden −25 % Luftbeschuss, Flug −40 % Oberflächenbeschuss', Math.abs(modeDef.groundAirDelta - 13.5) < 0.01 && Math.abs(modeDef.flightSurfaceDelta - 10.8) < 0.01, JSON.stringify(modeDef));

  await resetArena();
  const respawnBoss = await page.evaluate(async () => {
    const g = window.__veyron;
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    g.debugGod = false; g.waves.state = 'idle'; g.enemies.clear(); g.projectiles.clearEnemyBullets(); g.hazards.clear();
    const b = g.enemies.spawn({ kind: 'boss', x: 0, z: -8, hpMul: 1, mini: true, bossName: 'RSP', armor: 0 });
    b.hittable = true; b.boss.entering = false; b.boss.phase = 1; b.boss.phaseGrace = 99; b.state = 'active'; b.z = -8;
    g.player.forceMode('flight'); g.player.lives = 2; g.player.hull = 5; g.player.invulnerable = 0; g.player.alive = true;
    g.projectiles.spawnEnemy(g.player.x, g.player.y, g.player.z, 0, 0, 0, 0.36, [2.2, 0.3, 1.2], 1, false);
    const start = Date.now();
    while (Date.now() - start < 4200) {
      await wait(90);
      if (g.player.alive && g.player.invulnerable > 2.5) break;
    }
    const out = { mode: g.player.mode, alive: g.player.alive, lives: g.player.lives };
    g.enemies.clear(); g.projectiles.clearEnemyBullets(); g.debugGod = true; g.player.invulnerable = 0;
    return out;
  });
  check('Respawn im Boss übernimmt den geforderten Modus (Phase I Boden)', respawnBoss.alive && respawnBoss.mode === 'ground' && respawnBoss.lives === 1, JSON.stringify(respawnBoss));

  await resetArena();
  const eliteTest = await page.evaluate(async () => {
    const g = window.__veyron;
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    g.debugGod = true; g.waves.state = 'idle'; g.enemies.clear(); g.projectiles.clearEnemyBullets(); g.hazards.clear();
    const sh = g.enemies.spawn({ kind: 'wasp', x: 0, z: -4, hpMul: 1, cycle: 0, elite: 'shielded', armor: 0 }); sh.hp = 1000;
    g.enemies.hitEnemy(sh, 10, 1, 5, -4, 'flight', 1); const shieldedLoss = 1000 - sh.hp;
    const sup = g.enemies.spawn({ kind: 'support', x: 2, z: -6, hpMul: 1, cycle: 0 }); sup.hp = 500; sup.substate = 'hover'; sup.hoverZ = -6;
    const a = g.enemies.spawn({ kind: 'wasp', x: 3, z: -6, hpMul: 1, cycle: 0, armor: 0 }); a.maxHp = 1000; a.hp = 1000;
    await wait(160);
    const linked = a.linked;
    g.enemies.hitEnemy(a, 10, 3, 5, -6, 'flight', 1); const linkedLoss = 1000 - a.hp;
    g.enemies.clear();
    const mortar = g.enemies.spawn({ kind: 'mortar', x: -2, z: -8, hpMul: 1, cycle: 0 });
    const strafer = g.enemies.spawn({ kind: 'strafer', x: 2, z: -8, hpMul: 1, cycle: 0 });
    return { shieldedLoss, linked, linkedLoss, mortarDomain: mortar.domain, straferDomain: strafer.domain };
  });
  check('Elite-Affixe & Support-Link: Schildträger −45 %, Link −35 % Schaden, neue Oberflächen-Archetypen', Math.abs(eliteTest.shieldedLoss - 5.5) < 0.01 && eliteTest.linked === true && Math.abs(eliteTest.linkedLoss - 6.5) < 0.01 && eliteTest.mortarDomain === 'surface' && eliteTest.straferDomain === 'surface', JSON.stringify(eliteTest));

  await resetArena();
  await page.evaluate(() => {
    const g = window.__veyron;
    g.debugGod = true; g.waves.state = 'idle'; g.enemies.clear(); g.projectiles.clearEnemyBullets(); g.hazards.clear();
    g.player.forceMode('flight'); g.player.x = 0; g.player.z = 2; g.player.alive = true; g.player.invulnerable = 0; g.grazeScore = 0; g.score = 0;
  });
  await page.keyboard.down('Shift');
  await page.waitForTimeout(160);
  const focusVisible = await page.evaluate(() => window.__veyron.player.focusMarker.mesh.visible);
  await page.keyboard.up('Shift');
  await page.evaluate(() => {
    window.__veyron.player.invulnerable = 0;
    window.__veyron.projectiles.spawnEnemy(1.5, 6.0, 2, 0, 0, 0, 0.36, [2.2, 0.3, 1.2]);
  });
  await page.waitForTimeout(160);
  s = await state();
  check('Fokusmodus zeigt Hitbox-Kern; Near-Miss belohnt Graze (+Score)', focusVisible === true && s.grazeScore >= 15 && s.score >= 15, JSON.stringify({ focusVisible, graze: s.grazeScore, score: s.score }));

  await resetArena();
  await page.evaluate(() => {
    const g = window.__veyron;
    g.debugGod = false; g.waves.state = 'idle'; g.enemies.clear(); g.projectiles.clearEnemyBullets(); g.hazards.clear();
    g.player.forceMode('ground'); g.player.x = 0; g.player.z = 2; g.player.hull = g.player.maxHull; g.player.invulnerable = 0; g.player.alive = true;
    g.debugSpawnHazard('acid', 0, -14);
  });
  await page.waitForTimeout(220);
  const acidEarly = await state();
  await page.waitForTimeout(1450);
  const acidAfter = await state();
  await page.evaluate(() => { const g = window.__veyron; g.debugGod = true; g.hazards.clear(); g.player.hull = g.player.maxHull; g.player.invulnerable = 0; g.player.forceMode('flight'); });
  check('Welten-Signaturgefahr mit Telegraph (Säurefelder: erst Vorwarnung, dann 9 Schaden)', acidEarly.hazardArmed === 0 && acidEarly.hull === acidEarly.hullMax && Math.abs(acidAfter.hullMax - acidAfter.hull - 9) < 0.01, JSON.stringify({ early: { armed: acidEarly.hazardArmed, hull: acidEarly.hull }, after: { hull: acidAfter.hull, max: acidAfter.hullMax, kinds: acidAfter.hazardKinds } }));

  await resetArena();
  const protocol = await page.evaluate(async () => {
    const g = window.__veyron;
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    g.debugGod = true;
    g.debugJumpToStage(0, 5);
    g.debugSkipToBoss();
    const start = Date.now();
    while (Date.now() - start < 3000 && !g.enemies.boss) await wait(60);
    const b = g.enemies.boss;
    if (!b || !b.boss) return { found: false };
    b.boss.entering = false; b.hittable = true; b.boss.phaseGrace = 0; b.boss.specialTimer = 0.05; b.boss.time = 0.2;
    await wait(420);
    const st = g.debugState();
    const out = { found: true, protocol: st.bossProtocol, offset: Math.abs(st.bossWeakOffsetX), special: st.bossSpecialIndex, bullets: st.bullets.enemy };
    g.enemies.clear(); g.projectiles.clearEnemyBullets(); g.waves.state = 'idle';
    return out;
  });
  check('Mini-Boss-Protokoll (L5: Kern rotiert, Eskorte) + Archetyp-Signatur feuert', protocol.found && protocol.protocol === 'rotating' && protocol.offset > 0.05 && protocol.special >= 1 && protocol.bullets >= 1, JSON.stringify(protocol));

  await resetArena();
  const chapter = await page.evaluate(() => {
    const g = window.__veyron;
    g.debugJumpToStage(0, 1);
    const a = g.debugState();
    g.debugJumpToStage(0, 6);
    const b = g.debugState();
    g.debugJumpToStage(0, 1);
    g.waves.state = 'idle';
    return { a: { chapter: a.chapter, fog: a.fogDensity }, b: { chapter: b.chapter, fog: b.fogDensity } };
  });
  check('Zweites Kapitel pro Welt (L6–10): Kapitel 2 mit dichterem Nebel', chapter.a.chapter === 1 && chapter.b.chapter === 2 && chapter.b.fog > chapter.a.fog, JSON.stringify(chapter));
}
