#!/usr/bin/env node
/**
 * Accuracy ratchet: compares research/accuracy/scoreboard.json with the committed
 * research/accuracy/baseline.json and fails if any metric got worse beyond its tolerance.
 *
 *   npm run accuracy:compare            check (exit 1 on a regression)
 *   npm run accuracy:compare -- --update  make the current scoreboard the new baseline
 *
 * CI measures a production build and compares with the base revision. Saving a
 * new baseline is a separate, explicit operation.
 */
import { readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { checkEvidence } from './evidence.mjs';
import { fileURLToPath } from 'node:url';

const DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../research/accuracy');
const baselinePath = process.env.SIM_BASELINE || path.join(DIR, 'baseline.json');
const board = JSON.parse(await readFile(path.join(process.env.SIM_REPORT_DIR || DIR, 'scoreboard.json'), 'utf8'));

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
if (!existsSync(baselinePath)) {
  if (process.env.SIM_REPORT_DIR) throw Error('Missing baseline');
  console.log('no baseline yet: run with --update');
  process.exit(0);
}

const base = JSON.parse(await readFile(baselinePath, 'utf8')).metrics;
const now = snapshot(board);
let worse = 0;
if (process.env.SIM_REPORT_DIR) {
  await checkEvidence(board);
  const s = board.surfaces;
  if (
    !s ||
    board.roofs.points !== 24876 ||
    board.roofs.buildings < 558 ||
    s.inside !== 8207 ||
    s.outside !== 4672 ||
    s.raw !== 12879 ||
    s.unique !== 12458 ||
    s.diagnostics?.length !== 4 ||
    s.diagnostics.some(
      (d) =>
        !Number.isFinite(d.near.named) ||
        !Number.isFinite(d.near.drawn) ||
        !Number.isFinite(d.near.terrain) ||
        !Number.isFinite(d.fixed) ||
        Math.abs(d.fixed - d.near.terrain) > 0.02 ||
        Math.abs(d.fixed - d.near.drawn) > 0.02,
    ) ||
    !Number.isFinite(s.terrainP95) ||
    !Number.isFinite(s.footpathP95) ||
    s.support?.length !== 6 ||
    s.terrainP95 > 0.16 ||
    s.footpathP95 > 0.15 ||
    s.support.some((p) => !Number.isFinite(p.contact) || !Number.isFinite(p.expected) || Math.abs(p.expected - p.contact) > 0.2) ||
    !Number.isFinite(board.photo?.meanScore)
  )
    throw Error('Surface checks or fresh photo scores failed: ' + JSON.stringify(s));
}
for (const [label, , better, tol] of METRICS) {
  const b = base[label];
  const n = now[label];
  if (!Number.isFinite(b) || !Number.isFinite(n)) {
    if (process.env.SIM_REPORT_DIR) throw Error('Incomplete baseline or current metric ' + label);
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
console.log('\nAll measured metrics are within baseline tolerances.');
