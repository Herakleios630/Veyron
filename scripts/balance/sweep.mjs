import { runSim, writeReport } from './sim.mjs';
import { startHarness } from './harness.mjs';
import { SWEEP_STAGES, formatTable } from './stages.mjs';

/** Standard-Parameterraum fuer den Sweep (Name -> [min, max]). */
export const DEFAULT_SWEEP_SPACE = {
  worldHpScale: [0.85, 1.15],
  worldFireScale: [0.9, 1.1],
  bossHpScaleMini: [0.8, 1.2],
  bossHpScaleWorld: [0.8, 1.2],
  armorK: [80, 130],
  eliteHpScale: [1.2, 1.5],
  hpPerLevel: [0.025, 0.045],
};

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function roundParam(name, value) {
  const digits = name === 'hpPerLevel' ? 4 : 3;
  const f = 10 ** digits;
  return Math.round(value * f) / f;
}

/** "name=min..max;name2=min..max" -> { name: [min, max] } */
export function parseSweepParams(spec) {
  if (!spec) return null;
  const space = {};
  for (const part of String(spec).split(/[;,]/)) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const [name, range] = trimmed.split('=');
    if (!name || !range) continue;
    const [minRaw, maxRaw] = range.split('..');
    const min = Number(minRaw);
    const max = Number(maxRaw);
    if (!Number.isFinite(min) || !Number.isFinite(max) || max < min) continue;
    space[name.trim()] = [min, max];
  }
  return Object.keys(space).length > 0 ? space : null;
}

function sampleCandidates(space, trials, seed) {
  const rng = mulberry32(seed);
  const candidates = [{ id: 0, tuning: {} }];
  for (let i = 1; i < trials; i++) {
    const tuning = {};
    for (const [name, [min, max]] of Object.entries(space)) {
      tuning[name] = roundParam(name, min + (max - min) * rng());
    }
    candidates.push({ id: i, tuning });
  }
  return candidates;
}

/**
 * Variante 2: Parameter-Sweep mit Zielfunktion.
 * Bewertet Baseline + Zufallsstichproben des Tuning-Raums gegen die
 * Clear-Rate-Korridore und Bosskampf-Zielbänder.
 */
export async function runSweep(options = {}) {
  const space = options.params ?? DEFAULT_SWEEP_SPACE;
  const trials = Math.max(1, Math.floor(options.trials ?? 12));
  const stages = options.stages ?? SWEEP_STAGES.join(',');
  const runs = Math.max(1, Math.floor(options.runs ?? 2));
  const seed = (options.seed ?? 2000) >>> 0;
  const trialSeed = (options.trialSeed ?? 4242) >>> 0;
  const candidates = sampleCandidates(space, trials, trialSeed);
  const harness = await startHarness({ port: options.port });
  const ranked = [];
  try {
    for (let i = 0; i < candidates.length; i++) {
      const candidate = candidates[i];
      const tuning = Object.keys(candidate.tuning).length > 0 ? candidate.tuning : undefined;
      const report = await runSim(
        {
          stages,
          runs,
          seed,
          levels: options.levels ?? 1,
          dt: options.dt,
          maxSeconds: options.maxSeconds,
          tuning,
        },
        harness,
      );
      const entry = {
        id: candidate.id,
        tuning: candidate.tuning,
        loss: report.score.loss,
        aggregates: report.aggregates,
        score: report.score,
      };
      ranked.push(entry);
      if (options.verbose || i === 0 || i === candidates.length - 1 || (i + 1) % 4 === 0) {
        const rates = report.aggregates.map((a) => `${Math.round(a.clearRate * 100)}%`).join('/');
        console.log(`  Trial ${i + 1}/${candidates.length} · loss=${report.score.loss} · Clear ${rates}`);
      }
    }
  } finally {
    await harness.close();
  }
  ranked.sort((a, b) => a.loss - b.loss);
  const baseline = ranked.find((entry) => entry.id === 0) ?? null;
  const best = ranked[0] ?? null;
  return { space, trials, stages, runs, seed, trialSeed, baseline, best, ranked };
}

export function printSweepSummary(result, options = {}) {
  console.log(`\nSweep: ${result.trials} Kandidaten · Stages ${result.stages} · ${result.runs} Runs/Stage`);
  const top = result.ranked.slice(0, Math.min(5, result.ranked.length));
  console.log('Rangliste (kleiner Loss = besser):');
  top.forEach((entry, idx) => {
    const isBaseline = entry.id === 0 ? ' [Baseline]' : '';
    console.log(`  #${idx + 1} Trial ${entry.id}${isBaseline} · loss=${entry.loss} · ${JSON.stringify(entry.tuning)}`);
  });
  if (result.baseline) {
    console.log(`Baseline: loss=${result.baseline.loss} · Rang #${result.ranked.findIndex((e) => e.id === 0) + 1}`);
  }
  if (result.best) {
    console.log('\nBeste Kandidaten-Metriken:');
    console.log(formatTable(result.best.aggregates));
    console.log(`\nVorschlag (nicht automatisch angewendet): debugSetBalanceTuning(${JSON.stringify(result.best.tuning)})`);
    if (options.json) writeReport(options.json, { type: 'sweep', ...result });
  }
}
