/**
 * Shared end-to-end harness: starts the built app (or uses --url), opens real
 * browser sessions with the `window.__berkeleySim` debug hook, and collects checks.
 * Used by multiplayer.e2e.mjs and places.e2e.mjs.
 */
import { spawn, spawnSync } from 'node:child_process';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { debugQuery, drawFrame, launchBrowser, manualFrames } from '../../../scripts/lib/browser.mjs';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
export const OUT = path.join(ROOT, 'tests/e2e/output');
export const argv = process.argv.slice(2);
export const option = (name) => {
  const i = argv.indexOf(`--${name}`);
  return i >= 0 ? argv[i + 1] : undefined;
};
export const HEADED = argv.includes('--headed');
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------------------------------------------------------------------------
// Tiny test harness
// ---------------------------------------------------------------------------
export const results = [];
export function check(name, ok, detail = '') {
  results.push({ name, ok: !!ok });
  console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
}
export const fmt = (n) => (typeof n === 'number' ? n.toFixed(2) : String(n));

// ---------------------------------------------------------------------------
// Servers
// ---------------------------------------------------------------------------
const children = [];
function run(command, args, env) {
  const child = spawn(command, args, { cwd: ROOT, env: { ...process.env, ...env }, stdio: ['ignore', 'pipe', 'pipe'] });
  child.stderr.on('data', (d) => {
    const text = String(d);
    if (/error/i.test(text)) process.stderr.write(`[${path.basename(args[0] ?? command)}] ${text}`);
  });
  children.push(child);
  return child;
}
async function waitFor(url, timeoutMs = 40000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      /* not up yet */
    }
    await sleep(250);
  }
  throw new Error(`Timed out waiting for ${url}`);
}
export async function startServers() {
  // Build and serve the production bundle: it is what ships, and it does not
  // clash with a dev server that may already be running.
  console.log('Building the production bundle...');
  const build = spawnSync('npm', ['run', 'build'], { cwd: ROOT, encoding: 'utf8' });
  if (build.status !== 0) throw new Error(`Build failed:\n${build.stdout}\n${build.stderr}`);
  const port = 3900 + Math.floor(Math.random() * 90);
  run(process.execPath, ['dist/server/index.js'], { PORT: String(port) });
  await waitFor(`http://localhost:${port}/api/health`);
  return `http://localhost:${port}`;
}
export function stopServers() {
  for (const child of children) child.kill('SIGTERM');
}

// ---------------------------------------------------------------------------
// Browser helpers
// ---------------------------------------------------------------------------
export const launch = () => launchBrowser(HEADED);

export { debugQuery, drawFrame };

export async function screenshot(page, name) {
  await drawFrame(page);
  await page.screenshot({ path: path.join(OUT, `${name}.png`) });
}

export async function openSession(baseUrl, label) {
  const browser = await launch();
  const viewport = process.env.SIM_MESA ? { width: 960, height: 540 } : { width: 1280, height: 720 };
  const page = await browser.newPage({ viewport });
  if (manualFrames || process.env.SIM_MESA) {
    await page.addInitScript(() => localStorage.setItem('berkeley-sim:settings', JSON.stringify({ state: { quality: 'low' }, version: 1 })));
  }
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => {
    // Chromium reports failed GPU uploads as warnings, not page errors.
    if (/GL_INVALID_|WebGL: INVALID_|CONTEXT_LOST_WEBGL/.test(m.text()) || (m.type() === 'error' && !/WebSocket|favicon/i.test(m.text()))) {
      errors.push(m.text());
    }
  });
  await page.goto(`${baseUrl}/${debugQuery}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__berkeleySim?.state().worldReady, null, { timeout: 60000 });
  const sim = (fn, arg) => page.evaluate(fn, arg);
  return {
    label,
    browser,
    page,
    errors,
    state: () => sim(() => window.__berkeleySim.state()),
    remotes: () => sim(() => window.__berkeleySim.remotes()),
    roster: () => sim(() => window.__berkeleySim.roster()),
    chat: () => sim(() => window.__berkeleySim.chat()),
    teleport: async (x, z, yaw) => {
      await sim(([x, z, yaw]) => window.__berkeleySim.teleport(x, z, yaw), [x, z, yaw]);
      await sleep(350);
    },
    setCamera: (yaw, pitch, distance) => sim(([yaw, pitch, distance]) => window.__berkeleySim.setCamera(yaw, pitch, distance), [yaw, pitch, distance]),
    hold: async (keys, ms) => {
      for (const k of keys) await page.keyboard.down(k);
      await sleep(ms);
      for (const k of keys.slice().reverse()) await page.keyboard.up(k);
    },
    /** Highest drawn surface under each [x, z] in the named scene groups (see debugApi.raycastDown). */
    raycast: (points, groups) => sim(([p, g]) => window.__berkeleySim.raycastDown(p, g), [points, groups]),
    /** Terrain height at (x, z). */
    ground: (x, z) => sim(([x, z]) => window.__berkeleySim.heightAt(x, z), [x, z]),
    /** Teleports facing `yaw` with the camera behind, waits, then holds keys for `ms` and returns the player state. */
    walk: async (x, z, yaw, keys, ms) => {
      await sim(([x, z, yaw]) => { window.__berkeleySim.teleport(x, z, yaw); window.__berkeleySim.setCamera(yaw, 0.2, 6.5); }, [x, z, yaw]);
      await sleep(450);
      const start = (await sim(() => window.__berkeleySim.state())).player;
      for (const k of keys) await page.keyboard.down(k);
      await sleep(ms);
      for (const k of keys.slice().reverse()) await page.keyboard.up(k);
      await sleep(250);
      const end = (await sim(() => window.__berkeleySim.state())).player;
      return { start, end, moved: Math.hypot(end.x - start.x, end.z - start.z), rose: end.y - start.y };
    },
    setBike: (on) => sim((on) => window.__berkeleySim.setBike(on), on),
    shot: (name) => screenshot(page, name),
  };
}

export async function enter(session, name) {
  await session.page.fill('#username', name);
  await session.page.click('.entry-button');
  await session.page.waitForFunction(() => {
    const s = window.__berkeleySim.state();
    return s.phase === 'playing' && s.player.active;
  }, null, { timeout: 20000 });
  await sleep(1800); // let the camera finish blending in
}

export const until = async (predicate, timeoutMs = 5000, step = 100) => {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const value = await predicate();
    if (value) return value;
    await sleep(step);
  }
  return null;
};

