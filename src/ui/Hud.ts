import type { GameMode } from '../game/constants';
import type { AnnounceVariant } from '../game/WaveDirector';
import {
  SECONDARIES,
  SECONDARY_IDS,
  WEAPONS,
  WEAPON_IDS,
  roman,
  type SecondaryId,
  type UpgradeChoice,
  type WeaponId,
} from '../game/weapons';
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
  onSelectPrimary: (slot: number) => void;
  onApplyLoadout: (primaries: WeaponId[], secondaries: SecondaryId[]) => void;
  onSelectWorldLevel: (worldIndex: number, levelIndex: number) => void;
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
  private readonly weaponValue = el('weapon-value');
  private readonly missileValue = el('missile-value');
  private readonly wingValue = el('wing-value');
  private readonly shieldValue = el('shield-value');
  private readonly bonusValue = el('bonus-value');
  private readonly combo = el('combo');
  private readonly comboValue = el('combo-value');
  private readonly comboLabel = document.querySelector<HTMLElement>('#combo > span');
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
  private readonly loadoutOverlay = el('overlay-loadout');
  private readonly worldList = el('world-list');
  private readonly loadoutPrimariesEl = el('loadout-primaries');
  private readonly loadoutSecondariesEl = el('loadout-secondaries');
  private readonly loadoutPrimaryCount = el('loadout-primary-count');
  private readonly loadoutSecondaryCount = el('loadout-secondary-count');
  private readonly btnLoadoutApply = el<HTMLButtonElement>('btn-loadout-apply');
  private readonly titleProgress = el('title-progress');
  private readonly titleLoadoutSummary = el('title-loadout-summary');
  private readonly primaryDock = el('primary-dock');
  private readonly secondaryDock = el('secondary-dock');
  private readonly pauseOverlay = el('overlay-pause');
  private readonly gameoverOverlay = el('overlay-gameover');
  private readonly upgradeOverlay = el('overlay-upgrade');
  private readonly upgradeCards = el('upgrade-cards');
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
  private lastWeapon = '';
  private lastMissile = '';
  private lastWing = -1;
  private lastShield = '';
  private lastBonus = '';
  private lastCombo = -1;
  private lastStageKey = '';
  private lastDockKey = '';
  private lastProgressKey = '';
  private callbacks: HudCallbacks;
  private progressWorld = 0;
  private progressLevel = 1;
  private loadoutPrimaries: WeaponId[] = ['pulse', 'scatter', 'lance'];
  private loadoutSecondaries: SecondaryId[] = ['missile', 'drone', 'shield'];
  private draftPrimaries: WeaponId[] = [];
  private draftSecondaries: SecondaryId[] = [];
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
    bind('btn-loadout', () => this.openLoadout());
    bind('btn-worlds-back', () => this.closeSelectOverlays());
    bind('btn-loadout-back', () => this.closeSelectOverlays());
    bind('btn-loadout-apply', () => this.applyLoadoutDraft());

    this.primaryDock.addEventListener('click', (event) => {
      const target = event.target instanceof Element ? event.target.closest<HTMLButtonElement>('.primary-slot') : null;
      if (!target) return;
      const slot = Number(target.dataset.slot ?? '-1');
      target.blur();
      if (slot >= 0) callbacks.onSelectPrimary(slot);
    });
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
    this.loadoutOverlay.classList.add('is-hidden');
  }

  setProgress(worldIndex: number, levelIndex: number, primaries: WeaponId[], secondaries: SecondaryId[]): void {
    this.progressWorld = Math.max(0, Math.min(WORLDS_LIST.length - 1, Math.floor(worldIndex)));
    this.progressLevel = Math.max(1, Math.min(LEVELS_PER_WORLD, Math.floor(levelIndex)));
    this.loadoutPrimaries = [...primaries];
    this.loadoutSecondaries = [...secondaries];
    const key = `${this.progressWorld}:${this.progressLevel}:${primaries.join(',')}:${secondaries.join(',')}`;
    if (key === this.lastProgressKey) return;
    this.lastProgressKey = key;
    const world = WORLDS_LIST[this.progressWorld];
    this.titleProgress.textContent = `WELT ${(this.progressWorld + 1).toString().padStart(2, '0')} // ${world.name} · LEVEL ${this.progressLevel.toString().padStart(2, '0')}`;
    this.titleLoadoutSummary.textContent = `${primaries.map((id) => WEAPONS[id].short).join(' / ')}  ·  ${secondaries.map((id) => SECONDARIES[id].short).join(' / ')}`;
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
      pip.classList.toggle('is-miniboss', index === 4);
      pip.classList.toggle('is-boss', index === LEVELS_PER_WORLD - 1);
    });
  }

  private buildDock(): void {
    if (this.dockBuilt) return;
    this.dockBuilt = true;
    this.primaryDock.replaceChildren();
    for (let i = 0; i < 3; i++) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'primary-slot';
      btn.dataset.slot = String(i);
      for (const cls of ['slot-key', 'slot-glyph', 'slot-name', 'slot-level']) {
        const span = document.createElement('span');
        span.className = cls;
        btn.appendChild(span);
      }
      this.primaryDock.appendChild(btn);
    }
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
    primaries: readonly WeaponId[],
    weaponLevels: Record<WeaponId, number>,
    activeSlot: number,
    secondaries: readonly SecondaryId[],
    secondaryLevels: Record<SecondaryId, number>,
  ): void {
    this.buildDock();
    const key = `${primaries.join(',')}|${primaries.map((id) => weaponLevels[id] ?? 0).join(',')}|${activeSlot}|${secondaries.join(',')}|${secondaries.map((id) => secondaryLevels[id] ?? 0).join(',')}`;
    if (key === this.lastDockKey) return;
    this.lastDockKey = key;
    const primaryButtons = Array.from(this.primaryDock.querySelectorAll<HTMLButtonElement>('.primary-slot'));
    primaryButtons.forEach((btn, i) => {
      const id = primaries[i] ?? 'pulse';
      const meta = WEAPONS[id];
      const lvl = Math.max(1, weaponLevels[id] ?? 1);
      btn.style.setProperty('--slot-accent', meta.accent);
      btn.classList.toggle('is-active', i === activeSlot);
      btn.setAttribute('aria-label', `Primärwaffe ${i + 1}: ${meta.name} ${roman(lvl)}`);
      btn.querySelector('.slot-key')!.textContent = String(i + 1);
      btn.querySelector('.slot-glyph')!.textContent = meta.glyph;
      btn.querySelector('.slot-name')!.textContent = meta.short;
      btn.querySelector('.slot-level')!.textContent = roman(lvl);
    });
    const secondaryChips = Array.from(this.secondaryDock.querySelectorAll<HTMLElement>('.secondary-chip'));
    secondaryChips.forEach((chip, i) => {
      const id = secondaries[i] ?? 'missile';
      const meta = SECONDARIES[id];
      const lvl = secondaryLevels[id] ?? 0;
      chip.style.setProperty('--slot-accent', meta.accent);
      chip.classList.toggle('is-inactive', lvl <= 0);
      chip.setAttribute('aria-label', `Sekundärwaffe ${i + 1}: ${meta.name} ${lvl > 0 ? roman(lvl) : 'inaktiv'}`);
      chip.querySelector('.slot-glyph')!.textContent = meta.glyph;
      chip.querySelector('.slot-name')!.textContent = meta.short;
      chip.querySelector('.slot-level')!.textContent = lvl > 0 ? roman(lvl) : '–';
    });
  }

  private openWorldSelect(): void {
    this.loadoutOverlay.classList.add('is-hidden');
    this.worldList.replaceChildren();
    WORLDS_LIST.forEach((world) => {
      const card = document.createElement('div');
      card.className = 'world-card';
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
      sub.textContent = world.subtitle;
      names.append(title, sub);
      head.append(idx, names);
      const bosses = document.createElement('p');
      bosses.className = 'world-bosses';
      bosses.textContent = `Level 05: ${world.miniBossName}  ·  Level 10: ${world.bossName}`;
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
        btn.textContent = lvl.toString().padStart(2, '0');
        btn.title = `${world.name} · Level ${lvl}: ${world.levels[lvl - 1]}`;
        btn.setAttribute('aria-label', `${world.name}, Level ${lvl}: ${world.levels[lvl - 1]}`);
        btn.addEventListener('click', () => {
          btn.blur();
          this.callbacks.onSelectWorldLevel(world.index, lvl);
          this.closeSelectOverlays();
        });
        levels.appendChild(btn);
      }
      card.append(head, bosses, levels);
      this.worldList.appendChild(card);
    });
    this.worldsOverlay.classList.remove('is-hidden');
    this.worldsOverlay.scrollTop = 0;
  }

  private openLoadout(): void {
    this.worldsOverlay.classList.add('is-hidden');
    this.draftPrimaries = [...this.loadoutPrimaries];
    this.draftSecondaries = [...this.loadoutSecondaries];
    this.loadoutPrimariesEl.replaceChildren();
    this.loadoutSecondariesEl.replaceChildren();
    for (const id of WEAPON_IDS) {
      const meta = WEAPONS[id];
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'loadout-card';
      card.dataset.id = id;
      card.dataset.group = 'primary';
      card.style.setProperty('--card-accent', meta.accent);
      const glyph = document.createElement('span');
      glyph.className = 'loadout-glyph';
      glyph.textContent = meta.glyph;
      const body = document.createElement('span');
      body.className = 'loadout-body';
      const name = document.createElement('strong');
      name.textContent = meta.name;
      const desc = document.createElement('span');
      desc.textContent = meta.description;
      const stat = document.createElement('em');
      stat.textContent = `${meta.trait(1)} · MK I–${roman(10)}`;
      body.append(name, desc, stat);
      const check = document.createElement('span');
      check.className = 'loadout-check';
      check.textContent = '✓';
      card.append(glyph, body, check);
      card.addEventListener('click', () => {
        card.blur();
        this.toggleDraft('primary', id);
      });
      this.loadoutPrimariesEl.appendChild(card);
    }
    for (const id of SECONDARY_IDS) {
      const meta = SECONDARIES[id];
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'loadout-card';
      card.dataset.id = id;
      card.dataset.group = 'secondary';
      card.style.setProperty('--card-accent', meta.accent);
      const glyph = document.createElement('span');
      glyph.className = 'loadout-glyph';
      glyph.textContent = meta.glyph;
      const body = document.createElement('span');
      body.className = 'loadout-body';
      const name = document.createElement('strong');
      name.textContent = meta.name;
      const desc = document.createElement('span');
      desc.textContent = meta.description;
      body.append(name, desc);
      const check = document.createElement('span');
      check.className = 'loadout-check';
      check.textContent = '✓';
      card.append(glyph, body, check);
      card.addEventListener('click', () => {
        card.blur();
        this.toggleDraft('secondary', id);
      });
      this.loadoutSecondariesEl.appendChild(card);
    }
    this.renderLoadoutDraft();
    this.loadoutOverlay.classList.remove('is-hidden');
    this.loadoutOverlay.scrollTop = 0;
  }

  private toggleDraft(group: 'primary' | 'secondary', id: string): void {
    if (group === 'primary') {
      const arr = this.draftPrimaries;
      const idx = arr.indexOf(id as WeaponId);
      if (idx >= 0) arr.splice(idx, 1);
      else {
        if (arr.length >= 3) arr.shift();
        arr.push(id as WeaponId);
      }
    } else {
      const arr = this.draftSecondaries;
      const idx = arr.indexOf(id as SecondaryId);
      if (idx >= 0) arr.splice(idx, 1);
      else {
        if (arr.length >= 3) arr.shift();
        arr.push(id as SecondaryId);
      }
    }
    this.renderLoadoutDraft();
  }

  private renderLoadoutDraft(): void {
    const mark = (container: HTMLElement, draft: readonly string[]): void => {
      container.querySelectorAll<HTMLElement>('.loadout-card').forEach((card) => {
        card.classList.toggle('is-selected', draft.includes(card.dataset.id ?? ''));
      });
    };
    mark(this.loadoutPrimariesEl, this.draftPrimaries);
    mark(this.loadoutSecondariesEl, this.draftSecondaries);
    this.loadoutPrimaryCount.textContent = `${this.draftPrimaries.length}/3`;
    this.loadoutSecondaryCount.textContent = `${this.draftSecondaries.length}/3`;
    this.btnLoadoutApply.disabled = this.draftPrimaries.length !== 3 || this.draftSecondaries.length !== 3;
  }

  private applyLoadoutDraft(): void {
    if (this.draftPrimaries.length !== 3 || this.draftSecondaries.length !== 3) return;
    this.callbacks.onApplyLoadout([...this.draftPrimaries], [...this.draftSecondaries]);
    this.closeSelectOverlays();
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

  setWeapon(label: string, accent: string): void {
    if (label === this.lastWeapon) return;
    this.lastWeapon = label;
    this.weaponValue.textContent = label;
    this.weaponValue.style.color = accent;
    this.weaponValue.style.textShadow = `0 0 14px ${accent}`;
  }

  setMissiles(label: string): void {
    if (label === this.lastMissile) return;
    this.lastMissile = label;
    this.missileValue.textContent = label;
  }

  setWings(level: number): void {
    if (level === this.lastWing) return;
    this.lastWing = level;
    this.wingValue.textContent = level > 0 ? String(level) : '–';
    this.wingValue.classList.toggle('is-active', level > 0);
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

  setOverdrive(label: string): void {
    if (label === this.lastBonus) return;
    this.lastBonus = label;
    this.bonusValue.textContent = label;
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
      this.comboValue.textContent = `×${combo}`;
      this.comboLabel!.textContent = `COMBO · SCORE ×${multiplier.toFixed(1)}`;
      if (bump && typeof this.combo.animate === 'function') {
        this.combo.animate(
          [
            { transform: 'translateY(-50%) scale(1.08)' },
            { transform: 'translateY(-50%) scale(1)' },
          ],
          { duration: 180, easing: 'ease-out' },
        );
      }
    }
    this.comboFill.style.transform = `scaleX(${Math.max(0, Math.min(1, timeFrac)).toFixed(3)})`;
  }

  setBoss(boss: { hpFrac: number; phase: number; cycle: number; name?: string } | null): void {
    if (!boss) {
      if (!this.bossBar.classList.contains('is-hidden')) this.bossBar.classList.add('is-hidden');
      this.lastBossKey = '';
      this.lastBossWidth = -1;
      return;
    }
    this.bossBar.classList.remove('is-hidden');
    const key = `${boss.name ?? 'VEYRON-KERN'}:${boss.phase}:${boss.cycle}`;
    if (key !== this.lastBossKey) {
      this.lastBossKey = key;
      this.bossName.textContent = boss.name ?? `VEYRON-KERN // ZYKLUS ${boss.cycle + 1}`;
      this.bossPhase.textContent = boss.phase <= 1 ? 'PHASE I' : boss.phase === 2 ? 'PHASE II' : 'PHASE III';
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
    this.upgradeCards.replaceChildren();

    choices.forEach((choice, index) => {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'upgrade-card';
      card.dataset.index = String(index);
      card.dataset.kind = choice.kind;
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
