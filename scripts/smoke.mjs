import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { runCore } from './smoke/sections/runCore.mjs';
import { runCombat } from './smoke/sections/runCombat.mjs';
import { runCampaign } from './smoke/sections/runCampaign.mjs';
import { runUi } from './smoke/sections/runUi.mjs';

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

  const ctx = {
    page, browser, baseUrl, outDir,
    state, waitState, isHidden, resetArena, waitStateOn, activeDockText,
    readOffers, chooseCard, chooseFiller, spawnUpgradePickup, handlePickUntil, resolveUpgradesAndAdvance,
    check, consoleErrors, pageErrors,
  };
  await runCore(ctx);
  await runCombat(ctx);
  await runCampaign(ctx);
  await runUi(ctx);
} finally {
  await browser.close();
  if (server) server.kill('SIGTERM');
}

fs.writeFileSync(path.join(outDir, 'results.json'), JSON.stringify({ failures, results }, null, 2));
console.log(`\n${results.length - failures}/${results.length} Checks bestanden.`);
if (failures > 0) process.exitCode = 1;
