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
import { setView } from './camera.mjs';
import { summarize } from './performance-summary.mjs';
import { chromium } from 'playwright';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : fallback;
};
const url = arg('url', 'http://localhost:5173');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const presets = JSON.parse(await readFile(path.join(ROOT, 'scripts/capture-screenshots/presets.json'), 'utf8')).presets;
const views = [
  'sather-gate-from-sproul',
  'upper-sproul',
  'campanile-from-campanile-way',
  'doe-from-memorial-glade',
  'campus-aerial',
  'lower-sproul',
  'strawberry-creek',
];

const args = [
  ...(process.platform === 'darwin' ? ['--use-angle=metal'] : ['--enable-unsafe-swiftshader']),
  '--enable-gpu',
  '--ignore-gpu-blocklist',
  '--enable-webgl',
];
const browser = await chromium.launch({ channel: 'chrome', headless: true, args }).catch(() => chromium.launch({ headless: true, args }));
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });

// ---- load: bytes over the wire and time until the world can be walked ----------------
const cdp = await page.context().newCDPSession(page);
await cdp.send('Network.enable');
if (process.argv.includes('--slow')) {
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 80, downloadThroughput: 1250000, uploadThroughput: 250000 });
  await page.addInitScript(() => localStorage.setItem('berkeley-sim:settings', JSON.stringify({ state: { quality: 'low' }, version: 1 })));
}
await page.addInitScript(() => {
  window.longFrames = [];
  new PerformanceObserver((list) => {
    for (const e of list.getEntries()) window.longFrames.push(e.duration);
  }).observe({ type: 'longtask', buffered: true });
});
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
async function visit() {
  bytes = requests = 0;
  for (const ext of Object.keys(byType)) delete byType[ext];
  const t0 = Date.now();
  await page.goto(`${url}/?debug=1`, { waitUntil: 'domcontentloaded' });
  const entryMs = Date.now() - t0;
  await page.waitForFunction(() => window.__berkeleySim?.state().worldReady, null, { timeout: 120000 });
  const worldMs = Date.now() - t0;
  const timing = await page.evaluate(() => {
    const resources = [...performance.getEntriesByType('navigation'), ...performance.getEntriesByType('resource')];
    const total = (key) => resources.reduce((sum, r) => sum + (r[key] || 0), 0);
    return {
      marks: Object.fromEntries(
        performance
          .getEntriesByType('mark')
          .filter((m) => m.name.startsWith('campus:'))
          .map((m) => [m.name, Math.round(m.startTime)]),
      ),
      longTasks: window.longFrames,
      firstPaintMs: performance.getEntriesByName('first-contentful-paint')[0]?.startTime,
      transferBytes: total('transferSize'),
      encodedBytes: total('encodedBodySize'),
      decodedBytes: total('decodedBodySize'),
    };
  });
  const trigger = Date.now();
  await page.locator('.entry-button').click();
  await page.waitForFunction(() => window.__berkeleySim?.state().player.active);
  const enterMs = Date.now() - trigger;
  await sleep(1500);
  const after = await page.evaluate(() => {
    const marks = Object.fromEntries(
      performance
        .getEntriesByType('mark')
        .filter((m) => m.name.startsWith('campus:'))
        .map((m) => [m.name, Math.round(m.startTime)]),
    );
    const transferBytes = [...performance.getEntriesByType('navigation'), ...performance.getEntriesByType('resource')].reduce(
      (n, r) => n + (r.transferSize || 0),
      0,
    );
    return { marks, transferBytes };
  });
  return {
    ...timing,
    enterMs,
    after,
    throttled: process.argv.includes('--slow'),
    domContentLoadedMs: entryMs,
    worldReadyMs: worldMs,
    requests,
    responseBodyKB: Math.round(bytes / 1024),
    byExtensionKB: Object.fromEntries(Object.entries(byType).map(([k, v]) => [k, Math.round(v / 1024)])),
  };
}

const repeat = Math.max(1, Math.min(10, parseInt(arg('repeat', '1'), 10) || 1));
const visits = [];
for (let i = 0; i < repeat; i++) {
  await cdp.send('Network.clearBrowserCache');
  const cold = await visit();
  console.log('cold', i + 1, cold.worldReadyMs, 'ms', cold.transferBytes, 'B', cold.enterMs, 'ms from click to control');
  const warm = repeat > 1 ? await visit() : undefined;
  if (warm) console.log('warm', i + 1, warm.worldReadyMs, 'ms');
  visits.push({ cold, warm });
}
const load = visits[0].cold;
const { domContentLoadedMs: entryMs, worldReadyMs: worldMs } = load;
// ---- drawing: every quality preset at seven viewpoints ------------------------------------
const drawing = [];
for (const quality of ['high', 'medium', 'low']) {
  await page.evaluate((q) => window.__berkeleySim.setQuality(q), quality);
  await sleep(1200);
  for (const id of views) {
    const p = presets.find((v) => v.id === id);
    await setView(page, p);
    await sleep(900);
    const intervals = await page.evaluate(async () => {
      const times = [];
      for (let i = 0; i < 91; i++) times.push(await new Promise(requestAnimationFrame));
      const delta = times
        .slice(1)
        .map((t, i) => t - times[i])
        .sort((a, b) => a - b);
      return { p50: delta[45], p95: delta[85], p99: delta[89] };
    });
    const { perf, peers } = await page.evaluate(() => ({
      perf: window.__berkeleySim.state().perf,
      peers: window.__berkeleySim.remotes().length,
    }));
    if (peers) console.warn(`  ${peers} other player(s) in room at ${id}. Use a dedicated server for solo budgets.`);
    drawing.push({
      sceneCosts: await page.evaluate(() => window.__berkeleySim.sceneCosts()),
      intervals,
      peers,
      quality,
      view: id,
      fps: Math.round(perf.fps),
      drawCalls: perf.drawCalls,
      triangles: perf.triangles,
      geometries: perf.geometries,
      textures: perf.textures,
    });
    console.log(
      `  ${quality.padEnd(6)} ${id.padEnd(30)} ${Math.round(perf.fps)} fps  ${perf.drawCalls} draws  ${Math.round(perf.triangles / 1000)}k tris  ${perf.geometries} geometries  ${perf.textures} textures`,
    );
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
  machine: {
    cpu: os.cpus()[0]?.model,
    cores: os.cpus().length,
    memoryGB: Math.round(os.totalmem() / 2 ** 30),
    platform: `${os.platform()} ${os.release()}`,
    gpu,
    browser: 'Chromium ' + browser.version() + ' (headless, Playwright), 1280x720, device pixel ratio 1',
  },
  load,
  visits,
  summary: summarize({ visits, drawing }),
  jsHeapMB: heap,
  distClient: dist,
  drawing,
};
await mkdir(process.env.SIM_REPORT_DIR || path.join(ROOT, 'research/performance'), { recursive: true });
await writeFile(path.join(process.env.SIM_REPORT_DIR || path.join(ROOT, 'research/performance'), 'latest.json'), JSON.stringify(report, null, 1));
console.log(
  `load: DOMContentLoaded ${entryMs} ms, first paint ${load.firstPaintMs ?? 'unknown'} ms, world ready ${worldMs} ms, ${requests} requests, ${Math.round(load.transferBytes / 1024)} KiB transferred by ready; JS heap ${heap} MB; dist/client ${dist}`,
);
console.log('load and ground view budgets', report.summary);
console.log('wrote performance results');
