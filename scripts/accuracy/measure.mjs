#!/usr/bin/env node
/**
 * Accuracy scoreboard: measures the running game against LiDAR ground truth.
 *
 *   npm run accuracy                    (needs `npm run dev`, or SIM_URL=<url>)
 *
 * Reads research/accuracy/truth.json (scripts/accuracy/truth.py), casts every
 * sample point straight down through what the game actually draws, and writes
 * research/accuracy/scoreboard.json and research/accuracy/SCOREBOARD.md.
 * Photo-match scores from scripts/accuracy/photo_match.py are merged in when present.
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { evidence } from './evidence.mjs';
import { chromium } from 'playwright';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const DIR = path.join(ROOT, 'research/accuracy');
const out = process.env.SIM_REPORT_DIR || DIR;
await mkdir(out, { recursive: true });
const url = process.env.SIM_URL ?? 'http://localhost:5173';
const truth = JSON.parse(await readFile(path.join(DIR, 'truth.json'), 'utf8'));

const ARGS = [
  ...(process.platform === 'darwin' ? ['--use-angle=metal'] : ['--enable-unsafe-swiftshader']),
  '--enable-gpu',
  '--ignore-gpu-blocklist',
  '--enable-webgl',
];
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ARGS }).catch(() => chromium.launch({ headless: true, args: ARGS }));
const page = await browser.newPage({ viewport: { width: 800, height: 450 } });
const proof = await evidence(await page.goto(`${url}/?debug=1`, { waitUntil: 'domcontentloaded' }));
await page.waitForFunction(() => window.__berkeleySim?.state().worldReady, null, { timeout: 120000 });

// Measure the full campus even if this browser defaults to short-range Low.
await page.evaluate(() => window.__berkeleySim.setQuality('medium'));
await page.waitForTimeout(600);
const groups = await page.evaluate(() => window.__berkeleySim.worldGroups());
const NOT_BUILT = new Set(['terrain', 'paths', 'plazas', 'vegetation', 'street-furniture', 'greek-theatre-chairs', '']);
const builtGroups = groups.filter((g) => !NOT_BUILT.has(g));
const groundGroups = groups.filter((g) => g !== 'vegetation' && g !== 'street-furniture' && g !== 'greek-theatre-chairs');

async function cast(points, groupNames) {
  const out = [];
  for (let i = 0; i < points.length; i += 400) {
    const chunk = points.slice(i, i + 400).map(([x, z]) => [x, z]);
    out.push(...(await page.evaluate(([pts, g]) => window.__berkeleySim.raycastDown(pts, g), [chunk, groupNames])));
  }
  return out;
}

const t0 = Date.now();
const quantile = (arr, q) => {
  if (!arr.length) return null;
  const s = [...arr].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor(q * s.length))];
};
const r2 = (v) => (v === null ? null : Math.round(v * 100) / 100);

// Roofs. Buildings the LiDAR does not show as built (newer than the 2021 survey, or a
// footprint that is wrong) cannot be judged against it; they are listed under footprints.
const raisedById = new Map(truth.footprints.map((f) => [f.id, f.raised]));
const judged = truth.buildings.filter((b) => (raisedById.get(b.id) ?? 1) >= 0.5);
const roofPts = judged.flatMap((b) => b.pts.map((p) => ({ b, p })));
const roofHits = await cast(
  roofPts.map((r) => r.p),
  builtGroups,
);
const perBuilding = new Map();
let missing = 0;
roofPts.forEach(({ b, p }, i) => {
  const h = roofHits[i];
  if (h === null) {
    missing++;
    return;
  }
  if (!perBuilding.has(b.id)) perBuilding.set(b.id, { id: b.id, name: b.name, errs: [] });
  perBuilding.get(b.id).errs.push(h - p[2]);
});
const rms = (errs) => Math.sqrt(errs.reduce((a, e) => a + e * e, 0) / errs.length);
const buildingRows = [...perBuilding.values()].map((r) => ({
  id: r.id,
  name: r.name,
  median: quantile(r.errs, 0.5),
  rms: rms(r.errs),
  n: r.errs.length,
}));
const rmsAll = buildingRows.map((r) => r.rms);
const absMed = buildingRows.map((r) => Math.abs(r.median));

// Ground
const groundHits = await cast(truth.ground, groundGroups);
const gErr = [];
const pathErr = [];
const groundWorst = [];
truth.ground.forEach((p, i) => {
  const h = groundHits[i];
  if (h === null) return;
  const e = h - p[2];
  gErr.push(Math.abs(e));
  if (p[3] === 1) pathErr.push(Math.abs(e));
  if (Math.abs(e) > 0.5) groundWorst.push({ x: p[0], z: p[1], err: r2(e) });
});
groundWorst.sort((a, b) => Math.abs(b.err) - Math.abs(a.err));

// Footprints
const fp = truth.footprints;
const misplaced = fp.filter((f) => f.raised < 0.5).sort((a, b) => a.raised - b.raised);

const photo = existsSync(path.join(out, 'photo-match.json')) ? JSON.parse(await readFile(path.join(out, 'photo-match.json'), 'utf8')) : null;

// Retain the historical highest-visible-hit metric. These fixed-grid and
// support checks are separate so overpasses never become terrain targets.
const surfaces = await page.evaluate((points) => {
  const api = window.__berkeleySim;
  const rows = points.map(([x, z, y, path]) => ({
    x,
    z,
    y,
    path,
    inside: api.insideBoundary(x, z),
    terrain: api.heightAt(x, z),
  }));
  return rows;
}, truth.ground);
const errors = surfaces.filter((p) => p.inside).map((p) => Math.abs(p.y - p.terrain));
await page.fill('#username', 'Surface check');
await page.click('.entry-button');
await page.waitForFunction(() => window.__berkeleySim.state().player.active);
const support = await page.evaluate(() => {
  const api = window.__berkeleySim;
  // At exactly x=0 Rapier's vertical ray lies on a heightfield seam.
  // Require contact on both sides, 0.1 mm from the seam.
  return [
    [-65, 141, -2.85],
    [-0.0001, 5, 0],
    [0.0001, 5, 0],
    [6.95, -271.84, 7.44],
    [214, -474.62, 22.36],
    [92, -271, 12.55],
  ].map(([x, z, y]) => {
    const hit = api.probe(x, y + 1, z, 0, -1, 0, 3);
    return { x, z, expected: y, contact: hit ? y + 1 - hit.distance : null, terrain: api.heightAt(x, z) };
  });
});
// Resolve the four historical outliers against a named layer with the
// camera nearby. Preserve the old highest-hit series and every raw row.
const diagnostics = [];
for (const [x, z, layer, kind] of [
  [296.15, -475.17, 'paths', 'at-grade path'],
  [488.24, -304.82, 'greek-theatre', 'stage wall'],
  [6.95, -271.84, 'doe-library', 'terrace'],
  [101.58, -51.58, 'paths', 'elevated path under review'],
]) {
  const i = surfaces.findIndex((p) => p.x === x && p.z === z);
  if (i < 0) throw Error('Historical probe missing: ' + kind);
  await page.evaluate(([x, z]) => window.__berkeleySim.photo({ x, z: z + 5, eye: 2, lookAt: { x, z } }), [x, z]);
  await page.waitForTimeout(550);
  const near = await page.evaluate(
    ([x, z, layer]) => {
      const api = window.__berkeleySim;
      return { terrain: api.heightAt(x, z), drawn: api.raycastDown([[x, z]], ['terrain'])[0], named: api.raycastDown([[x, z]], [layer])[0] };
    },
    [x, z, layer],
  );
  diagnostics.push({ id: 'ground:' + i, x, z, kind, layer, survey: surfaces[i].y, fixed: surfaces[i].terrain, initialHit: groundHits[i], near });
}
const unique = new Map();
const raw = surfaces.map((p, i) => {
  const key = p.x + ',' + p.z;
  const id = 'ground:' + i;
  const duplicateOf = unique.get(key);
  if (!duplicateOf) unique.set(key, id);
  const special = diagnostics.find((d) => d.id === id);
  return {
    id,
    duplicateOf,
    ...p,
    kind: !p.inside ? 'outside' : (special?.kind ?? (p.path === 1 ? 'path sample' : 'terrain sample')),
    highestHit: groundHits[i],
    errorM: r2(p.terrain - p.y),
  };
});
if (proof)
  await writeFile(
    path.join(out, 'surface-probes.json'),
    JSON.stringify({
      source: 'USGS 3DEP Alameda County 2021',
      truth: proof.truth,
      uniqueIds: [...unique.values()],
      raw,
    }),
  );
const board = {
  evidence: proof,
  surfaces: {
    source: 'USGS 3DEP Alameda County 2021',
    diagnostics,
    unique: unique.size,
    raw: raw.length,
    worstFixed: raw
      .filter((r) => r.inside && !r.duplicateOf)
      .sort((a, b) => Math.abs(b.errorM) - Math.abs(a.errorM))
      .slice(0, 10),
    inside: errors.length,
    outside: surfaces.length - errors.length,
    terrainP95: quantile(errors, 0.95),
    footpathP95: quantile(
      surfaces.filter((p) => p.inside && p.path === 1).map((p) => Math.abs(p.y - p.terrain)),
      0.95,
    ),
    support,
  },
  measuredAt: new Date().toISOString(),
  url,
  seconds: Math.round((Date.now() - t0) / 1000),
  roofs: {
    buildings: buildingRows.length,
    points: roofPts.length,
    notDrawn: missing,
    medianAbsErrorM: r2(quantile(absMed, 0.5)),
    p95AbsErrorM: r2(quantile(absMed, 0.95)),
    within05m: r2(absMed.filter((e) => e <= 0.5).length / absMed.length),
    within1m: r2(absMed.filter((e) => e <= 1).length / absMed.length),
    rmsMedianM: r2(quantile(rmsAll, 0.5)),
    rmsP95M: r2(quantile(rmsAll, 0.95)),
    worst: [...buildingRows]
      .sort((a, b) => Math.abs(b.median) - Math.abs(a.median))
      .slice(0, 20)
      .map((r) => ({ ...r, median: r2(r.median), rms: r2(r.rms) })),
    worstShape: [...buildingRows]
      .sort((a, b) => b.rms - a.rms)
      .slice(0, 20)
      .map((r) => ({ ...r, median: r2(r.median), rms: r2(r.rms) })),
  },
  ground: {
    points: gErr.length,
    medianAbsErrorM: r2(quantile(gErr, 0.5)),
    p95AbsErrorM: r2(quantile(gErr, 0.95)),
    within015m: r2(gErr.filter((e) => e <= 0.15).length / gErr.length),
    pathPoints: pathErr.length,
    pathP95AbsErrorM: r2(quantile(pathErr, 0.95)),
    pathWithin015m: r2(pathErr.filter((e) => e <= 0.15).length / (pathErr.length || 1)),
    worst: groundWorst.slice(0, 20),
  },
  footprints: {
    buildings: fp.length,
    medianRaised: r2(
      quantile(
        fp.map((f) => f.raised),
        0.5,
      ),
    ),
    likelyWrongOrGone: misplaced.length,
    worst: misplaced.slice(0, 20),
  },
  photo,
};
await writeFile(path.join(out, 'scoreboard.json'), JSON.stringify(board, null, 1));

const md = [
  '# Accuracy scoreboard',
  '',
  `Measured ${board.measuredAt} against ${url} by \`npm run accuracy\`. Ground truth: USGS 3DEP 2021 LiDAR (0.5 m), see \`scripts/accuracy/truth.py\`.`,
  '',
  '| Metric | Value |',
  '|---|---|',
  `| Roof height, median building error | ${board.roofs.medianAbsErrorM} m |`,
  `| Roof height, 95th percentile building error | ${board.roofs.p95AbsErrorM} m |`,
  `| Buildings within 0.5 m / 1 m | ${Math.round(board.roofs.within05m * 100)}% / ${Math.round(board.roofs.within1m * 100)}% |`,
  `| Roof shape (RMS over the roof), median / 95th percentile building | ${board.roofs.rmsMedianM} m / ${board.roofs.rmsP95M} m |`,
  `| Roof sample points with nothing drawn | ${board.roofs.notDrawn} of ${board.roofs.points} |`,
  `| Walkable ground, median error | ${board.ground.medianAbsErrorM} m |`,
  `| Walkable ground, 95th percentile error | ${board.ground.p95AbsErrorM} m |`,
  `| Ground points within 0.15 m | ${Math.round(board.ground.within015m * 100)}% |`,
  `| Footpaths, 95th percentile error / within 0.15 m | ${board.ground.pathP95AbsErrorM} m / ${Math.round(board.ground.pathWithin015m * 100)}% |`,
  `| Footprints the LiDAR shows as built (median share) | ${Math.round(board.footprints.medianRaised * 100)}% |`,
  `| Footprints likely misplaced or demolished (<50% raised) | ${board.footprints.likelyWrongOrGone} |`,
  ...(photo ? [`| Photo match, mean score (0–1, higher is closer) | ${photo.meanScore} |`] : []),
  '',
  `In-bounds fixed terrain p95: ${r2(board.surfaces.terrainP95)} m over ${errors.length} points. Outside: ${board.surfaces.outside}. Collision checks are in scoreboard.json.`,
  '',
  '## Selected surfaces (metres in the campus frame)',
  '',
  '| Surface | Survey | Initial highest hit | Fixed grid | Nearby rendered terrain | Named layer |',
  '|---|---:|---:|---:|---:|---:|',
  ...diagnostics.map((d) => [d.kind, d.survey, d.initialHit, r2(d.fixed), d.near.drawn, d.near.named].join(' | ')).map((row) => '| ' + row + ' |'),
  '',
  '## Worst roofs (model minus LiDAR, median per building)',
  '',
  '| Building | Error |',
  '|---|---|',
  ...board.roofs.worst.map((r) => `| ${r.name ?? r.id} | ${r.median > 0 ? '+' : ''}${r.median} m |`),
  '',
  '## Worst roof shapes (RMS of model minus LiDAR over the roof)',
  '',
  '| Building | RMS | Median |',
  '|---|---|---|',
  ...board.roofs.worstShape.map((r) => `| ${r.name ?? r.id} | ${r.rms} m | ${r.median > 0 ? '+' : ''}${r.median} m |`),
  '',
  '## Worst ground points',
  '',
  '| x, z | Error |',
  '|---|---|',
  ...board.ground.worst.map((g) => `| ${g.x}, ${g.z} | ${g.err > 0 ? '+' : ''}${g.err} m |`),
  '',
  '## Footprints the LiDAR does not support',
  '',
  '| Building | Share raised |',
  '|---|---|',
  ...board.footprints.worst.map((f) => `| ${f.name ?? f.id} | ${Math.round(f.raised * 100)}% |`),
  ...(photo
    ? [
        '',
        '## Photo match per preset',
        '',
        '| Preset | Score | Colour | Edges | Skyline |',
        '|---|---|---|---|---|',
        ...photo.presets.map((p) => `| ${p.id} | ${p.score} | ${p.colour} | ${p.edges} | ${p.skyline} |`),
      ]
    : []),
  '',
].join('\n');
await writeFile(path.join(out, 'SCOREBOARD.md'), md);
console.log(md.split('\n').slice(4, 20).join('\n'));
console.log(`\n(${board.seconds} s) -> ${out}/scoreboard.json, SCOREBOARD.md`);
await browser.close();
