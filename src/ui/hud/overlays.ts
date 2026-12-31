import { LEVELS_PER_WORLD, WORLDS_LIST, stageKind } from '../../game/campaign';
import { SHIP_SKINS } from '../../game/cosmetics';
import { WEAPONS, SECONDARIES, roman, type SecondaryId, type UpgradeChoice, type WeaponId } from '../../game/weapons';

/** Fuellt die Welten-/Level-Auswahl (gesperrte Level deaktiviert). */
export function fillWorldList(
  container: HTMLElement,
  progressWorld: number,
  progressLevel: number,
  unlockedWorld: number,
  unlockedLevel: number,
  onSelect: (worldIndex: number, levelIndex: number) => void,
): void {
  container.replaceChildren();

    WORLDS_LIST.forEach((world) => {
      const allLevelsUnlocked = world.index < unlockedWorld;
      const maxLevel = allLevelsUnlocked
        ? LEVELS_PER_WORLD
        : world.index === unlockedWorld
          ? unlockedLevel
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
        if (world.index === progressWorld && lvl === progressLevel) btn.classList.add('is-current');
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
            onSelect(world.index, lvl);
          });
        }
        levels.appendChild(btn);
      }
      card.append(head, bosses, levels);
      container.appendChild(card);
    });
}

/** Fuellt die Shop-Karten (Kauf/Ausruestung ueber data-Attribute). */
export function fillShopList(
  container: HTMLElement,
  credits: number,
  owned: readonly string[],
  equipped: string,
): void {
  container.replaceChildren();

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
      container.appendChild(card);
    }
}

/** Fuellt die Upgrade-Karten einer Kapsel. */
export function fillUpgradeCards(container: HTMLElement, choices: readonly UpgradeChoice[]): void {
  container.replaceChildren();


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
      container.appendChild(card);
    });
}

const PAUSE_HAZARD_NAMES = [
  'Lasergitter',
  'Sandböen',
  'Lasergitter',
  'Säurefelder',
  'Eisrutsch',
  'Strömungsbahnen',
  'Bio-Barrieren',
  'Gravitationsfelder',
  'Gravitationsfelder',
  'Lasergitter',
];

/** Fuellt die Pause-Build-Uebersicht (Primaer, Sekundaer, Feuerleitung, Level-Modifikatoren). */
export function fillPauseBuild(
  container: HTMLElement,
  build: {
    activeWeapon: WeaponId;
    activeSlot: number;
    primarySlots: (WeaponId | null)[];
    weaponLevels: Record<WeaponId, number>;
    secondarySlots: (SecondaryId | null)[];
    secondaryLevels: Record<SecondaryId, number>;
    overdriveLevel: number;
    armorLevel: number;
    hull: number;
    hullMax: number;
  },
  ctx: { worldName: string; levelIndex: number; worldIndex: number; protocol: string | null; worldMod: string },
): void {
  container.replaceChildren();
  const head = document.createElement('p');
  head.className = 'pause-build-head';
  head.textContent = `${ctx.worldName} · LEVEL ${ctx.levelIndex.toString().padStart(2, '0')}`;
  container.appendChild(head);

  const list = document.createElement('div');
  list.className = 'pause-build-grid';
  const addGroup = (label: string, lines: string[]): void => {
    const group = document.createElement('div');
    group.className = 'pause-build-group';
    const title = document.createElement('span');
    title.className = 'pause-build-label';
    title.textContent = label;
    group.appendChild(title);
    for (const line of lines) {
      const row = document.createElement('span');
      row.className = 'pause-build-row';
      row.textContent = line;
      group.appendChild(row);
    }
    list.appendChild(group);
  };

  const primaryLines = build.primarySlots.map((id, i) => {
    if (!id) return `FREI`;
    const meta = WEAPONS[id];
    const lvl = Math.max(1, build.weaponLevels[id] ?? 1);
    const active = i === build.activeSlot ? '▶ ' : '';
    return `${active}${meta.glyph} ${meta.short} ${roman(lvl)} · ${meta.trait(lvl)}`;
  });
  addGroup('PRIMÄR (3)', primaryLines);

  const secondaryLines = build.secondarySlots.map((id) => {
    if (!id) return `FREI`;
    const meta = SECONDARIES[id];
    const lvl = build.secondaryLevels[id] ?? 0;
    return `${meta.glyph} ${meta.short} ${lvl > 0 ? roman(lvl) : '–'}`;
  });
  addGroup('SEKUNDÄR (3)', secondaryLines);

  addGroup('SYSTEM', [
    `FEUERLEITUNG ${roman(build.overdriveLevel)} (+${build.overdriveLevel * 6} % Schaden, +${build.overdriveLevel * 6} % Rüstungsdurchdringung)`,
    `PANZERUNG ${roman(build.armorLevel)} · HÜLLE ${Math.round(build.hull)}/${Math.round(build.hullMax)}`,
    `WELTGEFAHR: ${PAUSE_HAZARD_NAMES[Math.max(0, Math.min(9, ctx.worldIndex))]}`,
    ctx.protocol ? `BOSS-PROTOKOLL: ${ctx.protocol === 'rotating' ? 'Kern rotiert + Eskorte' : ctx.protocol === 'arena' ? 'Modul-Arena / Enrage' : 'Standard'}` : 'BOSS-PROTOKOLL: Standard',
    ctx.worldMod ? `BOSS-MODIFIKATOR: ${ctx.worldMod}` : '',
  ].filter(Boolean));

  container.append(list);
}

/** Fuellt den Waffentausch-Dialog (Ziel-Slot-Auswahl). */
export function fillSwapTargets(
  hintEl: HTMLElement,
  targets: HTMLElement,
  choice: UpgradeChoice,
  primaries: readonly (WeaponId | null)[],
  weaponLevels: Record<WeaponId, number>,
  secondaries: readonly (SecondaryId | null)[],
  secondaryLevels: Record<SecondaryId, number>,
  onChooseSlot: (slot: number) => void,
): void {
    const isPrimary = choice.kind === 'primary';
    targets.replaceChildren();
    hintEl.textContent = `Wähle, welche alte ${isPrimary ? 'Primärwaffe' : 'Sekundärsystem'} gegen ${choice.title} getauscht wird. Tippe 1–3 oder klicke an · ESC bricht ab. Die alte Waffe bleibt im Lager und ist zurückholbar.`;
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
      const downgrade = lvl > choice.level;
      btn.classList.toggle('is-downgrade', downgrade);
      newEl.textContent = `→ ${choice.title}${downgrade ? ` · ⚠ Stufe ${roman(lvl)} → ${roman(choice.level)}` : ` · Stufe ${roman(choice.level)}`}`;
      btn.append(keyEl, oldEl, newEl);
      btn.addEventListener('click', () => {
        btn.blur();
        onChooseSlot(i);
      });
      targets.appendChild(btn);
    }
}
