#!/usr/bin/env node
/**
 * Accuracy ratchet: compares research/accuracy/scoreboard.json with the committed
 * research/accuracy/baseline.json and fails if any metric got worse beyond its tolerance.
 *
 *   npm run accuracy:compare            check (exit 1 on a regression)
 *   npm run accuracy:compare -- --update  make the current scoreboard the new baseline
 *
 * CI runs the check against the committed scoreboard, so a PR cannot quietly commit worse
 * numbers. When a PR improves a metric it updates the baseline, and the bar moves.
 */
import { readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../research/accuracy');
const board = JSON.parse(await readFile(path.join(DIR, 'scoreboard.json'), 'utf8'));

/** [label, getter, 'lower' | 'higher' is better, tolerance] */
const METRICS = [
  ['roof median error (m)', (b) => b.roofs.medianAbsErrorM, 'lower', 0.02],
  ['roof 95th percentile error (m)', (b) => b.roofs.p95AbsErrorM, 'lower', 0.05],
  ['buildings within 0.5 m', (b) => b.roofs.within05m, 'higher', 0.01],
  ['buildings within 1 m', (b) => b.roofs.within1m, 'higher', 0.01],
  ['roof shape RMS, median (m)', (b) => b.roofs.rmsMedianM, 'lower', 0.02],
  ['roof shape RMS, 95th percentile (m)', (b) => b.roofs.rmsP95M, 'lower', 0.05],
  ['roof points with nothing drawn', (b) => b.roofs.notDrawn, 'lower', 0],
  ['ground median error (m)', (b) => b.ground.medianAbsErrorM, 'lower', 0.01],
  ['ground 95th percentile error (m)', (b) => b.ground.p95AbsErrorM, 'lower', 0.02],
  ['ground within 0.15 m', (b) => b.ground.within015m, 'higher', 0.01],
  ['footpath 95th percentile error (m)', (b) => b.ground.pathP95AbsErrorM, 'lower', 0.02],
  ['footpath within 0.15 m', (b) => b.ground.pathWithin015m, 'higher', 0.01],
  ['footprints likely wrong or gone', (b) => b.footprints.likelyWrongOrGone, 'lower', 0],
  ['photo match, mean', (b) => b.photo?.meanScore, 'higher', 0.01],
];

const snapshot = (b) => Object.fromEntries(METRICS.map(([label, get]) => [label, get(b) ?? null]));

if (process.argv.includes('--update')) {
  await writeFile(path.join(DIR, 'baseline.json'), JSON.stringify({ from: board.measuredAt, metrics: snapshot(board) }, null, 1) + '\n');
  console.log('baseline updated from scoreboard measured', board.measuredAt);
  process.exit(0);
}
if (!existsSync(path.join(DIR, 'baseline.json'))) {
  console.log('no baseline yet: run with --update');
  process.exit(0);
}

const base = JSON.parse(await readFile(path.join(DIR, 'baseline.json'), 'utf8')).metrics;
const now = snapshot(board);
let worse = 0;
for (const [label, , better, tol] of METRICS) {
  const b = base[label];
  const n = now[label];
  if (b === null || b === undefined || n === null || n === undefined) {
    console.log(`  skip  ${label}`);
    continue;
  }
  const delta = n - b;
  const regressed = better === 'lower' ? delta > tol : delta < -tol;
  const improved = better === 'lower' ? delta < 0 : delta > 0;
  if (regressed) worse++;
  const tag = regressed ? 'WORSE' : improved ? 'better' : '  same';
  console.log(`  ${tag}  ${label}: ${b} -> ${n}`);
}
if (worse) {
  console.log(`\n${worse} metric(s) got worse than research/accuracy/baseline.json.`);
  process.exit(1);
}
console.log('\nNo metric got worse than the baseline.');
