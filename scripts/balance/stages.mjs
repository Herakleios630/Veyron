/** Stage-Auswahl, Aggregation und Zielkorridore fuer die Balancing-Simulation. */

export const DEFAULT_STAGES = ['1:1', '1:5', '1:10', '3:5', '5:10', '7:5', '10:1', '10:5', '10:10'];
export const SWEEP_STAGES = ['1:1', '1:5', '1:10', '3:5', '5:10', '7:5', '10:1', '10:5', '10:10'];

/** Explizite Korridore fuer die Standard-Stages (Welt:Level 1-basiert). */
const STAGE_TARGETS = {
  '1:1': [0.9, 1.0],
  '1:5': [0.7, 0.95],
  '1:10': [0.65, 0.95],
  '3:5': [0.55, 0.9],
  '5:10': [0.45, 0.85],
  '7:5': [0.45, 0.85],
  '10:1': [0.5, 0.9],
  '10:5': [0.4, 0.8],
  '10:10': [0.35, 0.75],
};

export const BOSS_FIGHT_TARGET = [20, 70];

export function parseStages(spec) {
  const list = [];
  const raw = spec === undefined || spec === null || spec === '' ? DEFAULT_STAGES.join(',') : String(spec);
  for (const part of raw.split(',')) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const [wRaw, lRaw] = trimmed.split(':');
    const world = Math.max(1, Math.min(10, Number(wRaw) || 1));
    const level = Math.max(1, Math.min(10, Number(lRaw) || 1));
    list.push({ key: `${world}:${level}`, world: world - 1, level });
  }
  return list.length > 0 ? list : parseStages(DEFAULT_STAGES.join(','));
}

export function targetForStage(stage) {
  const worldNumber = stage.world + 1;
  const explicit = STAGE_TARGETS[`${worldNumber}:${stage.level}`];
  if (explicit) return { min: explicit[0], max: explicit[1] };
  const center = Math.max(0.35, 0.9 - stage.world * 0.055);
  return { min: Math.max(0.25, center - 0.2), max: Math.min(1, center + 0.15) };
}

function mean(values) {
  if (values.length === 0) return null;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

function round(value, digits = 2) {
  if (value == null || !Number.isFinite(value)) return null;
  const f = 10 ** digits;
  return Math.round(value * f) / f;
}

export function aggregateStage(stage, runs) {
  const completed = runs.filter((r) => r && r.outcome !== 'error');
  const errors = runs.length - completed.length;
  const cleared = completed.filter((r) => r.clearedTarget);
  const clearRate = completed.length > 0 ? cleared.length / completed.length : 0;
  const bossFights = completed.flatMap((r) => r.bossDefeats.map((b) => b.fight).filter((f) => typeof f === 'number'));
  const bossClearTimes = completed.flatMap((r) => r.bossDefeats.map((b) => b.fight).filter((f) => typeof f === 'number'));
  const bossRemainingOnDeath = completed.map((r) => r.bossHpAtDeath).filter((v) => typeof v === 'number');
  const firstClears = completed.map((r) => r.clears[0]).filter(Boolean);
  return {
    key: stage.key,
    world: stage.world + 1,
    level: stage.level,
    runs: completed.length,
    errors,
    clearRate: round(clearRate, 3),
    avgTime: round(mean(completed.map((r) => r.time))),
    avgClearTime: round(mean(firstClears.map((c) => c.t))),
    avgClearDuration: round(mean(firstClears.map((c) => c.duration))),
    avgDamage: round(mean(completed.map((r) => r.damageRaw)), 0),
    avgLevelDamage: round(mean(firstClears.map((c) => c.damage)), 0),
    avgDeaths: round(mean(completed.map((r) => r.deaths))),
    avgLivesLeft: round(mean(completed.map((r) => r.lives))),
    avgBossFight: round(mean(bossFights)),
    avgBossRemainingOnDeath: round(mean(bossRemainingOnDeath), 3),
    bossDeaths: bossRemainingOnDeath.length,
    upgradesPerClear: round(mean(completed.map((r) => r.upgrades.length))),
    totalBossFights: bossClearTimes.length,
    target: targetForStage(stage),
  };
}

export function aggregateAll(stages, runsByStage) {
  return stages.map((stage, i) => aggregateStage(stage, runsByStage[i] ?? []));
}

/**
 * Zielfunktion (kleiner = besser): Abstand der Clear-Raten zu den Korridoren
 * plus Abstand der Bosskampf-Dauern zum Zielband [20, 70] s.
 */
export function scoreAggregates(aggregates) {
  let loss = 0;
  let weight = 0;
  const details = [];
  for (const agg of aggregates) {
    const w = agg.key === '1:1' ? 1.5 : agg.world >= 9 ? 1.4 : 1.0;
    const t = agg.target;
    let stageLoss = 0;
    if (agg.errors > 0) stageLoss += 5 * agg.errors;
    if (agg.clearRate < t.min) stageLoss += ((t.min - agg.clearRate) / Math.max(0.05, t.min)) ** 2 * 10;
    else if (agg.clearRate > t.max) stageLoss += ((agg.clearRate - t.max) / Math.max(0.05, 1 - t.max)) ** 2 * 10;
    if (agg.avgBossFight != null) {
      if (agg.avgBossFight < BOSS_FIGHT_TARGET[0]) stageLoss += ((BOSS_FIGHT_TARGET[0] - agg.avgBossFight) / 20) ** 2 * 4;
      else if (agg.avgBossFight > BOSS_FIGHT_TARGET[1]) stageLoss += ((agg.avgBossFight - BOSS_FIGHT_TARGET[1]) / 20) ** 2 * 4;
    }
    loss += stageLoss * w;
    weight += w;
    details.push({ key: agg.key, clearRate: agg.clearRate, target: [t.min, t.max], bossFight: agg.avgBossFight, stageLoss: round(stageLoss, 3) });
  }
  return { loss: round(weight > 0 ? loss / weight : 0, 4), details };
}

export function formatTable(aggregates) {
  const header = ['Stage', 'Clear', 'Ziel', 'Zeit', 'ClearZeit', 'Schaden', 'Tode', 'Boss(s)', 'Boss-Rest', 'Errors'];
  const rows = aggregates.map((a) => [
    `${a.world}:${a.level}`,
    `${Math.round(a.clearRate * 100)}%`,
    `${Math.round(a.target.min * 100)}-${Math.round(a.target.max * 100)}%`,
    a.avgTime != null ? `${a.avgTime.toFixed(1)}s` : '-',
    a.avgClearTime != null ? `${a.avgClearTime.toFixed(1)}s` : '-',
    a.avgDamage != null ? String(a.avgDamage) : '-',
    a.avgDeaths != null ? a.avgDeaths.toFixed(2) : '-',
    a.avgBossFight != null ? a.avgBossFight.toFixed(1) : '-',
    a.avgBossRemainingOnDeath != null ? `${Math.round(a.avgBossRemainingOnDeath * 100)}%` : '-',
    String(a.errors),
  ]);
  const widths = header.map((h, i) => Math.max(h.length, ...rows.map((r) => r[i].length)));
  const line = (cells) => cells.map((c, i) => String(c).padEnd(widths[i])).join('  ');
  return [line(header), widths.map((w) => '-'.repeat(w)).join('  '), ...rows.map(line)].join('\n');
}
