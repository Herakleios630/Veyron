import type { GameMode } from '../game/constants';
import type { AnnounceVariant } from '../game/WaveDirector';
import type { UpgradeChoice } from '../game/weapons';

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
  private lastWave = -1;
  private lastHullKey = '';
  private lastLives = -1;
  private lastWeapon = '';
  private lastMissile = '';
  private lastWing = -1;
  private lastShield = '';
  private lastBonus = '';
  private lastCombo = -1;

  constructor(callbacks: HudCallbacks) {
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
    show(this.titleOverlay, mode === 'title');
    show(this.pauseOverlay, mode === 'paused');
    show(this.upgradeOverlay, mode === 'upgrade');
    show(this.gameoverOverlay, mode === 'gameover');
    show(this.hud, mode === 'playing' || mode === 'paused' || mode === 'upgrade');
    this.app.classList.toggle('is-playing', mode === 'playing');
    if (mode !== 'playing') this.combo.classList.add('is-hidden');
  }

  setScore(score: number, highscore: number): void {
    if (score !== this.lastScore) {
      this.lastScore = score;
      this.scoreValue.textContent = padScore(score);
    }
    this.highscoreValue.textContent = padScore(Math.max(highscore, score));
    this.titleHighscore.textContent = padScore(highscore);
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
      if (bump) {
        this.combo.classList.remove('is-bump');
        void this.combo.offsetWidth;
        this.combo.classList.add('is-bump');
      }
    }
    this.comboFill.style.transform = `scaleX(${Math.max(0, Math.min(1, timeFrac)).toFixed(3)})`;
  }

  setBoss(boss: { hpFrac: number; phase: number; cycle: number } | null): void {
    if (!boss) {
      this.bossBar.classList.add('is-hidden');
      return;
    }
    this.bossBar.classList.remove('is-hidden');
    this.bossName.textContent = `VEYRON-KERN // ZYKLUS ${boss.cycle + 1}`;
    this.bossPhase.textContent = boss.phase <= 1 ? 'PHASE I' : boss.phase === 2 ? 'PHASE II' : 'PHASE III';
    this.bossFill.style.width = `${(Math.max(0, Math.min(1, boss.hpFrac)) * 100).toFixed(1)}%`;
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
      if (choice.weapon) card.dataset.weapon = choice.weapon;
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
    this.fxDamage.classList.remove('is-active');
    void this.fxDamage.offsetWidth;
    this.fxDamage.classList.add('is-active');
  }

  flashPickup(): void {
    this.fxPickup.classList.remove('is-active');
    void this.fxPickup.offsetWidth;
    this.fxPickup.classList.add('is-active');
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
