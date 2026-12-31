import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';

/**
 * End-to-End-Smoke-Test für VEYRON.
 * Startet (falls SMOKE_URL nicht gesetzt) einen Vite-Dev-Server, öffnet das Spiel
 * in einem lokalen Chrome/Chromium/Edge und prüft Title, Bewegung, Schießen,
 * Score, Upgrade-Auswahl, Raketen, Waffen, Pickups, Schaden, Respawn, Pause,
 * Mute, Bosskampf, Game Over und Retry.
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
    '/usr/bin/chromium-browser',
  ].filter(Boolean);
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate;
  }
  throw new Error('Kein Chrome/Chromium/Edge gefunden. Setze CHROME_PATH.');
}

async function waitForServer(url, timeoutMs) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const response = await fetch(url);
      if (response.ok) return;
    } catch {
      // Server startet noch
    }
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  throw new Error(`Server unter ${url} nicht erreichbar`);
}

let server = null;
if (!process.env.SMOKE_URL) {
  const viteBin = path.resolve('node_modules/vite/bin/vite.js');
  server = spawn(
    process.execPath,
    [viteBin, '--host', '127.0.0.1', '--port', String(PORT), '--strictPort', '--bypass-lock'],
    { cwd: process.cwd(), stdio: ['ignore', 'pipe', 'pipe'] },
  );
  server.stderr?.on('data', (chunk) => {
    const text = String(chunk);
    if (text.toLowerCase().includes('error')) process.stderr.write(`[vite] ${text}`);
  });
  await waitForServer(baseUrl, 30000);
}

let failures = 0;
const results = [];
function check(name, condition, detail = '') {
  if (condition) {
    results.push({ name, ok: true });
    console.log(`  OK   ${name}`);
  } else {
    failures++;
    results.push({ name, ok: false, detail });
    console.error(`  FAIL ${name}${detail ? ` – ${detail}` : ''}`);
  }
}

const browser = await chromium.launch({
  executablePath: findBrowser(),
  headless: true,
  args: [
    '--use-angle=default',
    '--enable-webgl',
    '--ignore-gpu-blocklist',
    '--autoplay-policy=no-user-gesture-required',
  ],
});

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const consoleErrors = [];
  const pageErrors = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  page.on('pageerror', (err) => pageErrors.push(err.stack || err.message));

  const state = () => page.evaluate(() => window.__veyron.debugState());
  const waitState = (predicate, timeout = 6000, arg = undefined) =>
    page.waitForFunction(predicate, arg, { timeout, polling: 50 });
  const isHidden = (selector) =>
    page.evaluate((sel) => {
      const node = document.querySelector(sel);
      if (!node) return true;
      const style = getComputedStyle(node);
      return node.classList.contains('is-hidden') || style.visibility === 'hidden' || style.display === 'none';
    }, selector);
  const resetArena = () =>
    page.evaluate(() => {
      const g = window.__veyron;
      g.debugGod = true;
      g.enemies.clear();
      g.projectiles.clear();
      g.projectiles.clearEnemyBullets();
      g.missiles.clear();
      g.pickups.clear();
      g.waves.state = 'idle';
      g.respawnTimer = 0;
      g.pendingGameOver = 0;
      g.player.x = 0;
      g.player.z = 2;
      g.player.alive = true;
      g.player.invulnerable = 0;
      g.player.hull = g.player.maxHull;
      g.player.setVisible(true);
      g.input.clearHeld();
    });

  console.log('1) Titel & Boot');
  await page.goto(baseUrl, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => Boolean(window.__veyron && window.__veyron.debugState), null, { timeout: 30000 });
  await page.waitForTimeout(1200);
  let s = await state();
  check('Titelmodus aktiv', s.mode === 'title', JSON.stringify(s));
  check('Branding: VEYRON als Titel & Logo', (await page.title()) === 'VEYRON' && (await page.textContent('.title-logo')) === 'VEYRON' && (await page.textContent('.boot-mark')) === 'VEYRON');
  check('Titel-Overlay sichtbar', !(await isHidden('#overlay-title')));
  check('HUD im Titel verborgen', await isHidden('#hud'));
  check('Attract-Modus feuert (Spieler-Bolzen)', s.bullets.player > 0);
  await page.screenshot({ path: `${outDir}/01-title.png` });

  console.log('2) Start & Action-Screenshot');
  await page.click('#btn-start');
  await waitState(() => window.__veyron.debugState().mode === 'playing');
  await page.evaluate(() => {
    const g = window.__veyron;
    g.debugGod = true;
    g.player.invulnerable = 0;
  });
  await page.keyboard.down('Space');
  await page.waitForTimeout(2300);
  s = await state();
  check(
    'Start: Welle 1, 3 Leben, 100 Hülle, Puls I',
    s.wave === 1 && s.lives === 3 && s.hull === 100 && s.weapon === 'pulse' && s.weaponLevel === 1 && s.missiles === 0,
    JSON.stringify(s),
  );
  check('Titel-Overlay nach Start verborgen', await isHidden('#overlay-title'));
  check('HUD nach Start sichtbar', !(await isHidden('#hud')));
  check('HUD zeigt Waffe PULS I', (await page.textContent('#weapon-value')) === 'PULS I');
  check(
    'Welt 1 ist die Xenon-Stadt',
    s.zone === 'city' && (await page.textContent('#zone-value')) === 'XENON-STADT',
    JSON.stringify({ zone: s.zone, hud: await page.textContent('#zone-value') }),
  );
  check('Gegner in Welle 1 vorhanden', s.enemies > 0, JSON.stringify(s));
  check('Spieler-Bolzen fliegen', s.bullets.player > 0, JSON.stringify(s));
  await page.screenshot({ path: `${outDir}/02-action.png` });

  console.log('3) Bewegung');
  const x0 = (await state()).playerX;
  await page.keyboard.down('KeyD');
  await waitState(() => window.__veyron.debugState().playerX > 3.0, 3000);
  await page.keyboard.up('KeyD');
  const xRight = (await state()).playerX;
  check('Bewegung nach rechts (D)', xRight > x0 + 2.5, `${x0} -> ${xRight}`);
  await page.keyboard.down('KeyA');
  await waitState(() => window.__veyron.debugState().playerX < -3.0, 4000);
  await page.keyboard.up('KeyA');
  const xLeft = (await state()).playerX;
  check('Bewegung nach links (A)', xLeft < -2.5, `${xRight} -> ${xLeft}`);
  await page.keyboard.down('KeyS');
  await waitState(() => window.__veyron.debugState().playerZ > 3.0, 2500);
  await page.keyboard.up('KeyS');
  await page.keyboard.down('KeyW');
  await waitState(() => window.__veyron.debugState().playerZ < 0.5, 2500);
  await page.keyboard.up('KeyW');
  check('Bewegung auf Z-Achse (W/S)', (await state()).playerZ < 0.5);
  await page.keyboard.up('Space');

  console.log('4) Schießen, Treffer, Score');
  await resetArena();
  await page.evaluate(() => {
    const g = window.__veyron;
    g.debugSetWeapon('pulse', 1);
    g.debugSetMissiles(0);
    g.enemies.spawn({ kind: 'wasp', x: 0, y: 5.3, z: -9, hpMul: 0.5, amplitude: 0, freq: 2.2, scoreMul: 1, cycle: 0 });
    g.enemies.spawn({ kind: 'wasp', x: 0.4, y: 5.5, z: -11, hpMul: 0.5, amplitude: 0, freq: 2.2, scoreMul: 1, cycle: 0 });
  });
  const killsBefore = (await state()).kills;
  await page.keyboard.down('Space');
  await waitState((target) => window.__veyron.debugState().kills > target, 5000, killsBefore);
  await page.keyboard.up('Space');
  s = await state();
  check('Abschuss erhöht Score', s.score > 0 && s.kills > killsBefore, JSON.stringify({ score: s.score, kills: s.kills }));
  check('Score im HUD aktualisiert', (await page.textContent('#score-value')) !== '000000');

  console.log('5) Upgrade-Auswahl (Klick & Tastatur)');
  await resetArena();
  await page.evaluate(() => window.__veyron.debugSpawnPickup('upgrade', window.__veyron.player.x));
  await waitState(() => window.__veyron.debugState().mode === 'upgrade', 5000);
  await page.waitForTimeout(450);
  const offers = await page.evaluate(() =>
    Array.from(document.querySelectorAll('.upgrade-card')).map((card) => ({
      kind: card.dataset.kind,
      weapon: card.dataset.weapon,
      title: card.querySelector('.upgrade-name')?.textContent ?? '',
    })),
  );
  check('Upgrade-Overlay sichtbar', !(await isHidden('#overlay-upgrade')));
  check('Genau 3 Upgrade-Karten', offers.length === 3, JSON.stringify(offers));
  check('Primärwaffen-Upgrade wird angeboten', offers.some((o) => o.kind === 'weapon' && o.weapon === 'pulse' && o.title === 'PULS-KANONE II'), JSON.stringify(offers));
  check('Zielraketen werden angeboten', offers.some((o) => o.kind === 'missile'), JSON.stringify(offers));
  await page.screenshot({ path: `${outDir}/03-upgrade.png` });
  await page.click('.upgrade-card[data-kind="missile"]');
  await waitState(() => window.__veyron.debugState().mode === 'playing', 3000);
  s = await state();
  check('Raketen-Upgrade installiert', s.missiles === 1, JSON.stringify({ missiles: s.missiles }));
  check('HUD zeigt RAKETEN MK I', (await page.textContent('#missile-value')) === 'MK I');
  check('Upgrade-Overlay wieder verborgen', await isHidden('#overlay-upgrade'));

  await resetArena();
  await page.evaluate(() => window.__veyron.debugSpawnPickup('upgrade', window.__veyron.player.x));
  await waitState(() => window.__veyron.debugState().mode === 'upgrade', 5000);
  await page.waitForTimeout(200);
  const firstTitle = await page.textContent('.upgrade-card[data-index="0"] .upgrade-name');
  check('Erste Karte ist aktives Waffen-Upgrade', firstTitle === 'PULS-KANONE II', String(firstTitle));
  await page.keyboard.press('Digit1');
  await waitState(() => window.__veyron.debugState().mode === 'playing', 3000);
  s = await state();
  check('Tastaturwahl installiert Puls-Upgrade', s.weapon === 'pulse' && s.weaponLevel === 2, JSON.stringify({ weapon: s.weapon, lvl: s.weaponLevel }));
  check('HUD zeigt PULS II', (await page.textContent('#weapon-value')) === 'PULS II');

  console.log('6) Reparatur-Pickup');
  await resetArena();
  await page.evaluate(() => {
    const g = window.__veyron;
    g.player.hull = 40;
    g.debugSpawnPickup('repair', g.player.x);
  });
  await waitState(() => window.__veyron.debugState().hull > 40, 4000);
  s = await state();
  check('Reparatur-Pickup heilt Hülle', s.hull === 80, JSON.stringify({ hull: s.hull }));
  check('HUD-Hüllenwert aktualisiert', (await page.textContent('#hull-value')) === '80');

  const buffed = await page.evaluate(() => {
    const g = window.__veyron;
    g.player.hull = 60;
    g.player.setOverdriveLevel(2);
    g.player.applyArmorUpgrade();
    g.syncHud();
    return g.debugState();
  });
  check('Hüllenpanzerung erhöht Max-Hülle und heilt', buffed.hullMax === 125 && buffed.hull === 85 && buffed.armor === 1, JSON.stringify({ hull: buffed.hull, max: buffed.hullMax, armor: buffed.armor }));
  check('HUD zeigt erweiterte Hülle', (await page.textContent('#hull-value')) === '85/125');
  check('Feuerleitung erhöht Schadensbonus', buffed.overdrive === 2 && (await page.textContent('#bonus-value')) === '+16 %');
  await page.evaluate(() => {
    const g = window.__veyron;
    g.player.setOverdriveLevel(0);
    g.syncHud();
  });

  console.log('7) Waffen- & Raketenmechanik');
  await resetArena();
  const pierceBase = await page.evaluate(() => {
    const g = window.__veyron;
    g.debugSetWeapon('lance', 2);
    g.debugSetMissiles(0);
    g.enemies.spawn({ kind: 'wasp', x: 0, y: 5.3, z: -6, hpMul: 1.5, amplitude: 0, freq: 2.2, scoreMul: 1, cycle: 0 });
    g.enemies.spawn({ kind: 'wasp', x: 0, y: 5.3, z: -10, hpMul: 1.5, amplitude: 0, freq: 2.2, scoreMul: 1, cycle: 0 });
    const kills = g.debugState().kills;
    g.projectiles.spawnPlayer(0, 5.04, -1, 0, 0, -112, 40, [1.15, 2.2, 3.0], 1.35, { pierce: 2, splash: 0, life: 1.05 });
    return kills;
  });
  await waitState((target) => window.__veyron.debugState().kills >= target, 3000, pierceBase + 2);
  check('Laser-Lanze durchbohrt zwei Gegner mit einem Bolzen', (await state()).kills >= pierceBase + 2);
  check('HUD zeigt Waffe LANZE II', (await page.textContent('#weapon-value')) === 'LANZE II');

  await resetArena();
  const splashBase = await page.evaluate(() => {
    const g = window.__veyron;
    g.debugSetWeapon('nova', 2);
    g.enemies.spawn({ kind: 'wasp', x: 0, y: 5.3, z: -7, hpMul: 0.5, amplitude: 0, freq: 2.2, scoreMul: 1, cycle: 0 });
    g.enemies.spawn({ kind: 'wasp', x: 0.9, y: 5.3, z: -7.2, hpMul: 0.5, amplitude: 0, freq: 2.2, scoreMul: 1, cycle: 0 });
    g.enemies.spawn({ kind: 'wasp', x: -0.9, y: 5.3, z: -6.8, hpMul: 0.5, amplitude: 0, freq: 2.2, scoreMul: 1, cycle: 0 });
    const kills = g.debugState().kills;
    g.projectiles.spawnPlayer(0, 5.04, -1, 0, 0, -60, 30, [0.78, 0.9, 3.1], 1.55, { pierce: 0, splash: 2.2, life: 1.5 });
    return kills;
  });
  await waitState((target) => window.__veyron.debugState().kills >= target, 3500, splashBase + 3);
  check('Nova-Werfer tötet drei Gegner per Flächenschaden', (await state()).kills >= splashBase + 3);
  check('HUD zeigt Waffe NOVA II', (await page.textContent('#weapon-value')) === 'NOVA II');

  await resetArena();
  await page.evaluate(() => {
    const g = window.__veyron;
    g.debugSetWeapon('scatter', 4);
    g.debugSetMissiles(0);
  });
  await page.keyboard.down('Space');
  await page.waitForTimeout(140);
  await page.keyboard.up('Space');
  s = await state();
  check('Streufeuer MK IV verschießt 9 Bolzen', s.bullets.player >= 9, JSON.stringify(s.bullets));
  check('HUD zeigt Waffe STREU IV', (await page.textContent('#weapon-value')) === 'STREU IV');

  await resetArena();
  await page.evaluate(() => {
    const g = window.__veyron;
    g.debugSetWeapon('pulse', 1);
    g.debugSetMissiles(1);
    g.missiles.clear();
    g.player.missileTimer = 0.02;
    window.__testTarget = g.enemies.spawn({
      kind: 'lancer',
      x: 4.5,
      y: 6.1,
      z: -24,
      hoverZ: -22,
      hoverTime: 20,
      hpMul: 3,
      scoreMul: 1,
      cycle: 0,
    });
  });
  await waitState(() => window.__veyron.debugState().missileShots >= 1, 3000);
  check('Zielrakete startet automatisch', (await state()).missileShots >= 1);
  await page.waitForTimeout(180);
  await page.screenshot({ path: `${outDir}/04-rockets.png` });
  await waitState(() => window.__testTarget && window.__testTarget.hp < window.__testTarget.maxHp, 4000);
  check('Zielrakete trifft und beschädigt den Lancer', true);
  await page.evaluate(() => {
    const g = window.__veyron;
    window.__testTarget = null;
    g.enemies.clear();
    g.missiles.clear();
    g.debugSetMissiles(0);
  });

  console.log('8) Schaden, Leben verlieren & Respawn');
  await resetArena();
  await page.evaluate(() => {
    const g = window.__veyron;
    g.debugGod = false;
    g.debugSetWeapon('pulse', 2);
    g.debugSetMissiles(0);
    g.projectiles.spawnEnemy(g.player.x, g.player.y, g.player.z - 1.2, 0, 0, 28, 0.36, [2.2, 0.3, 1.2]);
  });
  await waitState(() => window.__veyron.debugState().invulnerable > 0, 2500);
  s = await state();
  check('Gegner-Bullet verursacht Schaden', s.hull === s.hullMax - 18 && s.invulnerable > 0, JSON.stringify({ hull: s.hull, max: s.hullMax, inv: s.invulnerable }));

  await page.evaluate(() => {
    const g = window.__veyron;
    g.projectiles.clearEnemyBullets();
    g.player.hull = 8;
    g.player.invulnerable = 0;
    g.projectiles.spawnEnemy(g.player.x, g.player.y, g.player.z - 1.2, 0, 0, 28, 0.36, [2.2, 0.3, 1.2]);
  });
  await waitState(() => window.__veyron.debugState().lives === 2 && window.__veyron.debugState().alive, 5000);
  s = await state();
  check('Zerstörung kostet Leben und Respawn läuft', s.lives === 2 && s.alive && s.hull === s.hullMax && s.hullMax === 125, JSON.stringify({ lives: s.lives, alive: s.alive, hull: s.hull, max: s.hullMax }));
  check('Respawn reduziert aktive Waffenstufe um 1', s.weapon === 'pulse' && s.weaponLevel === 1, JSON.stringify({ weapon: s.weapon, lvl: s.weaponLevel }));
  check('HUD zeigt nach Respawn PULS I', (await page.textContent('#weapon-value')) === 'PULS I');
  await page.waitForTimeout(200);

  console.log('9) Pause & Mute');
  await page.evaluate(() => {
    window.__veyron.debugGod = true;
  });
  await page.keyboard.press('KeyP');
  await waitState(() => window.__veyron.debugState().mode === 'paused', 2000);
  await page.waitForTimeout(120);
  check('P pausiert das Spiel', (await state()).mode === 'paused');
  check('Pause-Overlay sichtbar', !(await isHidden('#overlay-pause')));
  await page.keyboard.press('KeyP');
  await waitState(() => window.__veyron.debugState().mode === 'playing', 2000);
  check('P setzt das Spiel fort', (await state()).mode === 'playing');
  check('Pause-Overlay wieder verborgen', await isHidden('#overlay-pause'));

  await page.click('#btn-pause');
  await waitState(() => window.__veyron.debugState().mode === 'paused', 2000);
  check('HUD-Pause-Button pausiert das Spiel', (await state()).mode === 'paused');
  await page.click('#btn-resume');
  await waitState(() => window.__veyron.debugState().mode === 'playing', 2000);

  await page.click('#btn-pause');
  await waitState(() => window.__veyron.debugState().mode === 'paused', 2000);
  await page.click('#btn-pause-title');
  await waitState(() => window.__veyron.debugState().mode === 'title', 2000);
  check('Pause-Menü führt zum Titel', (await state()).mode === 'title' && !(await isHidden('#overlay-title')));
  await page.click('#btn-start');
  await waitState(() => window.__veyron.debugState().mode === 'playing', 2000);

  await page.evaluate(() => window.__veyronHost.onBackground());
  await waitState(() => window.__veyron.debugState().mode === 'paused', 2000);
  check('Host-Background pausiert das Spiel', (await state()).mode === 'paused');
  await page.evaluate(() => window.__veyronHost.onForeground());
  await page.waitForTimeout(100);
  check('Host-Foreground lässt die Pause bestehen', (await state()).mode === 'paused');
  await page.click('#btn-resume');
  await waitState(() => window.__veyron.debugState().mode === 'playing', 2000);

  const backPlaying = await page.evaluate(() => window.__veyronHost.handleBack());
  await page.waitForTimeout(80);
  check('Host-Back pausiert laufendes Spiel', backPlaying === 'handled' && (await state()).mode === 'paused', `${backPlaying}`);
  const backPaused = await page.evaluate(() => window.__veyronHost.handleBack());
  await page.waitForTimeout(80);
  check('Host-Back führt aus Pause zum Titel', backPaused === 'handled' && (await state()).mode === 'title', `${backPaused}`);
  const backTitle = await page.evaluate(() => window.__veyronHost.handleBack());
  check('Host-Back auf Titel meldet exit', backTitle === 'exit', String(backTitle));
  await page.click('#btn-start');
  await waitState(() => window.__veyron.debugState().mode === 'playing', 2000);

  const mutedBefore = await page.evaluate(() => window.__veyron.audio.muted);
  await page.keyboard.press('KeyM', { delay: 80 });
  await page.waitForTimeout(120);
  const mutedAfter = await page.evaluate(() => window.__veyron.audio.muted);
  check('M schaltet Ton um', mutedAfter === !mutedBefore, `${mutedBefore} -> ${mutedAfter}`);
  if (mutedAfter) check('HUD zeigt TON AUS', (await page.textContent('#mute-indicator')) === 'TON AUS');
  await page.keyboard.press('KeyM', { delay: 80 });
  await page.waitForTimeout(100);

  console.log('10) Waffen über MK IV, Drohnen, Schild & Kettenblitz');
  await resetArena();
  await page.evaluate(() => {
    const g = window.__veyron;
    g.debugSetWeapon('pulse', 5);
    g.debugSetMissiles(8);
    g.debugSetWings(0);
    g.player.setOverdriveLevel(0);
  });
  s = await state();
  check('Waffe über MK IV ausbaubar', s.weapon === 'pulse' && s.weaponLevel === 5, JSON.stringify({ weapon: s.weapon, level: s.weaponLevel }));
  check('HUD zeigt PULS V', (await page.textContent('#weapon-value')) === 'PULS V');

  await page.evaluate(() => window.__veyron.debugSpawnPickup('upgrade', window.__veyron.player.x));
  await waitState(() => window.__veyron.debugState().mode === 'upgrade', 5000);
  const over4Offers = await page.evaluate(() =>
    Array.from(document.querySelectorAll('.upgrade-card')).map((card) => ({
      kind: card.dataset.kind,
      title: card.querySelector('.upgrade-name')?.textContent ?? '',
    })),
  );
  check(
    'Upgrade-Angebot führt über MK IV hinaus',
    over4Offers.some((o) => o.title === 'PULS-KANONE VI'),
    JSON.stringify(over4Offers),
  );
  check('Begleitdrohnen werden als Upgrade angeboten', over4Offers.some((o) => o.kind === 'wing'), JSON.stringify(over4Offers));
  await page.click('.upgrade-card[data-kind="wing"]');
  await waitState(() => window.__veyron.debugState().mode === 'playing', 3000);
  s = await state();
  check('Begleitdrohnen installiert', s.wings === 1 && (await page.textContent('#wing-value')) === '1', JSON.stringify({ wings: s.wings }));

  await page.evaluate(() => {
    const g = window.__veyron;
    g.enemies.clear();
    g.projectiles.clear();
    g.input.clearHeld();
  });
  await page.waitForTimeout(750);
  s = await state();
  check('Drohnen feuern autonom', s.bullets.player > 0, JSON.stringify(s.bullets));

  await page.evaluate(() => window.__veyron.debugSpawnPickup('upgrade', window.__veyron.player.x));
  await waitState(() => window.__veyron.debugState().mode === 'upgrade', 5000);
  await page.waitForTimeout(150);
  const beyondTitle = await page.textContent('.upgrade-card[data-index="0"] .upgrade-name');
  check('Erste Karte ist PULS-KANONE VI', beyondTitle === 'PULS-KANONE VI', String(beyondTitle));
  await page.keyboard.press('Digit1');
  await waitState(() => window.__veyron.debugState().mode === 'playing', 3000);
  s = await state();
  check('Waffe steigt auf Stufe 6', s.weapon === 'pulse' && s.weaponLevel === 6, JSON.stringify({ level: s.weaponLevel }));
  check('HUD zeigt PULS VI', (await page.textContent('#weapon-value')) === 'PULS VI');

  await resetArena();
  await page.evaluate(() => {
    const g = window.__veyron;
    g.debugGod = false;
    g.debugSetWings(0);
    g.debugSetMissiles(0);
    g.debugSetShield(2);
    g.player.invulnerable = 0;
    g.player.shieldCharges = 2;
    g.syncHud();
  });
  check('HUD zeigt Schildladungen', (await page.textContent('#shield-value')) === '◆◆');
  await page.evaluate(() => {
    const g = window.__veyron;
    g.projectiles.spawnEnemy(g.player.x, g.player.y, g.player.z - 1.2, 0, 0, 28, 0.36, [2.2, 0.3, 1.2]);
  });
  await waitState(() => window.__veyron.debugState().shieldCharges === 1, 2500);
  s = await state();
  check(
    'Phasenschild absorbiert Treffer',
    s.hull === s.hullMax && s.shieldCharges === 1 && s.invulnerable > 0,
    JSON.stringify({ hull: s.hull, max: s.hullMax, charges: s.shieldCharges, inv: s.invulnerable }),
  );
  check('HUD zeigt verbleibende Schildladung', (await page.textContent('#shield-value')) === '◆◇');
  await page.evaluate(() => {
    const g = window.__veyron;
    g.player.invulnerable = 0;
    g.player.shieldRechargeTimer = 0.2;
  });
  await waitState(() => window.__veyron.debugState().shieldCharges === 2, 2500);
  check('Schild lädt sich wieder auf', (await page.textContent('#shield-value')) === '◆◆');

  await resetArena();
  const chainBase = await page.evaluate(() => {
    const g = window.__veyron;
    g.debugSetWings(0);
    g.debugSetMissiles(0);
    g.debugSetShield(0);
    g.debugSetWeapon('arc', 2);
    g.projectiles.clear();
    for (const z of [-6.5, -8.5, -10.5]) {
      g.enemies.spawn({ kind: 'wasp', x: 0, y: 5.3, z, hpMul: 0.25, amplitude: 0, freq: 2.2, scoreMul: 1, cycle: 0 });
    }
    const kills = g.debugState().kills;
    g.projectiles.spawnPlayer(0, 5.3, -2, 0, 0, -90, 14, [0.85, 2.3, 2.15], 0.9, { chain: 2, chainRange: 4.8, life: 1.2 });
    return kills;
  });
  await waitState((target) => window.__veyron.debugState().kills >= target, 3500, chainBase + 3);
  check('Kettenblitz springt auf drei Gegner', (await state()).kills >= chainBase + 3);
  check('HUD zeigt Waffe BLITZ II', (await page.textContent('#weapon-value')) === 'BLITZ II');

  await resetArena();
  await page.evaluate(() => {
    const g = window.__veyron;
    g.debugSetWeapon('rail', 9);
    g.debugSetWings(0);
    g.debugSetMissiles(0);
    g.player.setOverdriveLevel(0);
    g.projectiles.clear();
    g.input.clearHeld();
  });
  await page.keyboard.down('Space');
  await page.waitForTimeout(170);
  await page.keyboard.up('Space');
  s = await state();
  check('Massentreiber MK IX verschießt 3 Schüsse', s.bullets.player >= 3, JSON.stringify(s.bullets));
  check('HUD zeigt Waffe RAIL IX', (await page.textContent('#weapon-value')) === 'RAIL IX');

  console.log('10b) Qualitätsstufen & Boss-Leisten-Layout');
  await resetArena();
  await page.evaluate(() => window.__veyron.debugSetQuality('high'));
  await page.waitForTimeout(180);
  const qHigh = await state();
  check(
    'Qualität HOCH: Bloom, Reflexion, Scatter, MSAA',
    qHigh.quality === 'high' && !qHigh.qualityProfile.direct && qHigh.qualityProfile.reflection && qHigh.qualityProfile.bloom && qHigh.qualityProfile.scatter && qHigh.qualityProfile.msaa === 4,
    JSON.stringify(qHigh.qualityProfile),
  );
  await page.evaluate(() => window.__veyron.debugSetQuality('medium'));
  await page.waitForTimeout(180);
  const qMedium = await state();
  check(
    'Qualität MITTEL: Bloom ohne Scatter/MSAA, kleinere Pixeldichte',
    qMedium.quality === 'medium' && !qMedium.qualityProfile.scatter && qMedium.qualityProfile.bloom && qMedium.qualityProfile.reflection && qMedium.qualityProfile.msaa === 0 && qMedium.qualityProfile.pixelRatioCap < qHigh.qualityProfile.pixelRatioCap,
    JSON.stringify(qMedium.qualityProfile),
  );
  await page.evaluate(() => window.__veyron.debugSetQuality('low'));
  await page.waitForTimeout(220);
  const qLow = await state();
  check(
    'Qualität NIEDRIG: Direct-Render ohne Postprocessing',
    qLow.quality === 'low' && qLow.qualityProfile.direct && !qLow.qualityProfile.reflection && !qLow.qualityProfile.bloom && !qLow.qualityProfile.scatter && !qLow.qualityProfile.motes && qLow.dpr <= 0.81,
    JSON.stringify({ profile: qLow.qualityProfile, dpr: qLow.dpr }),
  );
  await page.click('#btn-pause');
  await waitState(() => window.__veyron.debugState().mode === 'paused', 2000);
  check('Grafik-Button zeigt NIEDRIG', (await page.textContent('#btn-pause-quality')) === 'GRAFIK: NIEDRIG');
  await page.click('#btn-pause-quality');
  await page.waitForTimeout(150);
  check('Grafik-Button wechselt auf AUTO', (await state()).qualityPreference === 'auto', String((await state()).qualityPreference));
  await page.click('#btn-resume');
  await waitState(() => window.__veyron.debugState().mode === 'playing', 2000);

  console.log('10c) Audio-Engine (Soundoverhaul)');
  await page.waitForTimeout(1700);
  const audioInfo = await page.evaluate(() => {
    const g = window.__veyron;
    const a = g.audio;
    a.ensure();
    a.setMuted(false);
    a.shoot('pulse', 2);
    a.shoot('scatter', 2);
    a.shoot('lance', 2);
    a.shoot('nova', 2);
    a.shoot('arc', 2);
    a.shoot('rail', 2);
    a.enemyShoot(0.3);
    a.saucerShoot(-0.3);
    a.hit(0.2);
    a.missile();
    a.explosion(0.8, -0.2);
    a.explosion(1.5, 0.2);
    a.explosion(2.4, 0);
    a.asteroidBreak(1, 0.1);
    a.playerHit();
    a.shieldBreak();
    a.shieldRestore();
    a.powerup();
    a.upgradeOpen();
    a.repair();
    a.alarm();
    a.bossPhase();
    a.gameOver();
    a.click();
    return a.debugInfo();
  });
  check('Audio-Engine aktiv (WebAudio running)', audioInfo.ready === true && audioInfo.state === 'running', JSON.stringify({ ready: audioInfo.ready, state: audioInfo.state }));
  check(
    'Layer-Soundbank vollständig geladen',
    audioInfo.banksLoaded >= 30 && audioInfo.totalClips >= 90,
    JSON.stringify({ banks: audioInfo.banksLoaded, clips: audioInfo.totalClips }),
  );
  check(
    'Round-Robin-Variationen & Delay-Banken vorhanden',
    audioInfo.variations.pulse >= 3 && audioInfo.variations.explodeMedium >= 3 && audioInfo.variations.hit >= 4 && audioInfo.variations.rail >= 3,
    JSON.stringify({ pulse: audioInfo.variations.pulse, hit: audioInfo.variations.hit, rail: audioInfo.variations.rail }),
  );
  check(
    'Ambience-Betten für alle Zonen',
    Array.isArray(audioInfo.beds) && audioInfo.beds.length === 3 && audioInfo.beds.includes('city') && audioInfo.beds.includes('asteroid') && audioInfo.beds.includes('planet'),
    JSON.stringify(audioInfo.beds),
  );
  await page.waitForTimeout(240);
  const audioAfter = await page.evaluate(() => window.__veyron.audio.debugInfo());
  check('Ducking nach großen Sounds aktiv', audioAfter.ducking === true, JSON.stringify({ ducking: audioAfter.ducking }));
  check('Musik- & Ambience-Bus aktiv', audioAfter.musicGain > 0 && audioAfter.ambienceGain > 0, JSON.stringify({ music: audioAfter.musicGain, amb: audioAfter.ambienceGain }));
  await page.waitForTimeout(1200);

  console.log('11) Bosskampf & Phasen');
  await resetArena();
  await page.evaluate(() => {
    const g = window.__veyron;
    g.debugGod = true;
    g.player.hull = g.player.maxHull;
    g.player.lives = 3;
    g.debugSetWeapon('pulse', 2);
    g.debugSetMissiles(0);
    g.debugJumpToWave(4);
  });
  await page.waitForFunction(() => Boolean(window.__veyron.enemies.boss && window.__veyron.enemies.boss.hittable), null, {
    timeout: 10000,
    polling: 80,
  });
  await page.keyboard.down('Space');
  await page.waitForTimeout(700);
  await page.keyboard.up('Space');
  s = await state();
  check('Boss (Veyron-Kern) erscheint in Welle 4', s.bossHp !== null && s.bossPhase === 1 && s.wave === 4, JSON.stringify({ bossHp: s.bossHp, phase: s.bossPhase }));
  check('Boss-Leiste sichtbar', !(await isHidden('#boss-bar')));
  const bossLayout = await page.evaluate(() => {
    const rect = (selector) => {
      const r = document.querySelector(selector).getBoundingClientRect();
      return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, width: r.width, height: r.height };
    };
    return {
      bar: rect('#boss-bar'),
      wave: rect('.hud-wave'),
      status: rect('.hud-status'),
      score: rect('.hud-score'),
      vw: window.innerWidth,
      vh: window.innerHeight,
    };
  });
  check('Boss-Leiste ist kompakt', bossLayout.bar.height <= 44, JSON.stringify(bossLayout.bar));
  check(
    'Boss-Leiste überdeckt das HUD nicht',
    bossLayout.bar.top >= Math.max(bossLayout.wave.bottom, bossLayout.status.bottom, bossLayout.score.bottom) - 1 && bossLayout.bar.bottom < bossLayout.vh * 0.3 && bossLayout.bar.width <= bossLayout.vw * 0.6,
    JSON.stringify(bossLayout),
  );
  await page.screenshot({ path: `${outDir}/05-boss.png` });

  const scoreBeforeBoss = s.score;
  await page.evaluate(() => window.__veyron.debugSetBossHpFraction(0.5));
  await waitState(() => window.__veyron.debugState().bossPhase === 2, 2500);
  check('Boss erreicht Phase II', (await state()).bossPhase === 2);
  await page.waitForTimeout(450);
  await page.screenshot({ path: `${outDir}/06-boss-phase2.png` });

  await page.evaluate(() => window.__veyron.debugSetBossHpFraction(0.2));
  await waitState(() => window.__veyron.debugState().bossPhase === 3, 2500);
  check('Boss erreicht Phase III', (await state()).bossPhase === 3);

  await page.evaluate(() => window.__veyron.debugSetBossHpFraction(0));
  await waitState(() => window.__veyron.debugState().bossDying === true, 2500);
  check('Boss-Selbstzerstörung startet', (await state()).bossDying === true);
  await page.waitForTimeout(850);
  await page.screenshot({ path: `${outDir}/07-boss-dying.png` });
  await waitState(() => window.__veyron.debugState().bossesDefeated >= 1 && window.__veyron.debugState().waveState === 'clearing', 8000);
  s = await state();
  check('Boss besiegt, Score erhöht', s.bossesDefeated === 1 && s.score > scoreBeforeBoss, JSON.stringify({ score: s.score, defeated: s.bossesDefeated }));
  check('Boss-Drops erscheinen', s.pickups > 0, JSON.stringify({ pickups: s.pickups }));
  // Drops für den deterministischen Wellen-Test entfernen, damit nicht erneut ein Upgrade-Modal aufgeht.
  await page.evaluate(() => window.__veyron.pickups.clear());
  await waitState(() => window.__veyron.debugState().wave === 5 && window.__veyron.debugState().waveState === 'spawning', 7000);
  s = await state();
  check('Welle 5 startet nach Boss (Zyklus 2)', s.wave === 5 && s.cycle === 1, JSON.stringify({ wave: s.wave, cycle: s.cycle }));
  check(
    'Welle 5 wechselt in den Asteroidengürtel',
    s.zone === 'asteroid' && (await page.textContent('#zone-value')) === 'ASTEROIDENGÜRTEL',
    JSON.stringify({ zone: s.zone, hud: await page.textContent('#zone-value') }),
  );
  check('Ambience folgt der Zone (Asteroidengürtel)', (await page.evaluate(() => window.__veyron.audio.debugInfo().zone)) === 'asteroid');

  console.log('12) Neue Gegnertypen & Zonen');
  await resetArena();
  await page.evaluate(() => {
    const g = window.__veyron;
    g.debugSetWeapon('pulse', 1);
    g.debugSetMissiles(0);
    g.debugSetWings(0);
    g.debugSetShield(0);
    g.player.setOverdriveLevel(0);
    g.projectiles.clear();
    g.enemies.clear();
    window.__asteroid = g.enemies.spawn({ kind: 'asteroid', x: 0, z: -7, hpMul: 0.08, amplitude: 0, freq: 1, cycle: 0 });
    window.__saucer = g.enemies.spawn({
      kind: 'saucer',
      x: 4.2,
      z: -10,
      hoverZ: -9,
      hoverTime: 12,
      strafeAmp: 0.3,
      hpMul: 8,
      cycle: 0,
    });
  });
  await page.keyboard.down('Space');
  await page.waitForFunction(() => window.__asteroid && window.__asteroid.state === 'dead', null, {
    timeout: 6000,
    polling: 80,
  });
  await page.keyboard.up('Space');
  check('Asteroid zerstörbar', true);
  await page.waitForFunction(() => window.__veyron.debugState().bullets.enemy > 0, null, {
    timeout: 12000,
    polling: 80,
  });
  check('Saucer feuert Fächersalve', true);
  await page.evaluate(() => {
    window.__asteroid = null;
    window.__saucer = null;
    const g = window.__veyron;
    g.enemies.clear();
    g.projectiles.clear();
    g.pickups.clear();
    g.waves.jumpTo(9);
    g.debugGod = true;
  });
  await waitState(() => window.__veyron.debugState().wave === 9 && window.__veyron.debugState().zone === 'planet', 5000);
  await page.waitForFunction(() => window.__veyron.enemies.enemies.some((enemy) => enemy.kind === 'saucer'), null, {
    timeout: 10000,
    polling: 100,
  });
  s = await state();
  check(
    'Welle 9 wechselt zur Alienwelt XEN-7',
    s.zone === 'planet' && s.zoneName.includes('XEN-7') && (await page.textContent('#zone-value')) === 'XEN-7 // ALIENWELT',
    JSON.stringify({ zone: s.zone, name: s.zoneName }),
  );
  check('Ambience folgt der Zone (XEN-7)', (await page.evaluate(() => window.__veyron.audio.debugInfo().zone)) === 'planet');
  await page.waitForTimeout(250);
  await page.screenshot({ path: `${outDir}/09-planet-zone.png` });
  check('Saucer-Patrouille erscheint in der Alienwelt', s.enemies > 0);

  console.log('13) Game Over, Highscore & Retry');
  const beforeGameOverScore = (await state()).score;
  await page.evaluate(() => {
    const g = window.__veyron;
    g.debugGod = false;
    g.enemies.clear();
    g.projectiles.clear();
    g.missiles.clear();
    g.pickups.clear();
    g.waves.state = 'idle';
    g.respawnTimer = 0;
    g.pendingGameOver = 0;
    g.player.lives = 1;
    g.player.hull = 6;
    g.player.alive = true;
    g.player.invulnerable = 0;
    g.player.setVisible(true);
    g.player.x = 0;
    g.player.z = 2;
    g.projectiles.spawnEnemy(g.player.x, g.player.y, g.player.z - 1.2, 0, 0, 28, 0.36, [2.2, 0.3, 1.2]);
  });
  await waitState(() => window.__veyron.debugState().mode === 'gameover', 5000);
  s = await state();
  check('Game Over nach letztem Leben', s.mode === 'gameover' && s.lives === 0, JSON.stringify({ mode: s.mode, lives: s.lives }));
  check('Game-Over-Overlay sichtbar', !(await isHidden('#overlay-gameover')));
  check('Score im Game-Over-Overlay', (await page.textContent('#stat-score')) === String(beforeGameOverScore).padStart(6, '0'));
  const storedBest = await page.evaluate(() => Number(window.localStorage.getItem('veyron-best-v1') ?? '0'));
  check('Highscore in localStorage gespeichert', storedBest >= beforeGameOverScore && storedBest > 0, `${storedBest}`);
  await page.waitForTimeout(650);
  await page.screenshot({ path: `${outDir}/08-gameover.png` });

  await page.keyboard.press('Enter');
  await waitState(() => window.__veyron.debugState().mode === 'playing', 3000);
  s = await state();
  check(
    'Enter startet neuen Run mit Reset',
    s.mode === 'playing' && s.score === 0 && s.lives === 3 && s.hull === 100 && s.hullMax === 100 && s.wave === 1 && s.weapon === 'pulse' && s.weaponLevel === 1 && s.missiles === 0,
    JSON.stringify({ mode: s.mode, score: s.score, lives: s.lives, hull: s.hull, wave: s.wave, weapon: s.weapon, lvl: s.weaponLevel, missiles: s.missiles }),
  );
  check('Game-Over-Overlay wieder verborgen', await isHidden('#overlay-gameover'));
  check('Highscore bleibt nach Retry erhalten', s.highscore >= beforeGameOverScore, `${s.highscore}`);

  console.log('14) Touch- & Landscape-Layout (Joystick + Feuerknopf)');
  const mobilePage = await browser.newPage({
    viewport: { width: 914, height: 411 },
    deviceScaleFactor: 2,
    hasTouch: true,
    isMobile: true,
  });
  const mobileConsoleErrors = [];
  const mobilePageErrors = [];
  mobilePage.on('console', (msg) => {
    if (msg.type() === 'error') mobileConsoleErrors.push(msg.text());
  });
  mobilePage.on('pageerror', (err) => mobilePageErrors.push(err.stack || err.message));
  await mobilePage.goto(baseUrl, { waitUntil: 'domcontentloaded' });
  await mobilePage.waitForFunction(() => Boolean(window.__veyron && window.__veyron.debugState), null, { timeout: 30000 });
  await mobilePage.waitForTimeout(1000);
  const mobileStyle = (selector) =>
    mobilePage.evaluate((sel) => {
      const node = document.querySelector(sel);
      return node ? getComputedStyle(node).display : null;
    }, selector);
  check('Touch-Erkennung aktiv', await mobilePage.evaluate(() => document.documentElement.dataset.input === 'touch'));
  check('Touch-Steuerkarten sichtbar', (await mobileStyle('.controls-touch')) === 'grid');
  check('Desktop-Steuerkarten auf Touch verborgen', (await mobileStyle('.controls-desktop')) === 'none');
  check('Dreh-Hinweis im Landscape verborgen', await mobilePage.evaluate(() => getComputedStyle(document.getElementById('rotate-hint')).visibility === 'hidden'));
  await mobilePage.screenshot({ path: `${outDir}/09-mobile-title.png` });

  await mobilePage.tap('#btn-start');
  await mobilePage.waitForFunction(() => window.__veyron.debugState().mode === 'playing', null, { timeout: 3000 });
  await mobilePage.evaluate(() => {
    const g = window.__veyron;
    g.debugGod = true;
    g.enemies.clear();
    g.projectiles.clear();
    g.projectiles.clearEnemyBullets();
    g.pickups.clear();
    g.waves.state = 'idle';
    g.player.x = 0;
    g.player.z = 2;
    g.player.invulnerable = 0;
    g.debugSetWeapon('pulse', 1);
    g.debugSetMissiles(0);
    g.debugSetWings(0);
    g.debugSetShield(0);
    g.player.setOverdriveLevel(0);
    g.input.clearHeld();
    g.syncHud();
  });
  await mobilePage.waitForTimeout(250);
  const pauseBox = await mobilePage.locator('#btn-pause').boundingBox();
  const stickRestBox = await mobilePage.locator('#touch-stick').boundingBox();
  const fireRestBox = await mobilePage.locator('#touch-fire').boundingBox();
  check('HUD-Pause-Button ist touch-tauglich (48 px)', Boolean(pauseBox) && pauseBox.width >= 48 && pauseBox.height >= 48, JSON.stringify(pauseBox));
  check(
    'Touch-Steuerung sichtbar, Tastatur-Hinweis ausgeblendet',
    (await mobileStyle('.touch-controls')) === 'block' &&
      (await mobileStyle('.hud-hint')) === 'none' &&
      Boolean(stickRestBox) &&
      stickRestBox.width >= 100 &&
      Boolean(fireRestBox) &&
      fireRestBox.width >= 90,
    JSON.stringify({ stick: stickRestBox, fire: fireRestBox }),
  );

  const cdp = await mobilePage.context().newCDPSession(mobilePage);
  const canvasBox = await mobilePage.locator('#game-canvas').boundingBox();
  const stickStartX = canvasBox.x + canvasBox.width * 0.28;
  const stickStartY = canvasBox.y + canvasBox.height * 0.6;
  const stickEndX = stickStartX - 44;
  const stickEndY = stickStartY - 34;
  const fireCenterX = fireRestBox.x + fireRestBox.width / 2;
  const fireCenterY = fireRestBox.y + fireRestBox.height / 2;
  const beforeStick = await mobilePage.evaluate(() => window.__veyron.debugState());
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: stickStartX, y: stickStartY, id: 1 }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: stickEndX, y: stickEndY, id: 1 }] });
  await mobilePage.waitForTimeout(480);
  const duringStick = await mobilePage.evaluate(() => window.__veyron.debugState());
  const stickUiActive = await mobilePage.evaluate(() => document.getElementById('touch-stick').classList.contains('is-active'));
  check(
    'Joystick bewegt das Schiff',
    duringStick.playerX < beforeStick.playerX - 1.2 && duringStick.playerZ < beforeStick.playerZ - 0.8,
    `${beforeStick.playerX}/${beforeStick.playerZ} -> ${duringStick.playerX}/${duringStick.playerZ}`,
  );
  check('Joystick allein feuert nicht', duringStick.bullets.player === 0, JSON.stringify(duringStick.bullets));
  check('Joystick wird visuell aktiv dargestellt', stickUiActive);

  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [
      { x: stickEndX, y: stickEndY, id: 1 },
      { x: fireCenterX, y: fireCenterY, id: 2 },
    ],
  });
  await mobilePage.waitForTimeout(380);
  const duringFire = await mobilePage.evaluate(() => window.__veyron.debugState());
  const fireUiActive = await mobilePage.evaluate(
    () =>
      document.getElementById('touch-fire').classList.contains('is-firing') &&
      document.getElementById('touch-stick').classList.contains('is-active'),
  );
  check('Feuerknopf rechts feuert', duringFire.bullets.player > 0, JSON.stringify(duringFire.bullets));
  check('Feuerknopf wird visuell hervorgehoben, Joystick bleibt aktiv', fireUiActive);
  await mobilePage.screenshot({ path: `${outDir}/10-mobile-action.png` });

  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await mobilePage.waitForTimeout(180);
  const afterRelease = await mobilePage.evaluate(() => ({
    firing: window.__veyron.input.firing,
    stickActive: window.__veyron.input.stickActive,
    fireUi: document.getElementById('touch-fire').classList.contains('is-firing'),
    stickUi: document.getElementById('touch-stick').classList.contains('is-active'),
  }));
  check(
    'Loslassen beendet Joystick und Feuer',
    afterRelease.firing === false && afterRelease.stickActive === false && !afterRelease.fireUi && !afterRelease.stickUi,
    JSON.stringify(afterRelease),
  );

  await mobilePage.evaluate(() => {
    const g = window.__veyron;
    g.debugGod = true;
    g.enemies.clear();
    g.projectiles.clearEnemyBullets();
    g.pickups.clear();
    g.waves.jumpTo(4);
  });
  await mobilePage.waitForFunction(() => window.__veyron.debugState().bossHp !== null, null, {
    timeout: 10000,
    polling: 100,
  });
  await mobilePage.evaluate(() => {
    window.__veyron.debugGod = true;
    window.__veyron.projectiles.clearEnemyBullets();
  });
  const landBoss = await mobilePage.evaluate(() => {
    const rect = (selector) => {
      const r = document.querySelector(selector).getBoundingClientRect();
      return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, width: r.width, height: r.height };
    };
    return { bar: rect('#boss-bar'), wave: rect('.hud-wave'), status: rect('.hud-status'), vw: innerWidth, vh: innerHeight };
  });
  check(
    'Landscape-Boss-Leiste kompakt unter dem HUD',
    landBoss.bar.height <= 36 &&
      landBoss.bar.top >= Math.max(landBoss.wave.bottom, landBoss.status.bottom) - 1 &&
      landBoss.bar.bottom < landBoss.vh * 0.4 &&
      landBoss.bar.width <= landBoss.vw * 0.6,
    JSON.stringify(landBoss),
  );
  await mobilePage.screenshot({ path: `${outDir}/11-mobile-boss.png` });

  await mobilePage.tap('#btn-pause');
  await mobilePage.waitForFunction(() => window.__veyron.debugState().mode === 'paused', null, { timeout: 3000 });
  const pauseTitleBox = await mobilePage.locator('#btn-pause-title').boundingBox();
  const qualityButtonBox = await mobilePage.locator('#btn-pause-quality').boundingBox();
  check('Touch-Pause öffnet das Pause-Menü', (await mobilePage.evaluate(() => window.__veyron.debugState().mode)) === 'paused');
  check('Titel-Button im Pause-Menü ist sichtbar', Boolean(pauseTitleBox) && pauseTitleBox.width > 0 && pauseTitleBox.height > 0);
  check('Grafik-Button im Pause-Menü ist sichtbar', Boolean(qualityButtonBox) && qualityButtonBox.width > 0 && qualityButtonBox.height >= 48);
  await mobilePage.tap('#btn-resume');
  await mobilePage.waitForFunction(() => window.__veyron.debugState().mode === 'playing', null, { timeout: 3000 });
  check('Touch-Fortsetzen funktioniert', (await mobilePage.evaluate(() => window.__veyron.debugState().mode)) === 'playing');

  console.log('15) Hochformat (Portrait)');
  const portraitPage = await browser.newPage({
    viewport: { width: 411, height: 914 },
    deviceScaleFactor: 2,
    hasTouch: true,
    isMobile: true,
  });
  const portraitConsoleErrors = [];
  const portraitPageErrors = [];
  portraitPage.on('console', (msg) => {
    if (msg.type() === 'error') portraitConsoleErrors.push(msg.text());
  });
  portraitPage.on('pageerror', (err) => portraitPageErrors.push(err.stack || err.message));
  await portraitPage.goto(baseUrl, { waitUntil: 'domcontentloaded' });
  await portraitPage.waitForFunction(() => Boolean(window.__veyron && window.__veyron.debugState), null, { timeout: 30000 });
  await portraitPage.waitForTimeout(900);
  const portraitStyle = (selector) =>
    portraitPage.evaluate((sel) => {
      const node = document.querySelector(sel);
      return node ? getComputedStyle(node).display : null;
    }, selector);
  check('Portrait: Touch-Erkennung & Karten sichtbar', (await portraitPage.evaluate(() => document.documentElement.dataset.input)) === 'touch' && (await portraitStyle('.controls-touch')) === 'grid');
  check('Portrait: kein Dreh-Hinweis', await portraitPage.evaluate(() => getComputedStyle(document.getElementById('rotate-hint')).visibility === 'hidden'));
  check('Portrait: kein horizontaler Überlauf', await portraitPage.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), await portraitPage.evaluate(() => `${document.documentElement.scrollWidth}/${window.innerWidth}`));
  await portraitPage.screenshot({ path: `${outDir}/12-portrait-title.png` });

  await portraitPage.tap('#btn-start');
  await portraitPage.waitForFunction(() => window.__veyron.debugState().mode === 'playing', null, { timeout: 3000 });
  await portraitPage.evaluate(() => {
    const g = window.__veyron;
    g.debugGod = true;
    g.enemies.clear();
    g.projectiles.clear();
    g.projectiles.clearEnemyBullets();
    g.pickups.clear();
    g.waves.state = 'idle';
    g.player.x = 0;
    g.player.z = 2;
    g.player.invulnerable = 0;
    g.debugSetWeapon('pulse', 1);
    g.debugSetMissiles(0);
    g.debugSetWings(0);
    g.debugSetShield(0);
    g.player.setOverdriveLevel(0);
    g.input.clearHeld();
    g.syncHud();
  });
  await portraitPage.waitForTimeout(200);
  const portraitState = await portraitPage.evaluate(() => window.__veyron.debugState());
  check('Portrait-Kamera & schmaleres Spielfeld aktiv', portraitState.portrait === true && portraitState.fieldHalfWidth < 10.5, JSON.stringify({ portrait: portraitState.portrait, half: portraitState.fieldHalfWidth }));
  check('Welle & Zone im Portrait sichtbar', (await portraitStyle('.hud-wave')) !== 'none' && (await portraitPage.evaluate(() => document.querySelector('.hud-wave').getBoundingClientRect().height > 10)));
  check('Touch-Steuerung im Portrait sichtbar', (await portraitStyle('.touch-controls')) === 'block');
  const portraitBoxes = await portraitPage.evaluate(() => {
    const rect = (selector) => {
      const r = document.querySelector(selector).getBoundingClientRect();
      return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, width: r.width, height: r.height };
    };
    return { stick: rect('#touch-stick'), fire: rect('#touch-fire'), pause: rect('#btn-pause'), vw: innerWidth, vh: innerHeight };
  });
  check(
    'Portrait: Joystick, Pause und Feuerknopf überlappen nicht',
    portraitBoxes.stick.right < portraitBoxes.pause.left &&
      portraitBoxes.pause.right < portraitBoxes.fire.left &&
      portraitBoxes.fire.right <= portraitBoxes.vw + 1 &&
      portraitBoxes.pause.bottom <= portraitBoxes.vh + 1,
    JSON.stringify(portraitBoxes),
  );

  const cdpP = await portraitPage.context().newCDPSession(portraitPage);
  const pCanvas = await portraitPage.locator('#game-canvas').boundingBox();
  const pStickX = pCanvas.x + pCanvas.width * 0.3;
  const pStickY = pCanvas.y + pCanvas.height * 0.65;
  const pFireBox = portraitBoxes.fire;
  const pFireX = pFireBox.left + pFireBox.width / 2;
  const pFireY = pFireBox.top + pFireBox.height / 2;
  const pBefore = await portraitPage.evaluate(() => window.__veyron.debugState());
  await cdpP.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: pStickX, y: pStickY, id: 1 }] });
  await cdpP.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: pStickX - 34, y: pStickY - 38, id: 1 }] });
  await portraitPage.waitForTimeout(420);
  await cdpP.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [
      { x: pStickX - 34, y: pStickY - 38, id: 1 },
      { x: pFireX, y: pFireY, id: 2 },
    ],
  });
  await portraitPage.waitForTimeout(360);
  const pDuring = await portraitPage.evaluate(() => window.__veyron.debugState());
  check(
    'Portrait: Joystick bewegt & Feuerknopf feuert',
    pDuring.playerX < pBefore.playerX - 1.0 && pDuring.bullets.player > 0,
    JSON.stringify({ before: pBefore.playerX, after: pDuring.playerX, bullets: pDuring.bullets }),
  );
  await portraitPage.screenshot({ path: `${outDir}/13-portrait-action.png` });
  await cdpP.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await portraitPage.waitForTimeout(150);

  await portraitPage.evaluate(() => {
    const g = window.__veyron;
    g.debugGod = true;
    g.enemies.clear();
    g.projectiles.clearEnemyBullets();
    g.pickups.clear();
    g.waves.jumpTo(4);
  });
  await portraitPage.waitForFunction(() => window.__veyron.debugState().bossHp !== null, null, {
    timeout: 10000,
    polling: 100,
  });
  await portraitPage.evaluate(() => {
    window.__veyron.debugGod = true;
    window.__veyron.projectiles.clearEnemyBullets();
  });
  const pBossLayout = await portraitPage.evaluate(() => {
    const rect = (selector) => {
      const r = document.querySelector(selector).getBoundingClientRect();
      return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, width: r.width, height: r.height };
    };
    return { bar: rect('#boss-bar'), wave: rect('.hud-wave'), status: rect('.hud-status'), vw: innerWidth, vh: innerHeight };
  });
  check(
    'Portrait-Boss-Leiste kompakt unter dem HUD',
    pBossLayout.bar.height <= 36 &&
      pBossLayout.bar.top >= Math.max(pBossLayout.wave.bottom, pBossLayout.status.bottom) - 1 &&
      pBossLayout.bar.bottom < pBossLayout.vh * 0.25 &&
      pBossLayout.bar.width <= pBossLayout.vw - 6,
    JSON.stringify(pBossLayout),
  );
  await portraitPage.screenshot({ path: `${outDir}/14-portrait-boss.png` });

  console.log('16) Fehlerkonsole');
  check('Keine Page-Errors', pageErrors.length === 0, pageErrors.join('\n'));
  check('Keine Console-Errors', consoleErrors.length === 0, consoleErrors.join('\n'));
  check('Keine Page-Errors (Touch)', mobilePageErrors.length === 0, mobilePageErrors.join('\n'));
  check('Keine Console-Errors (Touch)', mobileConsoleErrors.length === 0, mobileConsoleErrors.join('\n'));
  check('Keine Page-Errors (Portrait)', portraitPageErrors.length === 0, portraitPageErrors.join('\n'));
  check('Keine Console-Errors (Portrait)', portraitConsoleErrors.length === 0, portraitConsoleErrors.join('\n'));
  await mobilePage.close();
  await portraitPage.close();

  await page.waitForTimeout(300);
} finally {
  await browser.close();
  if (server) server.kill('SIGTERM');
}

fs.writeFileSync(path.join(outDir, 'results.json'), JSON.stringify({ failures, results }, null, 2));
console.log(`\n${results.length - failures}/${results.length} Checks bestanden.`);
if (failures > 0) process.exitCode = 1;
