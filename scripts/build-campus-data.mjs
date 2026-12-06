#!/usr/bin/env node
/**
 * Builds src/game/world/data/campus.json from real geographic data.
 *
 *   OpenStreetMap (Overpass API)  -> building footprints, paths, lawns, trees, creek, ...
 *   OpenTopoData (USGS NED 10 m)  -> terrain elevation grid
 *
 * Everything is projected into the game's local frame:
 *   origin  = Sather Gate
 *   +x      = "campus east"   (true east rotated ROTATION_DEG counter-clockwise)
 *   -z      = "campus north"  (the Sproul Plaza -> Sather Gate -> Sather Road axis)
 *   units   = metres
 *
 * The output file is committed, so the game never needs the network for map data.
 * Raw API responses are cached in scripts/.cache (git-ignored).
 *
 *   node scripts/build-campus-data.mjs              use cache when present
 *   node scripts/build-campus-data.mjs --refresh    re-download the OpenStreetMap extract
 *   node scripts/build-campus-data.mjs --refresh-elevation   re-download the elevation grid
 *   node scripts/build-campus-data.mjs --calibrate  print frame diagnostics only
 *   node scripts/build-campus-data.mjs --no-elevation
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CACHE_DIR = path.join(ROOT, 'scripts/.cache');
const OUT_FILE = path.join(ROOT, 'src/game/world/data/campus.json');
const args = new Set(process.argv.slice(2));
const REFRESH = args.has('--refresh');
const REFRESH_ELEVATION = args.has('--refresh-elevation');
const CALIBRATE = args.has('--calibrate');
const NO_ELEVATION = args.has('--no-elevation');

// ---------------------------------------------------------------------------
// Local frame. Keep PLAYABLE / MARGIN in sync with shared/constants.ts.
// ---------------------------------------------------------------------------
const ORIGIN = { lat: 37.8702403, lon: -122.259509 }; // Sather Gate (OSM node 288992419)
const ROTATION_DEG = 9.25; // campus east, degrees counter-clockwise from true east
const PLAYABLE = { minX: -150, maxX: 235, minZ: -385, maxZ: 192 };
const MARGIN = 70;
const EXT = {
  minX: PLAYABLE.minX - MARGIN,
  maxX: PLAYABLE.maxX + MARGIN,
  minZ: PLAYABLE.minZ - MARGIN,
  maxZ: PLAYABLE.maxZ + MARGIN,
};
const ELEV_STEP = 12; // metres between elevation samples

const PHI = (ORIGIN.lat * Math.PI) / 180;
const M_PER_DEG_LAT = 111132.92 - 559.82 * Math.cos(2 * PHI) + 1.175 * Math.cos(4 * PHI);
const M_PER_DEG_LON = 111412.84 * Math.cos(PHI) - 93.5 * Math.cos(3 * PHI);
const ROT = (ROTATION_DEG * Math.PI) / 180;
const COS_R = Math.cos(ROT);
const SIN_R = Math.sin(ROT);

function toLocal(p) {
  const e = (p.lon - ORIGIN.lon) * M_PER_DEG_LON;
  const n = (p.lat - ORIGIN.lat) * M_PER_DEG_LAT;
  return [e * COS_R + n * SIN_R, -(-e * SIN_R + n * COS_R)];
}
function toLatLon(x, z) {
  const n = -z;
  const e = x * COS_R - n * SIN_R;
  const nn = x * SIN_R + n * COS_R;
  return { lat: ORIGIN.lat + nn / M_PER_DEG_LAT, lon: ORIGIN.lon + e / M_PER_DEG_LON };
}

const r2 = (v) => Math.round(v * 100) / 100;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------------------------------------------------------------------------
// Fetching (with cache, mirrors and backoff)
// ---------------------------------------------------------------------------
const OVERPASS_MIRRORS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
];
const UA = 'campus-data-builder/1.0 (build-time map data fetch)';

async function cached(name, producer, refresh = REFRESH) {
  const file = path.join(CACHE_DIR, name);
  if (!refresh && existsSync(file)) {
    console.log(`  cache hit  ${path.relative(ROOT, file)}`);
    return JSON.parse(await readFile(file, 'utf8'));
  }
  const data = await producer();
  await mkdir(CACHE_DIR, { recursive: true });
  await writeFile(file, JSON.stringify(data));
  return data;
}

async function fetchOverpass(query) {
  let lastError = null;
  for (let attempt = 0; attempt < 5; attempt++) {
    for (const url of OVERPASS_MIRRORS) {
      try {
        process.stdout.write(`  overpass   ${new URL(url).host} ... `);
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': UA },
          body: 'data=' + encodeURIComponent(query),
          signal: AbortSignal.timeout(150_000),
        });
        const text = await res.text();
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = JSON.parse(text);
        if (!Array.isArray(json.elements) || json.elements.length === 0) throw new Error('empty result');
        console.log(`ok (${json.elements.length} elements)`);
        return json;
      } catch (err) {
        lastError = err;
        console.log(`failed: ${err.message}`);
      }
    }
    const wait = 4000 * 2 ** attempt;
    console.log(`  all mirrors busy, retrying in ${wait / 1000}s`);
    await sleep(wait);
  }
  throw new Error(`Overpass unavailable: ${lastError?.message}`);
}

async function fetchElevationGrid(points) {
  const out = new Array(points.length).fill(null);
  const BATCH = 100;
  for (let i = 0; i < points.length; i += BATCH) {
    const chunk = points.slice(i, i + BATCH);
    const locations = chunk.map((p) => `${p.lat.toFixed(6)},${p.lon.toFixed(6)}`).join('|');
    const url = `https://api.opentopodata.org/v1/ned10m?locations=${encodeURIComponent(locations)}`;
    let done = false;
    for (let attempt = 0; attempt < 6 && !done; attempt++) {
      try {
        const res = await fetch(url, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(60_000) });
        if (res.status === 429) throw new Error('rate limited');
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = await res.json();
        if (json.status !== 'OK' || json.results.length !== chunk.length) throw new Error('bad payload');
        json.results.forEach((r, k) => (out[i + k] = r.elevation));
        done = true;
      } catch (err) {
        const wait = 1500 * 2 ** attempt;
        console.log(`  elevation  batch ${i / BATCH} failed (${err.message}), retry in ${wait / 1000}s`);
        await sleep(wait);
      }
    }
    if (!done) throw new Error('elevation service unavailable');
    process.stdout.write(`\r  elevation  ${Math.min(i + BATCH, points.length)}/${points.length} samples`);
    await sleep(1100); // public API allows 1 request per second
  }
  process.stdout.write('\n');
  return out;
}

// Plane fitted to real spot heights; only used when the elevation API is unreachable.
function fallbackElevation(x, z) {
  return 83 + Math.max(-12, Math.min(26, 0.07 * x - 0.011 * z));
}

// ---------------------------------------------------------------------------
// Geometry helpers
// ---------------------------------------------------------------------------
const samePoint = (a, b) => a.lat === b.lat && a.lon === b.lon;

function signedArea(ring) {
  let a = 0;
  for (let i = 0, n = ring.length; i < n; i++) {
    const p = ring[i];
    const q = ring[(i + 1) % n];
    a += p[0] * q[1] - q[0] * p[1];
  }
  return a / 2;
}

function pointInRing(pt, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, zi] = ring[i];
    const [xj, zj] = ring[j];
    if (zi > pt[1] !== zj > pt[1] && pt[0] < ((xj - xi) * (pt[1] - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

/** Drops duplicate and collinear points. `closed` rings lose their repeated last point. */
function simplify(points, closed, tolerance = 0.06) {
  let pts = [];
  for (const p of points) {
    const last = pts[pts.length - 1];
    if (!last || Math.hypot(p[0] - last[0], p[1] - last[1]) > 0.05) pts.push(p);
  }
  if (closed && pts.length > 1) {
    const a = pts[0];
    const b = pts[pts.length - 1];
    if (Math.hypot(a[0] - b[0], a[1] - b[1]) <= 0.05) pts.pop();
  }
  let changed = true;
  while (changed && pts.length > (closed ? 3 : 2)) {
    changed = false;
    const n = pts.length;
    const start = closed ? 0 : 1;
    const end = closed ? n : n - 1;
    for (let i = start; i < end; i++) {
      const a = pts[(i - 1 + n) % n];
      const b = pts[i];
      const c = pts[(i + 1) % n];
      const len = Math.hypot(c[0] - a[0], c[1] - a[1]);
      if (len < 1e-6) continue;
      const dist = Math.abs((c[0] - a[0]) * (a[1] - b[1]) - (a[0] - b[0]) * (c[1] - a[1])) / len;
      if (dist < tolerance) {
        pts.splice(i, 1);
        changed = true;
        break;
      }
    }
  }
  return pts;
}

function ringFromGeometry(geometry) {
  const pts = simplify(geometry.map(toLocal), true);
  if (pts.length < 3) return null;
  if (signedArea(pts) < 0) pts.reverse(); // normalise winding: positive area in (x, z)
  return pts.map(([x, z]) => [r2(x), r2(z)]);
}

function centroid(ring) {
  let x = 0;
  let z = 0;
  for (const p of ring) {
    x += p[0];
    z += p[1];
  }
  return [x / ring.length, z / ring.length];
}

const inExt = ([x, z], pad = 0) =>
  x >= EXT.minX - pad && x <= EXT.maxX + pad && z >= EXT.minZ - pad && z <= EXT.maxZ + pad;

function ringTouchesExt(ring) {
  return ring.some((p) => inExt(p)) || inExt(centroid(ring));
}

/** Liang-Barsky clip of a polyline against the extended world rectangle. */
function clipPolyline(pts) {
  const pieces = [];
  let current = [];
  const flush = () => {
    if (current.length >= 2) pieces.push(current);
    current = [];
  };
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, z0] = pts[i];
    const [x1, z1] = pts[i + 1];
    const dx = x1 - x0;
    const dz = z1 - z0;
    let t0 = 0;
    let t1 = 1;
    const edges = [
      [-dx, x0 - EXT.minX],
      [dx, EXT.maxX - x0],
      [-dz, z0 - EXT.minZ],
      [dz, EXT.maxZ - z0],
    ];
    let visible = true;
    for (const [p, q] of edges) {
      if (p === 0) {
        if (q < 0) visible = false;
      } else {
        const t = q / p;
        if (p < 0) {
          if (t > t1) visible = false;
          else if (t > t0) t0 = t;
        } else {
          if (t < t0) visible = false;
          else if (t < t1) t1 = t;
        }
      }
      if (!visible) break;
    }
    if (!visible) {
      flush();
      continue;
    }
    const a = [x0 + dx * t0, z0 + dz * t0];
    const b = [x0 + dx * t1, z0 + dz * t1];
    if (current.length === 0) current.push(a);
    else if (t0 > 0) {
      flush();
      current.push(a);
    }
    current.push(b);
    if (t1 < 1) flush();
  }
  flush();
  return pieces.map((piece) => simplify(piece, false, 0.04).map(([x, z]) => [r2(x), r2(z)])).filter((p) => p.length >= 2);
}

/** Stitches multipolygon member ways into closed rings. */
function assembleRings(ways) {
  const rings = [];
  const pool = ways.map((w) => w.slice());
  while (pool.length) {
    let cur = pool.shift();
    let guard = 0;
    while (!samePoint(cur[0], cur[cur.length - 1]) && guard++ < 500) {
      const end = cur[cur.length - 1];
      let idx = pool.findIndex((w) => samePoint(w[0], end));
      if (idx >= 0) {
        cur = cur.concat(pool.splice(idx, 1)[0].slice(1));
        continue;
      }
      idx = pool.findIndex((w) => samePoint(w[w.length - 1], end));
      if (idx >= 0) {
        cur = cur.concat(pool.splice(idx, 1)[0].reverse().slice(1));
        continue;
      }
      break;
    }
    if (cur.length >= 4 && samePoint(cur[0], cur[cur.length - 1])) rings.push(cur);
  }
  return rings;
}

/** Returns [{ ring, holes }] for a way or multipolygon relation. */
function polygonsOf(el) {
  if (el.type === 'way') {
    if (!el.geometry || el.geometry.length < 4) return [];
    if (!samePoint(el.geometry[0], el.geometry[el.geometry.length - 1])) return [];
    const ring = ringFromGeometry(el.geometry);
    return ring ? [{ ring, holes: [] }] : [];
  }
  if (el.type === 'relation') {
    const members = (el.members || []).filter((m) => m.type === 'way' && m.geometry);
    const outers = assembleRings(members.filter((m) => m.role !== 'inner').map((m) => m.geometry))
      .map(ringFromGeometry)
      .filter(Boolean);
    const inners = assembleRings(members.filter((m) => m.role === 'inner').map((m) => m.geometry))
      .map(ringFromGeometry)
      .filter(Boolean);
    const polys = outers.map((ring) => ({ ring, holes: [] }));
    for (const hole of inners) {
      const owner = polys.find((p) => pointInRing(hole[0], p.ring));
      if (owner) owner.holes.push(hole);
    }
    return polys;
  }
  return [];
}

function minAreaBox(ring) {
  let best = null;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i];
    const b = ring[(i + 1) % ring.length];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (len < 1) continue;
    const ux = (b[0] - a[0]) / len;
    const uz = (b[1] - a[1]) / len;
    let minU = Infinity;
    let maxU = -Infinity;
    let minV = Infinity;
    let maxV = -Infinity;
    for (const p of ring) {
      const u = p[0] * ux + p[1] * uz;
      const v = -p[0] * uz + p[1] * ux;
      minU = Math.min(minU, u);
      maxU = Math.max(maxU, u);
      minV = Math.min(minV, v);
      maxV = Math.max(maxV, v);
    }
    const area = (maxU - minU) * (maxV - minV);
    if (!best || area < best.area) {
      const cu = (minU + maxU) / 2;
      const cv = (minV + maxV) / 2;
      best = {
        area,
        cx: cu * ux - cv * uz,
        cz: cu * uz + cv * ux,
        w: maxU - minU,
        d: maxV - minV,
        angle: (Math.atan2(uz, ux) * 180) / Math.PI,
      };
    }
  }
  return best;
}

const num = (v) => {
  if (v == null) return undefined;
  const n = parseFloat(String(v).replace(',', '.'));
  return Number.isFinite(n) ? n : undefined;
};

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------
async function main() {
  console.log('Berkeley Simulator: building campus data');
  const corners = [
    toLatLon(EXT.minX - 60, EXT.minZ - 60),
    toLatLon(EXT.maxX + 60, EXT.minZ - 60),
    toLatLon(EXT.minX - 60, EXT.maxZ + 60),
    toLatLon(EXT.maxX + 60, EXT.maxZ + 60),
  ];
  const south = Math.min(...corners.map((c) => c.lat)).toFixed(5);
  const north = Math.max(...corners.map((c) => c.lat)).toFixed(5);
  const west = Math.min(...corners.map((c) => c.lon)).toFixed(5);
  const east = Math.max(...corners.map((c) => c.lon)).toFixed(5);

  const query = `[out:json][timeout:120][bbox:${south},${west},${north},${east}];
(
  way["building"]; relation["building"];
  way["highway"];
  way["landuse"]; relation["landuse"];
  way["leisure"];
  way["natural"]; relation["natural"];
  node["natural"="tree"];
  way["waterway"];
  node["amenity"~"^(bench|fountain)$"]; way["amenity"="fountain"];
  node["highway"="street_lamp"];
  way["barrier"];
  way["man_made"]; node["man_made"];
  node["historic"]; node["tourism"];
);
out body geom;`;

  let osm;
  try {
    osm = await cached('overpass.json', () => fetchOverpass(query));
  } catch (err) {
    if (existsSync(OUT_FILE)) {
      console.error(`\n${err.message}\nKeeping the existing ${path.relative(ROOT, OUT_FILE)}.`);
      return;
    }
    throw err;
  }
  const els = osm.elements;

  if (CALIBRATE) {
    const gate = els.find((e) => e.type === 'node' && e.tags?.name === 'Sather Gate');
    if (gate) console.log('Sather Gate node', gate.lat, gate.lon, '-> local', toLocal(gate).map(r2));
    for (const e of els) {
      if (e.type !== 'way' || e.tags?.name !== 'Sproul Plaza' || !e.geometry) continue;
      const a = e.geometry[0];
      const b = e.geometry[e.geometry.length - 1];
      const de = (b.lon - a.lon) * M_PER_DEG_LON;
      const dn = (b.lat - a.lat) * M_PER_DEG_LAT;
      const bearing = (Math.atan2(dn, de) * 180) / Math.PI;
      console.log(
        `Sproul Plaza way ${e.id}: length ${Math.hypot(de, dn).toFixed(1)} m, direction ${bearing.toFixed(2)} deg CCW from east`,
        `=> rotation ${(((bearing % 180) + 180) % 180 - 90).toFixed(2)} deg`,
      );
    }
    for (const name of [
      'Sproul Hall', 'Doe Memorial Library', 'Wheeler Hall', 'The Campanile (Sather Tower)', 'South Hall',
      'Martin Luther King Jr. Student Union', 'Bancroft Library', 'California Hall', 'Dwinelle Hall', 'Durant Hall',
    ]) {
      const e = els.find((x) => x.tags?.building && x.tags?.name === name);
      const poly = e && polygonsOf(e)[0];
      if (!poly) continue;
      const box = minAreaBox(poly.ring);
      let ang = ((box.angle % 90) + 90) % 90;
      if (ang > 45) ang -= 90;
      console.log(
        `${name.padEnd(38)} centre ${r2(box.cx)}, ${r2(box.cz)}  box ${box.w.toFixed(1)} x ${box.d.toFixed(1)}  skew ${ang.toFixed(2)} deg`,
      );
    }
    return;
  }

  // ---- buildings -----------------------------------------------------------
  const buildings = [];
  for (const el of els) {
    const t = el.tags;
    if (!t || !t.building || t.building === 'no') continue;
    if (t.location === 'underground' || num(t.layer) < 0 || t.tunnel) continue;
    if (t.building === 'roof') continue;
    for (const poly of polygonsOf(el)) {
      if (!ringTouchesExt(poly.ring)) continue;
      if (Math.abs(signedArea(poly.ring)) < 6) continue;
      const b = { id: `${el.type[0]}${el.id}`, type: t.building, ring: poly.ring };
      if (poly.holes.length) b.holes = poly.holes;
      if (t.name) b.name = t.name;
      if (num(t['building:levels']) !== undefined) b.levels = num(t['building:levels']);
      if (num(t.height) !== undefined) b.height = num(t.height);
      if (t['roof:shape']) b.roof = t['roof:shape'];
      if (t['building:colour']) b.colour = t['building:colour'];
      if (t['building:material']) b.material = t['building:material'];
      if (t.amenity) b.amenity = t.amenity;
      buildings.push(b);
    }
  }

  // ---- paths and areas -------------------------------------------------------
  const PATH_KINDS = new Set([
    'footway', 'path', 'pedestrian', 'steps', 'cycleway', 'service', 'unclassified',
    'residential', 'living_street', 'tertiary', 'tertiary_link', 'secondary', 'secondary_link',
  ]);
  const paths = [];
  const areas = [];
  const barriers = [];
  const waterways = [];
  const trees = [];

  const pushArea = (el, kind, extra = {}) => {
    for (const poly of polygonsOf(el)) {
      if (!ringTouchesExt(poly.ring)) continue;
      const a = { id: `${el.type[0]}${el.id}`, kind, ring: poly.ring, ...extra };
      if (poly.holes.length) a.holes = poly.holes;
      if (el.tags.name) a.name = el.tags.name;
      if (el.tags.surface) a.surface = el.tags.surface;
      areas.push(a);
    }
  };

  for (const el of els) {
    const t = el.tags;
    if (!t || el.type === 'node') continue;

    if (t.highway && el.type === 'way' && el.geometry) {
      const isArea = t.area === 'yes' && samePoint(el.geometry[0], el.geometry[el.geometry.length - 1]);
      if (isArea && (t.highway === 'pedestrian' || t.highway === 'footway')) {
        pushArea(el, 'plaza');
      } else if (PATH_KINDS.has(t.highway)) {
        const indoor = t.indoor === 'yes' || t.highway === 'corridor' || (t.level && t.level !== '0');
        const buried = (t.tunnel && t.tunnel !== 'building_passage') || num(t.layer) < 0;
        if (!indoor && !buried) {
          for (const pts of clipPolyline(el.geometry.map(toLocal))) {
            const p = { id: `w${el.id}`, kind: t.highway, pts };
            if (t.name) p.name = t.name;
            if (t.surface) p.surface = t.surface;
            if (t.footway) p.sub = t.footway;
            if (t.service) p.sub = t.service;
            if (t.bridge && t.bridge !== 'no') p.bridge = 1;
            if (t.covered === 'yes' || t.tunnel === 'building_passage') p.covered = 1;
            if (num(t.width) !== undefined) p.width = num(t.width);
            if (num(t.step_count) !== undefined) p.steps = num(t.step_count);
            if (num(t.lanes) !== undefined) p.lanes = num(t.lanes);
            if (t.oneway === 'yes') p.oneway = 1;
            paths.push(p);
          }
        }
      }
    }

    if (t.landuse === 'grass' || t.landuse === 'recreation_ground' || t.landuse === 'village_green' || t.leisure === 'park') {
      pushArea(el, 'grass');
    } else if (t.leisure === 'garden' || t.landuse === 'flowerbed') {
      pushArea(el, 'garden');
    } else if (t.leisure === 'pitch') {
      pushArea(el, 'pitch');
    } else if (t.natural === 'wood' || t.landuse === 'forest') {
      pushArea(el, 'wood');
    } else if (t.natural === 'scrub' || t.natural === 'shrubbery') {
      pushArea(el, 'scrub');
    } else if (t.natural === 'water') {
      pushArea(el, 'water');
    } else if (t.leisure === 'swimming_pool') {
      pushArea(el, 'pool');
    } else if (t.amenity === 'fountain') {
      pushArea(el, 'fountain');
    } else if (t.man_made === 'planter') {
      pushArea(el, 'planter');
    } else if (t.landuse === 'construction') {
      pushArea(el, 'construction');
    }

    if (el.type === 'way' && el.geometry) {
      if (t.natural === 'tree_row') {
        const pts = el.geometry.map(toLocal);
        for (let i = 0; i < pts.length - 1; i++) {
          const len = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
          const count = Math.max(1, Math.round(len / 8));
          for (let k = 0; k < count; k++) {
            const f = k / count;
            const p = [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * f, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * f];
            if (inExt(p)) trees.push([r2(p[0]), r2(p[1]), 0]);
          }
        }
      }
      if (['wall', 'retaining_wall', 'hedge', 'fence'].includes(t.barrier)) {
        for (const pts of clipPolyline(el.geometry.map(toLocal))) {
          const b = { kind: t.barrier, pts };
          if (num(t.height) !== undefined) b.height = num(t.height);
          barriers.push(b);
        }
      }
      if (t.waterway && !t.tunnel && !(num(t.layer) < 0)) {
        for (const pts of clipPolyline(el.geometry.map(toLocal))) {
          waterways.push({ id: `w${el.id}`, name: t.name || '', kind: t.waterway, pts });
        }
      }
    }
  }

  // ---- point features --------------------------------------------------------
  const benches = [];
  const lamps = [];
  const pois = [];
  for (const el of els) {
    if (el.type !== 'node' || !el.tags) continue;
    const t = el.tags;
    const p = toLocal(el);
    if (!inExt(p)) continue;
    const x = r2(p[0]);
    const z = r2(p[1]);
    const indoor = t.indoor === 'yes' || (t.level && t.level !== '0') || t['level:ref'];
    if (t.natural === 'tree') {
      const genus = `${t.genus || ''} ${t.species || ''} ${t['species:en'] || ''}`.toLowerCase();
      let kind = 0;
      if (t.leaf_type === 'needleleaved' || /sequoia|pinus|cedrus|redwood|pine|cedar|cypress/.test(genus)) kind = 1;
      else if (/platanus|plane|sycamore/.test(genus)) kind = 2;
      trees.push([x, z, kind]);
    } else if (t.amenity === 'bench' && !indoor) {
      const dirMap = { N: 0, NE: 45, E: 90, SE: 135, S: 180, SW: 225, W: 270, NW: 315 };
      const raw = t.direction;
      const dir = raw in dirMap ? dirMap[raw] : num(raw);
      benches.push([x, z, dir === undefined ? -1 : Math.round(dir)]);
    } else if (t.highway === 'street_lamp') {
      lamps.push([x, z]);
    } else if (t.amenity === 'fountain') {
      pois.push({ kind: 'fountain', name: t.name || '', x, z });
    } else if (t.man_made === 'gate' || (t.historic === 'monument' && /gate/i.test(t.name || ''))) {
      pois.push({ kind: 'gate', name: t.name || '', x, z });
    } else if (t.tourism === 'artwork' && !indoor && ['statue', 'sculpture', 'bust', 'installation'].includes(t.artwork_type)) {
      pois.push({ kind: 'artwork', sub: t.artwork_type, name: t.name || '', x, z });
    } else if (t.tourism === 'information' && t.information === 'map' && !indoor) {
      pois.push({ kind: 'info', name: '', x, z });
    } else if (t.tourism === 'viewpoint') {
      pois.push({ kind: 'viewpoint', name: t.name || '', x, z });
    }
  }

  // ---- elevation ---------------------------------------------------------------
  const nx = Math.ceil((EXT.maxX - EXT.minX) / ELEV_STEP) + 1;
  const nz = Math.ceil((EXT.maxZ - EXT.minZ) / ELEV_STEP) + 1;
  const samplePoints = [];
  for (let iz = 0; iz < nz; iz++) {
    for (let ix = 0; ix < nx; ix++) {
      samplePoints.push(toLatLon(EXT.minX + ix * ELEV_STEP, EXT.minZ + iz * ELEV_STEP));
    }
  }
  let elevSource = 'USGS 3DEP / NED 10 m via OpenTopoData';
  let heights;
  if (NO_ELEVATION) {
    heights = null;
  } else {
    try {
      const key = `elevation-${nx}x${nz}-${ELEV_STEP}-${EXT.minX}-${EXT.minZ}-${ROTATION_DEG}.json`;
      const res = await cached(key, async () => {
        const [datum] = await fetchElevationGrid([ORIGIN]);
        await sleep(1100);
        return { datum, values: await fetchElevationGrid(samplePoints) };
      }, REFRESH_ELEVATION);
      heights = res;
    } catch (err) {
      console.warn(`  elevation unavailable (${err.message}); using fitted-plane fallback`);
      heights = null;
    }
  }
  if (!heights) {
    elevSource = 'analytic fallback (plane fitted to spot heights)';
    const values = [];
    for (let iz = 0; iz < nz; iz++) {
      for (let ix = 0; ix < nx; ix++) values.push(fallbackElevation(EXT.minX + ix * ELEV_STEP, EXT.minZ + iz * ELEV_STEP));
    }
    heights = { datum: fallbackElevation(0, 0), values };
  }
  const elevation = {
    x0: EXT.minX,
    z0: EXT.minZ,
    step: ELEV_STEP,
    nx,
    nz,
    datum: r2(heights.datum),
    source: elevSource,
    data: heights.values.map((h) => r2((h ?? heights.datum) - heights.datum)),
  };

  // ---- write ---------------------------------------------------------------------
  const campus = {
    meta: {
      generatedAt: new Date().toISOString(),
      osmBase: osm.osm3s?.timestamp_osm_base ?? null,
      origin: ORIGIN,
      rotationDeg: ROTATION_DEG,
      playable: PLAYABLE,
      margin: MARGIN,
      attribution: {
        map: 'Map data © OpenStreetMap contributors, available under the Open Database License (ODbL).',
        elevation: 'Elevation: U.S. Geological Survey 3D Elevation Program (public domain), served by OpenTopoData.',
      },
    },
    buildings,
    paths,
    areas,
    barriers,
    waterways,
    trees,
    benches,
    lamps,
    pois,
    elevation,
  };
  await mkdir(path.dirname(OUT_FILE), { recursive: true });
  const body = JSON.stringify(campus);
  await writeFile(OUT_FILE, body);

  // ---- report --------------------------------------------------------------------
  const count = (list, key) => {
    const c = {};
    for (const item of list) c[item[key]] = (c[item[key]] || 0) + 1;
    return Object.entries(c).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(', ');
  };
  console.log(`\nWrote ${path.relative(ROOT, OUT_FILE)} (${(body.length / 1024).toFixed(0)} KB)`);
  console.log(`  buildings  ${buildings.length} (${buildings.filter((b) => b.name).length} named)`);
  console.log(`  paths      ${paths.length}: ${count(paths, 'kind')}`);
  console.log(`  areas      ${areas.length}: ${count(areas, 'kind')}`);
  console.log(`  barriers   ${barriers.length}: ${count(barriers, 'kind')}`);
  console.log(`  waterways  ${waterways.length}; trees ${trees.length}; benches ${benches.length}; lamps ${lamps.length}; pois ${pois.length}`);
  const hs = elevation.data;
  console.log(`  elevation  ${nx} x ${nz} grid, datum ${elevation.datum} m, relief ${Math.min(...hs)} .. ${Math.max(...hs)} m (${elevSource})`);
  const required = {
    w24025028: 'Sproul Hall',
    r21101411: 'Doe Memorial Library',
    w24024507: 'Campanile (Sather Tower)',
    w1410826203: 'Wheeler Hall',
    w24024509: 'South Hall',
    w24025428: 'MLK Student Union',
    w24024508: 'Bancroft Library',
    r18934: 'Dwinelle Hall',
  };
  for (const [id, label] of Object.entries(required)) {
    const b = buildings.find((x) => x.id === id);
    if (!b) {
      console.warn(`  MISSING building: ${label} (${id})`);
      continue;
    }
    const box = minAreaBox(b.ring);
    console.log(`  ${label.padEnd(26)} ${id.padEnd(12)} centre ${r2(box.cx)}, ${r2(box.cz)}  box ${box.w.toFixed(1)} x ${box.d.toFixed(1)}`);
  }
  for (const name of ['Memorial Glade', 'Lower Sproul Plaza', 'Dwinelle Plaza', 'Savio Steps']) {
    if (!areas.some((a) => a.name === name)) console.warn(`  MISSING area: ${name}`);
  }
  if (!pois.some((p) => p.name === 'Sather Gate')) console.warn('  MISSING poi: Sather Gate');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
