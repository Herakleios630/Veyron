import '@fontsource/orbitron/700.css';
import '@fontsource/orbitron/900.css';
import '@fontsource/rajdhani/500.css';
import '@fontsource/rajdhani/600.css';
import '@fontsource/rajdhani/700.css';
import './style.css';
import { Game } from './game/Game';

interface NativeXenonHost {
  onGameReady?: () => void;
  isLowRamDevice?: () => boolean;
}

interface XenonHostBridge {
  handleBack: () => 'handled' | 'exit';
  onBackground: () => void;
  onForeground: () => void;
}

declare global {
  interface Window {
    XenonHost?: NativeXenonHost;
    __xenonHost?: XenonHostBridge;
  }
}

const coarsePointer = window.matchMedia('(pointer: coarse)').matches;
const touchOnly = navigator.maxTouchPoints > 0 && window.matchMedia('(hover: none)').matches;
document.documentElement.dataset.input = coarsePointer || touchOnly ? 'touch' : 'desktop';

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
  showFatal('XENON // RECLAMATION benötigt WebGL 2. Bitte aktiviere Hardwarebeschleunigung bzw. nutze einen aktuellen Browser.');
} else {
  try {
    const game = new Game(canvas);
    (window as unknown as { __xenon: Game }).__xenon = game;
    window.__xenonHost = {
      handleBack: () => game.handleHostBack(),
      onBackground: () => game.handleHostBackground(),
      onForeground: () => game.handleHostForeground(),
    };
    game.start();
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        window.XenonHost?.onGameReady?.();
      });
    });
  } catch (error) {
    console.error('[XENON] Initialisierung fehlgeschlagen:', error);
    const detail = error instanceof Error ? error.message : String(error);
    showFatal(`Initialisierung fehlgeschlagen: ${detail}`);
  }
}
