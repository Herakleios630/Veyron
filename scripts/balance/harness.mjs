import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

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
    } catch {
      /* Server startet noch */
    }
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  throw new Error(`Server unter ${url} nicht erreichbar`);
}

/**
 * Startet den Headless-Harness (Vite + Chromium + In-Page-Simulator).
 * @param {{ port?: number, timeout?: number }} [options]
 */
export async function startHarness(options = {}) {
  const port = options.port ?? Number(process.env.BALANCE_PORT ?? 4274);
  const baseUrl = process.env.BALANCE_URL ?? `http://127.0.0.1:${port}/`;
  let server = null;
  if (!process.env.BALANCE_URL) {
    const viteBin = path.resolve('node_modules/vite/bin/vite.js');
    server = spawn(process.execPath, [viteBin, '--host', '127.0.0.1', '--port', String(port), '--strictPort', '--bypass-lock'], {
      cwd: process.cwd(),
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    server.stderr?.on('data', (chunk) => {
      const text = String(chunk);
      if (text.toLowerCase().includes('error')) process.stderr.write(`[vite] ${text}`);
    });
    await waitForServer(baseUrl, 30000);
  }

  const browser = await chromium.launch({
    executablePath: findBrowser(),
    headless: true,
    args: ['--use-angle=default', '--enable-webgl', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'],
  });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const consoleErrors = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  await page.goto(baseUrl, { waitUntil: 'load' });
  await page.waitForFunction(() => Boolean(window.__veyron && window.__veyron.player && window.__veyron.waves), null, {
    timeout: options.timeout ?? 30000,
    polling: 100,
  });
  await page.evaluate(() => {
    try {
      localStorage.clear();
    } catch {
      /* ignorieren */
    }
  });
  await page.addScriptTag({ path: path.join(__dirname, 'inpage-sim.js') });
  await page.evaluate(() => window.__balanceSim.init());

  async function run(config) {
    return page.evaluate((cfg) => window.__balanceSim.run(cfg), config);
  }

  async function runMany(configs) {
    return page.evaluate((list) => window.__balanceSim.runMany(list), configs);
  }

  async function close() {
    await browser.close();
    if (server) server.kill('SIGTERM');
  }

  return { run, runMany, close, consoleErrors, page, baseUrl };
}
