#!/usr/bin/env node
/**
 * Step 1 of the geographic pipeline: download OpenStreetMap data for the
 * campus extent (shared/frame.json) and save it
 *
 *   - raw, per theme, in scripts/.cache/osm/ (not committed), and
 *   - as GeoJSON in research/geographic/ (committed; open it in QGIS or geojson.io).
 *
 * The request is split into four themed queries so no single one is heavy.
 *
 *   node scripts/import-geographic-data/fetch-osm.mjs [--refresh]
 */
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { EXTENT, ROOT, latLonBounds } from '../lib/frame.mjs';
import { cachedJson, fetchOverpass } from '../lib/overpass.mjs';

const REFRESH = process.argv.includes('--refresh');
const OUT = path.join(ROOT, 'research/geographic');
const b = latLonBounds(EXTENT, 40);
const BBOX = `${b.south.toFixed(5)},${b.west.toFixed(5)},${b.north.toFixed(5)},${b.east.toFixed(5)}`;
const head = `[out:json][timeout:180][bbox:${BBOX}];`;

export const THEMES = {
  buildings: `${head}
(
  nwr["building"];
  nwr["building:part"];
  node["entrance"];
  node["door"];
);
out body geom;`,
  ways: `${head}
(
  way["highway"];
  way["waterway"];
  way["barrier"];
  way["railway"];
  node["highway"~"^(crossing|bus_stop|street_lamp|traffic_signals|stop|elevator)$"];
);
out body geom;`,
  land: `${head}
(
  nwr["landuse"];
  nwr["leisure"];
  nwr["natural"];
  nwr["amenity"~"^(university|fountain|parking|bicycle_parking|theatre|cafe|restaurant|library)$"];
  way["man_made"];
  way["place"];
  nwr["historic"];
  way["area:highway"];
);
out body geom;`,
  points: `${head}
(
  node["amenity"~"^(bench|waste_basket|recycling|bicycle_parking|drinking_water|fountain|clock|post_box|telephone|vending_machine|bicycle_repair_station|shelter)$"];
  node["barrier"];
  node["man_made"];
  node["tourism"];
  node["emergency"];
  node["public_transport"];
  node["information"];
  node["advertising"];
  node["leisure"];
);
out body geom;`,
};

// ---- GeoJSON conversion -----------------------------------------------------
const closed = (g) => g.length > 3 && g[0].lat === g[g.length - 1].lat && g[0].lon === g[g.length - 1].lon;
const coords = (g) => g.map((p) => [+p.lon.toFixed(7), +p.lat.toFixed(7)]);

/** Join the member ways of a multipolygon role into closed rings. */
function assemble(ways) {
  const segs = ways.map((w) => w.slice());
  const rings = [];
  while (segs.length) {
    let ring = segs.shift();
    let grew = true;
    while (!closed(ring) && grew) {
      grew = false;
      for (let i = 0; i < segs.length; i++) {
        const s = segs[i];
        const end = ring[ring.length - 1];
        const same = (a, c) => a.lat === c.lat && a.lon === c.lon;
        if (same(s[0], end)) ring = ring.concat(s.slice(1));
        else if (same(s[s.length - 1], end)) ring = ring.concat(s.slice(0, -1).reverse());
        else continue;
        segs.splice(i, 1);
        grew = true;
        break;
      }
    }
    if (closed(ring)) rings.push(ring);
  }
  return rings;
}

const AREA_KEYS = ['building', 'building:part', 'landuse', 'leisure', 'natural', 'amenity', 'man_made', 'place', 'historic', 'area:highway'];
function isArea(el) {
  const t = el.tags || {};
  if (t.area === 'no') return false;
  if (t.area === 'yes') return true;
  if (t.natural === 'tree_row' || t.natural === 'cliff' || t.natural === 'ridge') return false;
  if (t.barrier || t.waterway) return false;
  if (t.highway) return false;
  return AREA_KEYS.some((k) => t[k]);
}

export function toFeatures(el) {
  const props = { '@id': `${el.type}/${el.id}`, ...(el.tags || {}) };
  if (el.type === 'node') {
    return [{ type: 'Feature', properties: props, geometry: { type: 'Point', coordinates: [+el.lon.toFixed(7), +el.lat.toFixed(7)] } }];
  }
  if (el.type === 'way' && el.geometry) {
    if (closed(el.geometry) && isArea(el)) {
      return [{ type: 'Feature', properties: props, geometry: { type: 'Polygon', coordinates: [coords(el.geometry)] } }];
    }
    return [{ type: 'Feature', properties: props, geometry: { type: 'LineString', coordinates: coords(el.geometry) } }];
  }
  if (el.type === 'relation' && el.members) {
    const outers = assemble(el.members.filter((m) => m.type === 'way' && m.geometry && m.role !== 'inner').map((m) => m.geometry));
    const inners = assemble(el.members.filter((m) => m.type === 'way' && m.geometry && m.role === 'inner').map((m) => m.geometry));
    if (!outers.length) return [];
    const inside = (pt, ring) => {
      let c = false;
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const a = ring[i];
        const d = ring[j];
        if (a.lat > pt.lat !== d.lat > pt.lat && pt.lon < ((d.lon - a.lon) * (pt.lat - a.lat)) / (d.lat - a.lat) + a.lon) c = !c;
      }
      return c;
    };
    const polys = outers.map((o) => [coords(o), ...inners.filter((h) => inside(h[0], o)).map(coords)]);
    return [{ type: 'Feature', properties: props, geometry: polys.length === 1 ? { type: 'Polygon', coordinates: polys[0] } : { type: 'MultiPolygon', coordinates: polys } }];
  }
  return [];
}

async function writeGeoJson(name, features, note) {
  const fc = {
    type: 'FeatureCollection',
    name,
    note,
    licence: 'Map data (c) OpenStreetMap contributors, Open Database License (ODbL) 1.0. https://www.openstreetmap.org/copyright',
    features,
  };
  await mkdir(OUT, { recursive: true });
  const body = JSON.stringify(fc);
  await writeFile(path.join(OUT, `${name}.geojson`), body);
  console.log(`  wrote      research/geographic/${name}.geojson  ${features.length} features, ${(body.length / 1024).toFixed(0)} KB`);
}

export async function loadOsm(refresh = false) {
  const out = {};
  for (const [theme, query] of Object.entries(THEMES)) {
    out[theme] = await cachedJson(`osm/${theme}.json`, () => fetchOverpass(query), refresh);
  }
  return out;
}

async function main() {
  console.log(`OpenStreetMap import, bbox ${BBOX}`);
  const osm = await loadOsm(REFRESH);
  const all = (theme) => osm[theme].elements;
  const feats = (els) => els.flatMap(toFeatures);
  const has = (key, re) => (el) => el.tags && el.tags[key] !== undefined && (!re || re.test(el.tags[key]));
  const base = Object.values(osm).map((o) => o.osm3s?.timestamp_osm_base).filter(Boolean).sort()[0];
  const note = `Extract for the Berkeley Simulator campus extent. OSM data as of ${base}.`;

  const ROAD = /^(motorway|trunk|primary|secondary|tertiary|unclassified|residential|living_street|service|.*_link)$/;
  await writeGeoJson('building-footprints', feats(all('buildings').filter((e) => e.type !== 'node' && has('building')(e))), note);
  await writeGeoJson('building-parts', feats(all('buildings').filter((e) => e.type !== 'node' && has('building:part')(e) && !has('building')(e))), note);
  await writeGeoJson('building-entrances', feats(all('buildings').filter((e) => e.type === 'node')), note);
  await writeGeoJson('roads', feats(all('ways').filter((e) => e.type === 'way' && has('highway', ROAD)(e))), note);
  await writeGeoJson('pathways', feats(all('ways').filter((e) => e.type === 'way' && has('highway')(e) && !ROAD.test(e.tags.highway))), note);
  await writeGeoJson('waterways', feats([...all('ways').filter(has('waterway')), ...all('land').filter(has('natural', /^water$/))]), note);
  await writeGeoJson('barriers', feats(all('ways').filter((e) => e.type === 'way' && has('barrier')(e))), note);
  await writeGeoJson(
    'vegetation',
    feats(all('land').filter((e) => has('natural', /^(tree|tree_row|wood|scrub|shrubbery|grassland)$/)(e) || has('landuse', /^(grass|forest|flowerbed|meadow|village_green|recreation_ground)$/)(e) || has('leisure', /^(garden|park|pitch)$/)(e))),
    note,
  );
  await writeGeoJson('land-cover-other', feats(all('land').filter((e) => e.type !== 'node' && !has('amenity', /^university$/)(e))), note);
  await writeGeoJson('campus-boundaries', feats(all('land').filter(has('amenity', /^university$/))), note);
  await writeGeoJson('street-furniture', feats([...all('points'), ...all('ways').filter((e) => e.type === 'node')]), note);
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname)) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
