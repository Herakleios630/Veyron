import type { GameMode } from '../game/constants';
import type { AnnounceVariant } from '../game/WaveDirector';
import {
  SECONDARIES,
  WEAPONS,
  roman,
  type SecondaryId,
  type UpgradeChoice,
  type WeaponId,
} from '../game/weapons';
import { SHIP_SKINS } from '../game/cosmetics';
import {
  LEVELS_PER_WORLD,
  WORLDS_LIST,
  stageKind,
  type WorldDef,
} from '../game/campaign';

export interface HudCallbacks {
  onStart: () => void;
  onPause: () => void;
  onResume: () => void;
  onRetry: () => void;
  onPauseRestart: () => void;
  onBackToTitle: () => void;
  onToggleMute: () => void;
  onCycleQuality: () => void;
  onChooseUpgrade: (index: number) => void;
  onChooseSwapTarget: (slot: number) => void;
  onCancelSwap: () => void;
  onCyclePrimary: () => void;
  onToggleMode: () => void;
  onSelectWorldLevel: (worldIndex: number, levelIndex: number) => void;
  onOpenShop: () => void;
  onShopBuy: (id: string) => void;
  onShopEquip: (id: string) => void;
}

export interface GameOverStats {
  score: number;
  best: number;
  newRecord: boolean;
  wave: number;
  kills: number;
  accuracy: number;
  maxComboMultiplier: number;
  bossDefeated: boolean;
}

function el<T extends HTMLElement = HTMLElement>(id: string): T {
  const node = document.getElementById(id);
  if (!node) throw new Error(`HUD element #${id} fehlt`);
  return node as T;
}

function padScore(value: number): string {
  return Math.max(0, Math.floor(value)).toString().padStart(6, '0');
}

export class Hud {
  private readonly app = el('app');
  private readonly hud = el('hud');
  private readonly scoreValue = el('score-value');
  private readonly highscoreValue = el('highscore-value');
  private readonly titleHighscore = el('title-highscore');
  private readonly waveValue = el('wave-value');
  private readonly zoneValue = el('zone-value');
  private readonly pips = Array.from(document.querySelectorAll<HTMLElement>('.cycle-pips .pip'));
  private readonly hullValue = el('hull-value');
  private readonly hullFill = el('hull-fill');
  private readonly hullMeter = document.querySelector<HTMLElement>('.meter-hull');
  private readonly livesValue = el('lives-value');
  private readonly shieldValue = el('shield-value');
  private readonly combo = el('combo');
  private readonly comboValue = el('combo-value');
  private readonly comboLabel = el('combo-label');
  private readonly comboFill = el('combo-fill');
  private readonly bossBar = el('boss-bar');
  private readonly bossName = el('boss-name');
  private readonly bossPhase = el('boss-phase');
  private readonly bossFill = el('boss-fill');
  private readonly announceBox = el('announce');
  private readonly announceKicker = el('announce-kicker');
  private readonly announceTitle = el('announce-title');
  private readonly announceSub = el('announce-sub');
  private readonly muteIndicator = el('mute-indicator');
  private readonly btnPauseMute = el<HTMLButtonElement>('btn-pause-mute');
  private readonly btnPauseQuality = el<HTMLButtonElement>('btn-pause-quality');
  private readonly titleOverlay = el('overlay-title');
  private readonly worldsOverlay = el('overlay-worlds');
  private readonly worldList = el('world-list');
  private readonly btnWorlds = el<HTMLButtonElement>('btn-worlds');
  private readonly titleProgress = el('title-progress');
  private readonly titleCreditsValue = el('title-credits-value');
  private readonly creditsValue = el('credits-value');
  private readonly shopOverlay = el('overlay-shop');
  private readonly shopCredits = el('shop-credits');
  private readonly shopList = el('shop-list');
  private readonly weaponSwitch = el<HTMLButtonElement>('weapon-switch');
  private readonly modeSwitch = el<HTMLButtonElement>('mode-switch');
  private readonly secondaryDock = el('secondary-dock');
  private readonly pauseOverlay = el('overlay-pause');
  private readonly gameoverOverlay = el('overlay-gameover');
  private readonly upgradeOverlay = el('overlay-upgrade');
  private readonly upgradeKickerText = el('upgrade-kicker-text');
  private readonly upgradeHeading = el('upgrade-heading');
  private readonly upgradeSub = el('upgrade-sub');
  private readonly upgradeCards = el('upgrade-cards');
  private readonly swapPicker = el('swap-picker');
  private readonly swapTargets = el('swap-targets');
  private readonly swapPickerHint = el('swap-picker-hint');
  private readonly boot = el('boot');
  private readonly rotateHint = el('rotate-hint');
  private readonly popups = el('popups');
  private readonly fxDamage = el('fx-damage');
  private readonly fxPickup = el('fx-pickup');
  private readonly fatalBox = el('fatal');

  private announceTimer = 0;
  private upgradeFocusTimer = 0;
  private lastScore = -1;
  private lastBestShown = -1;
  private lastTitleBestShown = -1;
  private lastWave = -1;
  private lastBossKey = '';
  private lastBossWidth = -1;
  private lastHullKey = '';
  private lastLives = -1;
  private lastShield = '';
  private lastCombo = -1;
  private lastCredits = -1;
  private lastModeKey = '';
  private lastStageKey = '';
  private lastDockKey = '';
  private lastProgressKey = '';
  private callbacks: HudCallbacks;
  private progressWorld = 0;
  private progressLevel = 1;
  private unlockedWorld = 0;
  private unlockedLevel = 1;
  private dockBuilt = false;

  constructor(callbacks: HudCallbacks) {
    this.callbacks = callbacks;
    const bind = (id: string, fn: () => void): void => {
      const btn = el<HTMLButtonElement>(id);
      btn.addEventListener('click', () => {
        btn.blur();
        fn();
      });
    };
    bind('btn-start', callbacks.onStart);
    bind('btn-pause', callbacks.onPause);
    bind('btn-resume', callbacks.onResume);
    bind('btn-retry', callbacks.onRetry);
    bind('btn-pause-restart', callbacks.onPauseRestart);
    bind('btn-pause-title', callbacks.onBackToTitle);
    bind('btn-gameover-title', callbacks.onBackToTitle);
    bind('btn-pause-mute', callbacks.onToggleMute);
    bind('btn-pause-quality', callbacks.onCycleQuality);
    bind('btn-worlds', () => this.openWorldSelect());
    bind('btn-worlds-back', () => this.closeSelectOverlays());
    bind('btn-shop', () => callbacks.onOpenShop());
    bind('btn-shop-back', () => this.closeSelectOverlays());
    bind('btn-swap-cancel', callbacks.onCancelSwap);
    this.shopList.addEventListener('click', (event) => {
      const btn = event.target instanceof Element ? event.target.closest<HTMLButtonElement>('[data-skin-action]') : null;
      if (!btn || btn.disabled) return;
      const id = btn.dataset.skinId ?? '';
      btn.blur();
      if (btn.dataset.skinAction === 'buy') this.callbacks.onShopBuy(id);
      else if (btn.dataset.skinAction === 'equip') this.callbacks.onShopEquip(id);
    });
    // Sofort beim Pointerdown auslösen (Multitouch: funktioniert gleichzeitig mit Joystick/Feuer).
    const bindPress = (button: HTMLButtonElement, action: () => void): void => {
      button.addEventListener('pointerdown', (event) => {
        if (event.pointerType === 'mouse' && event.button !== 0) return;
        event.preventDefault();
        event.stopPropagation();
        action();
      });
      button.addEventListener('click', (event) => {
        // Tastatur-Aktivierung (Enter/Space) erzeugt einen Click mit detail 0.
        if (event.detail === 0) action();
      });
    };
    bindPress(this.weaponSwitch, () => this.callbacks.onCyclePrimary());
    bindPress(this.modeSwitch, () => this.callbacks.onToggleMode());
    this.buildDock();

    this.upgradeCards.addEventListener('click', (event) => {
      const target = event.target instanceof Element ? event.target.closest<HTMLButtonElement>('.upgrade-card') : null;
      if (!target || !this.upgradeCards.contains(target)) return;
      const index = Number(target.dataset.index ?? '-1');
      target.blur();
      if (index >= 0) callbacks.onChooseUpgrade(index);
    });
  }

  hideBoot(): void {
    this.boot.classList.add('is-done');
  }

  setRotateHint(required: boolean): void {
    this.rotateHint.classList.toggle('is-hidden', !required);
  }

  fatal(message: string): void {
    this.fatalBox.textContent = message;
    this.fatalBox.classList.remove('is-hidden');
    this.boot.classList.add('is-done');
  }

  setMode(mode: GameMode): void {
    const show = (node: HTMLElement, visible: boolean): void => {
      node.classList.toggle('is-hidden', !visible);
    };
    if (mode !== 'title') this.closeSelectOverlays();
    show(this.titleOverlay, mode === 'title');
    show(this.pauseOverlay, mode === 'paused');
    show(this.upgradeOverlay, mode === 'upgrade');
    show(this.gameoverOverlay, mode === 'gameover');
    show(this.hud, mode === 'playing' || mode === 'paused' || mode === 'upgrade');
    this.app.classList.toggle('is-playing', mode === 'playing');
    if (mode !== 'playing') this.combo.classList.add('is-hidden');
  }

  closeSelectOverlays(): void {
    this.worldsOverlay.classList.add('is-hidden');
    this.shopOverlay.classList.add('is-hidden');
  }

  setProgress(worldIndex: number, levelIndex: number, unlockedWorld: number, unlockedLevel: number): void {
    this.progressWorld = Math.max(0, Math.min(WORLDS_LIST.length - 1, Math.floor(worldIndex)));
    this.progressLevel = Math.max(1, Math.min(LEVELS_PER_WORLD, Math.floor(levelIndex)));
    this.unlockedWorld = Math.max(0, Math.min(WORLDS_LIST.length - 1, Math.floor(unlockedWorld)));
    this.unlockedLevel = Math.max(1, Math.min(LEVELS_PER_WORLD, Math.floor(unlockedLevel)));
    const key = `${this.progressWorld}:${this.progressLevel}:${this.unlockedWorld}:${this.unlockedLevel}`;
    if (key === this.lastProgressKey) return;
    this.lastProgressKey = key;
    const world = WORLDS_LIST[this.progressWorld];
    this.titleProgress.textContent = `WELT ${(this.progressWorld + 1).toString().padStart(2, '0')} // ${world.name} · LEVEL ${this.progressLevel.toString().padStart(2, '0')}`;
    // Level-Auswahl erscheint erst, sobald mehr als Welt 1 / Level 1 freigeschaltet ist.
    const hasUnlockedChoice = this.unlockedWorld > 0 || this.unlockedLevel > 1;
    this.btnWorlds.hidden = !hasUnlockedChoice;
    this.btnWorlds.disabled = !hasUnlockedChoice;
  }

  setCredits(credits: number): void {
    const value = Math.max(0, Math.floor(credits));
    if (value === this.lastCredits) return;
    this.lastCredits = value;
    this.creditsValue.textContent = String(value);
    this.titleCreditsValue.textContent = String(value);
  }

  openShop(credits: number, owned: readonly string[], equipped: string): void {
    this.worldsOverlay.classList.add('is-hidden');
    this.setCredits(credits);
    this.shopCredits.textContent = String(Math.max(0, Math.floor(credits)));
    this.shopList.replaceChildren();
    for (const skin of SHIP_SKINS) {
      const isOwned = owned.includes(skin.id);
      const isEquipped = equipped === skin.id;
      const card = document.createElement('div');
      card.className = 'shop-card';
      card.classList.toggle('is-equipped', isEquipped);
      card.classList.toggle('is-owned', isOwned);
      card.style.setProperty('--skin-accent', skin.accent);

      const preview = document.createElement('div');
      preview.className = 'shop-preview';
      preview.style.background = `linear-gradient(135deg, ${skin.swatches[0]} 0%, ${skin.swatches[1]} 52%, ${skin.swatches[2]} 100%)`;
      const previewGlyph = document.createElement('span');
      previewGlyph.textContent = '✦';
      previewGlyph.style.color = skin.accent;
      preview.appendChild(previewGlyph);

      const names = document.createElement('div');
      names.className = 'shop-names';
      const title = document.createElement('strong');
      title.textContent = skin.name;
      const sub = document.createElement('span');
      sub.textContent = skin.subtitle;
      names.append(title, sub);

      const swatches = document.createElement('div');
      swatches.className = 'shop-swatches';
      for (const color of skin.swatches) {
        const dot = document.createElement('i');
        dot.style.background = color;
        swatches.appendChild(dot);
      }

      const action = document.createElement('button');
      action.type = 'button';
      action.className = 'shop-action';
      action.dataset.skinId = skin.id;
      if (isEquipped) {
        action.textContent = 'AKTIV';
        action.disabled = true;
        action.classList.add('is-active');
      } else if (isOwned) {
        action.textContent = 'AUSRÜSTEN';
        action.dataset.skinAction = 'equip';
      } else {
        action.textContent = `KAUFEN · ${skin.price} CR`;
        action.dataset.skinAction = 'buy';
        if (credits < skin.price) {
          action.disabled = true;
          action.classList.add('is-locked');
          action.title = 'Nicht genug Credits';
        }
      }

      card.append(preview, names, swatches, action);
      this.shopList.appendChild(card);
    }
    this.shopOverlay.classList.remove('is-hidden');
    this.shopOverlay.scrollTop = 0;
  }

  setStage(world: WorldDef, levelIndex: number): void {
    this.zoneValue.textContent = world.name;
    const key = `${world.id}:${levelIndex}`;
    if (key === this.lastStageKey) return;
    this.lastStageKey = key;
    this.waveValue.textContent = `WELT ${(world.index + 1).toString().padStart(2, '0')} · LEVEL ${levelIndex.toString().padStart(2, '0')}`;
    this.pips.forEach((pip, index) => {
      pip.classList.toggle('is-done', index < levelIndex - 1);
      pip.classList.toggle('is-active', index === levelIndex - 1);
      pip.classList.toggle('is-miniboss', index < LEVELS_PER_WORLD - 1);
      pip.classList.toggle('is-boss', index === LEVELS_PER_WORLD - 1);
    });
  }

  private buildDock(): void {
    if (this.dockBuilt) return;
    this.dockBuilt = true;
    this.secondaryDock.replaceChildren();
    for (let i = 0; i < 3; i++) {
      const chip = document.createElement('span');
      chip.className = 'secondary-chip';
      chip.dataset.slot = String(i);
      for (const cls of ['slot-glyph', 'slot-name', 'slot-level']) {
        const span = document.createElement('span');
        span.className = cls;
        chip.appendChild(span);
      }
      this.secondaryDock.appendChild(chip);
    }
  }

  setDock(
    primaries: readonly (WeaponId | null)[],
    weaponLevels: Record<WeaponId, number>,
    activeSlot: number,
    secondaries: readonly (SecondaryId | null)[],
    secondaryLevels: Record<SecondaryId, number>,
  ): void {
    this.buildDock();
    const key = `${primaries.map((id) => id ?? '-').join(',')}|${primaries.map((id) => (id ? weaponLevels[id] ?? 0 : 0)).join(',')}|${activeSlot}|${secondaries.map((id) => id ?? '-').join(',')}|${secondaries.map((id) => (id ? secondaryLevels[id] ?? 0 : 0)).join(',')}`;
    if (key === this.lastDockKey) return;
    this.lastDockKey = key;

    const activeId = primaries[activeSlot] ?? primaries.find((id) => id !== null) ?? null;
    const pips = Array.from(this.weaponSwitch.querySelectorAll<HTMLElement>('.ws-pips i'));
    pips.forEach((pip, i) => {
      const id = primaries[i] ?? null;
      pip.classList.toggle('is-occupied', id !== null);
      pip.classList.toggle('is-active', id !== null && i === activeSlot);
      pip.classList.remove('is-empty');
      if (!id) pip.classList.add('is-empty');
    });
    const glyphEl = this.weaponSwitch.querySelector<HTMLElement>('.ws-glyph')!;
    const nameEl = this.weaponSwitch.querySelector<HTMLElement>('.ws-name')!;
    const levelEl = this.weaponSwitch.querySelector<HTMLElement>('.ws-level')!;
    if (activeId) {
      const meta = WEAPONS[activeId];
      const lvl = Math.max(1, weaponLevels[activeId] ?? 1);
      const occupied = primaries.filter((id) => id !== null).length;
      this.weaponSwitch.style.setProperty('--slot-accent', meta.accent);
      glyphEl.textContent = meta.glyph;
      nameEl.textContent = meta.short;
      levelEl.textContent = roman(lvl);
      this.weaponSwitch.disabled = occupied <= 1;
      this.weaponSwitch.title = occupied > 1 ? 'Primärwaffe wechseln (Q/E · 1/2/3)' : 'Weitere Primärwaffen über Kapseln freischalten';
      this.weaponSwitch.setAttribute('aria-label', `Primärwaffe wechseln: ${meta.name} ${roman(lvl)} (${occupied}/3 Slots)`);
    } else {
      glyphEl.textContent = '·';
      nameEl.textContent = 'FREI';
      levelEl.textContent = '';
      this.weaponSwitch.disabled = true;
    }

    const secondaryChips = Array.from(this.secondaryDock.querySelectorAll<HTMLElement>('.secondary-chip'));
    secondaryChips.forEach((chip, i) => {
      const id = secondaries[i] ?? null;
      const glyphEl = chip.querySelector('.slot-glyph')!;
      const nameEl = chip.querySelector('.slot-name')!;
      const levelEl = chip.querySelector('.slot-level')!;
      if (!id) {
        chip.classList.add('is-inactive', 'is-empty');
        chip.style.removeProperty('--slot-accent');
        chip.setAttribute('aria-label', `Sekundärsystem ${i + 1}: freier Slot`);
        glyphEl.textContent = '·';
        nameEl.textContent = 'FREI';
        levelEl.textContent = '';
        return;
      }
      const meta = SECONDARIES[id];
      const lvl = secondaryLevels[id] ?? 0;
      chip.classList.remove('is-empty');
      chip.style.setProperty('--slot-accent', meta.accent);
      chip.classList.toggle('is-inactive', lvl <= 0);
      chip.setAttribute('aria-label', `Sekundärwaffe ${i + 1}: ${meta.name} ${lvl > 0 ? roman(lvl) : 'inaktiv'}`);
      glyphEl.textContent = meta.glyph;
      nameEl.textContent = meta.short;
      levelEl.textContent = lvl > 0 ? roman(lvl) : '–';
    });
  }

  private openWorldSelect(): void {
    if (!(this.unlockedWorld > 0 || this.unlockedLevel > 1)) return;
    this.worldList.replaceChildren();
    WORLDS_LIST.forEach((world) => {
      const allLevelsUnlocked = world.index < this.unlockedWorld;
      const maxLevel = allLevelsUnlocked
        ? LEVELS_PER_WORLD
        : world.index === this.unlockedWorld
          ? this.unlockedLevel
          : 0;
      const card = document.createElement('div');
      card.className = 'world-card';
      if (maxLevel <= 0) card.classList.add('is-locked-world');
      const accent = world.city.highlight;
      card.style.setProperty('--world-accent', `rgb(${Math.round(accent[0] * 255)}, ${Math.round(accent[1] * 255)}, ${Math.round(accent[2] * 255)})`);
      const head = document.createElement('div');
      head.className = 'world-head';
      const idx = document.createElement('span');
      idx.className = 'world-index';
      idx.textContent = (world.index + 1).toString().padStart(2, '0');
      const names = document.createElement('div');
      names.className = 'world-names';
      const title = document.createElement('strong');
      title.textContent = world.name;
      const sub = document.createElement('span');
      sub.textContent = maxLevel <= 0 ? `${world.subtitle} · GESPERRT` : world.subtitle;
      names.append(title, sub);
      head.append(idx, names);
      const bosses = document.createElement('p');
      bosses.className = 'world-bosses';
      bosses.textContent = `Level 01–09: ${world.miniBossName}  ·  Level 10: ${world.bossName}`;
      const levels = document.createElement('div');
      levels.className = 'world-levels';
      for (let lvl = 1; lvl <= LEVELS_PER_WORLD; lvl++) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'world-level-btn';
        const kind = stageKind(lvl);
        if (kind === 'miniboss') btn.classList.add('is-miniboss');
        if (kind === 'boss') btn.classList.add('is-boss');
        if (world.index === this.progressWorld && lvl === this.progressLevel) btn.classList.add('is-current');
        const unlocked = lvl <= maxLevel;
        btn.textContent = lvl.toString().padStart(2, '0');
        btn.title = unlocked
          ? `${world.name} · Level ${lvl}: ${world.levels[lvl - 1]}`
          : `${world.name} · Level ${lvl}: noch gesperrt`;
        btn.setAttribute(
          'aria-label',
          unlocked
            ? `${world.name}, Level ${lvl}: ${world.levels[lvl - 1]}`
            : `${world.name}, Level ${lvl}: noch gesperrt`,
        );
        if (!unlocked) {
          btn.disabled = true;
          btn.classList.add('is-locked');
        } else {
          btn.addEventListener('click', () => {
            btn.blur();
            this.callbacks.onSelectWorldLevel(world.index, lvl);
            this.closeSelectOverlays();
          });
        }
        levels.appendChild(btn);
      }
      card.append(head, bosses, levels);
      this.worldList.appendChild(card);
    });
    this.worldsOverlay.classList.remove('is-hidden');
    this.worldsOverlay.scrollTop = 0;
  }

  setScore(score: number, highscore: number): void {
    if (score !== this.lastScore) {
      this.lastScore = score;
      this.scoreValue.textContent = padScore(score);
    }
    const best = Math.max(highscore, score);
    if (best !== this.lastBestShown) {
      this.lastBestShown = best;
      this.highscoreValue.textContent = padScore(best);
    }
    if (highscore !== this.lastTitleBestShown) {
      this.lastTitleBestShown = highscore;
      this.titleHighscore.textContent = padScore(highscore);
    }
  }

  setWave(wave: number, variant: number, zoneName = ''): void {
    if (zoneName && this.zoneValue.textContent !== zoneName) this.zoneValue.textContent = zoneName;
    if (wave === this.lastWave) return;
    this.lastWave = wave;
    this.waveValue.textContent = `WELLE ${wave.toString().padStart(2, '0')}`;
    this.pips.forEach((pip, index) => {
      pip.classList.toggle('is-done', index < variant);
      pip.classList.toggle('is-active', index === variant);
    });
  }

  setHull(hull: number, maxHull: number): void {
    const rounded = Math.round(hull);
    const maxRounded = Math.round(maxHull);
    const key = `${rounded}:${maxRounded}`;
    if (key === this.lastHullKey) return;
    this.lastHullKey = key;
    const frac = Math.max(0, Math.min(1, hull / Math.max(1, maxHull)));
    this.hullValue.textContent = maxRounded > 100 ? `${rounded}/${maxRounded}` : rounded.toString();
    this.hullFill.style.width = `${(frac * 100).toFixed(1)}%`;
    this.hullMeter?.classList.toggle('is-low', frac <= 0.3);
  }

  setLives(lives: number): void {
    if (lives === this.lastLives) return;
    this.lastLives = lives;
    const filled = Math.max(0, Math.min(3, lives));
    this.livesValue.textContent = `${'◆ '.repeat(filled)}${'◇ '.repeat(3 - filled)}`.trim();
  }

  setShield(charges: number, level: number): void {
    const key = `${charges}:${level}`;
    if (key === this.lastShield) return;
    this.lastShield = key;
    if (level <= 0) {
      this.shieldValue.textContent = '';
      this.shieldValue.classList.remove('is-active');
      return;
    }
    const charged = Math.max(0, Math.min(level, charges));
    this.shieldValue.textContent = `${'◆'.repeat(charged)}${'◇'.repeat(Math.max(0, level - charged))}`;
    this.shieldValue.classList.add('is-active');
    this.shieldValue.classList.toggle('is-empty', charged === 0);
  }

  setQuality(label: string): void {
    this.btnPauseQuality.textContent = `GRAFIK: ${label}`;
  }

  setCombo(combo: number, multiplier: number, timeFrac: number, bump: boolean): void {
    if (combo < 2) {
      this.combo.classList.add('is-hidden');
      this.lastCombo = combo;
      return;
    }
    this.combo.classList.remove('is-hidden');
    if (combo !== this.lastCombo) {
      this.lastCombo = combo;
      this.comboValue.textContent = `×${multiplier.toFixed(1)}`;
      this.comboLabel.textContent = `COMBO ${combo}`;
      if (bump && typeof this.combo.animate === 'function') {
        this.combo.animate(
          [
            { transform: 'scale(1.12)' },
            { transform: 'scale(1)' },
          ],
          { duration: 180, easing: 'ease-out' },
        );
      }
    }
    this.comboFill.style.transform = `scaleX(${Math.max(0, Math.min(1, timeFrac)).toFixed(3)})`;
  }

  setModeState(mode: 'flight' | 'ground', cooldown: number, recommended: 'flight' | 'ground' | 'any' = 'any'): void {
    const cooling = cooldown > 0;
    const needed = recommended !== 'any' && recommended !== mode;
    const key = `${mode}:${recommended}:${cooling ? '1' : '0'}`;
    if (key === this.lastModeKey) return;
    this.lastModeKey = key;
    this.modeSwitch.classList.toggle('is-ground', mode === 'ground');
    this.modeSwitch.classList.toggle('is-cooling', cooling);
    this.modeSwitch.classList.toggle('is-required', needed);
    this.modeSwitch.querySelector<HTMLElement>('.ms-icon')!.textContent = mode === 'ground' ? '▼' : '▲';
    this.modeSwitch.querySelector<HTMLElement>('.ms-label')!.textContent = mode === 'ground' ? 'BODEN' : 'FLUG';
    const modeText = mode === 'ground' ? 'Bodenmodus' : 'Flugmodus';
    const hint = needed ? ` – Empfehlung: ${recommended === 'ground' ? 'Bodenmodus' : 'Flugmodus'}` : '';
    this.modeSwitch.setAttribute('aria-label', `Modus wechseln (F): aktuell ${modeText}${hint}`);
    this.modeSwitch.title = `Modus wechseln (F): ${modeText}${hint}`;
  }

  pulseModeSwitch(): void {
    if (typeof this.modeSwitch.animate === 'function') {
      this.modeSwitch.animate(
        [
          { filter: 'brightness(1.35)', boxShadow: '0 0 0 0 rgba(255,196,92,0.85)' },
          { filter: 'brightness(1.15)', boxShadow: '0 0 0 8px rgba(255,196,92,0)' },
          { filter: 'brightness(1)', boxShadow: '0 0 0 0 rgba(255,196,92,0)' },
        ],
        { duration: 460, easing: 'ease-out' },
      );
    }
  }

  setBoss(boss: { hpFrac: number; phase: number; cycle: number; name?: string; requiredMode?: 'flight' | 'ground' | 'any' } | null): void {
    if (!boss) {
      if (!this.bossBar.classList.contains('is-hidden')) this.bossBar.classList.add('is-hidden');
      this.lastBossKey = '';
      this.lastBossWidth = -1;
      return;
    }
    this.bossBar.classList.remove('is-hidden');
    const required = boss.requiredMode ?? 'any';
    const key = `${boss.name ?? 'VEYRON-KERN'}:${boss.phase}:${boss.cycle}:${required}`;
    if (key !== this.lastBossKey) {
      this.lastBossKey = key;
      this.bossName.textContent = boss.name ?? `VEYRON-KERN // ZYKLUS ${boss.cycle + 1}`;
      const phaseLabel = boss.phase <= 1 ? 'PHASE I' : boss.phase === 2 ? 'PHASE II' : 'PHASE III';
      const modeLabel = required === 'ground' ? 'BODEN' : required === 'flight' ? 'FLUG' : 'OFFEN';
      this.bossPhase.textContent = `${phaseLabel} · ${modeLabel}`;
    }
    const width = Math.round(Math.max(0, Math.min(1, boss.hpFrac)) * 1000) / 10;
    if (width !== this.lastBossWidth) {
      this.lastBossWidth = width;
      this.bossFill.style.width = `${width}%`;
    }
  }

  announce(kicker: string, title: string, subtitle: string, variant: AnnounceVariant = 'normal', duration = 2.3): void {
    window.clearTimeout(this.announceTimer);
    this.announceKicker.textContent = kicker;
    this.announceTitle.textContent = title;
    this.announceSub.textContent = subtitle;
    this.announceBox.classList.remove('is-visible', 'is-danger', 'is-gold');
    if (variant === 'danger') this.announceBox.classList.add('is-danger');
    if (variant === 'gold') this.announceBox.classList.add('is-gold');
    void this.announceBox.offsetWidth;
    this.announceBox.classList.add('is-visible');
    this.announceTimer = window.setTimeout(() => {
      this.announceBox.classList.remove('is-visible');
    }, duration * 1000);
  }

  clearAnnounce(): void {
    window.clearTimeout(this.announceTimer);
    this.announceBox.classList.remove('is-visible');
  }

  showUpgrade(choices: UpgradeChoice[]): void {
    window.clearTimeout(this.upgradeFocusTimer);
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    this.upgradeKickerText.textContent = 'UPGRADE-KAPSEL GESICHERT // WÄHLE EIN MODUL';
    this.upgradeHeading.textContent = 'UPGRADE WÄHLEN';
    this.upgradeSub.hidden = false;
    this.upgradeCards.hidden = false;
    this.swapPicker.hidden = true;
    this.swapTargets.replaceChildren();
    this.upgradeCards.replaceChildren();

    choices.forEach((choice, index) => {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'upgrade-card';
      card.dataset.index = String(index);
      card.dataset.kind = choice.kind;
      card.dataset.acquire = choice.acquire === true ? 'true' : 'false';
      card.dataset.level = String(choice.level);
      const upgradeId = choice.primaryId ?? choice.secondaryId;
      if (upgradeId) card.dataset.weapon = upgradeId;
      card.style.setProperty('--accent', choice.accent);
      card.style.setProperty('--accent-soft', `${choice.accent}1f`);
      card.style.setProperty('--accent-line', `${choice.accent}66`);
      card.style.setProperty('--delay', `${index * 70}ms`);
      card.setAttribute('aria-label', `${choice.title}: ${choice.description}`);

      const top = document.createElement('div');
      top.className = 'upgrade-top';
      const key = document.createElement('span');
      key.className = 'upgrade-key';
      key.textContent = String(index + 1);
      const cat = document.createElement('span');
      cat.className = 'upgrade-cat';
      cat.textContent = choice.category;
      const glyph = document.createElement('span');
      glyph.className = 'upgrade-glyph';
      glyph.setAttribute('aria-hidden', 'true');
      glyph.textContent = choice.glyph;
      top.append(key, cat, glyph);

      const name = document.createElement('h3');
      name.className = 'upgrade-name';
      name.textContent = choice.title;

      const desc = document.createElement('p');
      desc.className = 'upgrade-desc';
      desc.textContent = choice.description;

      const stats = document.createElement('ul');
      stats.className = 'upgrade-stats';
      for (const line of choice.stats) {
        const item = document.createElement('li');
        item.textContent = line;
        stats.appendChild(item);
      }

      const action = document.createElement('span');
      action.className = 'upgrade-action';
      action.textContent = 'INSTALLIEREN';
      const arrow = document.createElement('i');
      arrow.setAttribute('aria-hidden', 'true');
      arrow.textContent = '▸';
      action.appendChild(arrow);

      card.append(top, name, desc, stats, action);
      this.upgradeCards.appendChild(card);
    });

    this.upgradeFocusTimer = window.setTimeout(() => {
      const first = this.upgradeCards.querySelector<HTMLButtonElement>('.upgrade-card');
      if (first && this.upgradeOverlay.classList.contains('is-hidden') === false) first.focus({ preventScroll: true });
    }, 60);
  }

  hideUpgrade(): void {
    window.clearTimeout(this.upgradeFocusTimer);
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    this.upgradeCards.replaceChildren();
    this.swapTargets.replaceChildren();
    this.swapPicker.hidden = true;
    this.upgradeCards.hidden = false;
    this.upgradeSub.hidden = false;
    this.upgradeKickerText.textContent = 'UPGRADE-KAPSEL GESICHERT // WÄHLE EIN MODUL';
    this.upgradeHeading.textContent = 'UPGRADE WÄHLEN';
  }

  /** Zweite Stufe bei 3/3: Ziel-Slot für den Waffentausch wählen. */
  showSwapTarget(
    choice: UpgradeChoice,
    primaries: readonly (WeaponId | null)[],
    weaponLevels: Record<WeaponId, number>,
    secondaries: readonly (SecondaryId | null)[],
    secondaryLevels: Record<SecondaryId, number>,
  ): void {
    window.clearTimeout(this.upgradeFocusTimer);
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    const isPrimary = choice.kind === 'primary';
    this.upgradeKickerText.textContent = 'WAFFENTAUSCH // WÄHLE DEINE ALTE WAFFE';
    this.upgradeHeading.textContent = 'WAFFENTAUSCH';
    this.upgradeSub.hidden = true;
    this.upgradeCards.hidden = true;
    this.swapPicker.hidden = false;
    this.swapTargets.replaceChildren();
    this.swapPickerHint.textContent = `Wähle, welche alte ${isPrimary ? 'Primärwaffe' : 'Sekundärsystem'} gegen ${choice.title} getauscht wird. Tippe 1–3 oder klicke an · ESC bricht ab.`;
    const slots = isPrimary ? primaries : secondaries;
    for (let i = 0; i < slots.length; i++) {
      const id = slots[i] ?? null;
      if (!id) continue;
      const meta = isPrimary ? WEAPONS[id as WeaponId] : SECONDARIES[id as SecondaryId];
      const lvl = isPrimary
        ? Math.max(1, weaponLevels[id as WeaponId] ?? 1)
        : Math.max(1, secondaryLevels[id as SecondaryId] ?? 1);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'swap-target';
      btn.dataset.slot = String(i);
      btn.style.setProperty('--slot-accent', meta.accent);
      btn.setAttribute('aria-label', `Slot ${i + 1}: ${meta.name} ${roman(lvl)} gegen ${choice.title} tauschen`);
      const keyEl = document.createElement('span');
      keyEl.className = 'swap-key';
      keyEl.textContent = String(i + 1);
      const oldEl = document.createElement('span');
      oldEl.className = 'swap-old';
      const glyph = document.createElement('span');
      glyph.className = 'swap-glyph';
      glyph.textContent = meta.glyph;
      const oldName = document.createElement('strong');
      oldName.textContent = meta.name;
      const oldLevel = document.createElement('em');
      oldLevel.textContent = `Stufe ${roman(lvl)}`;
      oldEl.append(glyph, oldName, oldLevel);
      const newEl = document.createElement('span');
      newEl.className = 'swap-new';
      newEl.textContent = `→ ${choice.title}`;
      btn.append(keyEl, oldEl, newEl);
      btn.addEventListener('click', () => {
        btn.blur();
        this.callbacks.onChooseSwapTarget(i);
      });
      this.swapTargets.appendChild(btn);
    }
    this.upgradeFocusTimer = window.setTimeout(() => {
      const first = this.swapTargets.querySelector<HTMLButtonElement>('.swap-target');
      if (first && !this.swapPicker.hidden) first.focus({ preventScroll: true });
    }, 40);
  }

  popup(text: string, x: number, y: number, variant: 'score' | 'power' | 'repair' | 'hurt' = 'score'): void {
    const node = document.createElement('div');
    node.className = `popup${variant !== 'score' ? ` popup--${variant}` : ''}`;
    node.textContent = text;
    node.style.left = `${x.toFixed(1)}px`;
    node.style.top = `${y.toFixed(1)}px`;
    this.popups.appendChild(node);
    window.setTimeout(() => node.remove(), 1000);
  }

  flashDamage(): void {
    if (typeof this.fxDamage.animate === 'function') {
      this.fxDamage.animate([{ opacity: 0.92 }, { opacity: 0 }], { duration: 420, easing: 'ease-out' });
    } else {
      this.fxDamage.classList.add('is-active');
    }
  }

  flashPickup(): void {
    if (typeof this.fxPickup.animate === 'function') {
      this.fxPickup.animate([{ opacity: 0.85 }, { opacity: 0 }], { duration: 360, easing: 'ease-out' });
    } else {
      this.fxPickup.classList.add('is-active');
    }
  }

  setMuted(muted: boolean): void {
    this.muteIndicator.textContent = muted ? 'TON AUS' : 'TON AN';
    this.btnPauseMute.textContent = muted ? 'TON: AUS' : 'TON: AN';
  }

  showGameOver(stats: GameOverStats): void {
    el('stat-score').textContent = padScore(stats.score);
    el('stat-best').textContent = padScore(stats.best);
    el('stat-wave').textContent = stats.wave.toString().padStart(2, '0');
    el('stat-kills').textContent = stats.kills.toString();
    el('stat-accuracy').textContent = `${Math.round(stats.accuracy)} %`;
    el('stat-combo').textContent = `×${stats.maxComboMultiplier.toFixed(1)}`;
    el('stat-core').textContent = stats.bossDefeated ? 'ZERSTÖRT' : 'AKTIV';
    el('gameover-note').textContent = stats.newRecord
      ? 'Neuer Sektorrekord! Der Kern wird sich an dich erinnern.'
      : stats.bossDefeated
        ? 'Der Veyron-Kern ist gefallen. Doch der nächste Zyklus wartet bereits.'
        : 'Der Veyron-Kern übernimmt den Sektor. Noch nicht vorbei.';
  }

  updateTitleScore(highscore: number): void {
    this.titleHighscore.textContent = padScore(highscore);
  }
}
