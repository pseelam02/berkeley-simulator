#!/usr/bin/env node
/**
 * Step 3 of the geographic pipeline: assemble src/game/world/data/campus.json,
 * the single vector dataset the game loads.
 *
 * Inputs (all produced by earlier steps and committed under research/geographic/):
 *   *.geojson               OpenStreetMap extract   (scripts/import-geographic-data/fetch-osm.mjs)
 *   building-massing.json   LiDAR roof and ground measurements per footprint (scripts/process-elevation/buildings.py)
 *   trees-lidar.json        individual trees from the LiDAR canopy model      (scripts/process-elevation/trees.py)
 *   creek-profile.json      streams snapped to the real channel               (scripts/process-elevation/creek.py)
 *
 * The frame (origin, rotation, extent) comes from shared/frame.json. Heights
 * in the output are metres relative to the datum in terrain.json (the ground at
 * Sather Gate), like every y coordinate in the game.
 *
 *   npm run campus:data
 */
import { existsSync, readFileSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { EXTENT as EXT, FRAME, ORIGIN, ROOT, toLocal } from './lib/frame.mjs';

const GEO = path.join(ROOT, 'research/geographic');
const OUT_FILE = path.join(ROOT, 'src/game/world/data/campus.json');
const r2 = (v) => Math.round(v * 100) / 100;
const r1 = (v) => Math.round(v * 10) / 10;
const readJson = (file) => JSON.parse(readFileSync(file, 'utf8'));
const geo = (name) => readJson(path.join(GEO, `${name}.geojson`));
const num = (v) => {
  if (v == null) return undefined;
  const n = parseFloat(String(v).replace(',', '.'));
  return Number.isFinite(n) ? n : undefined;
};

// ---------------------------------------------------------------------------
// Geometry helpers
// ---------------------------------------------------------------------------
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

const local = (coords) => coords.map(([lon, lat]) => toLocal({ lat, lon }));

function ringOf(coords) {
  const pts = simplify(local(coords), true);
  if (pts.length < 3) return null;
  if (signedArea(pts) < 0) pts.reverse(); // normalise winding: positive area in (x, z)
  return pts.map(([x, z]) => [r2(x), r2(z)]);
}

/** [{ ring, holes }] for a Polygon or MultiPolygon geometry. */
function polygonsOf(geometry) {
  const polys = geometry.type === 'MultiPolygon' ? geometry.coordinates : geometry.type === 'Polygon' ? [geometry.coordinates] : [];
  return polys.map((rings) => ({ ring: ringOf(rings[0]), holes: rings.slice(1).map(ringOf).filter(Boolean) }));
}

const centroid = (ring) => [ring.reduce((s, p) => s + p[0], 0) / ring.length, ring.reduce((s, p) => s + p[1], 0) / ring.length];
const inExt = ([x, z], pad = 0) => x >= EXT.minX - pad && x <= EXT.maxX + pad && z >= EXT.minZ - pad && z <= EXT.maxZ + pad;
const ringTouchesExt = (ring) => ring.some((p) => inExt(p)) || inExt(centroid(ring));

/** Liang-Barsky clip of a polyline against the extent. */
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
    let visible = true;
    for (const [p, q] of [[-dx, x0 - EXT.minX], [dx, EXT.maxX - x0], [-dz, z0 - EXT.minZ], [dz, EXT.maxZ - z0]]) {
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

const osmId = (t, k = 0) => t['@id'].replace('way/', 'w').replace('relation/', 'r').replace('node/', 'n') + (k ? `.${k}` : '');

// ---------------------------------------------------------------------------
async function main() {
  console.log('Berkeley Simulator: assembling campus data');
  const terrain = readJson(path.join(ROOT, 'src/game/world/data/terrain.json'));
  const DATUM = terrain.datum;
  const rel = (elev) => r2(elev - DATUM);
  const massingFile = readJson(path.join(GEO, 'building-massing.json'));
  const massing = massingFile.buildings;
  const footprints = geo('building-footprints');
  const osmBase = /as of ([0-9TZ:\-]+)/.exec(footprints.note || '')?.[1] ?? null;

  // ---- buildings -----------------------------------------------------------
  const buildings = [];
  let withLidar = 0;
  for (const f of footprints.features) {
    const t = f.properties;
    if (!t.building || t.building === 'no' || t.building === 'roof') continue;
    if (t.location === 'underground' || num(t.layer) < 0 || t.tunnel) continue;
    polygonsOf(f.geometry).forEach((poly, k) => {
      if (!poly.ring || !ringTouchesExt(poly.ring)) return;
      if (Math.abs(signedArea(poly.ring)) < 6) return;
      const b = { id: osmId(t, k), type: t.building, ring: poly.ring };
      if (poly.holes.length) b.holes = poly.holes;
      if (t.name) b.name = t.name;
      if (num(t['building:levels']) !== undefined) b.levels = num(t['building:levels']);
      if (num(t.height) !== undefined) b.height = num(t.height);
      if (t['roof:shape']) b.roof = t['roof:shape'];
      if (t['building:colour']) b.colour = t['building:colour'];
      if (t['building:material']) b.material = t['building:material'];
      if (t.amenity) b.amenity = t.amenity;
      if (t.start_date) b.year = num(t.start_date);
      const m = massing[b.id];
      if (m) {
        b.g = [rel(m.ground[0]), rel(m.ground[2])];
        if (m.parts?.length) {
          withLidar++;
          b.eave = rel(m.eave);
          b.top = rel(m.top);
          b.parts = m.parts.map((p) => {
            const q = { ring: p.ring, top: rel(p.top) };
            if (p.holes) q.holes = p.holes;
            if (p.eave !== undefined) {
              q.eave = rel(p.eave);
              q.ridge = rel(p.ridge);
              q.pitch = p.pitchDeg;
            }
            return q;
          });
          for (const q of b.parts) if (signedArea(q.ring) < 0) q.ring.reverse();
        }
        if (m.roofRgb) b.roofRgb = m.roofRgb;
        if (m.tileShare !== undefined) b.tile = m.tileShare;
      }
      buildings.push(b);
    });
  }

  // ---- paths ---------------------------------------------------------------
  const PATH_KINDS = new Set([
    'footway', 'path', 'pedestrian', 'steps', 'cycleway', 'service', 'unclassified', 'residential', 'living_street',
    'tertiary', 'tertiary_link', 'secondary', 'secondary_link', 'primary', 'primary_link',
  ]);
  const paths = [];
  const areas = [];
  const pushArea = (f, kind, extra = {}) => {
    const t = f.properties;
    polygonsOf(f.geometry).forEach((poly, k) => {
      if (!poly.ring || !ringTouchesExt(poly.ring)) return;
      const a = { id: osmId(t, k), kind, ring: poly.ring, ...extra };
      if (poly.holes.length) a.holes = poly.holes;
      if (t.name) a.name = t.name;
      if (t.surface) a.surface = t.surface;
      areas.push(a);
    });
  };
  for (const f of [...geo('roads').features, ...geo('pathways').features]) {
    const t = f.properties;
    const g = f.geometry;
    if (g.type !== 'LineString' || !PATH_KINDS.has(t.highway)) continue;
    const closed = g.coordinates.length > 3 && g.coordinates[0][0] === g.coordinates.at(-1)[0] && g.coordinates[0][1] === g.coordinates.at(-1)[1];
    if (t.area === 'yes' && closed && (t.highway === 'pedestrian' || t.highway === 'footway')) {
      pushArea({ properties: t, geometry: { type: 'Polygon', coordinates: [g.coordinates] } }, 'plaza');
      continue;
    }
    const indoor = t.indoor === 'yes' || t.highway === 'corridor' || (t.level && t.level !== '0');
    const buried = (t.tunnel && t.tunnel !== 'building_passage') || num(t.layer) < 0;
    if (indoor || buried || t.access === 'no') continue;
    for (const pts of clipPolyline(local(g.coordinates))) {
      const p = { id: osmId(t), kind: t.highway, pts };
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
      if (t.handrail === 'yes' || t['handrail:center'] === 'yes') p.rail = 1;
      paths.push(p);
    }
  }

  // ---- areas ---------------------------------------------------------------
  const seenArea = new Set();
  for (const f of [...geo('vegetation').features, ...geo('land-cover-other').features, ...geo('waterways').features]) {
    const t = f.properties;
    if (f.geometry.type !== 'Polygon' && f.geometry.type !== 'MultiPolygon') continue;
    if (seenArea.has(t['@id'])) continue;
    seenArea.add(t['@id']);
    if (t.landuse === 'grass' || t.landuse === 'recreation_ground' || t.landuse === 'village_green' || t.leisure === 'park' || t.natural === 'grassland' || t.landuse === 'meadow') pushArea(f, 'grass');
    else if (t.leisure === 'garden' || t.landuse === 'flowerbed') pushArea(f, 'garden');
    else if (t.leisure === 'pitch') pushArea(f, 'pitch', t.sport ? { sport: t.sport } : {});
    else if (t.natural === 'wood' || t.landuse === 'forest') pushArea(f, 'wood');
    else if (t.natural === 'scrub' || t.natural === 'shrubbery') pushArea(f, 'scrub');
    else if (t.natural === 'water') pushArea(f, 'water');
    else if (t.leisure === 'swimming_pool') pushArea(f, 'pool');
    else if (t.amenity === 'fountain') pushArea(f, 'fountain');
    else if (t.man_made === 'planter') pushArea(f, 'planter');
    else if (t.landuse === 'construction') pushArea(f, 'construction');
    else if (t.amenity === 'parking' && t.parking !== 'underground' && t.parking !== 'multi-storey') pushArea(f, 'parking');
    else if (t.leisure === 'track') pushArea(f, 'track');
  }

  // ---- barriers --------------------------------------------------------------
  const barriers = [];
  for (const f of geo('barriers').features) {
    const t = f.properties;
    if (!['wall', 'retaining_wall', 'hedge', 'fence', 'guard_rail', 'chain'].includes(t.barrier)) continue;
    const coords = f.geometry.type === 'Polygon' ? f.geometry.coordinates[0] : f.geometry.type === 'LineString' ? f.geometry.coordinates : null;
    if (!coords) continue;
    for (const pts of clipPolyline(local(coords))) {
      const b = { kind: t.barrier, pts };
      if (num(t.height) !== undefined) b.height = num(t.height);
      if (t.material) b.material = t.material;
      barriers.push(b);
    }
  }

  // ---- streams ---------------------------------------------------------------
  const creek = existsSync(path.join(GEO, 'creek-profile.json')) ? readJson(path.join(GEO, 'creek-profile.json')).streams : {};
  const waterways = [];
  for (const f of geo('waterways').features) {
    const t = f.properties;
    if (f.geometry.type !== 'LineString' || !t.waterway || t.tunnel || num(t.layer) < 0) continue;
    const id = osmId(t);
    const prof = creek[id];
    if (prof) {
      waterways.push({ id, name: prof.name, kind: t.waterway, pts: prof.pts.map(([x, z]) => [x, z]), bed: prof.pts.map((p) => rel(p[2])) });
    } else {
      for (const pts of clipPolyline(local(f.geometry.coordinates))) waterways.push({ id, name: t.name || '', kind: t.waterway, pts });
    }
  }

  // ---- trees (LiDAR positions and sizes, species from the map where known) -------
  const osmTrees = [];
  const groves = [];
  for (const f of geo('vegetation').features) {
    const t = f.properties;
    if (t.natural === 'tree' && f.geometry.type === 'Point') {
      const [x, z] = toLocal({ lon: f.geometry.coordinates[0], lat: f.geometry.coordinates[1] });
      const text = `${t.genus || ''} ${t.species || ''} ${t['species:en'] || ''} ${t.name || ''}`.toLowerCase();
      let kind = -1;
      if (/platanus|plane|sycamore/.test(text)) kind = 2;
      else if (/sequoia|pinus|cedrus|redwood|pine|cedar|cypress|taxodium|pseudotsuga|picea|abies/.test(text) || t.leaf_type === 'needleleaved') kind = 1;
      else if (/eucalyptus/.test(text)) kind = 3;
      else if (/quercus|oak/.test(text)) kind = 4;
      osmTrees.push({ x, z, kind, used: false });
    } else if ((t.natural === 'wood' || t.landuse === 'forest') && /eucalyptus/i.test(t.name || '')) {
      for (const poly of polygonsOf(f.geometry)) if (poly.ring) groves.push({ kind: 3, ring: poly.ring });
    }
  }
  const lidarTrees = readJson(path.join(GEO, 'trees-lidar.json')).trees.filter(([x, z]) => inExt([x, z], -1));
  // A canopy top is not where the trunk stands, and a mapped tree is. Pair each mapped tree with
  // the nearest canopy top (one to one, closest pairs first): the tree then stands at its mapped
  // spot with the height and crown width the LiDAR measured. This keeps formal rows straight.
  const pairs = [];
  lidarTrees.forEach(([x, z], li) => {
    osmTrees.forEach((o, oi) => {
      const d = Math.hypot(o.x - x, o.z - z);
      if (d < 4.5) pairs.push({ d, li, oi });
    });
  });
  pairs.sort((a, b) => a.d - b.d);
  const trunkOf = new Map();
  for (const { li, oi } of pairs) {
    if (trunkOf.has(li) || osmTrees[oi].used) continue;
    osmTrees[oi].used = true;
    trunkOf.set(li, osmTrees[oi]);
  }
  const anchored = osmTrees.filter((o) => o.used);
  const trees = [];
  let moved = 0;
  let merged = 0;
  lidarTrees.forEach(([lx, lz, h, r, fullness], li) => {
    const trunk = trunkOf.get(li);
    // A second canopy top right beside a mapped trunk is another limb of that same tree.
    if (!trunk && anchored.some((o) => Math.hypot(o.x - lx, o.z - lz) < 2.5)) {
      merged++;
      return;
    }
    const x = trunk ? trunk.x : lx;
    const z = trunk ? trunk.z : lz;
    if (trunk) moved++;
    let kind = trunk && trunk.kind >= 0 ? trunk.kind : 0;
    if (kind === 0) {
      const grove = groves.find((g) => pointInRing([x, z], g.ring));
      if (grove && h > 22) kind = grove.kind;
      // Tall, narrow and pointed crowns are conifers (on this campus, mostly coast redwoods).
      else if (h >= 15 && fullness < 0.64 && r / h < 0.3) kind = 1;
    }
    trees.push([r1(x), r1(z), r1(h), r1(r), kind]);
  });
  // Mapped trees the canopy model missed (small or pollarded) are added at their mapped spot.
  let added = 0;
  for (const o of osmTrees) {
    if (o.used || !inExt([o.x, o.z], -1)) continue;
    trees.push([r1(o.x), r1(o.z), o.kind === 2 ? 7 : 8, o.kind === 2 ? 3 : 3.5, Math.max(0, o.kind)]);
    added++;
  }

  // ---- point features --------------------------------------------------------
  const benches = [];
  const lamps = [];
  const pois = [];
  const furniture = { bollards: [], bikeParking: [], bins: [], phones: [], busStops: [], water: [], flagpoles: [], boards: [], tables: [], hydrants: [] };
  const seenNode = new Set();
  for (const f of geo('street-furniture').features) {
    const t = f.properties;
    if (f.geometry.type !== 'Point' || seenNode.has(t['@id'])) continue;
    seenNode.add(t['@id']);
    const p = toLocal({ lon: f.geometry.coordinates[0], lat: f.geometry.coordinates[1] });
    if (!inExt(p)) continue;
    const x = r2(p[0]);
    const z = r2(p[1]);
    const indoor = t.indoor === 'yes' || (t.level && t.level !== '0') || t['level:ref'] || t.location === 'indoor';
    if (indoor) continue;
    if (t.amenity === 'bench') {
      const dirMap = { N: 0, NE: 45, E: 90, SE: 135, S: 180, SW: 225, W: 270, NW: 315 };
      const dir = t.direction in dirMap ? dirMap[t.direction] : num(t.direction);
      benches.push([x, z, dir === undefined ? -1 : Math.round(dir)]);
    } else if (t.highway === 'street_lamp') lamps.push([x, z]);
    else if (t.barrier === 'bollard') furniture.bollards.push([x, z]);
    else if (t.amenity === 'bicycle_parking') furniture.bikeParking.push([x, z, Math.min(40, num(t.capacity) ?? 8)]);
    else if (t.amenity === 'waste_basket' || t.amenity === 'recycling') furniture.bins.push([x, z, t.amenity === 'recycling' ? 1 : 0]);
    else if (t.emergency === 'phone') furniture.phones.push([x, z]);
    else if (t.highway === 'bus_stop') furniture.busStops.push([x, z]);
    else if (t.amenity === 'drinking_water') furniture.water.push([x, z]);
    else if (t.man_made === 'flagpole') furniture.flagpoles.push([x, z]);
    else if (t.emergency === 'fire_hydrant') furniture.hydrants.push([x, z]);
    else if (t.leisure === 'picnic_table') furniture.tables.push([x, z]);
    else if (t.tourism === 'information' && (t.information === 'map' || t.information === 'board')) furniture.boards.push([x, z, t.information === 'map' ? 1 : 0]);
    else if (t.amenity === 'fountain') pois.push({ kind: 'fountain', name: t.name || '', x, z });
    else if (t.man_made === 'gate' || (t.historic === 'monument' && /gate/i.test(t.name || ''))) pois.push({ kind: 'gate', name: t.name || '', x, z });
    else if (t.tourism === 'artwork' && ['statue', 'sculpture', 'bust', 'installation'].includes(t.artwork_type)) pois.push({ kind: 'artwork', sub: t.artwork_type, name: t.name || '', x, z });
    else if (t.tourism === 'viewpoint') pois.push({ kind: 'viewpoint', name: t.name || '', x, z });
  }
  for (const f of geo('land-cover-other').features) {
    const t = f.properties;
    if (f.geometry.type !== 'Point') continue;
    const p = toLocal({ lon: f.geometry.coordinates[0], lat: f.geometry.coordinates[1] });
    if (!inExt(p)) continue;
    if (t.historic === 'monument' || t.historic === 'memorial') pois.push({ kind: /gate/i.test(t.name || '') ? 'gate' : 'memorial', name: t.name || '', x: r2(p[0]), z: r2(p[1]) });
  }
  const entrances = [];
  for (const f of geo('building-entrances').features) {
    const t = f.properties;
    if (f.geometry.type !== 'Point' || !t.entrance || t.entrance === 'emergency' || t.entrance === 'exit') continue;
    if (t.level && t.level !== '0' && t.level !== '1') continue;
    const p = toLocal({ lon: f.geometry.coordinates[0], lat: f.geometry.coordinates[1] });
    if (inExt(p)) entrances.push([r2(p[0]), r2(p[1]), t.entrance === 'main' ? 1 : 0]);
  }

  // ---- write ---------------------------------------------------------------------
  const campus = {
    meta: {
      version: 2,
      generatedAt: new Date().toISOString(),
      osmBase,
      origin: { lat: ORIGIN.lat, lon: ORIGIN.lon },
      rotationDeg: FRAME.rotationDeg,
      extent: EXT,
      datum: DATUM,
      registration: massingFile.registration,
      attribution: {
        map: 'Map data © OpenStreetMap contributors, available under the Open Database License (ODbL).',
        elevation: 'Terrain, building heights and trees: U.S. Geological Survey 3D Elevation Program, CA_AlamedaCounty_2021_B21 LiDAR (public domain).',
        imagery: 'Ground cover and roof colours derived from USDA NAIP orthoimagery via the USGS National Map (public domain).',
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
    entrances,
    furniture,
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
  console.log(`\nWrote ${path.relative(ROOT, OUT_FILE)} (${(body.length / 1024).toFixed(0)} KB), OSM data as of ${osmBase}`);
  console.log(`  buildings  ${buildings.length} (${buildings.filter((b) => b.name).length} named, ${withLidar} with LiDAR massing, ${buildings.reduce((s, b) => s + (b.parts?.length ?? 0), 0)} roof parts)`);
  console.log(`  paths      ${paths.length}: ${count(paths, 'kind')}`);
  console.log(`  areas      ${areas.length}: ${count(areas, 'kind')}`);
  console.log(`  barriers   ${barriers.length}: ${count(barriers, 'kind')}`);
  console.log(`  trees      ${trees.length} (${moved} stand at mapped trunks, ${merged} extra tops merged, ${added} from the map only): broadleaf ${trees.filter((t) => t[4] === 0).length}, conifer ${trees.filter((t) => t[4] === 1).length}, plane ${trees.filter((t) => t[4] === 2).length}, eucalyptus ${trees.filter((t) => t[4] === 3).length}, oak ${trees.filter((t) => t[4] === 4).length}`);
  console.log(`  streams ${waterways.length}; benches ${benches.length}; lamps ${lamps.length}; pois ${pois.length}; entrances ${entrances.length}; ${Object.entries(furniture).map(([k, v]) => `${k} ${v.length}`).join(', ')}`);
  const required = {
    w24025028: 'Sproul Hall', r21101411: 'Doe Memorial Library', w24024507: 'Campanile (Sather Tower)', w1410826203: 'Wheeler Hall',
    w24024509: 'South Hall', w24025428: 'MLK Student Union', w24024508: 'Bancroft Library', r18934: 'Dwinelle Hall',
  };
  for (const [id, label] of Object.entries(required)) {
    const b = buildings.find((x) => x.id === id);
    if (!b) console.warn(`  MISSING building: ${label} (${id})`);
    else console.log(`  ${label.padEnd(26)} ${id.padEnd(12)} ground ${b.g?.[0]} .. ${b.g?.[1]}, eave ${b.eave}, top ${b.top}, ${b.parts?.length ?? 0} parts`);
  }
  if (!pois.some((p) => p.name === 'Sather Gate')) console.warn('  MISSING poi: Sather Gate');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
