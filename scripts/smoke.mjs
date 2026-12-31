import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';

/**
 * End-to-End-Smoke-Test für VEYRON:
 * Titel & Overlays (Welten/Loadout), Kampagnenstart, lange Level, Primär-Slot-
 * Wechsel, 3+3 Loadout, neue Sekundärwaffen (Flak/EMP/Nano), Ausbau über MK IV,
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
    g.debugGod = true; g.enemies.clear(); g.projectiles.clear(); g.projectiles.clearEnemyBullets(); g.missiles.clear(); g.pickups.clear(); g.flakShells.length = 0;
    g.waves.state = 'idle'; g.respawnTimer = 0; g.pendingGameOver = 0; g.player.x = 0; g.player.z = 2; g.player.alive = true; g.player.invulnerable = 0; g.player.hull = g.player.maxHull; g.player.setVisible(true); g.input.clearHeld();
  });
  const resolveUpgradesAndAdvance = async (targetWorld, targetLevel, timeout = 12000) => {
    const deadline = Date.now() + timeout;
    while (Date.now() < deadline) {
      const st = await state();
      if (st.mode === 'upgrade') { await page.evaluate(() => document.querySelector('.upgrade-card')?.click()); await page.waitForTimeout(260); continue; }
      if (st.mode === 'playing' && st.world === targetWorld && st.levelIndex === targetLevel) return true;
      await page.waitForTimeout(140);
    }
    return false;
  };

  console.log('1) Titel, Branding & Kampagnen-Overlays');
  await page.goto(baseUrl, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => Boolean(window.__veyron && window.__veyron.debugState), null, { timeout: 30000 });
  await page.waitForTimeout(1100);
  let s = await state();
  check('Titelmodus aktiv', s.mode === 'title', JSON.stringify({ mode: s.mode }));
  check('Branding: VEYRON als Titel & Logo', (await page.title()) === 'VEYRON' && (await page.textContent('.title-logo')) === 'VEYRON' && (await page.textContent('.boot-mark')) === 'VEYRON');
  check('Titel-Overlay sichtbar, HUD verborgen', !(await isHidden('#overlay-title')) && (await isHidden('#hud')));
  check('Attract-Modus feuert (Spieler-Bolzen)', s.bullets.player > 0);
  check('Titel zeigt Fortschritt & Loadout', (await page.textContent('#title-progress')).includes('IRON FRONTIER') && (await page.textContent('#title-loadout-summary')).includes('PULS'));
  await page.screenshot({ path: `${outDir}/01-title.png` });

  await page.click('#btn-loadout');
  await page.waitForTimeout(200);
  check('Loadout-Overlay zeigt 12 Karten (6 Primär, 6 Sekundär)', !(await isHidden('#overlay-loadout')) && (await page.evaluate(() => document.querySelectorAll('#loadout-primaries .loadout-card').length)) === 6 && (await page.evaluate(() => document.querySelectorAll('#loadout-secondaries .loadout-card').length)) === 6);
  await page.click('#loadout-primaries .loadout-card[data-id="lance"]');
  check('Abwählen deaktiviert Übernehmen (2/3)', (await page.evaluate(() => document.getElementById('btn-loadout-apply').disabled)) === true && (await page.textContent('#loadout-primary-count')) === '2/3');
  await page.click('#loadout-primaries .loadout-card[data-id="arc"]');
  await page.click('#loadout-secondaries .loadout-card[data-id="shield"]');
  await page.click('#loadout-secondaries .loadout-card[data-id="flak"]');
  check('3 Primär + 3 Sekundär aktiviert Übernehmen', (await page.evaluate(() => document.getElementById('btn-loadout-apply').disabled)) === false);
  await page.screenshot({ path: `${outDir}/02-loadout.png` });
  await page.click('#btn-loadout-apply');
  await page.waitForTimeout(250);
  const summaryAfter = await page.textContent('#title-loadout-summary');
  check('Loadout übernommen und gespeichert', (await isHidden('#overlay-loadout')) && summaryAfter.includes('BLITZ') && summaryAfter.includes('FLAK'), summaryAfter);
  const storedLoadout = await page.evaluate(() => JSON.parse(localStorage.getItem('veyron-loadout-v1') || '{}'));
  check('Loadout in localStorage persistiert', storedLoadout.primaries?.join(',') === 'pulse,scatter,arc' && storedLoadout.secondaries?.join(',') === 'missile,drone,flak', JSON.stringify(storedLoadout));

  await page.click('#btn-worlds');
  await page.waitForTimeout(250);
  check('Welten-Overlay zeigt 10 Welten mit je 10 Leveln', !(await isHidden('#overlay-worlds')) && (await page.evaluate(() => document.querySelectorAll('.world-card').length)) === 10 && (await page.evaluate(() => document.querySelectorAll('.world-level-btn').length)) === 100);
  await page.screenshot({ path: `${outDir}/03-worlds.png` });
  await page.click('.world-card:nth-child(1) .world-level-btn:nth-child(5)');
  await page.waitForTimeout(250);
  check('Level-Auswahl setzt Fortschritt (Welt 1, Level 5)', (await isHidden('#overlay-worlds')) && (await page.textContent('#title-progress')).includes('LEVEL 05'), await page.textContent('#title-progress'));
  await page.click('#btn-worlds');
  await page.waitForTimeout(200);
  await page.click('.world-card:nth-child(1) .world-level-btn:nth-child(1)');
  await page.waitForTimeout(250);
  check('Zurück auf Welt 1, Level 1', (await page.textContent('#title-progress')).includes('LEVEL 01'));

  console.log('2) Start, lange Level & HUD-Dock');
  await page.click('#btn-start');
  await waitState(() => window.__veyron.debugState().mode === 'playing');
  await page.evaluate(() => { const g = window.__veyron; g.debugGod = true; g.player.invulnerable = 0; });
  await page.waitForTimeout(2800);
  s = await state();
  check('Start: HUD sichtbar, Titel verborgen', (await isHidden('#overlay-title')) && !(await isHidden('#hud')));
  check('Welt 1 / Level 1 aktiv (Iron Frontier)', s.world === 0 && s.levelIndex === 1 && s.levelKind === 'normal' && s.zoneName === 'IRON FRONTIER', JSON.stringify({ world: s.world, level: s.levelIndex, zone: s.zoneName }));
  check('Level sind deutlich länger (>= 56 s)', s.stageDuration >= 56, String(s.stageDuration));
  check('Level läuft & spawnt Gegner', s.stageTime > 1 && s.enemies > 0, JSON.stringify({ time: s.stageTime, enemies: s.enemies }));
  check('HUD zeigt WELT 01 · LEVEL 01', (await page.textContent('#wave-value')) === 'WELT 01 · LEVEL 01', await page.textContent('#wave-value'));
  const dockInfo = await page.evaluate(() => ({ primary: [...document.querySelectorAll('.primary-slot')].map((b) => ({ text: b.textContent ?? '', active: b.classList.contains('is-active') })), secondary: [...document.querySelectorAll('.secondary-chip')].map((b) => b.textContent ?? '') }));
  check('HUD-Dock zeigt 3 Primär- & 3 Sekundär-Slots', dockInfo.primary.length === 3 && dockInfo.secondary.length === 3 && dockInfo.primary[0].active && dockInfo.primary[0].text.includes('PULS') && dockInfo.secondary[2].includes('FLAK'), JSON.stringify(dockInfo));
  await page.keyboard.down('Space');
  await page.waitForTimeout(320);
  s = await state();
  await page.keyboard.up('Space');
  check('Spieler-Bolzen fliegen & Score steigt', s.bullets.player > 0 && s.score > 0, JSON.stringify({ bullets: s.bullets, score: s.score }));
  await page.screenshot({ path: `${outDir}/04-action.png` });

  console.log('3) Bewegung & Primär-Slot-Wechsel');
  const x0 = (await state()).playerX;
  await page.keyboard.down('KeyD'); await page.waitForTimeout(420); await page.keyboard.up('KeyD');
  const xRight = (await state()).playerX;
  await page.keyboard.down('KeyA'); await page.waitForTimeout(900); await page.keyboard.up('KeyA');
  const xLeft = (await state()).playerX;
  check('Bewegung nach rechts (D)', xRight > x0 + 2.2, `${x0} -> ${xRight}`);
  check('Bewegung nach links (A)', xLeft < -2.5, `${xRight} -> ${xLeft}`);
  await page.keyboard.press('Digit2'); await page.waitForTimeout(150);
  s = await state();
  check('Taste 2 wechselt auf Primär-Slot 2 (STREU)', s.activeSlot === 1 && s.weapon === 'scatter' && s.weaponLevel === 1 && (await page.textContent('#weapon-value')) === 'STREU I', JSON.stringify({ slot: s.activeSlot, weapon: s.weapon }));
  await page.click('.primary-slot[data-slot="2"]'); await page.waitForTimeout(150);
  s = await state();
  check('Klick auf HUD-Dock wechselt auf Slot 3 (BLITZ)', s.activeSlot === 2 && s.weapon === 'arc' && (await page.textContent('#weapon-value')) === 'BLITZ I', JSON.stringify({ slot: s.activeSlot, weapon: s.weapon }));
  check('Waffen-Slots behalten ihre Stufen (kein Tausch/Verlust)', s.weaponLevels.pulse === 1 && s.weaponLevels.scatter === 1 && s.weaponLevels.arc === 1, JSON.stringify(s.weaponLevels));
  await page.keyboard.press('Digit1'); await page.waitForTimeout(120);

  console.log('4) Upgrade-Auswahl & Ausbau über MK IV');
  await resetArena();
  await page.evaluate(() => {
    const g = window.__veyron;
    g.debugSetLoadout(['pulse', 'scatter', 'arc'], ['missile', 'drone', 'flak']);
    g.player.setWeaponLevel('pulse', 1);
    g.player.setWeaponLevel('scatter', 10);
    g.player.setWeaponLevel('arc', 10);
    g.player.setSecondaryLevel('missile', 1);
  });
  await page.evaluate(() => window.__veyron.debugSpawnPickup('upgrade', window.__veyron.player.x));
  await waitState(() => window.__veyron.debugState().mode === 'upgrade', 5000);
  const offers1 = await page.evaluate(() => Array.from(document.querySelectorAll('.upgrade-card')).map((c) => ({ kind: c.dataset.kind, title: c.querySelector('.upgrade-name')?.textContent ?? '', id: c.dataset.weapon ?? '' })));
  check('Upgrade-Overlay zeigt genau 3 Karten', !(await isHidden('#overlay-upgrade')) && offers1.length === 3, JSON.stringify(offers1));
  check('Erste Karte ist aktives Primär-Upgrade (PULS-KANONE II)', offers1[0]?.title === 'PULS-KANONE II', JSON.stringify(offers1));
  check('Garantiertes Sekundär-Upgrade aus dem Loadout', offers1.some((o) => o.kind === 'secondary' && ['missile', 'drone', 'flak'].includes(o.id)), JSON.stringify(offers1));
  await page.click('.upgrade-card[data-kind="secondary"]');
  await waitState(() => window.__veyron.debugState().mode === 'playing', 3000);
  s = await state();
  const secTotal = Object.values(s.secondaryLevels).reduce((a, b) => a + b, 0);
  check('Sekundär-Upgrade installiert (Summe der Stufen 4)', secTotal === 4, JSON.stringify(s.secondaryLevels));
  await page.evaluate(() => window.__veyron.debugSpawnPickup('upgrade', window.__veyron.player.x));
  await waitState(() => window.__veyron.debugState().mode === 'upgrade', 5000);
  await page.keyboard.press('Digit1');
  await waitState(() => window.__veyron.debugState().mode === 'playing', 3000);
  s = await state();
  check('Tastaturwahl installiert Puls-Upgrade (PULS II)', s.weapon === 'pulse' && s.weaponLevel === 2 && (await page.textContent('#weapon-value')) === 'PULS II', JSON.stringify({ level: s.weaponLevel }));
  await page.evaluate(() => window.__veyron.debugSetWeapon('pulse', 5));
  await page.evaluate(() => window.__veyron.debugSpawnPickup('upgrade', window.__veyron.player.x));
  await waitState(() => window.__veyron.debugState().mode === 'upgrade', 5000);
  const title5 = await page.textContent('.upgrade-card[data-index="0"] .upgrade-name');
  check('Primärwaffe über MK IV ausbaubar (PULS VI im Angebot)', title5 === 'PULS-KANONE VI', String(title5));
  await page.keyboard.press('Digit1');
  await waitState(() => window.__veyron.debugState().mode === 'playing', 3000);
  s = await state();
  check('Puls-Kanone steigt auf MK VI', s.weapon === 'pulse' && s.weaponLevel === 6 && (await page.textContent('#weapon-value')) === 'PULS VI');
  const savedBuild = await page.evaluate(() => JSON.parse(localStorage.getItem('veyron-build-v1') || '{}'));
  check('Build in localStorage gespeichert (Puls VI)', savedBuild.weaponLevels?.pulse === 6, JSON.stringify(savedBuild));
  await page.evaluate(() => window.__veyron.debugSetWeapon('pulse', 99));
  s = await state();
  check('Primärwaffen sind bei MK X gedeckelt', s.weaponLevel === 10 && (await page.textContent('#weapon-value')) === 'PULS X', JSON.stringify({ lvl: s.weaponLevel }));
  await page.evaluate(() => window.__veyron.debugSpawnPickup('upgrade', window.__veyron.player.x));
  await waitState(() => window.__veyron.debugState().mode === 'upgrade', 5000);
  const offersMax = await page.evaluate(() => Array.from(document.querySelectorAll('.upgrade-card')).map((c) => c.querySelector('.upgrade-name')?.textContent ?? ''));
  check('Maxed Primärwaffe wird nicht mehr angeboten', !offersMax.some((t) => t.startsWith('PULS-KANONE XI')), JSON.stringify(offersMax));
  await page.keyboard.press('Digit1');
  await waitState(() => window.__veyron.debugState().mode === 'playing', 3000);

  console.log('5) Neue Sekundärwaffen: Flak, EMP & Nano-Reparatur');
  await resetArena();
  await page.evaluate(() => {
    const g = window.__veyron;
    g.debugSetLoadout(['pulse', 'scatter', 'arc'], ['flak', 'emp', 'nano']);
    g.debugSetFlak(2); g.debugSetEmp(2); g.debugSetNano(3);
    g.waves.state = 'idle'; g.enemies.clear(); g.projectiles.clear(); g.pickups.clear();
    g.player.hull = 60; g.player.x = 0; g.player.z = 2; g.player.alive = true; g.player.invulnerable = 0;
    g.flakTimer = 0.15; g.empTimer = 0.2;
    g.enemies.spawn({ kind: 'wasp', x: 0, z: -8, hpMul: 0.5, amplitude: 0, cycle: 1 });
    g.enemies.spawn({ kind: 'wasp', x: 2.2, z: -9, hpMul: 0.5, amplitude: 0, cycle: 1 });
    for (let i = 0; i < 6; i++) g.projectiles.spawnEnemy(0, 5.3, 0, 0, 0, 0.25, 0.3, [2.5, 0.8, 0.2]);
  });
  await page.waitForTimeout(1400);
  s = await state();
  check('Flak-Geschütz zerstört Gegner automatisch', s.kills >= 2, JSON.stringify({ kills: s.kills, flak: s.flak }));
  check('EMP-Impuls löscht feindliche Projektile', s.bullets.enemy === 0, JSON.stringify(s.bullets));
  check('Nano-Reparatur heilt die Hülle', s.hull > 60.3, String(s.hull));
  const dockSec = await page.evaluate(() => [...document.querySelectorAll('.secondary-chip')].map((b) => b.textContent ?? ''));
  check('HUD-Dock zeigt FLAK, EMP und NANO', dockSec.some((t) => t.includes('FLAK')) && dockSec.some((t) => t.includes('EMP')) && dockSec.some((t) => t.includes('NANO')), JSON.stringify(dockSec));

  console.log('6) Schild, Drohnen & Respawn-Downgrade');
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
  check('Begleitdrohnen feuern autonom', s.bullets.player > 0 && (await page.textContent('#wing-value')) === '2', JSON.stringify({ bullets: s.bullets, wings: s.wings }));
  check('HUD zeigt Schildladungen & Bonus', (await page.textContent('#shield-value')) === '◆◆' && (await page.textContent('#bonus-value')) === '+12 %');
  await page.evaluate(() => { const g = window.__veyron; g.debugGod = false; g.player.invulnerable = 0; g.projectiles.spawnEnemy(g.player.x, g.player.y, g.player.z - 1.2, 0, 0, 28, 0.36, [2.2, 0.3, 1.2]); });
  await waitState(() => window.__veyron.debugState().shieldCharges === 1, 2500);
  s = await state();
  check('Phasenschild absorbiert Treffer', s.hull === s.hullMax && s.shieldCharges === 1 && (await page.textContent('#shield-value')) === '◆◇', JSON.stringify({ hull: s.hull, charges: s.shieldCharges }));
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

  console.log('7) Qualitätsstufen');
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
  await page.click('#btn-pause-quality');
  await page.waitForTimeout(150);
  check('Grafik-Button wechselt auf AUTO', (await state()).qualityPreference === 'auto');
  await page.click('#btn-resume');
  await waitState(() => window.__veyron.debugState().mode === 'playing', 2000);

  console.log('8) Audio-Engine (gebackene OGG-Assets)');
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

  console.log('9) Zwischenboss (Level 5) & Aufstieg zu Level 6');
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
  const bossLayout = await page.evaluate(() => { const rect = (sel) => { const r = document.querySelector(sel).getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), width: Math.round(r.width), height: Math.round(r.height) }; }; return { bar: rect('#boss-bar'), dock: rect('#loadout-dock'), wave: rect('.hud-wave'), status: rect('.hud-status') }; });
  check('Boss-Leiste sichtbar & kompakt unter dem Dock', !(await isHidden('#boss-bar')) && bossLayout.bar.height <= 44 && bossLayout.bar.top >= Math.max(bossLayout.dock.bottom, bossLayout.wave.bottom, bossLayout.status.bottom) - 1, JSON.stringify(bossLayout));
  await page.evaluate(() => window.__veyron.debugSetBossHpFraction(0.4));
  await page.waitForTimeout(350);
  s = await state();
  check('Zwischenboss wechselt in Phase II', s.bossPhase === 2, JSON.stringify({ phase: s.bossPhase }));
  await page.screenshot({ path: `${outDir}/05-miniboss.png` });
  await page.evaluate(() => window.__veyron.debugSetBossHpFraction(0));
  await waitState(() => window.__veyron.debugState().mode === 'upgrade' || window.__veyron.debugState().levelIndex === 6, 10000);
  const advanced6 = await resolveUpgradesAndAdvance(0, 6, 12000);
  s = await state();
  check('Level 6 startet nach Zwischenboss', advanced6 && s.levelIndex === 6 && s.levelKind === 'normal', JSON.stringify({ level: s.levelIndex, mode: s.mode }));
  check('Score nach Zwischenboss gestiegen', s.score > scoreBeforeMini, `${scoreBeforeMini} -> ${s.score}`);
  const progress6 = await page.evaluate(() => JSON.parse(localStorage.getItem('veyron-progress-v1') || '{}'));
  check('Fortschritt in localStorage (Welt 1, Level 6)', progress6.world === 0 && progress6.level === 6, JSON.stringify(progress6));

  console.log('10) Welt-Endboss (Level 10) & Weltenwechsel');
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

  console.log('11) Alle 10 Welten, Balance-Eckdaten & Kampagnenende');
  const worlds = [];
  const audioZones = [];
  for (let w = 0; w < 10; w++) {
    await page.evaluate((wi) => { const g = window.__veyron; g.debugGod = true; g.debugJumpToStage(wi, 1); }, w);
    await page.waitForTimeout(90);
    worlds.push(await state());
    audioZones.push(await page.evaluate(() => window.__veyron.audio.debugInfo().zone));
  }
  check('Alle 10 Welten sind anspringbar', worlds.every((x, i) => x.world === i && x.levelIndex === 1 && x.zoneName.length > 0) && new Set(worlds.map((x) => x.zoneName)).size === 10, JSON.stringify(worlds.map((x) => x.zoneName)));
  check('Level 1 wird pro Welt länger', worlds[9].stageDuration > worlds[0].stageDuration && worlds[0].stageDuration >= 56, `${worlds[0].stageDuration} -> ${worlds[9].stageDuration}`);
  check('Audio-Zonen decken city/asteroid/planet ab', audioZones.includes('city') && audioZones.includes('asteroid') && audioZones.includes('planet'), JSON.stringify(audioZones));
  check('Welt 10 heißt OMEGA PRIME', worlds[9].zoneName === 'OMEGA PRIME', worlds[9].zoneName);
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
      if (st.mode === 'upgrade') { await page.evaluate(() => document.querySelector('.upgrade-card')?.click()); await page.waitForTimeout(240); }
      else await page.waitForTimeout(160);
    }
    check('Kampagne endet nach Level 100 im Titel (Sieg)', ended);
  }
  const titleAfterWin = (await page.textContent('#title-progress')) ?? '';
  check('Nach Kampagnensieg neuer Zyklus auf Welt 1, Level 1', titleAfterWin.includes('IRON FRONTIER') && titleAfterWin.includes('LEVEL 01'), titleAfterWin);
  const buildAfterWin = await page.evaluate(() => localStorage.getItem('veyron-build-v1'));
  check('Build nach Kampagnensieg zurückgesetzt', buildAfterWin === null, String(buildAfterWin));

  console.log('12) Game Over, Highscore & Retry');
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

  console.log('13) Touch- & Landscape-Layout (Joystick + Feuerknopf + Dock)');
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
  const dockBox = await mobilePage.locator('#loadout-dock').boundingBox();
  check('HUD-Pause-Button ist touch-tauglich (48 px)', Boolean(pauseBox) && pauseBox.width >= 48 && pauseBox.height >= 48, JSON.stringify(pauseBox));
  check('Touch-Steuerung & Loadout-Dock sichtbar', (await mobileStyle('.touch-controls')) === 'block' && (await mobileStyle('.hud-hint')) === 'none' && Boolean(stickRestBox) && Boolean(fireRestBox) && Boolean(dockBox) && dockBox.height >= 30, JSON.stringify({ dock: dockBox }));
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
  await mobilePage.evaluate(() => { const g = window.__veyron; g.debugGod = true; g.enemies.clear(); g.projectiles.clearEnemyBullets(); g.pickups.clear(); g.debugJumpToStage(0, 10); });
  await mobilePage.waitForTimeout(250);
  await mobilePage.evaluate(() => window.__veyron.debugSkipToBoss());
  await mobilePage.waitForFunction(() => Boolean(window.__veyron.enemies.boss && window.__veyron.enemies.boss.hittable), null, { timeout: 9000, polling: 100 });
  await mobilePage.evaluate(() => { const g = window.__veyron; g.debugGod = true; g.projectiles.clearEnemyBullets(); });
  const landBoss = await mobilePage.evaluate(() => { const rect = (sel) => { const r = document.querySelector(sel).getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), width: Math.round(r.width), height: Math.round(r.height) }; }; return { bar: rect('#boss-bar'), dock: rect('#loadout-dock'), wave: rect('.hud-wave'), status: rect('.hud-status'), vw: innerWidth, vh: innerHeight }; });
  check('Landscape-Boss-Leiste kompakt unter dem HUD', landBoss.bar.height <= 36 && landBoss.bar.top >= Math.max(landBoss.wave.bottom, landBoss.status.bottom, landBoss.dock.bottom) - 1 && landBoss.bar.bottom < landBoss.vh * 0.5 && landBoss.bar.width <= landBoss.vw * 0.65, JSON.stringify(landBoss));
  await mobilePage.screenshot({ path: `${outDir}/08-mobile-boss.png` });
  await mobilePage.tap('#btn-pause');
  await mobilePage.waitForFunction(() => window.__veyron.debugState().mode === 'paused', null, { timeout: 3000 });
  const pauseTitleBox = await mobilePage.locator('#btn-pause-title').boundingBox();
  const qualityButtonBox = await mobilePage.locator('#btn-pause-quality').boundingBox();
  check('Touch-Pause öffnet Menü mit Titel- & Grafik-Button', (await mobilePage.evaluate(() => window.__veyron.debugState().mode)) === 'paused' && Boolean(pauseTitleBox) && pauseTitleBox.height > 0 && Boolean(qualityButtonBox) && qualityButtonBox.height >= 44);
  await mobilePage.tap('#btn-resume');
  await mobilePage.waitForFunction(() => window.__veyron.debugState().mode === 'playing', null, { timeout: 3000 });
  check('Touch-Fortsetzen funktioniert', (await mobilePage.evaluate(() => window.__veyron.debugState().mode)) === 'playing');

  console.log('14) Hochformat (Portrait)');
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
  check('Level/Zone & Loadout-Dock im Portrait sichtbar', (await portraitStyle('.hud-wave')) !== 'none' && (await portraitStyle('.loadout-dock')) !== 'none' && (await portraitPage.evaluate(() => document.querySelector('.hud-wave').getBoundingClientRect().height > 10)));
  check('Touch-Steuerung im Portrait sichtbar', (await portraitStyle('.touch-controls')) === 'block');
  const portraitBoxes = await portraitPage.evaluate(() => { const rect = (sel) => { const r = document.querySelector(sel).getBoundingClientRect(); return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, width: r.width, height: r.height }; }; return { stick: rect('#touch-stick'), fire: rect('#touch-fire'), pause: rect('#btn-pause'), vw: innerWidth, vh: innerHeight }; });
  check('Portrait: Joystick, Pause und Feuerknopf überlappen nicht', portraitBoxes.stick.right < portraitBoxes.pause.left && portraitBoxes.pause.right < portraitBoxes.fire.left && portraitBoxes.fire.right <= portraitBoxes.vw + 1 && portraitBoxes.pause.bottom <= portraitBoxes.vh + 1, JSON.stringify(portraitBoxes));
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
  await portraitPage.evaluate(() => { const g = window.__veyron; g.debugGod = true; g.enemies.clear(); g.projectiles.clearEnemyBullets(); g.pickups.clear(); g.debugJumpToStage(0, 10); });
  await portraitPage.waitForTimeout(250);
  await portraitPage.evaluate(() => window.__veyron.debugSkipToBoss());
  await portraitPage.waitForFunction(() => Boolean(window.__veyron.enemies.boss && window.__veyron.enemies.boss.hittable), null, { timeout: 9000, polling: 100 });
  await portraitPage.evaluate(() => { const g = window.__veyron; g.debugGod = true; g.projectiles.clearEnemyBullets(); });
  const pBossLayout = await portraitPage.evaluate(() => { const rect = (sel) => { const r = document.querySelector(sel).getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), width: Math.round(r.width), height: Math.round(r.height) }; }; return { bar: rect('#boss-bar'), dock: rect('#loadout-dock'), wave: rect('.hud-wave'), status: rect('.hud-status'), vw: innerWidth, vh: innerHeight }; });
  check('Portrait-Boss-Leiste kompakt unter dem HUD', pBossLayout.bar.height <= 38 && pBossLayout.bar.top >= Math.max(pBossLayout.wave.bottom, pBossLayout.status.bottom, pBossLayout.dock.bottom) - 1 && pBossLayout.bar.bottom < pBossLayout.vh * 0.3 && pBossLayout.bar.width <= pBossLayout.vw - 4, JSON.stringify(pBossLayout));
  await portraitPage.screenshot({ path: `${outDir}/11-portrait-boss.png` });

  console.log('15) Fehlerkonsole');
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
