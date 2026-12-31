import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';

/**
 * End-to-End-Smoke-Test für VEYRON:
 * Titel ohne Loadout-Menü, Freischaltung der Level-Auswahl, Random-3+3-Loadout
 * pro Run, kompaktes HUD mit Kombo im Score-Feld & Primär-Slots unten,
 * Waffenauswahl per Upgrade-Kapsel (Ausbau & neue Waffen), Flak/EMP/Nano,
 * Qualitätsstufen, gebackene Audio-Engine, Zwischen-/Weltbosse, Weltenwechsel,
 * Game Over/Retry sowie Touch- und Portrait-Layout.
 */

const PORT = Number(process.env.SMOKE_PORT ?? 4273);
const baseUrl = process.env.SMOKE_URL ?? `http://127.0.0.1:${PORT}/`;
const outDir = path.resolve('test-output/smoke');
fs.mkdirSync(outDir, { recursive: true });

function findBrowser() {
  const candidates = [
    process.env.CHROME_PATH,
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
  ].filter(Boolean);
  for (const candidate of candidates) if (fs.existsSync(candidate)) return candidate;
  throw new Error('Kein Chrome/Chromium/Edge gefunden. Setze CHROME_PATH.');
}

async function waitForServer(url, timeoutMs) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const response = await fetch(url);
      if (response.ok) return;
    } catch { /* Server startet noch */ }
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  throw new Error(`Server unter ${url} nicht erreichbar`);
}

let server = null;
if (!process.env.SMOKE_URL) {
  const viteBin = path.resolve('node_modules/vite/bin/vite.js');
  server = spawn(process.execPath, [viteBin, '--host', '127.0.0.1', '--port', String(PORT), '--strictPort', '--bypass-lock'], { cwd: process.cwd(), stdio: ['ignore', 'pipe', 'pipe'] });
  server.stderr?.on('data', (chunk) => { const text = String(chunk); if (text.toLowerCase().includes('error')) process.stderr.write(`[vite] ${text}`); });
  await waitForServer(baseUrl, 30000);
}

let failures = 0;
const results = [];
function check(name, condition, detail = '') {
  if (condition) { results.push({ name, ok: true }); console.log(`  OK   ${name}`); }
  else { failures++; results.push({ name, ok: false, detail }); console.error(`  FAIL ${name}${detail ? ` – ${detail}` : ''}`); }
}

const browser = await chromium.launch({ executablePath: findBrowser(), headless: true, args: ['--use-angle=default', '--enable-webgl', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const consoleErrors = [];
  const pageErrors = [];
  page.on('console', (msg) => { if (msg.type() === 'error') consoleErrors.push(msg.text()); });
  page.on('pageerror', (err) => pageErrors.push(err.stack || err.message));

  const state = () => page.evaluate(() => window.__veyron.debugState());
  const waitState = (predicate, timeout = 6000, arg = undefined) => page.waitForFunction(predicate, arg, { timeout, polling: 50 });
  const isHidden = (selector) => page.evaluate((sel) => { const node = document.querySelector(sel); if (!node) return true; const style = getComputedStyle(node); return node.classList.contains('is-hidden') || style.visibility === 'hidden' || style.display === 'none'; }, selector);
  const resetArena = () => page.evaluate(() => {
    const g = window.__veyron;
    g.debugGod = true; g.enemies.clear(); g.projectiles.clear(); g.projectiles.clearEnemyBullets(); g.missiles.clear(); g.pickups.clear(); g.flakShells.length = 0; g.hazards.clear();
    g.waves.state = 'idle'; g.respawnTimer = 0; g.pendingGameOver = 0; g.player.x = 0; g.player.z = 2; g.player.alive = true; g.player.invulnerable = 0; g.player.hull = g.player.maxHull; g.player.setVisible(true); g.input.clearHeld();
  });
  const waitStateOn = async (target, predicate, timeout = 5000) => {
    await target.waitForFunction(predicate, null, { timeout, polling: 60 });
  };
  const activeDockText = () => page.evaluate(() => document.getElementById('weapon-switch')?.textContent ?? '');
  const readOffers = () => page.evaluate(() => Array.from(document.querySelectorAll('.upgrade-card')).map((c) => ({
    index: Number(c.dataset.index ?? '-1'),
    kind: c.dataset.kind ?? '',
    id: c.dataset.weapon ?? '',
    title: c.querySelector('.upgrade-name')?.textContent ?? '',
    cat: c.querySelector('.upgrade-cat')?.textContent ?? '',
    acquire: c.dataset.acquire === 'true',
    level: Number(c.dataset.level ?? '0'),
  })));
  const chooseCard = async (index) => {
    await page.click(`.upgrade-card[data-index="${index}"]`);
    await waitState(() => window.__veyron.debugState().mode === 'playing', 3000);
    await page.waitForTimeout(180);
  };
  const chooseFiller = async (filler) => {
    await page.click(`.upgrade-card[data-index="${filler.index}"]`);
    await page.waitForTimeout(130);
    const inPicker = await page.evaluate(() => window.__veyron.debugState().mode === 'upgrade' && !document.getElementById('swap-picker').hidden);
    if (inPicker) {
      await page.click('.swap-target[data-slot="0"]');
      await page.waitForTimeout(150);
    }
    await waitState(() => window.__veyron.debugState().mode === 'playing', 3000);
    await page.waitForTimeout(170);
  };
  const spawnUpgradePickup = async () => {
    await page.evaluate(() => window.__veyron.debugSpawnPickup('upgrade', window.__veyron.player.x));
    await waitState(() => window.__veyron.debugState().mode === 'upgrade', 6000);
  };
  const handlePickUntil = async (initialOffers, predicate, action, maxTries = 10) => {
    let offers = initialOffers;
    for (let attempt = 0; attempt < maxTries; attempt++) {
      const target = offers.find(predicate);
      if (target) {
        await action(target);
        return true;
      }
      const filler = offers.find((o) => ['overdrive', 'armor', 'repair', 'bonus'].includes(o.kind))
        ?? offers.find((o) => !o.acquire)
        ?? offers[0];
      if (!filler) return false;
      await chooseFiller(filler);
      await spawnUpgradePickup();
      offers = await readOffers();
    }
    return false;
  };
  const resolveUpgradesAndAdvance = async (targetWorld, targetLevel, timeout = 12000) => {
    const deadline = Date.now() + timeout;
    while (Date.now() < deadline) {
      const st = await state();
      if (st.mode === 'upgrade') {
        const inPicker = await page.evaluate(() => !document.getElementById('swap-picker').hidden);
        await page.evaluate((picker) => {
          if (picker) document.querySelector('.swap-target')?.click();
          else document.querySelector('.upgrade-card')?.click();
        }, inPicker);
        await page.waitForTimeout(260);
        continue;
      }
      if (st.mode === 'playing' && st.world === targetWorld && st.levelIndex === targetLevel) return true;
      await page.waitForTimeout(140);
    }
    return false;
  };

  console.log('1) Titel, Branding & kein Loadout-Menü vor dem Start');
  await page.goto(baseUrl, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => Boolean(window.__veyron && window.__veyron.debugState), null, { timeout: 30000 });
  await page.waitForTimeout(1100);
  let s = await state();
  check('Titelmodus aktiv', s.mode === 'title', JSON.stringify({ mode: s.mode }));
  check('Build-Version 1.3.0', s.version === '1.3.0', String(s.version));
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
  check('Jedes Level dauert ~30 s + 2 s/Welt (Welt 1: 30–32 s)', s.stageDuration >= 30 && s.stageDuration <= 32, String(s.stageDuration));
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
    const t = g.enemies.spawn({ kind: 'turret', x: -3, z: -4, hpMul: 2, cycle: 0 });
    const w = g.enemies.spawn({ kind: 'wasp', x: 3, z: -4, hpMul: 2, cycle: 0 });
    const t0 = t.hp; const w0 = w.hp;
    const r1 = g.enemies.hitEnemy(t, 10, 1, 5, -4, 'flight'); const t1 = t.hp;
    const r2 = g.enemies.hitEnemy(t, 10, 1, 5, -4, 'ground'); const t2 = t.hp;
    const r3 = g.enemies.hitEnemy(w, 10, 1, 5, -4, 'ground'); const w1 = w.hp;
    const r4 = g.enemies.hitEnemy(w, 10, 1, 5, -4, 'flight'); const w2 = w.hp;
    return { r1, t0, t1, r2, t2, r3, w0, w1, r4, w2, surfaceDomain: t.domain, airDomain: w.domain };
  });
  check('Oberflächenziele sind nur im Bodenmodus verwundbar (Flug = immun)', domainTest.surfaceDomain === 'surface' && domainTest.r1 === 'immune' && domainTest.t1 === domainTest.t0 && domainTest.r2 === 'hit' && Math.abs(domainTest.t0 - domainTest.t2 - 10) < 0.01, JSON.stringify(domainTest));
  check('Luftziele im Bodenmodus nur 35 % Schaden, im Flugmodus voll', domainTest.airDomain === 'air' && domainTest.r3 === 'hit' && Math.abs(domainTest.w0 - domainTest.w1 - 3.5) < 0.01 && domainTest.r4 === 'hit' && Math.abs(domainTest.w1 - domainTest.w2 - 10) < 0.01, JSON.stringify(domainTest));

  const bossDomain = await page.evaluate(() => {
    const g = window.__veyron;
    g.enemies.clear(); g.player.forceMode('flight');
    const b = g.enemies.spawn({ kind: 'boss', x: 0, z: -8, hpMul: 1, mini: true, bossName: 'TESTBOSS' });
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
    return res;
  });
  check('Boss-Phasen fordern Moduswechsel (Phase I Boden, Phase II Flug)', bossDomain.weak.join(',') === 'surface,air' && bossDomain.p1 === 'ground' && bossDomain.flight1 === 'immune' && bossDomain.hp1 === 12000 && bossDomain.ground1 === 'hit' && bossDomain.hp2 === 11990 && bossDomain.p2 === 'flight' && bossDomain.ground2 === 'immune' && bossDomain.hp3 === 11990 && bossDomain.flight2 === 'hit' && bossDomain.hp4 === 11980, JSON.stringify(bossDomain));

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

  console.log('5) Upgrade-Karten: Ausbau, neue Waffen & Waffentausch bei 3/3');
  await resetArena();
  await page.evaluate(() => {
    const g = window.__veyron;
    g.debugGod = true;
    g.waves.state = 'idle';
    g.enemies.clear();
    g.projectiles.clearEnemyBullets();
    g.debugSetLoadout(['pulse'], ['missile']);
    g.debugSelectPrimary(0);
    g.player.setWeaponLevel('pulse', 1);
    g.player.setSecondaryLevel('missile', 1);
    g.player.invulnerable = 0;
    g.syncHud();
  });
  await page.waitForTimeout(160);
  await spawnUpgradePickup();
  const offers1 = await readOffers();
  check('Upgrade-Overlay zeigt genau 3 Karten', !(await isHidden('#overlay-upgrade')) && offers1.length === 3, JSON.stringify(offers1));
  check('Jede Kapsel bietet Primär- & Sekundärwahl', offers1.some((o) => o.kind === 'primary' && o.id.length > 0) && offers1.some((o) => o.kind === 'secondary' && o.id.length > 0), JSON.stringify(offers1));
  const weaponOffers = offers1.filter((o) => o.kind === 'primary' || o.kind === 'secondary');
  check('Karten sind Ausbau (Stufe+1) oder neue Waffe (freier Slot)', weaponOffers.length > 0 && weaponOffers.every((o) => (o.acquire ? o.cat.includes('NEUE') || o.cat.includes('ZUR') : o.level >= 2)), JSON.stringify(weaponOffers));
  await page.waitForTimeout(420);
  await page.screenshot({ path: `${outDir}/02-upgrade.png` });

  let fillCard = null;
  let fillBefore = null;
  let fillAfter = null;
  const fillTested = await handlePickUntil(offers1, (o) => o.acquire, async (target) => {
    fillBefore = await state();
    fillCard = target;
    await chooseCard(target.index);
    fillAfter = await state();
  });
  const fillOk = fillTested && fillCard && fillBefore && fillAfter && (fillCard.kind === 'primary'
    ? fillAfter.primaryCount === fillBefore.primaryCount + 1 && fillAfter.primarySlots.includes(fillCard.id)
    : fillAfter.secondaryCount === fillBefore.secondaryCount + 1 && fillAfter.secondarySlots.includes(fillCard.id));
  check('Neue Waffe füllt freien Slot direkt auf (kein Tauschdialog)', fillOk, JSON.stringify({ card: fillCard, before: fillBefore ? [fillBefore.primaryCount, fillBefore.secondaryCount] : null, after: fillAfter ? [fillAfter.primaryCount, fillAfter.secondaryCount, fillAfter.primarySlots, fillAfter.secondarySlots] : null }));

  await spawnUpgradePickup();
  const offersU = await readOffers();
  let upgradeCard = null;
  let upBefore = null;
  let upAfter = null;
  let upDockBefore = '';
  let upDockAfter = '';
  const upgradeTested = await handlePickUntil(offersU, (o) => !o.acquire && (o.kind === 'primary' || o.kind === 'secondary'), async (target) => {
    upBefore = await state();
    upDockBefore = await activeDockText();
    upgradeCard = target;
    await chooseCard(target.index);
    await page.waitForTimeout(140);
    upAfter = await state();
    upDockAfter = await activeDockText();
  });
  const upLevelOk = upgradeTested && upgradeCard && upBefore && upAfter && (upgradeCard.kind === 'primary'
    ? upAfter.weaponLevels[upgradeCard.id] === upBefore.weaponLevels[upgradeCard.id] + 1
    : upAfter.secondaryLevels[upgradeCard.id] === upBefore.secondaryLevels[upgradeCard.id] + 1);
  check('Ausbau-Karte erhöht die Waffenstufe um 1', upLevelOk, JSON.stringify({ card: upgradeCard, before: upgradeCard ? (upgradeCard.kind === 'primary' ? upBefore?.weaponLevels[upgradeCard.id] : upBefore?.secondaryLevels[upgradeCard.id]) : null, after: upgradeCard ? (upgradeCard.kind === 'primary' ? upAfter?.weaponLevels[upgradeCard.id] : upAfter?.secondaryLevels[upgradeCard.id]) : null }));
  const dockActiveOk = !(upgradeCard?.kind === 'primary' && upBefore && upAfter && upgradeCard.id === upBefore.weapon)
    || (upDockAfter !== upDockBefore && upDockAfter.length > 2);
  check('Dock-Anzeige nach Ausbau konsistent (aktive Waffe)', dockActiveOk, `${upDockBefore} -> ${upDockAfter}`);

  await page.evaluate(() => {
    const g = window.__veyron;
    g.debugGod = true;
    g.waves.state = 'idle';
    g.enemies.clear();
    g.projectiles.clearEnemyBullets();
    g.pickups.clear();
    g.debugSetLoadout(['pulse', 'scatter', 'arc'], ['missile', 'drone', 'shield']);
    g.player.setWeaponLevel('pulse', 2);
    g.player.setWeaponLevel('scatter', 5);
    g.player.setWeaponLevel('arc', 3);
    g.player.setSecondaryLevel('missile', 2);
    g.player.setSecondaryLevel('drone', 2);
    g.player.setSecondaryLevel('shield', 2);
    g.debugSelectPrimary(0);
    g.player.invulnerable = 0;
    g.syncHud();
  });
  await page.waitForTimeout(160);
  await spawnUpgradePickup();
  let swapCard = null;
  let pickerBefore = null;
  let pickerUI = null;
  let cancelUI = null;
  let swapAfter = null;
  for (let attempt = 0; attempt < 12 && !swapCard; attempt++) {
    const offers = await readOffers();
    const target = offers.find((o) => o.kind === 'primary' && o.acquire);
    if (target) {
      pickerBefore = await state();
      await page.click(`.upgrade-card[data-index="${target.index}"]`);
      await page.waitForTimeout(220);
      pickerUI = await page.evaluate(() => ({
        mode: window.__veyron.debugState().mode,
        pickerHidden: document.getElementById('swap-picker').hidden,
        cardsHidden: document.getElementById('upgrade-cards').hidden,
        heading: document.getElementById('upgrade-heading').textContent ?? '',
        kicker: document.getElementById('upgrade-kicker-text').textContent ?? '',
        hint: document.getElementById('swap-picker-hint').textContent ?? '',
        targets: [...document.querySelectorAll('.swap-target')].map((b) => ({ slot: Number(b.dataset.slot), text: b.textContent ?? '', aria: b.getAttribute('aria-label') ?? '' })),
      }));
      await page.screenshot({ path: `${outDir}/02b-swap-picker.png` });
      await page.click('#btn-swap-cancel');
      await page.waitForTimeout(190);
      cancelUI = await page.evaluate(() => ({
        mode: window.__veyron.debugState().mode,
        pickerHidden: document.getElementById('swap-picker').hidden,
        cardsHidden: document.getElementById('upgrade-cards').hidden,
        cards: document.querySelectorAll('.upgrade-card').length,
        heading: document.getElementById('upgrade-heading').textContent ?? '',
      }));
      await page.click(`.upgrade-card[data-index="${target.index}"]`);
      await page.waitForTimeout(200);
      await page.click('.swap-target[data-slot="1"]');
      await page.waitForTimeout(200);
      swapAfter = await state();
      swapCard = target;
      break;
    }
    const filler = offers.find((o) => !o.acquire && (o.kind === 'primary' || o.kind === 'secondary'))
      ?? offers.find((o) => ['overdrive', 'armor', 'repair', 'bonus'].includes(o.kind));
    if (filler) {
      await chooseCard(filler.index);
    } else {
      await page.click(`.upgrade-card[data-index="${offers[0].index}"]`);
      await page.waitForTimeout(150);
      await page.click('.swap-target[data-slot="0"]');
      await page.waitForTimeout(160);
      await waitState(() => window.__veyron.debugState().mode === 'playing', 3000);
    }
    await page.waitForTimeout(150);
    await spawnUpgradePickup();
  }
  check('Bei 3/3 öffnet neue Primärwaffe den Tauschdialog (Zielauswahl)', Boolean(swapCard) && pickerUI?.mode === 'upgrade' && !pickerUI.pickerHidden && pickerUI.cardsHidden && pickerUI.heading === 'WAFFENTAUSCH' && pickerUI.kicker.includes('WAFFENTAUSCH') && pickerUI.targets.length === 3 && [0, 1, 2].every((slot) => pickerUI.targets.some((t) => t.slot === slot)), JSON.stringify({ card: swapCard, picker: pickerUI }));
  check('Waffentausch-Dialog listet alle 3 alten Waffen mit Stufe', Boolean(pickerUI) && pickerUI.targets.every((t) => t.text.length > 5) && pickerUI.hint.includes('tauscht'), JSON.stringify(pickerUI?.targets));
  check('Tausch abbrechen führt zurück zu den 3 Karten', cancelUI?.mode === 'upgrade' && cancelUI.pickerHidden && !cancelUI.cardsHidden && cancelUI.cards === 3 && cancelUI.heading === 'UPGRADE WÄHLEN', JSON.stringify(cancelUI));
  const swapOk = Boolean(swapCard && pickerBefore && swapAfter) && swapAfter.mode === 'playing'
    && swapAfter.primaryCount === 3 && swapAfter.primarySlots.filter((id) => id !== null).length === 3
    && swapAfter.primarySlots[0] === pickerBefore.primarySlots[0]
    && swapAfter.primarySlots[1] === swapCard.id
    && swapAfter.primarySlots[2] === pickerBefore.primarySlots[2]
    && swapAfter.activeSlot === 1 && swapAfter.weapon === swapCard.id
    && swapAfter.weaponLevels[pickerBefore.primarySlots[1]] === pickerBefore.weaponLevels[pickerBefore.primarySlots[1]]
    && (await activeDockText()).length > 2;
  check('Gewählter Slot (2) wird getauscht, andere Slots & alte Stufe bleiben', swapOk, JSON.stringify({ card: swapCard, before: pickerBefore?.primarySlots, after: swapAfter?.primarySlots, active: swapAfter?.activeSlot, weapon: swapAfter?.weapon, oldLvl: pickerBefore && swapAfter ? swapAfter.weaponLevels[pickerBefore.primarySlots[1]] : null }));

  await spawnUpgradePickup();
  let secSwapCard = null;
  let secBefore = null;
  let secAfter = null;
  for (let attempt = 0; attempt < 12 && !secSwapCard; attempt++) {
    const offers = await readOffers();
    const target = offers.find((o) => o.kind === 'secondary' && o.acquire);
    if (target) {
      secBefore = await state();
      await page.click(`.upgrade-card[data-index="${target.index}"]`);
      await page.waitForTimeout(220);
      await page.keyboard.press('Digit3');
      await waitState(() => window.__veyron.debugState().mode === 'playing', 3000);
      await page.waitForTimeout(160);
      secAfter = await state();
      secSwapCard = target;
      break;
    }
    const filler = offers.find((o) => !o.acquire && (o.kind === 'primary' || o.kind === 'secondary'))
      ?? offers.find((o) => ['overdrive', 'armor', 'repair', 'bonus'].includes(o.kind));
    if (filler) {
      await chooseCard(filler.index);
    } else {
      await page.click(`.upgrade-card[data-index="${offers[0].index}"]`);
      await page.waitForTimeout(150);
      await page.click('.swap-target[data-slot="0"]');
      await page.waitForTimeout(160);
      await waitState(() => window.__veyron.debugState().mode === 'playing', 3000);
    }
    await page.waitForTimeout(150);
    await spawnUpgradePickup();
  }
  const secSwapOk = Boolean(secSwapCard && secBefore && secAfter) && secAfter.mode === 'playing' && secAfter.secondaryCount === 3
    && secAfter.secondarySlots[2] === secSwapCard.id
    && secAfter.secondarySlots[0] === secBefore.secondarySlots[0]
    && secAfter.secondarySlots[1] === secBefore.secondarySlots[1];
  check('Sekundär-Waffentausch: Taste 3 ersetzt gezielt Slot 3', secSwapOk, JSON.stringify({ card: secSwapCard, before: secBefore?.secondarySlots, after: secAfter?.secondarySlots, mode: secAfter?.mode }));

  await page.evaluate(() => { const g = window.__veyron; g.debugGod = true; g.debugSetLoadout(['pulse', 'scatter', 'arc'], ['missile', 'drone', 'shield']); g.debugSetWeapon('pulse', 99); g.debugSelectPrimary(0); g.syncHud(); });
  s = await state();
  check('Primärwaffen sind bei MK X gedeckelt', s.weapon === 'pulse' && s.weaponLevel === 10 && (await activeDockText()).includes('X'), JSON.stringify({ lvl: s.weaponLevel, dock: await activeDockText() }));
  await spawnUpgradePickup();
  const offersMax = await readOffers();
  check('Maxed Primärwaffe wird nicht mehr angeboten', !offersMax.some((t) => t.title.startsWith('PULS-KANONE XI')), JSON.stringify(offersMax));
  await chooseFiller(offersMax[0]);
  const persistent = await page.evaluate(() => ({ loadout: localStorage.getItem('veyron-loadout-v1'), build: localStorage.getItem('veyron-build-v1') }));
  check('Kein persistenter Build/Loadout (jeder Run bleibt frisch)', persistent.loadout === null && persistent.build === null, JSON.stringify(persistent));

  console.log('6) Neue Sekundärwaffen: Flak, EMP & Nano-Reparatur');
  await resetArena();
  await page.evaluate(() => {
    const g = window.__veyron;
    g.debugSetLoadout(['pulse', 'scatter', 'arc'], ['flak', 'emp', 'nano']);
    g.debugSetFlak(2); g.debugSetEmp(2); g.debugSetNano(3);
    g.waves.state = 'idle'; g.enemies.clear(); g.projectiles.clear(); g.pickups.clear();
    g.player.hull = 60; g.player.x = 0; g.player.z = 2; g.player.alive = true; g.player.invulnerable = 0;
    g.flakTimer = 0.05; g.empTimer = 0.2;
    g.enemies.spawn({ kind: 'wasp', x: 0, z: -7.5, hpMul: 0.5, amplitude: 0, cycle: 1 });
    g.enemies.spawn({ kind: 'wasp', x: 2.2, z: -8.2, hpMul: 0.5, amplitude: 0, cycle: 1 });
    for (let i = 0; i < 6; i++) g.projectiles.spawnEnemy(0, 5.3, 0, 0, 0, 0.25, 0.3, [2.5, 0.8, 0.2]);
  });
  await page.waitForTimeout(2900);
  s = await state();
  check('Flak-Geschütz zerstört Gegner automatisch', s.kills >= 2, JSON.stringify({ kills: s.kills, flak: s.flak }));
  check('EMP-Impuls löscht feindliche Projektile', s.bullets.enemy === 0, JSON.stringify(s.bullets));
  check('Nano-Reparatur heilt die Hülle', s.hull > 60.3, String(s.hull));
  const dockSec = await page.evaluate(() => [...document.querySelectorAll('.secondary-chip')].map((b) => b.textContent ?? ''));
  check('HUD-Dock zeigt FLAK, EMP und NANO', dockSec.some((t) => t.includes('FLAK')) && dockSec.some((t) => t.includes('EMP')) && dockSec.some((t) => t.includes('NANO')), JSON.stringify(dockSec));

  console.log('6b) Flak-Abfangschirm, kleine Pickups, Credits & Waffen-Drops');
  await resetArena();
  await page.evaluate(() => {
    const g = window.__veyron;
    g.debugGod = true;
    g.debugSetLoadout(['pulse', 'scatter', 'arc'], ['missile', 'flak', 'shield']);
    g.debugSetWeapon('pulse', 1);
    g.player.setSecondaryLevel('flak', 4);
    g.player.setSecondaryLevel('shield', 0);
    g.waves.state = 'idle'; g.enemies.clear(); g.projectiles.clear(); g.pickups.clear();
    g.player.x = 0; g.player.z = 2; g.player.hull = g.player.maxHull; g.player.invulnerable = 0;
    g.player.shieldCharges = 0;
    g.syncHud();
    for (let i = 0; i < 8; i++) {
      g.projectiles.spawnEnemy(g.player.x - 0.9 + i * 0.26, 5.3, g.player.z - 8 - i * 0.12, 0, 0, 14, 0.34, [2.5, 0.8, 0.2]);
    }
  });
  await page.waitForTimeout(1500);
  s = await state();
  check('Flak CIWS fängt gegnerische Projektile ab (Schild bleibt unberührt)', s.flakIntercepted >= 4 && s.bullets.enemy === 0 && s.hull === s.hullMax, JSON.stringify({ intercepted: s.flakIntercepted, bullets: s.bullets, hull: s.hull }));

  await resetArena();
  await page.evaluate(() => {
    const g = window.__veyron;
    g.debugGod = true;
    g.debugSetLoadout(['pulse'], ['shield']);
    g.player.setSecondaryLevel('shield', 1);
    g.player.shieldCharges = 0;
    g.waves.state = 'idle'; g.enemies.clear(); g.projectiles.clear(); g.pickups.clear();
    g.player.hull = 40; g.player.lives = 3; g.player.invulnerable = 0;
    g.score = 0; g.syncHud();
  });
  const pickBefore = await state();
  await page.evaluate(() => window.__veyron.debugSpawnPickup('repair', window.__veyron.player.x));
  await waitState(() => window.__veyron.debugState().hull >= 80, 3500);
  await page.evaluate(() => window.__veyron.debugSpawnPickup('life', window.__veyron.player.x));
  await waitState(() => window.__veyron.debugState().lives === 4, 3500);
  await page.evaluate(() => window.__veyron.debugSpawnPickup('shield', window.__veyron.player.x));
  await waitState(() => window.__veyron.debugState().shieldCharges === 1, 3500);
  await page.evaluate(() => window.__veyron.debugSpawnPickup('credits', window.__veyron.player.x));
  await waitState(() => { const st = window.__veyron.debugState(); return st.credits > 0 && st.score > 0; }, 3500);
  s = await state();
  check('Kleine Pickups wirken: Reparatur, +1 Leben, +1 Schild, Credits+Score', s.hull === 80 && s.lives === 4 && s.shieldCharges === 1 && s.credits > pickBefore.credits && s.credits <= pickBefore.credits + 25 && s.score >= 150, JSON.stringify({ hull: s.hull, lives: s.lives, shield: s.shieldCharges, credits: s.credits, score: s.score, beforeCredits: pickBefore.credits }));

  await page.evaluate(() => {
    const g = window.__veyron;
    g.player.z = 5.2;
    g.pickups.clear();
    g.pickups.spawn('upgrade', -4.5, 5.2, -5);
    g.pickups.spawn('credits', -2.2, 5.2, -5);
    g.pickups.spawn('repair', 0, 5.2, -5);
    g.pickups.spawn('shield', 2.2, 5.2, -5);
    g.pickups.spawn('life', 4.5, 5.2, -5);
  });
  await page.waitForTimeout(180);
  const pickupVisuals = await page.evaluate(() => window.__veyron.pickups.pickups.map((p) => ({
    kind: p.kind,
    hasBeam: Boolean(p.beam),
    hasRingB: Boolean(p.ringB),
    parts: p.body.children.length,
    types: p.body.children.map((c) => c.geometry?.type ?? ''),
    labelScale: Math.round((p.group.children.find((c) => c.isSprite)?.scale.x ?? 0) * 100) / 100,
  })));
  const byKind = Object.fromEntries(pickupVisuals.map((v) => [v.kind, v]));
  const sig = (k) => pickupVisuals.find((v) => v.kind === k)?.types.join('+') ?? '';
  check('Pickups klar unterscheidbar (Waffenkiste/Münze/Kreuz/Hex-Schild/Herz + Label)', pickupVisuals.length === 5 && byKind.upgrade.hasBeam && byKind.upgrade.hasRingB && byKind.upgrade.parts === 4 && byKind.credits.parts === 3 && sig('credits').includes('Cylinder') && byKind.repair.parts === 3 && sig('repair') === 'BoxGeometry+BoxGeometry+BoxGeometry' && byKind.shield.hasBeam && byKind.shield.hasRingB && byKind.life.parts === 4 && sig('life').includes('ConeGeometry') && new Set(['upgrade', 'credits', 'repair', 'shield', 'life'].map(sig)).size === 5 && pickupVisuals.every((v) => v.labelScale >= 2.2), JSON.stringify(pickupVisuals));
  await page.evaluate(() => window.__veyron.pickups.clear());

  await resetArena();
  await page.evaluate(() => { const g = window.__veyron; g.debugGod = true; g.debugJumpToStage(0, 1); });
  await page.waitForTimeout(220);
  const dropBefore = await state();
  await page.evaluate(() => window.__veyron.debugSkipToBoss());
  await page.waitForFunction(() => Boolean(window.__veyron.enemies.boss && window.__veyron.enemies.boss.hittable), null, { timeout: 9000, polling: 80 });
  await page.evaluate(() => window.__veyron.debugSetBossHpFraction(0));
  await page.waitForFunction(() => { const st = window.__veyron.debugState(); return st.levelUpgradeDrops === st.levelUpgradeTarget && st.levelUpgradeTarget >= 2; }, null, { timeout: 8000, polling: 80 });
  s = await state();
  check('Jedes Level liefert 2–3 Waffen-Drops (Boss füllt auf)', dropBefore.levelUpgradeTarget >= 2 && dropBefore.levelUpgradeTarget <= 3 && s.levelUpgradeTarget === dropBefore.levelUpgradeTarget && s.levelUpgradeDrops === s.levelUpgradeTarget, JSON.stringify({ target: s.levelUpgradeTarget, drops: s.levelUpgradeDrops }));
  check('Levelabschluss zahlt Credits', s.credits >= dropBefore.credits + 40, `${dropBefore.credits} -> ${s.credits}`);
  await resolveUpgradesAndAdvance(0, 2, 7000);
  check('Nach Boss mit Kapseln geht es in Level 2 weiter', (await state()).levelIndex === 2);

  await resetArena();
  const perkChecks = await page.evaluate(() => {
    const g = window.__veyron;
    const read = () => g.debugState().activePerks;
    g.debugSetLoadout(['pulse', 'scatter', 'arc'], ['missile', 'flak', 'shield']);
    g.debugSetWeapon('pulse', 5); const pulse = read();
    g.debugSetWeapon('scatter', 7); const scatter = read();
    g.debugSetWeapon('arc', 5); const arc = read();
    g.debugSetLoadout(['nova', 'rail', 'lance'], ['missile', 'flak', 'shield']);
    g.debugSetWeapon('nova', 4); const nova = read();
    g.debugSetWeapon('rail', 5); const rail = read();
    g.debugSetWeapon('lance', 4); const lance = read();
    return { pulse, scatter, arc, nova, rail, lance };
  });
  check('Primärwaffen-Levelups bringen Perks statt nur Schaden', (perkChecks.pulse.mark ?? 0) > 0 && (perkChecks.pulse.crit ?? 0) > 0 && (perkChecks.scatter.closeBonus ?? 0) > 0 && (perkChecks.scatter.killRush ?? 0) > 0 && (perkChecks.arc.slow ?? 0) > 0 && (perkChecks.arc.chainFalloff ?? 0) > 0 && (perkChecks.nova.slow ?? 0) > 0 && (perkChecks.nova.bulletClear ?? 0) > 0 && (perkChecks.rail.bossBonus ?? 0) > 0 && (perkChecks.rail.execute ?? 0) > 0 && (perkChecks.lance.pierceGain ?? 0) > 0 && (perkChecks.lance.mark ?? 0) > 0, JSON.stringify(perkChecks));

  console.log('7) Schild, Drohnen & Respawn-Downgrade');
  await resetArena();
  await page.evaluate(() => {
    const g = window.__veyron;
    g.debugSetLoadout(['pulse', 'scatter', 'arc'], ['missile', 'drone', 'shield']);
    g.debugSetWeapon('pulse', 2); g.debugSetWings(2); g.debugSetShield(2);
    g.player.setOverdriveLevel(2); g.player.invulnerable = 0; g.player.shieldCharges = 2;
    g.enemies.clear(); g.projectiles.clear(); g.input.clearHeld(); g.syncHud();
  });
  await page.waitForTimeout(700);
  s = await state();
  const secChips6 = await page.evaluate(() => [...document.querySelectorAll('.secondary-chip')].map((b) => b.textContent ?? ''));
  check('Begleitdrohnen feuern autonom', s.bullets.player > 0 && s.wings === 2 && secChips6.some((t) => t.includes('DRN') && t.includes('II')), JSON.stringify({ bullets: s.bullets, wings: s.wings, chips: secChips6 }));
  check('HUD zeigt Schildladungen & Overdrive', (await page.textContent('#shield-value')) === '◆◆' && s.overdrive === 2, JSON.stringify({ shield: await page.textContent('#shield-value'), overdrive: s.overdrive }));
  await page.evaluate(() => {
    const g = window.__veyron;
    g.debugGod = false; g.player.invulnerable = 0;
    g.projectiles.spawnEnemy(g.player.x, g.player.y, g.player.z - 1.2, 0, 0, 28, 0.36, [2.2, 0.3, 1.2]);
    g.projectiles.spawnEnemy(g.player.x + 1.5, g.player.y, g.player.z - 1.2, 0, 0, 0, 0.36, [2.2, 0.3, 1.2]);
  });
  await waitState(() => window.__veyron.debugState().shieldCharges === 1, 2500);
  s = await state();
  check('Phasenschild absorbiert Treffer', s.hull === s.hullMax && s.shieldCharges === 1 && (await page.textContent('#shield-value')) === '◆◇', JSON.stringify({ hull: s.hull, charges: s.shieldCharges }));
  check('Schild MK II Konterimpuls löscht Projektile im Umkreis', s.bullets.enemy === 0, JSON.stringify({ enemyBullets: s.bullets.enemy, shield: s.shield }));
  await page.evaluate(() => { const g = window.__veyron; g.waves.state = 'idle'; g.player.invulnerable = 0; g.player.shieldCharges = 1; g.enemies.clear(); g.enemies.spawn({ kind: 'manta', x: g.player.x, z: g.player.z, hpMul: 1, amplitude: 0, strafeAmp: 0, cycle: 1 }); });
  await page.waitForTimeout(240);
  s = await state();
  check('Schild-Ram zerstört Gegner nicht sofort', s.shieldCharges === 0 && s.enemies >= 1, JSON.stringify({ charges: s.shieldCharges, enemies: s.enemies }));
  await page.evaluate(() => { const g = window.__veyron; g.debugGod = true; g.projectiles.clearEnemyBullets(); g.player.invulnerable = 0; g.player.lives = 3; g.player.hull = g.player.maxHull; });
  await page.waitForTimeout(150);
  await page.evaluate(() => { const g = window.__veyron; g.player.takeDamage(500); g.player.lives = Math.max(1, g.player.lives); g.player.respawn(); g.player.invulnerable = 0; });
  await page.waitForTimeout(120);
  s = await state();
  check('Respawn reduziert aktive Waffenstufe um 1', s.weapon === 'pulse' && s.weaponLevel === 1, JSON.stringify({ weapon: s.weapon, lvl: s.weaponLevel }));

  console.log('8) Qualitätsstufen');
  await resetArena();
  await page.evaluate(() => window.__veyron.debugSetQuality('high'));
  await page.waitForTimeout(200);
  const qHigh = await state();
  check('Qualität HOCH: Bloom, Reflexion, Scatter, MSAA', qHigh.quality === 'high' && !qHigh.qualityProfile.direct && qHigh.qualityProfile.reflection && qHigh.qualityProfile.bloom && qHigh.qualityProfile.scatter && qHigh.qualityProfile.msaa === 4, JSON.stringify(qHigh.qualityProfile));
  await page.evaluate(() => window.__veyron.debugSetQuality('medium'));
  await page.waitForTimeout(200);
  const qMedium = await state();
  check('Qualität MITTEL: Bloom ohne Scatter/MSAA/Reflexion', qMedium.quality === 'medium' && !qMedium.qualityProfile.scatter && qMedium.qualityProfile.bloom && !qMedium.qualityProfile.reflection && qMedium.qualityProfile.msaa === 0 && qMedium.qualityProfile.pixelRatioCap < qHigh.qualityProfile.pixelRatioCap, JSON.stringify(qMedium.qualityProfile));
  await page.evaluate(() => window.__veyron.debugSetQuality('low'));
  await page.waitForTimeout(220);
  const qLow = await state();
  check('Qualität NIEDRIG: Direct-Render ohne Postprocessing', qLow.quality === 'low' && qLow.qualityProfile.direct && !qLow.qualityProfile.reflection && !qLow.qualityProfile.bloom && !qLow.qualityProfile.scatter && !qLow.qualityProfile.motes && qLow.dpr <= 0.81, JSON.stringify({ dpr: qLow.dpr }));
  await page.click('#btn-pause');
  await waitState(() => window.__veyron.debugState().mode === 'paused', 2000);
  check('Grafik-Button zeigt NIEDRIG', (await page.textContent('#btn-pause-quality')) === 'GRAFIK: NIEDRIG');
  check('Pause zeigt Build-Version 1.3.0', (await page.textContent('#build-version')) === 'VERSION 1.3.0', String(await page.textContent('#build-version')));
  await page.click('#btn-pause-quality');
  await page.waitForTimeout(150);
  check('Grafik-Button wechselt auf AUTO', (await state()).qualityPreference === 'auto');
  await page.click('#btn-resume');
  await waitState(() => window.__veyron.debugState().mode === 'playing', 2000);

  console.log('9) Audio-Engine (gebackene OGG-Assets)');
  await page.evaluate(() => { window.__veyron.audio.ensure(); window.__veyron.audio.setMuted(false); });
  await page.waitForFunction(() => { const i = window.__veyron.audio.debugInfo(); return i.ready && i.sfxBanks >= 42 && i.loops >= 12; }, null, { timeout: 20000, polling: 100 });
  const audioInfo = await page.evaluate(() => {
    const a = window.__veyron.audio;
    a.shoot('pulse', 2); a.shoot('scatter', 2); a.shoot('lance', 2); a.shoot('nova', 2); a.shoot('arc', 2); a.shoot('rail', 2);
    a.enemyShoot(0.3); a.saucerShoot(-0.3); a.bossShoot(0.1); a.hit(0.2); a.missile();
    a.explosion(0.8, -0.2); a.explosion(1.5, 0.2); a.explosion(2.4, 0);
    a.asteroidBreak(1, 0.1); a.playerHit(); a.shieldImpact(false); a.shieldImpact(true); a.shieldRestore();
    a.flak(); a.empPulse(); a.powerup(); a.upgradeOpen(); a.repair(); a.alarm(); a.bossPhase(); a.gameOver(); a.click(); a.playerDeath();
    return a.debugInfo();
  });
  check('Audio-Engine: gebackene OGG-Assets geladen', audioInfo.engine === 'baked-ogg' && audioInfo.ready === true && audioInfo.state === 'running', JSON.stringify({ engine: audioInfo.engine, state: audioInfo.state, failed: audioInfo.failed }));
  check('Soundbank vollständig (42 Banken, 117 Clips)', audioInfo.sfxBanks >= 42 && audioInfo.totalClips >= 117, JSON.stringify({ banks: audioInfo.sfxBanks, clips: audioInfo.totalClips }));
  check('12 Endlos-Loops (5 Musik, 3 Ambience, 3 Engine, Warnung)', audioInfo.loops === 12 && audioInfo.voices === 12 && audioInfo.loopNames.includes('music_boss') && audioInfo.loopNames.includes('engine_thrust') && audioInfo.loopNames.includes('hull_warning'), JSON.stringify({ loops: audioInfo.loops, voices: audioInfo.voices }));
  check('Keine fehlgeschlagenen Audio-Assets', audioInfo.failed === 0, String(audioInfo.failed));
  await page.waitForTimeout(350);
  const audioAfter = await page.evaluate(() => window.__veyron.audio.debugInfo());
  check('Ducking nach großen Sounds aktiv', audioAfter.ducking === true, JSON.stringify({ ducking: audioAfter.ducking }));
  check('Musik- & Ambience-Loop aktiv', audioAfter.musicGain > 0 && audioAfter.ambienceGain > 0 && audioAfter.musicLoop.startsWith('music_') && audioAfter.ambienceLoop.startsWith('amb_'), JSON.stringify({ music: audioAfter.musicGain, amb: audioAfter.ambienceGain, musicLoop: audioAfter.musicLoop }));
  await page.keyboard.down('KeyD'); await page.waitForTimeout(380);
  const audioEngine = await page.evaluate(() => window.__veyron.audio.debugInfo());
  await page.keyboard.up('KeyD');
  check('Engine-Layer reagiert auf Bewegung', audioEngine.engineActive === true && audioEngine.engineSpeed > 0.2, JSON.stringify({ active: audioEngine.engineActive, speed: audioEngine.engineSpeed }));
  await page.waitForTimeout(400);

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
  check('Level 5 ist ein Zwischenboss-Level', s.world === 0 && s.levelIndex === 5 && s.levelKind === 'miniboss' && s.stageDuration >= 30, JSON.stringify({ level: s.levelIndex, kind: s.levelKind, dur: s.stageDuration }));
  const scoreBeforeMini = s.score;
  await page.evaluate(() => window.__veyron.debugSkipToBoss());
  await page.waitForFunction(() => Boolean(window.__veyron.enemies.boss && window.__veyron.enemies.boss.hittable), null, { timeout: 9000, polling: 80 });
  s = await state();
  check('Zwischenboss IRON CRUSHER erscheint (Mini, Phase I)', s.bossName === 'IRON CRUSHER' && s.bossMini === true && s.bossPhase === 1 && (await page.textContent('#boss-name')) === 'IRON CRUSHER', JSON.stringify({ name: s.bossName, mini: s.bossMini }));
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
  check('Jedes Level in Welt 1/10 endet mit Boss & wird pro Welt länger', worlds[9].stageDuration > worlds[0].stageDuration && worlds[0].stageDuration >= 30 && worlds.every((x) => x.levelKind === 'miniboss'), `${worlds[0].stageDuration} -> ${worlds[9].stageDuration}`);
  check('Audio-Zonen decken city/asteroid/planet ab', audioZones.includes('city') && audioZones.includes('asteroid') && audioZones.includes('planet'), JSON.stringify(audioZones));
  check('Welt 10 heißt OMEGA PRIME', worlds[9].zoneName === 'OMEGA PRIME', worlds[9].zoneName);
  const w1Kinds = [];
  for (let lvl = 1; lvl <= 10; lvl++) {
    await page.evaluate((level) => { const g = window.__veyron; g.debugGod = true; g.debugJumpToStage(0, level); }, lvl);
    await page.waitForTimeout(60);
    w1Kinds.push(await state());
  }
  check('Welt 1: Level 1–9 mit Mini-Boss, Level 10 mit Weltboss (je 30–32 s)', w1Kinds.slice(0, 9).every((x) => x.levelKind === 'miniboss') && w1Kinds[9].levelKind === 'boss' && w1Kinds.every((x) => x.stageDuration >= 30 && x.stageDuration <= 32), JSON.stringify(w1Kinds.map((x) => ({ l: x.levelIndex, k: x.levelKind, d: x.stageDuration }))));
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
  const expectedMini = ['bastion', 'leviathan', 'raptor', 'hive', 'bastion', 'raptor', 'hive', 'bastion', 'raptor', 'bastion'];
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

  console.log('14) Touch- & Landscape-Layout (Joystick + Feuerknopf + Dock)');
  const mobilePage = await browser.newPage({ viewport: { width: 914, height: 411 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const mobileConsoleErrors = [];
  const mobilePageErrors = [];
  mobilePage.on('console', (msg) => { if (msg.type() === 'error') mobileConsoleErrors.push(msg.text()); });
  mobilePage.on('pageerror', (err) => mobilePageErrors.push(err.stack || err.message));
  await mobilePage.goto(baseUrl, { waitUntil: 'domcontentloaded' });
  await mobilePage.waitForFunction(() => Boolean(window.__veyron && window.__veyron.debugState), null, { timeout: 30000 });
  await mobilePage.waitForTimeout(1000);
  const mobileStyle = (selector) => mobilePage.evaluate((sel) => { const node = document.querySelector(sel); return node ? getComputedStyle(node).display : null; }, selector);
  check('Touch-Erkennung & Karten sichtbar', (await mobilePage.evaluate(() => document.documentElement.dataset.input === 'touch')) && (await mobileStyle('.controls-touch')) === 'grid');
  check('Desktop-Steuerkarten auf Touch verborgen', (await mobileStyle('.controls-desktop')) === 'none');
  check('Dreh-Hinweis im Landscape verborgen', await mobilePage.evaluate(() => getComputedStyle(document.getElementById('rotate-hint')).visibility === 'hidden'));
  const mobileStartBox = await mobilePage.locator('#btn-start').boundingBox();
  check('Start-Button im Landscape sichtbar', Boolean(mobileStartBox) && mobileStartBox.width > 40 && mobileStartBox.height >= 44, JSON.stringify(mobileStartBox));
  await mobilePage.tap('#btn-start');
  await mobilePage.waitForFunction(() => window.__veyron.debugState().mode === 'playing', null, { timeout: 4000 });
  await mobilePage.evaluate(() => {
    const g = window.__veyron;
    g.debugGod = true; g.enemies.clear(); g.projectiles.clear(); g.projectiles.clearEnemyBullets(); g.pickups.clear(); g.waves.state = 'idle';
    g.player.x = 0; g.player.z = 2; g.player.invulnerable = 0;
    g.debugSetWeapon('pulse', 1); g.debugSetMissiles(0); g.debugSetWings(0); g.debugSetShield(0); g.player.setOverdriveLevel(0); g.input.clearHeld(); g.syncHud();
  });
  await mobilePage.waitForTimeout(220);
  const pauseBox = await mobilePage.locator('#btn-pause').boundingBox();
  const stickRestBox = await mobilePage.locator('#touch-stick').boundingBox();
  const fireRestBox = await mobilePage.locator('#touch-fire').boundingBox();
  const dockBox = await mobilePage.locator('#weapon-switch').boundingBox();
  const modeBoxLand = await mobilePage.locator('#mode-switch').boundingBox();
  check('HUD-Pause-Button ist touch-tauglich (48 px)', Boolean(pauseBox) && pauseBox.width >= 48 && pauseBox.height >= 48, JSON.stringify(pauseBox));
  check('Touch-Steuerung & Waffen-Umschalter sichtbar', (await mobileStyle('.touch-controls')) === 'block' && (await mobileStyle('.hud-hint')) === 'none' && Boolean(stickRestBox) && Boolean(fireRestBox) && Boolean(dockBox) && dockBox.height >= 30, JSON.stringify({ switch: dockBox }));
  const mobileHudLayout = await mobilePage.evaluate(() => { const rect = (sel) => { const r = document.querySelector(sel).getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right), width: Math.round(r.width), height: Math.round(r.height) }; }; return { top: rect('.hud-top'), dock: rect('#weapon-switch'), mode: rect('#mode-switch'), pause: rect('#btn-pause'), stick: rect('#touch-stick'), fire: rect('#touch-fire'), vw: innerWidth, vh: innerHeight }; });
  check('Landscape: HUD oben kompakt & Buttons am unteren Rand', mobileHudLayout.top.bottom <= mobileHudLayout.vh * 0.18 && mobileHudLayout.dock.top >= mobileHudLayout.vh * 0.62 && mobileHudLayout.dock.bottom >= mobileHudLayout.vh - 115, JSON.stringify(mobileHudLayout));
  check('Landscape: Waffen-Umschalter überdeckt weder Pause noch Joystick/Feuer', mobileHudLayout.dock.right <= mobileHudLayout.pause.left + 1 && mobileHudLayout.dock.left > mobileHudLayout.stick.right && mobileHudLayout.dock.right < mobileHudLayout.fire.left, JSON.stringify({ dock: mobileHudLayout.dock, pause: mobileHudLayout.pause, stick: mobileHudLayout.stick, fire: mobileHudLayout.fire }));
  check('Landscape: Buttons direkt rechts neben Joystick (Waffen oben, Modus unten), frei von Pause/Feuer', Boolean(modeBoxLand) && mobileHudLayout.dock.left > mobileHudLayout.stick.right && mobileHudLayout.mode.left > mobileHudLayout.stick.right && mobileHudLayout.dock.bottom <= mobileHudLayout.mode.top - 1 && mobileHudLayout.mode.bottom >= mobileHudLayout.vh - 32 && mobileHudLayout.dock.right < mobileHudLayout.pause.left && mobileHudLayout.mode.right < mobileHudLayout.fire.left, JSON.stringify({ dock: mobileHudLayout.dock, mode: mobileHudLayout.mode, stick: mobileHudLayout.stick, pause: mobileHudLayout.pause, fire: mobileHudLayout.fire }));
  const cdp = await mobilePage.context().newCDPSession(mobilePage);
  const canvasBox = await mobilePage.locator('#game-canvas').boundingBox();
  const stickStartX = canvasBox.x + canvasBox.width * 0.26;
  const stickStartY = canvasBox.y + canvasBox.height * 0.6;
  const stickEndX = stickStartX - 42;
  const stickEndY = stickStartY - 34;
  const fireCenterX = fireRestBox.x + fireRestBox.width / 2;
  const fireCenterY = fireRestBox.y + fireRestBox.height / 2;
  const beforeStick = await mobilePage.evaluate(() => window.__veyron.debugState());
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: stickStartX, y: stickStartY, id: 1 }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: stickEndX, y: stickEndY, id: 1 }] });
  await mobilePage.waitForTimeout(480);
  const duringStick = await mobilePage.evaluate(() => window.__veyron.debugState());
  const stickUiActive = await mobilePage.evaluate(() => document.getElementById('touch-stick').classList.contains('is-active'));
  check('Joystick bewegt das Schiff', duringStick.playerX < beforeStick.playerX - 1.2 && duringStick.playerZ < beforeStick.playerZ - 0.8, `${beforeStick.playerX}/${beforeStick.playerZ} -> ${duringStick.playerX}/${duringStick.playerZ}`);
  check('Joystick allein feuert nicht', duringStick.bullets.player === 0, JSON.stringify(duringStick.bullets));
  check('Joystick wird visuell aktiv dargestellt', stickUiActive);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: stickEndX, y: stickEndY, id: 1 }, { x: fireCenterX, y: fireCenterY, id: 2 }] });
  await mobilePage.waitForTimeout(380);
  const duringFire = await mobilePage.evaluate(() => window.__veyron.debugState());
  const fireUiActive = await mobilePage.evaluate(() => document.getElementById('touch-fire').classList.contains('is-firing') && document.getElementById('touch-stick').classList.contains('is-active'));
  check('Feuerknopf rechts feuert', duringFire.bullets.player > 0, JSON.stringify(duringFire.bullets));
  check('Feuerknopf wird visuell hervorgehoben, Joystick bleibt aktiv', fireUiActive);
  await mobilePage.screenshot({ path: `${outDir}/07-mobile-action.png` });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await mobilePage.waitForTimeout(180);
  const afterRelease = await mobilePage.evaluate(() => ({ firing: window.__veyron.input.firing, stickActive: window.__veyron.input.stickActive, fireUi: document.getElementById('touch-fire').classList.contains('is-firing'), stickUi: document.getElementById('touch-stick').classList.contains('is-active') }));
  check('Loslassen beendet Joystick und Feuer', afterRelease.firing === false && afterRelease.stickActive === false && !afterRelease.fireUi && !afterRelease.stickUi, JSON.stringify(afterRelease));
  const modeBoxNow = await mobilePage.locator('#mode-switch').boundingBox();
  const modeCenterX = modeBoxNow.x + modeBoxNow.width / 2;
  const modeCenterY = modeBoxNow.y + modeBoxNow.height / 2;
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: stickStartX, y: stickStartY, id: 1 }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: stickEndX, y: stickEndY, id: 1 }] });
  await mobilePage.waitForTimeout(120);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: stickEndX, y: stickEndY, id: 1 }, { x: modeCenterX, y: modeCenterY, id: 2 }] });
  await mobilePage.waitForTimeout(240);
  const mobileModeState = await mobilePage.evaluate(() => ({ mode: window.__veyron.debugState().playerMode, stick: window.__veyron.input.stickActive, label: document.querySelector('#mode-switch .ms-label')?.textContent ?? '', groundVisible: window.__veyron.player.model.groundGroup.visible }));
  check('Touch: Modus-Button schaltet gleichzeitig bei gehaltenem Joystick um', mobileModeState.mode === 'ground' && mobileModeState.stick === true && mobileModeState.label === 'BODEN' && mobileModeState.groundVisible, JSON.stringify(mobileModeState));
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await mobilePage.waitForTimeout(160);
  await mobilePage.evaluate(() => { const g = window.__veyron; g.debugGod = true; g.enemies.clear(); g.projectiles.clearEnemyBullets(); g.pickups.clear(); g.debugJumpToStage(0, 10); });
  await mobilePage.waitForTimeout(250);
  await mobilePage.evaluate(() => window.__veyron.debugSkipToBoss());
  await mobilePage.waitForFunction(() => Boolean(window.__veyron.enemies.boss && window.__veyron.enemies.boss.hittable), null, { timeout: 9000, polling: 100 });
  await mobilePage.evaluate(() => { const g = window.__veyron; g.debugGod = true; g.projectiles.clearEnemyBullets(); });
  const landBoss = await mobilePage.evaluate(() => { const rect = (sel) => { const r = document.querySelector(sel).getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), width: Math.round(r.width), height: Math.round(r.height) }; }; return { bar: rect('#boss-bar'), dock: rect('#weapon-switch'), wave: rect('.hud-wave'), status: rect('.hud-status'), vw: innerWidth, vh: innerHeight }; });
  check('Landscape-Boss-Leiste kompakt unter dem oberen HUD', landBoss.bar.height <= 36 && landBoss.bar.top >= Math.max(landBoss.wave.bottom, landBoss.status.bottom) - 1 && landBoss.bar.bottom < landBoss.vh * 0.25 && landBoss.bar.width <= landBoss.vw * 0.65 && landBoss.dock.top >= landBoss.vh * 0.62, JSON.stringify(landBoss));
  await mobilePage.screenshot({ path: `${outDir}/08-mobile-boss.png` });
  await mobilePage.tap('#btn-pause');
  await mobilePage.waitForFunction(() => window.__veyron.debugState().mode === 'paused', null, { timeout: 3000 });
  const pauseTitleBox = await mobilePage.locator('#btn-pause-title').boundingBox();
  const qualityButtonBox = await mobilePage.locator('#btn-pause-quality').boundingBox();
  check('Touch-Pause öffnet Menü mit Titel- & Grafik-Button', (await mobilePage.evaluate(() => window.__veyron.debugState().mode)) === 'paused' && Boolean(pauseTitleBox) && pauseTitleBox.height > 0 && Boolean(qualityButtonBox) && qualityButtonBox.height >= 44);
  await mobilePage.tap('#btn-resume');
  await mobilePage.waitForFunction(() => window.__veyron.debugState().mode === 'playing', null, { timeout: 3000 });
  check('Touch-Fortsetzen funktioniert', (await mobilePage.evaluate(() => window.__veyron.debugState().mode)) === 'playing');

  console.log('15) Hochformat (Portrait)');
  const portraitPage = await browser.newPage({ viewport: { width: 411, height: 914 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const portraitConsoleErrors = [];
  const portraitPageErrors = [];
  portraitPage.on('console', (msg) => { if (msg.type() === 'error') portraitConsoleErrors.push(msg.text()); });
  portraitPage.on('pageerror', (err) => portraitPageErrors.push(err.stack || err.message));
  await portraitPage.goto(baseUrl, { waitUntil: 'domcontentloaded' });
  await portraitPage.waitForFunction(() => Boolean(window.__veyron && window.__veyron.debugState), null, { timeout: 30000 });
  await portraitPage.waitForTimeout(900);
  const portraitStyle = (selector) => portraitPage.evaluate((sel) => { const node = document.querySelector(sel); return node ? getComputedStyle(node).display : null; }, selector);
  check('Portrait: Touch-Erkennung & Karten sichtbar', (await portraitPage.evaluate(() => document.documentElement.dataset.input)) === 'touch' && (await portraitStyle('.controls-touch')) === 'grid');
  check('Portrait: kein Dreh-Hinweis & kein horizontaler Überlauf', await portraitPage.evaluate(() => getComputedStyle(document.getElementById('rotate-hint')).visibility === 'hidden' && document.documentElement.scrollWidth <= window.innerWidth + 1), await portraitPage.evaluate(() => `${document.documentElement.scrollWidth}/${window.innerWidth}`));
  await portraitPage.screenshot({ path: `${outDir}/09-portrait-title.png` });
  await portraitPage.tap('#btn-start');
  await portraitPage.waitForFunction(() => window.__veyron.debugState().mode === 'playing', null, { timeout: 4000 });
  await portraitPage.evaluate(() => {
    const g = window.__veyron;
    g.debugGod = true; g.enemies.clear(); g.projectiles.clear(); g.projectiles.clearEnemyBullets(); g.pickups.clear(); g.waves.state = 'idle';
    g.player.x = 0; g.player.z = 2; g.player.invulnerable = 0; g.debugSetWeapon('pulse', 1); g.debugSetMissiles(0); g.debugSetWings(0); g.debugSetShield(0); g.player.setOverdriveLevel(0); g.input.clearHeld(); g.syncHud();
  });
  await portraitPage.waitForTimeout(220);
  const portraitState = await portraitPage.evaluate(() => window.__veyron.debugState());
  check('Portrait-Kamera & schmaleres Spielfeld aktiv', portraitState.portrait === true && portraitState.fieldHalfWidth < 10.5, JSON.stringify({ portrait: portraitState.portrait, half: portraitState.fieldHalfWidth }));
  check('Level/Zone & Waffen-Umschalter im Portrait sichtbar', (await portraitStyle('.hud-wave')) !== 'none' && (await portraitStyle('.weapon-switch')) !== 'none' && (await portraitStyle('.mode-switch')) !== 'none' && (await portraitPage.evaluate(() => document.querySelector('.hud-wave').getBoundingClientRect().height > 10)));
  check('Touch-Steuerung im Portrait sichtbar', (await portraitStyle('.touch-controls')) === 'block');
  const portraitBoxes = await portraitPage.evaluate(() => { const rect = (sel) => { const r = document.querySelector(sel).getBoundingClientRect(); return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, width: r.width, height: r.height }; }; return { stick: rect('#touch-stick'), fire: rect('#touch-fire'), pause: rect('#btn-pause'), dock: rect('#weapon-switch'), mode: rect('#mode-switch'), top: rect('.hud-top'), vw: innerWidth, vh: innerHeight }; });
  check('Portrait: Buttons direkt rechts neben Joystick (Waffen oben, Modus unten), frei von Pause/Feuer', portraitBoxes.stick.right < portraitBoxes.pause.left && portraitBoxes.pause.right < portraitBoxes.fire.left && portraitBoxes.dock.left > portraitBoxes.stick.right && portraitBoxes.mode.left > portraitBoxes.stick.right && portraitBoxes.dock.bottom <= portraitBoxes.mode.top - 1 && portraitBoxes.mode.bottom <= portraitBoxes.pause.top - 1 && portraitBoxes.dock.right < portraitBoxes.fire.left && portraitBoxes.mode.right < portraitBoxes.fire.left && portraitBoxes.fire.right <= portraitBoxes.vw + 1 && portraitBoxes.pause.bottom <= portraitBoxes.vh + 1, JSON.stringify(portraitBoxes));
  check('Portrait: oberes HUD kompakt (< 14 % Höhe), Buttons rechts neben Joystick', portraitBoxes.top.bottom <= portraitBoxes.vh * 0.14 && portraitBoxes.dock.top >= portraitBoxes.vh * 0.70 && portraitBoxes.mode.top >= portraitBoxes.vh * 0.70 && portraitBoxes.dock.right <= portraitBoxes.vw + 1, JSON.stringify({ top: portraitBoxes.top, dock: portraitBoxes.dock, mode: portraitBoxes.mode, vh: portraitBoxes.vh }));
  const cdpP = await portraitPage.context().newCDPSession(portraitPage);
  const pCanvas = await portraitPage.locator('#game-canvas').boundingBox();
  const pStickX = pCanvas.x + pCanvas.width * 0.3;
  const pStickY = pCanvas.y + pCanvas.height * 0.65;
  const pFireX = portraitBoxes.fire.left + portraitBoxes.fire.width / 2;
  const pFireY = portraitBoxes.fire.top + portraitBoxes.fire.height / 2;
  const pBefore = await portraitPage.evaluate(() => window.__veyron.debugState());
  await cdpP.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: pStickX, y: pStickY, id: 1 }] });
  await cdpP.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: pStickX - 34, y: pStickY - 38, id: 1 }] });
  await portraitPage.waitForTimeout(420);
  await cdpP.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: pStickX - 34, y: pStickY - 38, id: 1 }, { x: pFireX, y: pFireY, id: 2 }] });
  await portraitPage.waitForTimeout(360);
  const pDuring = await portraitPage.evaluate(() => window.__veyron.debugState());
  check('Portrait: Joystick bewegt & Feuerknopf feuert', pDuring.playerX < pBefore.playerX - 1.0 && pDuring.bullets.player > 0, JSON.stringify({ before: pBefore.playerX, after: pDuring.playerX, bullets: pDuring.bullets }));
  await portraitPage.screenshot({ path: `${outDir}/10-portrait-action.png` });
  await cdpP.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await portraitPage.waitForTimeout(150);
  await portraitPage.tap('#mode-switch');
  await waitStateOn(portraitPage, () => window.__veyron.debugState().playerMode === 'ground', 2000);
  check('Portrait: Modus-Button schaltet per Tap in den Bodenmodus', await portraitPage.evaluate(() => window.__veyron.debugState().playerMode === 'ground' && document.querySelector('#mode-switch .ms-label')?.textContent === 'BODEN'));
  await portraitPage.evaluate(() => { const g = window.__veyron; g.debugGod = true; g.enemies.clear(); g.projectiles.clearEnemyBullets(); g.pickups.clear(); g.debugJumpToStage(0, 10); });
  await portraitPage.waitForTimeout(250);
  await portraitPage.evaluate(() => window.__veyron.debugSkipToBoss());
  await portraitPage.waitForFunction(() => Boolean(window.__veyron.enemies.boss && window.__veyron.enemies.boss.hittable), null, { timeout: 9000, polling: 100 });
  await portraitPage.evaluate(() => { const g = window.__veyron; g.debugGod = true; g.projectiles.clearEnemyBullets(); });
  const pBossLayout = await portraitPage.evaluate(() => { const rect = (sel) => { const r = document.querySelector(sel).getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), width: Math.round(r.width), height: Math.round(r.height) }; }; return { bar: rect('#boss-bar'), dock: rect('#weapon-switch'), wave: rect('.hud-wave'), status: rect('.hud-status'), vw: innerWidth, vh: innerHeight }; });
  check('Portrait-Boss-Leiste kompakt unter dem oberen HUD', pBossLayout.bar.height <= 38 && pBossLayout.bar.top >= Math.max(pBossLayout.wave.bottom, pBossLayout.status.bottom) - 1 && pBossLayout.bar.bottom < pBossLayout.vh * 0.2 && pBossLayout.bar.width <= pBossLayout.vw - 4 && pBossLayout.dock.top >= pBossLayout.vh * 0.70, JSON.stringify(pBossLayout));
  await portraitPage.screenshot({ path: `${outDir}/11-portrait-boss.png` });

  console.log('16) Fehlerkonsole');
  check('Keine Page-Errors', pageErrors.length === 0, pageErrors.join('\n'));
  check('Keine Console-Errors', consoleErrors.length === 0, consoleErrors.join('\n'));
  check('Keine Page-Errors (Touch)', mobilePageErrors.length === 0, mobilePageErrors.join('\n'));
  check('Keine Console-Errors (Touch)', mobileConsoleErrors.length === 0, mobileConsoleErrors.join('\n'));
  check('Keine Page-Errors (Portrait)', portraitPageErrors.length === 0, portraitPageErrors.join('\n'));
  check('Keine Console-Errors (Portrait)', portraitConsoleErrors.length === 0, portraitConsoleErrors.join('\n'));
  await mobilePage.close();
  await portraitPage.close();
  await page.waitForTimeout(200);
} finally {
  await browser.close();
  if (server) server.kill('SIGTERM');
}

fs.writeFileSync(path.join(outDir, 'results.json'), JSON.stringify({ failures, results }, null, 2));
console.log(`\n${results.length - failures}/${results.length} Checks bestanden.`);
if (failures > 0) process.exitCode = 1;
