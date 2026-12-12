#!/usr/bin/env node
/**
 * Records the short gameplay clips shown in the README.
 *
 *   npm run videos                       builds nothing; needs a running server
 *   SIM_URL=http://localhost:3001 npm run videos
 *
 * Each clip is recorded with Playwright's video recorder, trimmed to the
 * scripted action, and converted with ffmpeg into docs/media/<name>.mp4 and
 * docs/media/<name>.gif (the GIF plays inline on GitHub). Requires ffmpeg; gifsicle is used when installed.
 */
import { spawnSync } from 'node:child_process';
import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const OUT = path.join(ROOT, 'docs/media');
const url = process.env.SIM_URL ?? 'http://localhost:5173';
const SIZE = { width: 960, height: 540 };
const ARGS = ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-webgl'];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
/** Compass degrees (0 south, 90 east, 180 north) to the game's yaw. */
const yawOf = (deg) => ((deg - 180) * Math.PI) / 180;

const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ARGS }).catch(() => chromium.launch({ headless: true, args: ARGS }));
const work = await mkdtemp(path.join(os.tmpdir(), 'bsim-video-'));
await mkdir(OUT, { recursive: true });

/** Opens a recorded session and joins. Returns helpers plus the recording's start time. */
async function session(name, record) {
  const context = await browser.newContext({ viewport: SIZE, ...(record ? { recordVideo: { dir: work, size: SIZE } } : {}) });
  const startedAt = Date.now();
  const page = await context.newPage();
  await page.goto(`${url}/?debug=1`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__berkeleySim?.state().worldReady, null, { timeout: 90000 });
  await page.fill('#username', name);
  await page.click('.entry-button');
  await page.waitForFunction(() => window.__berkeleySim.state().player.active, null, { timeout: 20000 });
  await sleep(1200);
  await page.keyboard.press('Escape'); // release the mouse
  await page.keyboard.press('KeyH'); // hide the controls card for a clean frame
  const sim = (fn, arg) => page.evaluate(fn, arg);
  return {
    context,
    page,
    elapsed: () => (Date.now() - startedAt) / 1000,
    place: (x, z, deg, pitch = 0.18, distance = 6) =>
      sim(([x, z, yaw, pitch, distance]) => {
        window.__berkeleySim.teleport(x, z, yaw);
        window.__berkeleySim.setCamera(yaw, pitch, distance);
      }, [x, z, yawOf(deg), pitch, distance]),
    camera: (deg, pitch, distance) => sim(([y, p, d]) => window.__berkeleySim.setCamera(y, p, d), [yawOf(deg), pitch, distance]),
    bike: (on) => sim((on) => window.__berkeleySim.setBike(on), on),
  };
}

/** Moves the camera smoothly from one heading to another while `ms` passes. */
async function sweep(s, fromDeg, toDeg, pitch, distance, ms) {
  const steps = Math.round(ms / 50);
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const e = t * t * (3 - 2 * t);
    await s.camera(fromDeg + (toDeg - fromDeg) * e, pitch, distance);
    await sleep(50);
  }
}

/** Trims the recording and writes an MP4 and a GIF. */
async function finish(name, s, from, to) {
  const video = s.page.video();
  await s.context.close();
  const raw = await video.path();
  const mp4 = path.join(OUT, `${name}.mp4`);
  const gif = path.join(OUT, `${name}.gif`);
  const span = ['-ss', from.toFixed(2), '-to', to.toFixed(2), '-i', raw];
  const run = (args) => {
    const r = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', ...args], { stdio: 'inherit' });
    if (r.status !== 0) throw new Error(`ffmpeg failed for ${name}`);
  };
  run([...span, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '24', '-movflags', '+faststart', '-an', mp4]);
  const palette = `${gif}.tmp.gif`;
  run([...span, '-vf', 'fps=8,scale=640:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=128:stats_mode=diff[p];[b][p]paletteuse=dither=none:diff_mode=rectangle', palette]);
  // gifsicle's lossy compression roughly halves the size; fall back to the plain GIF without it.
  const g = spawnSync('gifsicle', ['-O3', '--lossy=120', palette, '-o', gif], { stdio: 'inherit' });
  if (g.status !== 0) spawnSync('mv', [palette, gif]);
  else spawnSync('rm', [palette]);
  console.log(`  ${name}: ${(to - from).toFixed(1)} s -> ${path.relative(ROOT, mp4)}, ${path.relative(ROOT, gif)}`);
}

// 1. Walk north up Sproul Plaza and through Sather Gate.
{
  console.log('Recording: walk through Sather Gate');
  const s = await session('Oski', true);
  await s.place(0, 34, 180, 0.16, 6);
  await sleep(1500);
  const from = s.elapsed();
  await s.page.keyboard.down('KeyW');
  await sweep(s, 155, 180, 0.16, 6, 3000);
  await s.page.keyboard.down('ShiftLeft');
  await sleep(3500);
  await s.page.keyboard.up('ShiftLeft');
  await s.page.keyboard.up('KeyW');
  await sleep(800);
  await finish('walk-sather-gate', s, from, s.elapsed());
}

// 2. Ride a bicycle along Campanile Way up to the Campanile.
{
  console.log('Recording: bike to the Campanile');
  const s = await session('Oski', true);
  await s.place(80, -174, 90, 0.2, 7);
  await s.bike(true);
  await sleep(1500);
  const from = s.elapsed();
  await s.page.keyboard.down('KeyW');
  await sweep(s, 40, 90, 0.2, 7, 2500);
  await s.page.keyboard.down('ShiftLeft');
  await sweep(s, 90, 110, 0.24, 8, 3500);
  await s.page.keyboard.up('ShiftLeft');
  await sleep(1200);
  await s.page.keyboard.up('KeyW');
  await sweep(s, 110, 80, 0.32, 10, 1800);
  await finish('bike-campanile', s, from, s.elapsed());
}

// 3. Two players: one rides past the other, then they chat.
{
  console.log('Recording: two players and chat');
  const rider = await session('Oski', false);
  const watcher = await session('Bear Two', true);
  // The watcher faces south, towards the rider coming up the plaza.
  await watcher.place(4, 28, 0, 0.16, 6.5);
  await rider.place(-1.5, 72, 180, 0.2, 6);
  await rider.bike(true);
  await sleep(2000);
  const from = watcher.elapsed();
  await rider.page.keyboard.down('KeyW');
  await sleep(4000);
  await rider.page.keyboard.up('KeyW');
  await sleep(900);
  await rider.page.keyboard.press('Enter');
  await rider.page.keyboard.type('Race you to the Campanile!');
  await rider.page.keyboard.press('Enter');
  await sleep(1500);
  await watcher.page.keyboard.press('Enter');
  await watcher.page.keyboard.type('Go Bears!');
  await watcher.page.keyboard.press('Enter');
  await sleep(2200);
  await finish('two-players', watcher, from, watcher.elapsed());
  await rider.context.close();
}

await browser.close();
await rm(work, { recursive: true, force: true });
