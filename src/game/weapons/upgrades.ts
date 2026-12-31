import {
  WEAPON_IDS,
  MAX_WEAPON_LEVEL,
  MAX_OVERDRIVE_LEVEL,
  MAX_ARMOR_LEVEL,
  OVERDRIVE_DAMAGE_STEP,
  OVERDRIVE_RATE_FACTOR,
  roman,
  type WeaponId,
} from './types';
import { WEAPONS } from './primaries';
import { SECONDARY_IDS, MAX_SECONDARY_LEVELS, SECONDARIES, secondaryTrait, type SecondaryId } from './secondaries';

export type UpgradeKind = 'primary' | 'secondary' | 'overdrive' | 'armor' | 'repair' | 'bonus';

export interface UpgradeChoice {
  kind: UpgradeKind;
  primaryId?: WeaponId;
  secondaryId?: SecondaryId;
  level: number;
  title: string;
  category: string;
  description: string;
  stats: string[];
  accent: string;
  glyph: string;
  /** true = neue/zurückgeholte Waffe (füllt freien Slot oder startet bei 3/3 den Waffentausch). */
  acquire?: boolean;
}

export interface BuildSnapshot {
  activeWeapon: WeaponId;
  activeSlot: number;
  primarySlots: (WeaponId | null)[];
  weaponLevels: Record<WeaponId, number>;
  secondarySlots: (SecondaryId | null)[];
  secondaryLevels: Record<SecondaryId, number>;
  shieldCharges: number;
  overdriveLevel: number;
  armorLevel: number;
  hull: number;
  hullMax: number;
}

function primaryCard(id: WeaponId, level: number, slotIndex: number, mode: 'upgrade' | 'other'): UpgradeChoice {
  const meta = WEAPONS[id];
  const s = meta.levels[Math.min(level, MAX_WEAPON_LEVEL) - 1];
  const extras: string[] = [];
  if (s.pierce > 0) extras.push('Durchschlag');
  if (s.splash > 0) extras.push('Splash');
  if (s.chain > 0) extras.push('Kettenblitz');
  const stats = [
    `${s.pattern.length} Bolzen · ${Math.round(s.damage)} Schaden${extras.length > 0 ? ` · ${extras.join(' + ')}` : ''}`,
  ];
  if (level > 1) {
    const prev = meta.levels[Math.min(level - 1, MAX_WEAPON_LEVEL) - 1];
    stats.push(
      `Vergleich: ${prev.pattern.length}→${s.pattern.length} Bolzen · ${Math.round(prev.damage)}→${Math.round(s.damage)} Schaden · ${(1 / prev.interval).toFixed(1)}→${(1 / s.interval).toFixed(1)}/s`,
    );
  } else {
    stats.push('Neue Basisstufe – noch keine Vorgängerstufe');
  }
  stats.push(`Feuerrate ${(1 / s.interval).toFixed(1)}/s · Tempo ${Math.round(s.speed)}`);
  stats.push(`${meta.trait(level)} · Stufe ${level}/${MAX_WEAPON_LEVEL}`);
  return {
    kind: 'primary',
    primaryId: id,
    level,
    title: `${meta.name} ${roman(level)}`,
    category: mode === 'upgrade' ? `PRIMÄRWAFFE ${slotIndex + 1} // UPGRADE` : `PRIMÄRWAFFE ${slotIndex + 1} // AUSBAU`,
    description: meta.description,
    stats,
    accent: meta.accent,
    glyph: meta.glyph,
  };
}

function secondaryCard(id: SecondaryId, level: number): UpgradeChoice {
  const meta = SECONDARIES[id];
  const stats = [secondaryTrait(id, level)];
  if (level > 1) stats.push(`Vergleich: ${secondaryTrait(id, level - 1)} → ${secondaryTrait(id, level)}`);
  stats.push(`Stufe ${level} von ${MAX_SECONDARY_LEVELS[id]}`, 'Immer aktiv – belegt einen Sekundär-Slot');
  return {
    kind: 'secondary',
    secondaryId: id,
    level,
    title: `${meta.name} ${roman(level)}`,
    category: `SEKUNDÄRWAFFE // ${meta.short}`,
    description: meta.description,
    stats,
    accent: meta.accent,
    glyph: meta.glyph,
  };
}

function weaponStatLines(
  meta: (typeof WEAPONS)[WeaponId],
  level: number,
): [string, string] {
  const s = meta.levels[Math.min(level, MAX_WEAPON_LEVEL) - 1];
  const extras: string[] = [];
  if (s.pierce > 0) extras.push('Durchschlag');
  if (s.splash > 0) extras.push('Splash');
  if (s.chain > 0) extras.push('Kettenblitz');
  return [
    `${s.pattern.length} Bolzen · ${Math.round(s.damage)} Schaden${extras.length > 0 ? ` · ${extras.join(' + ')}` : ''}`,
    `Feuerrate ${(1 / s.interval).toFixed(1)}/s · Tempo ${Math.round(s.speed)}`,
  ];
}

function primaryAcquireCard(
  id: WeaponId,
  level: number,
  state: 'new' | 'return',
  swap: boolean,
  occupied: number,
): UpgradeChoice {
  const meta = WEAPONS[id];
  const [line1, line2] = weaponStatLines(meta, level);
  return {
    kind: 'primary',
    primaryId: id,
    level,
    acquire: true,
    title: `${meta.name} ${roman(level)}`,
    category: `${state === 'new' ? 'NEUE PRIMÄRWAFFE' : 'WAFFE ZURÜCKHOLEN'} // ${swap ? 'WAFFENTAUSCH' : 'FREIER SLOT'}`,
    description: meta.description,
    stats: [
      line1,
      line2,
      `${state === 'return' ? 'Übernimmt' : 'Startet auf'} Stufe ${level}/${MAX_WEAPON_LEVEL} · ${meta.trait(level)}`,
      swap
        ? 'Ersetzt danach eine deiner 3 Primärwaffen (Auswahl)'
        : `Belegt einen freien Primär-Slot (${occupied + 1}/3)`,
    ],
    accent: meta.accent,
    glyph: meta.glyph,
  };
}

function secondaryAcquireCard(
  id: SecondaryId,
  level: number,
  state: 'new' | 'return',
  swap: boolean,
  occupied: number,
): UpgradeChoice {
  const meta = SECONDARIES[id];
  return {
    kind: 'secondary',
    secondaryId: id,
    level,
    acquire: true,
    title: `${meta.name} ${roman(level)}`,
    category: `${state === 'new' ? 'NEUE SEKUNDÄRWAFFE' : 'SYSTEM ZURÜCKHOLEN'} // ${swap ? 'WAFFENTAUSCH' : 'FREIER SLOT'}`,
    description: meta.description,
    stats: [
      secondaryTrait(id, level),
      `${state === 'return' ? 'Übernimmt' : 'Startet auf'} Stufe ${level} von ${MAX_SECONDARY_LEVELS[id]}`,
      swap
        ? 'Ersetzt danach eines deiner 3 Sekundärsysteme (Auswahl)'
        : `Belegt einen freien Sekundär-Slot (${occupied + 1}/3)`,
      'Immer aktiv – belegt einen Sekundär-Slot',
    ],
    accent: meta.accent,
    glyph: meta.glyph,
  };
}

function overdriveCard(level: number): UpgradeChoice {
  const rate = Math.round((1 - Math.pow(OVERDRIVE_RATE_FACTOR, level)) * 100);
  return {
    kind: 'overdrive',
    level,
    title: `FEUERLEITUNG ${roman(level)}`,
    category: 'SYSTEM // OFFENSIVE',
    description: 'Verbessert Schaden und Feuerrate aller Primärwaffen dauerhaft.',
    stats: [
      `Schaden +${Math.round(level * OVERDRIVE_DAMAGE_STEP * 100)} % · Feuerrate +${rate} %`,
      'Gilt für Primärwaffen, Raketen, Flak, Drohnen und EMP',
      `Stufe ${level} von ${MAX_OVERDRIVE_LEVEL}`,
    ],
    accent: '#ffd36b',
    glyph: '»',
  };
}

function armorCard(level: number, hullMax: number): UpgradeChoice {
  return {
    kind: 'armor',
    level,
    title: `HÜLLENPANZERUNG ${roman(level)}`,
    category: 'DEFENSIVE // PANZERUNG',
    description: 'Erhöht die maximale Hülle und repariert den Interceptor sofort.',
    stats: [`Max. Hülle: ${hullMax} → ${hullMax + 20}`, 'Sofortreparatur +20 Hülle', `Stufe ${level} von ${MAX_ARMOR_LEVEL}`],
    accent: '#72ffc4',
    glyph: '⬢',
  };
}

function repairCard(): UpgradeChoice {
  return {
    kind: 'repair',
    level: 1,
    title: 'NOTREPARATUR',
    category: 'DEFENSIVE // REPARATUR',
    description: 'Repariert die Hülle sofort um 30 Punkte.',
    stats: ['Hülle +30', 'Sofort einsatzbereit'],
    accent: '#72ffc4',
    glyph: '✚',
  };
}

function bonusCard(): UpgradeChoice {
  return {
    kind: 'bonus',
    level: 1,
    title: 'SEKTOR-BONUS',
    category: 'BONUS',
    description: 'Sofortige Gutschrift auf das Punktekonto.',
    stats: ['+500 Punkte', 'Kein Modul verbaut'],
    accent: '#ffe08a',
    glyph: '◆',
  };
}

function shuffle<T>(items: readonly T[], random: () => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

interface WeightedChoice {
  choice: UpgradeChoice;
  weight: number;
}

function pickWeighted(items: WeightedChoice[], random: () => number): UpgradeChoice | null {
  if (items.length === 0) return null;
  const total = items.reduce((sum, item) => sum + item.weight, 0);
  let roll = random() * total;
  for (let i = 0; i < items.length; i++) {
    roll -= items[i].weight;
    if (roll <= 0) return items.splice(i, 1)[0].choice;
  }
  return items.pop()?.choice ?? null;
}

export interface UpgradeBaseline {
  primary?: number;
  secondary?: number;
}

/**
 * Rollt drei Upgrade-Karten für eine Kapsel:
 *  1. Primärwahl: Ausbau einer ausgerüsteten Primärwaffe ODER neue/zurückgeholte Primärwaffe
 *     (füllt einen freien Slot; bei 3/3 wird daraus ein Waffentausch mit Zielauswahl).
 *  2. Sekundärwahl: analog für Sekundärsysteme.
 *  3. Zufällig aus verbleibenden Waffenkarten, Feuerleitung, Panzerung, Reparatur oder Bonus.
 * Die Auswahl zwischen Ausbau und neuer Waffe ist randomgewichtet.
 */
export function rollUpgradeChoices(
  build: BuildSnapshot,
  random: () => number = Math.random,
  baseline: UpgradeBaseline = {},
): UpgradeChoice[] {
  const basePrimary = Math.max(1, Math.min(MAX_WEAPON_LEVEL, Math.round(baseline.primary ?? 1)));
  const baseSecondary = Math.max(1, Math.round(baseline.secondary ?? 1));

  const slots = build.primarySlots;
  const activeSlotRaw = Math.max(0, Math.min(slots.length - 1, build.activeSlot));
  const active = slots[activeSlotRaw] ?? slots.find((id): id is WeaponId => id !== null) ?? build.activeWeapon;
  const activeSlot = slots[activeSlotRaw] === active ? activeSlotRaw : slots.indexOf(active);
  const equippedPrimaries = slots.filter((id): id is WeaponId => id !== null);
  const primaryFull = equippedPrimaries.length >= 3;

  const primaryChoices: WeightedChoice[] = [];
  for (let i = 0; i < slots.length; i++) {
    const id = slots[i];
    if (!id) continue;
    const lvl = Math.max(1, build.weaponLevels[id] ?? 1);
    if (lvl < MAX_WEAPON_LEVEL) {
      primaryChoices.push({
        choice: primaryCard(id, lvl + 1, i, i === activeSlot ? 'upgrade' : 'other'),
        weight: i === activeSlot ? 2 : 1,
      });
    }
  }
  for (const id of WEAPON_IDS) {
    if (equippedPrimaries.includes(id)) continue;
    const stored = build.weaponLevels[id] ?? 0;
    const lvl = stored > 0 ? Math.min(MAX_WEAPON_LEVEL, stored) : basePrimary;
    primaryChoices.push({
      choice: primaryAcquireCard(id, lvl, stored > 0 ? 'return' : 'new', primaryFull, equippedPrimaries.length),
      weight: 1.5,
    });
  }

  const equippedSecondaries = build.secondarySlots.filter((id): id is SecondaryId => id !== null);
  const secondaryFull = equippedSecondaries.length >= 3;
  const secondaryChoices: WeightedChoice[] = [];
  for (let i = 0; i < build.secondarySlots.length; i++) {
    const id = build.secondarySlots[i];
    if (!id) continue;
    const lvl = build.secondaryLevels[id] ?? 0;
    if (lvl > 0 && lvl < MAX_SECONDARY_LEVELS[id]) {
      secondaryChoices.push({ choice: secondaryCard(id, lvl + 1), weight: 1 });
    }
  }
  for (const id of SECONDARY_IDS) {
    if (equippedSecondaries.includes(id)) continue;
    const stored = build.secondaryLevels[id] ?? 0;
    const max = MAX_SECONDARY_LEVELS[id];
    const lvl = stored > 0 ? Math.min(max, stored) : Math.min(max, baseSecondary);
    secondaryChoices.push({
      choice: secondaryAcquireCard(id, lvl, stored > 0 ? 'return' : 'new', secondaryFull, equippedSecondaries.length),
      weight: 1.5,
    });
  }

  const picks: UpgradeChoice[] = [];
  const first = pickWeighted(primaryChoices, random);
  if (first) picks.push(first);
  const second = pickWeighted(secondaryChoices, random);
  if (second) picks.push(second);

  const pool: UpgradeChoice[] = [
    ...primaryChoices.map((item) => item.choice),
    ...secondaryChoices.map((item) => item.choice),
  ];
  if (build.overdriveLevel < MAX_OVERDRIVE_LEVEL) pool.push(overdriveCard(build.overdriveLevel + 1));
  if (build.armorLevel < MAX_ARMOR_LEVEL) pool.push(armorCard(build.armorLevel + 1, build.hullMax));
  if (build.hull < build.hullMax) pool.push(repairCard());

  const shuffled = shuffle(pool, random);
  while (picks.length < 3 && shuffled.length > 0) picks.push(shuffled.shift() as UpgradeChoice);
  while (picks.length < 3) picks.push(bonusCard());
  return picks.slice(0, 3);
}

export function weaponLabel(id: WeaponId, level: number): string {
  return `${WEAPONS[id].short} ${roman(level)}`;
}

export function missileLabel(level: number): string {
  return level > 0 ? `MK ${roman(level)}` : '–';
}

export function overdriveLabel(level: number): string {
  return `+${Math.round(level * OVERDRIVE_DAMAGE_STEP * 100)} %`;
}

export function weaponRateBonusLabel(level: number): string {
  return `+${Math.round((1 - Math.pow(OVERDRIVE_RATE_FACTOR, level)) * 100)} %`;
}
