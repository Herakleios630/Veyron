import '@fontsource/orbitron/700.css';
import '@fontsource/orbitron/900.css';
import '@fontsource/rajdhani/500.css';
import '@fontsource/rajdhani/600.css';
import '@fontsource/rajdhani/700.css';
import './style.css';
import { Game } from './game/Game';

interface NativeVeyronHost {
  onGameReady?: () => void;
  isLowRamDevice?: () => boolean;
}

interface VeyronHostBridge {
  handleBack: () => 'handled' | 'exit';
  onBackground: () => void;
  onForeground: () => void;
}

declare global {
  interface Window {
    VeyronHost?: NativeVeyronHost;
    __veyronHost?: VeyronHostBridge;
  }
}

const coarsePointer = window.matchMedia('(pointer: coarse)').matches;
const touchOnly = navigator.maxTouchPoints > 0 && window.matchMedia('(hover: none)').matches;
document.documentElement.dataset.input = coarsePointer || touchOnly ? 'touch' : 'desktop';
for (const node of document.querySelectorAll<HTMLElement>('[data-build-version]')) {
  node.textContent = `VERSION ${__APP_VERSION__}`;
}

function showFatal(message: string): void {
  const box = document.getElementById('fatal');
  const boot = document.getElementById('boot');
  if (box) {
    box.textContent = message;
    box.classList.remove('is-hidden');
  }
  boot?.classList.add('is-done');
}

function hasWebGL2(): boolean {
  try {
    const probe = document.createElement('canvas');
    return probe.getContext('webgl2') !== null;
  } catch {
    return false;
  }
}

const canvas = document.getElementById('game-canvas');
if (!(canvas instanceof HTMLCanvasElement)) {
  showFatal('Das Spielfeld konnte nicht initialisiert werden (Canvas fehlt).');
} else if (!hasWebGL2()) {
  showFatal('VEYRON benötigt WebGL 2. Bitte aktiviere Hardwarebeschleunigung bzw. nutze einen aktuellen Browser.');
} else {
  try {
    const game = new Game(canvas);
    (window as unknown as { __veyron: Game }).__veyron = game;
    window.__veyronHost = {
      handleBack: () => game.handleHostBack(),
      onBackground: () => game.handleHostBackground(),
      onForeground: () => game.handleHostForeground(),
    };
    game.start();
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        window.VeyronHost?.onGameReady?.();
      });
    });
  } catch (error) {
    console.error('[VEYRON] Initialisierung fehlgeschlagen:', error);
    const detail = error instanceof Error ? error.message : String(error);
    showFatal(`Initialisierung fehlgeschlagen: ${detail}`);
  }
}
