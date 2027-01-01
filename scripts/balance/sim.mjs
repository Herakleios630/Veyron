import fs from 'node:fs';
import path from 'node:path';
import { startHarness } from './harness.mjs';
import { aggregateAll, formatTable, parseStages, scoreAggregates } from './stages.mjs';

/**
 * Variante 1: Deterministischer Simulations-Lauf.
 * Faehrt pro Stage/Run-Seed eine echte Spielsimulation ohne Rendering und
 * liefert Rohdaten, aggregierte Metriken und den Zielfunktions-Score.
 */
export async function runSim(options = {}, sharedHarness = null) {
  const ownHarness = !sharedHarness;
  const harness = sharedHarness ?? (await startHarness({ port: options.port }));
  try {
    const stages = parseStages(options.stages);
    const runsPerStage = Math.max(1, Math.floor(options.runs ?? 5));
    const baseSeed = (options.seed ?? 1000) >>> 0;
    const maxLevels = Math.max(1, Math.floor(options.levels ?? 1));
    const dt = options.dt ?? 1 / 30;
    const maxSeconds = options.maxSeconds ?? 300;
    const configs = [];
    for (const stage of stages) {
      for (let i = 0; i < runsPerStage; i++) {
        configs.push({
          world: stage.world,
          level: stage.level,
          maxLevels,
          seed: (baseSeed + i * 7919) >>> 0,
          dt,
          maxSeconds,
          tuning: options.tuning,
        });
      }
    }
    const results = await harness.runMany(configs);
    const runsByStage = stages.map((_, si) => results.slice(si * runsPerStage, (si + 1) * runsPerStage));
    const aggregates = aggregateAll(stages, runsByStage);
    const score = scoreAggregates(aggregates);
    return { stages, runsPerStage, maxLevels, dt, baseSeed, tuning: options.tuning ?? null, results, aggregates, score };
  } finally {
    if (ownHarness) await harness.close();
  }
}

export function writeReport(filePath, report) {
  if (!filePath) return;
  const resolved = path.resolve(filePath);
  fs.mkdirSync(path.dirname(resolved), { recursive: true });
  fs.writeFileSync(resolved, JSON.stringify(report, null, 2));
}

export function printSimSummary(report) {
  console.log(formatTable(report.aggregates));
  console.log(`Zielwert (kleiner = besser): ${report.score.loss}`);
  const total = report.results.length;
  const cleared = report.results.filter((r) => r.clearedTarget).length;
  const errors = report.results.filter((r) => r.outcome === 'error').length;
  const avgTime = report.results.reduce((a, r) => a + r.time, 0) / Math.max(1, total);
  console.log(`Runs: ${total} · Clears: ${cleared}/${total} · Fehler: ${errors} · Ø Dauer: ${avgTime.toFixed(1)}s`);
  const firstError = report.results.find((r) => r.error);
  if (firstError) console.log(`Erster Fehler: ${firstError.error}`);
}
