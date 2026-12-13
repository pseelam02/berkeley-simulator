#!/usr/bin/env node
/**
 * Puts a capture preset's camera where its reference photograph was taken, from matched points.
 *
 * Each preset with a `fit` block lists points seen in the photograph: [u, v, x, y, z, label], with
 * u, v in pixels of the photograph's centre crop (16:9, or the preset's `aspect`) scaled to 720 px
 * high (1280 x 720 for 16:9: the photo-match framing) and x, y, z the same feature in the campus frame (from site constants, the LiDAR, or
 * `__berkeleySim.pick` on a render). scripts/accuracy/solve_camera.py solves position, heading,
 * pitch, field of view and roll by least squares; the eye height is held at `fit.eye` (default
 * 1.7 m) above the ground under the solved position, since a few points barely constrain it.
 * A point may carry a seventh element [wu, wv] (0 drops an axis: a road edge only fixes a height).
 * Optional: `fit.start` (a rough camera, as in a preset) when the preset is far from the photograph, `fit.level` to hold the camera level (verticals parallel in the photograph), `fit.freeEye` to solve the height too (when the points fix it well), `fit.weights` [wu, wv] to trust horizontal over vertical positions, `fit.fov` to hold the lens.
 *
 *   node scripts/accuracy/fit_camera.mjs [--only id,id] [--write]   (needs `npm run dev`, or SIM_URL)
 *
 * Prints each solve with its residuals; --write updates presets.json and research/accuracy/camera-fits.json.
 */
import { spawnSync } from 'node:child_process';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const args = process.argv.slice(2);
const i = args.indexOf('--only');
const only = i >= 0 ? args[i + 1].split(',') : null;
const write = args.includes('--write');
const url = process.env.SIM_URL ?? 'http://localhost:5173';
const PRESETS = path.join(ROOT, 'scripts/capture-screenshots/presets.json');
const FITS = path.join(ROOT, 'research/accuracy/camera-fits.json');
const PY = path.join(ROOT, 'scripts/.cache/venv/bin/python');
const D = Math.PI / 180;

const doc = JSON.parse(await readFile(PRESETS, 'utf8'));
const todo = doc.presets.filter((p) => p.fit && (!only || only.includes(p.id)));
if (!todo.length) throw new Error('no preset with a fit block matches');

const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage();
await page.goto(`${url}/?debug=1`);
await page.waitForFunction(() => window.__berkeleySim?.state().worldReady, null, { timeout: 120000 });
const ground = (x, z) => page.evaluate(([x, z]) => window.__berkeleySim.standingHeight(x, z), [x, z]);

const solve = (q) => {
  const r = spawnSync(PY, [path.join(ROOT, 'scripts/accuracy/solve_camera.py')], { input: JSON.stringify(q), encoding: 'utf8' });
  if (r.status !== 0) throw new Error(r.stderr);
  return JSON.parse(r.stdout);
};

const fits = JSON.parse(await readFile(FITS, 'utf8').catch(() => '{}'));
for (const p of todo) {
  const eye = p.fit.eye ?? 1.7;
  // [u, v, x, y, z, label, weights?]: pass the optional [wu, wv] on to the solver.
  const points = p.fit.points.map((q) => (Array.isArray(q[6]) ? [...q.slice(0, 5), q[6]] : q.slice(0, 5)));
  // Start from the preset, or from `fit.start` (a rough camera in the preset's form) when the preset is far off.
  const s0 = p.fit.start ?? p;
  const lookY = s0.lookAt.y ?? (await ground(s0.lookAt.x, s0.lookAt.z)) + (s0.lookAt.h ?? 1.65);
  let x = s0.camera.x;
  let z = s0.camera.z;
  let y = (await ground(x, z)) + (s0.camera.eye ?? 1.65);
  const dx = s0.lookAt.x - x;
  const dz = s0.lookAt.z - z;
  let cam = { x, y, z, heading: Math.atan2(dx, -dz) / D, pitch: Math.atan2(lookY - y, Math.hypot(dx, dz)) / D, fov: s0.fov ?? 50, roll: s0.roll ?? 0 };
  let res;
  // The eye height depends on the ground under the answer: solve, re-read the ground, solve again.
  for (let k = 0; k < 3; k++) {
    const fix = p.fit.freeEye ? {} : { y: (await ground(cam.x, cam.z)) + eye };
    if (p.fit.fixRoll !== false) fix.roll = 0;
    if (p.fit.fov) fix.fov = p.fit.fov;
    if (p.fit.level) fix.pitch = 0;
    res = solve({ width: p.aspect ? Math.round((720 * p.aspect[0]) / p.aspect[1]) : 1280, height: 720, points, start: [cam.x, fix.y ?? cam.y, cam.z, cam.heading, cam.pitch, cam.fov, cam.roll], fix, weights: p.fit.weights });
    cam = res.camera;
  }
  const g = await ground(cam.x, cam.z);
  const d = 200;
  const r = (v, n = 2) => Number(v.toFixed(n));
  const fitted = {
    camera: { x: r(cam.x), z: r(cam.z), eye: r(cam.y - g) },
    lookAt: { x: r(cam.x + Math.sin(cam.heading * D) * Math.cos(cam.pitch * D) * d), z: r(cam.z - Math.cos(cam.heading * D) * Math.cos(cam.pitch * D) * d), y: r(cam.y + Math.sin(cam.pitch * D) * d) },
    fov: r(cam.fov, 1),
    roll: r(cam.roll, 2),
  };
  const moved = Math.hypot(cam.x - p.camera.x, cam.z - p.camera.z);
  console.log(`${p.id}: ${points.length} points, rms ${res.rmsPx} px (${res.residualsPx.join(', ')}); moved ${moved.toFixed(1)} m, fov ${p.fov} -> ${fitted.fov}`);
  console.log('  ' + JSON.stringify(fitted));
  if (write) {
    p.camera = { ...p.camera, ...fitted.camera };
    p.lookAt = fitted.lookAt;
    p.fov = fitted.fov;
    if (fitted.roll) p.roll = fitted.roll;
    else delete p.roll;
    fits[p.id] = { points: points.length, rmsPx: res.rmsPx, residualsPx: res.residualsPx, labels: p.fit.points.map((q) => q[5] ?? '') };
  }
}
if (write) {
  await writeFile(PRESETS, JSON.stringify(doc, null, 1) + '\n');
  await writeFile(FITS, JSON.stringify(fits, null, 1) + '\n');
}
await browser.close();
