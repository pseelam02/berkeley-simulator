import assert from 'node:assert/strict';
import { readFile, writeFile, mkdtemp, rm } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
// Run after the production measurements. Only mutate copies in a temporary directory.
if (!process.env.SIM_REPORT_DIR) throw Error('Set SIM_REPORT_DIR to the measured production report folder.');
const board = JSON.parse(await readFile(process.env.SIM_REPORT_DIR + '/scoreboard.json', 'utf8'));
function compare(dir) {
  return spawnSync(process.execPath, ['scripts/accuracy/compare.mjs'], { encoding: 'utf8', env: { ...process.env, SIM_REPORT_DIR: dir } });
}
const valid = compare(process.env.SIM_REPORT_DIR);
assert.equal(valid.status, 0, valid.stdout + valid.stderr);
const dir = await mkdtemp(join(process.env.SIM_REPORT_DIR, 'negative-'));
try {
  for (const [name, change, pattern] of [
    ['stale build', (b) => (b.evidence.build = 'wrong'), /Stale or incomplete/],
    ['missing reference', (b) => delete b.photo.presets[0].referenceHash, /Missing or stale pair/],
    ['old photo capture', (b) => (b.photo.capture = '2020'), /Stale or incomplete/],
    ['missing pair', (b) => b.photo.presets.pop(), /Stale or incomplete/],
    ['missing photo score', (b) => delete b.photo.meanScore, /Inconsistent photo/],
    ['misplaced landing', (b) => (b.surfaces.support[5].contact += 0.6), /Surface checks/],
    ['survey omission', (b) => b.surfaces.raw--, /Surface checks/],
    ['stale camera', (b) => (b.surfaces.diagnostics[0].near.drawn += 4), /Surface checks/],
    ['roof shift', (b) => (b.roofs.medianAbsErrorM += 0.05), /WORSE/],
  ]) {
    const fixture = structuredClone(board);
    change(fixture);
    await writeFile(join(dir, 'scoreboard.json'), JSON.stringify(fixture));
    const run = compare(dir);
    assert.equal(run.status, 1);
    assert.match(run.stdout + run.stderr, pattern);
    console.log('PASS rejected', name);
  }
} finally {
  await rm(dir, { recursive: true, force: true });
}
