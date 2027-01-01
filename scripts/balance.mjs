#!/usr/bin/env node
import process from 'node:process';
import { printSimSummary, runSim, writeReport } from './balance/sim.mjs';
import { parseSweepParams, printSweepSummary, runSweep } from './balance/sweep.mjs';

/**
 * CLI fuer die Balancing-Simulation:
 *   node scripts/balance.mjs sim   [--stages 1:1,1:5,1:10] [--runs 5] [--seed 1000] [--levels 1] [--json out.json]
 *   node scripts/balance.mjs sweep [--trials 12] [--runs 2] [--param "worldHpScale=0.8..1.2;armorK=80..130"] [--json out.json]
 */

function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (!arg.startsWith('--')) continue;
    const eq = arg.indexOf('=');
    let key;
    let value;
    if (eq >= 0) {
      key = arg.slice(2, eq);
      value = arg.slice(eq + 1);
    } else {
      key = arg.slice(2);
      const next = argv[i + 1];
      if (next === undefined || next.startsWith('--')) {
        value = 'true';
      } else {
        value = next;
        i++;
      }
    }
    out[key] = value;
  }
  return out;
}

function numberOf(value, fallback) {
  if (value === undefined) return fallback;
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

const argv = process.argv.slice(2);
const command = argv[0] && !argv[0].startsWith('--') ? argv[0] : 'sim';
const args = parseArgs(argv[0] && !argv[0].startsWith('--') ? argv.slice(1) : argv);

if (command === 'sim') {
  const options = {
    stages: args.stages,
    runs: numberOf(args.runs, 5),
    seed: numberOf(args.seed ?? args.seeds, 1000),
    levels: numberOf(args.levels, 1),
    dt: args.dt !== undefined ? numberOf(args.dt, 1 / 30) : undefined,
    maxSeconds: numberOf(args['max-seconds'], 300),
    port: args.port !== undefined ? numberOf(args.port, 4274) : undefined,
  };
  const started = Date.now();
  const report = await runSim(options);
  printSimSummary(report);
  if (args.json) {
    writeReport(args.json, {
      type: 'sim',
      generatedAt: new Date().toISOString(),
      options,
      tuning: report.tuning,
      aggregates: report.aggregates,
      score: report.score,
      results: report.results,
    });
    console.log(`Report geschrieben: ${args.json}`);
  }
  console.log(`Simulationsdauer: ${((Date.now() - started) / 1000).toFixed(1)}s`);
} else if (command === 'sweep') {
  const options = {
    trials: numberOf(args.trials, 12),
    runs: numberOf(args.runs, 2),
    seed: numberOf(args.seed ?? args.seeds, 2000),
    trialSeed: numberOf(args['trial-seed'], 4242),
    stages: args.stages,
    levels: numberOf(args.levels, 1),
    dt: args.dt !== undefined ? numberOf(args.dt, 1 / 30) : undefined,
    maxSeconds: numberOf(args['max-seconds'], 300),
    params: parseSweepParams(args.param),
    port: args.port !== undefined ? numberOf(args.port, 4274) : undefined,
    verbose: args.verbose === 'true',
  };
  const started = Date.now();
  const result = await runSweep(options);
  printSweepSummary(result, { json: args.json });
  console.log(`Sweep-Dauer: ${((Date.now() - started) / 1000).toFixed(1)}s`);
} else {
  console.error(`Unbekannter Befehl: ${command}. Nutze "sim" oder "sweep".`);
  process.exitCode = 1;
}
