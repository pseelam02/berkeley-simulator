/**
 * Measures what the game costs to load and draw, and writes research/performance/latest.json.
 *
 *   node scripts/capture-screenshots/measure-performance.mjs [--url http://localhost:4173]
 *
 * Run it against a production build (npm run build && npm start) for load figures that mean
 * something; against the dev server the download sizes are those of unbundled modules.
 * Frame rates are whatever this machine and browser give (headless Chrome is capped at 60).
 */
import { execSync } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : fallback;
};
const url = arg('url', 'http://localhost:5173');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const presets = JSON.parse(await readFile(path.join(ROOT, 'scripts/capture-screenshots/presets.json'), 'utf8')).presets;
const views = ['sather-gate-from-sproul', 'upper-sproul', 'campanile-from-campanile-way', 'doe-from-memorial-glade', 'campus-aerial'];

const args = ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-webgl'];
const browser = await chromium.launch({ channel: 'chrome', headless: true, args }).catch(() => chromium.launch({ headless: true, args }));
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });

// ---- load: bytes over the wire and time until the world can be walked ----------------
let bytes = 0;
let requests = 0;
const byType = {};
page.on('response', async (res) => {
  try {
    const length = Number(res.headers()['content-length'] ?? 0) || (await res.body()).length;
    bytes += length;
    requests++;
    const type = (res.url().split('?')[0].split('.').pop() ?? 'other').slice(0, 5);
    byType[type] = (byType[type] ?? 0) + length;
  } catch {
    /* a response without a body */
  }
});
const t0 = Date.now();
await page.goto(`${url}/?debug=1`, { waitUntil: 'domcontentloaded' });
const entryMs = Date.now() - t0;
await page.waitForFunction(() => window.__berkeleySim?.state().worldReady, null, { timeout: 120000 });
const worldMs = Date.now() - t0;
await sleep(1500);
const load = { entryScreenMs: entryMs, worldReadyMs: worldMs, requests, transferredKB: Math.round(bytes / 1024), byExtensionKB: Object.fromEntries(Object.entries(byType).map(([k, v]) => [k, Math.round(v / 1024)])) };

// ---- drawing: every quality preset at five viewpoints ------------------------------------
const drawing = [];
for (const quality of ['high', 'medium', 'low']) {
  await page.evaluate((q) => window.__berkeleySim.setQuality(q), quality);
  await sleep(1200);
  for (const id of views) {
    const p = presets.find((v) => v.id === id);
    await page.evaluate((v) => window.__berkeleySim.photo({ x: v.camera.x, z: v.camera.z, eye: v.camera.eye, lookAt: v.lookAt, fov: v.fov }), p);
    await sleep(2600);
    const perf = await page.evaluate(() => window.__berkeleySim.state().perf);
    drawing.push({ quality, view: id, fps: Math.round(perf.fps), drawCalls: perf.drawCalls, triangles: perf.triangles, geometries: perf.geometries, textures: perf.textures });
    console.log(`  ${quality.padEnd(6)} ${id.padEnd(30)} ${Math.round(perf.fps)} fps  ${perf.drawCalls} draws  ${Math.round(perf.triangles / 1000)}k tris  ${perf.geometries} geometries  ${perf.textures} textures`);
  }
}
const heap = await page.evaluate(() => (performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null));
const gpu = await page.evaluate(() => {
  const c = document.createElement('canvas').getContext('webgl2');
  const ext = c?.getExtension('WEBGL_debug_renderer_info');
  return ext ? c.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'unknown';
});
await browser.close();

const dist = (() => {
  try {
    return execSync('du -sk dist/client', { cwd: ROOT, encoding: 'utf8' }).split('\t')[0] + ' KB';
  } catch {
    return 'not built';
  }
})();
const report = {
  measuredAt: new Date().toISOString(),
  url,
  machine: { cpu: os.cpus()[0]?.model, cores: os.cpus().length, memoryGB: Math.round(os.totalmem() / 2 ** 30), platform: `${os.platform()} ${os.release()}`, gpu, browser: 'Google Chrome (headless, Playwright), 1280x720, device pixel ratio 1' },
  load,
  jsHeapMB: heap,
  distClient: dist,
  drawing,
};
await mkdir(path.join(ROOT, 'research/performance'), { recursive: true });
await writeFile(path.join(ROOT, 'research/performance/latest.json'), JSON.stringify(report, null, 1));
console.log(`load: entry screen ${entryMs} ms, world ready ${worldMs} ms, ${requests} requests, ${load.transferredKB} KB; JS heap ${heap} MB; dist/client ${dist}`);
console.log('wrote research/performance/latest.json');
