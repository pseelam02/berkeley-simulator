#!/usr/bin/env node
/**
 * Captures the game from fixed camera presets so it can be compared with
 * reference photographs (and with earlier captures).
 *
 *   node scripts/capture-screenshots/capture.mjs --set after            every preset -> research/comparisons/after/
 *   node scripts/capture-screenshots/capture.mjs --set work --only doe-from-memorial-glade,wheeler-hall
 *   node scripts/capture-screenshots/capture.mjs --view "x,z,eye,lookX,lookZ,lookH[,fov]" --out some.png
 *
 * Options: --url (default http://localhost:5173/?debug=1), --quality low|medium|high (default high),
 *          --size WxH (default 1280x720), --settle ms (default 1800), --out-dir DIR.
 *
 * Needs a running game (npm run dev) and Google Chrome. Uses a real GPU via ANGLE/Metal on macOS.
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { evidence, fileHash } from '../accuracy/evidence.mjs';
import { setView } from './camera.mjs';
import { drawFrame, launchBrowser, manualFrames } from '../lib/browser.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../..');
const argv = process.argv.slice(2);
const opt = (name, def) => {
  const i = argv.indexOf('--' + name);
  return i >= 0 ? argv[i + 1] : def;
};
const set = opt('set', 'work');
const outDir = opt('out-dir', path.join(ROOT, 'research/comparisons', set));
const target = new URL(opt('url', 'http://localhost:5173/?debug=1'));
if (manualFrames) target.searchParams.set('frames', 'manual');
const url = target.href;
const quality = opt('quality', 'high');
const [W, H] = opt('size', '1280x720').split('x').map(Number);
const settle = Number(opt('settle', '1800'));
const only = opt('only');

let presets = JSON.parse(await readFile(path.join(HERE, 'presets.json'), 'utf8')).presets;
if (only) presets = presets.filter((p) => only.split(',').includes(p.id));
const view = opt('view');
if (view) {
  const [x, z, eye, lx, lz, lh, fov] = view.split(',').map(Number);
  presets = [{ id: 'view', title: 'ad hoc view', camera: { x, z, eye }, lookAt: { x: lx, z: lz, h: lh }, fov: fov || 50, out: opt('out') }];
}

const browser = await launchBrowser();
const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
const problems = [];
page.on('pageerror', (e) => problems.push(String(e).slice(0, 300)));
const proof = await evidence(await page.goto(url, { waitUntil: 'domcontentloaded' }));
await page.waitForFunction(() => window.__berkeleySim?.state().worldReady, null, { timeout: 120_000 });
await page.evaluate((q) => window.__berkeleySim.setQuality(q), quality);
await page.fill('#username', 'Camera');
await page.click('.entry-button');
await page.waitForFunction(() => window.__berkeleySim.state().player.active, null, { timeout: 30_000 });
await page.waitForTimeout(1200);
if (manualFrames) {
  // Ensure both immediate and deferred image loads have settled. The
  // socket connection stays open, so networkidle would be unreliable.
  await page.waitForFunction(() =>
    ['lawn_color', 'brick_color', 'darkpavers_color', 'earth_color', 'concrete_color', 'asphalt_color', 'rooftile_color', 'rooftile_normal'].every(
      (key) => performance.getEntriesByType('resource').some((r) => r.name.includes(key) && r.responseEnd > 0),
    ),
  );
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
}

await mkdir(outDir, { recursive: true });
const index = [];
for (const p of presets) {
  const bounds = await page.evaluate(() => window.__berkeleySim.bounds?.() ?? null);
  const inside = (pt) => !bounds || (pt.x >= bounds.minX && pt.x <= bounds.maxX && pt.z >= bounds.minZ && pt.z <= bounds.maxZ);
  const file = p.out ?? path.join(outDir, `${p.id}.jpg`);
  if (!inside(p.standAt ?? p.camera)) {
    console.log(`  skip  ${p.id}: outside the world of this build`);
    index.push({ id: p.id, title: p.title, skipped: 'camera position is outside the world of this build' });
    continue;
  }
  const viewport = await setView(page, p, W, H);
  await page.waitForTimeout(settle);
  await drawFrame(page);
  await page.screenshot(file.endsWith('.png') ? { path: file } : { path: file, type: 'jpeg', quality: 90 });
  const perf = await page.evaluate(() => window.__berkeleySim.state().perf);
  index.push({
    id: p.id,
    title: p.title,
    viewport,
    hash: await fileHash(file),
    unpaired: p.reference ? undefined : 'Visual review only · no aligned reference in presets.json',
    file: path.relative(ROOT, file),
    fps: manualFrames ? null : Math.round(perf.fps),
    drawCalls: perf.drawCalls,
    triangles: perf.triangles,
  });
  console.log(`  shot  ${p.id.padEnd(32)} ${manualFrames ? 'single frame' : Math.round(perf.fps) + ' fps'}  ${perf.drawCalls} draws  ${Math.round(perf.triangles / 1000)}k tris`);
}
if (!view)
  await writeFile(
    path.join(outDir, 'index.json'),
    JSON.stringify(
      { evidence: proof, browser: browser.version(), capturedAt: new Date().toISOString(), quality, size: `${W}x${H}`, url, shots: index },
      null,
      1,
    ),
  );
if (problems.length) {
  console.error('page errors:\n' + problems.join('\n'));
  process.exitCode = 1;
}
await browser.close();
if (problems.length) process.exitCode = 1;
