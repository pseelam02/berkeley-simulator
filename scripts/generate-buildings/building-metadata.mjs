/**
 * Writes research/buildings/<slug>/metadata.json for every researched subject: what is known
 * about it (from the map and LiDAR), how it is modelled in the game, and what of that is
 * measured, estimated or still missing. Also writes research/sources.json, the manifest of
 * every source that was used or assessed.
 *
 *   node scripts/generate-buildings/building-metadata.mjs
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { ROOT, toLatLon } from '../lib/frame.mjs';

const campus = JSON.parse(readFileSync(path.join(ROOT, 'src/game/world/data/campus.json'), 'utf8'));
const terrain = JSON.parse(readFileSync(path.join(ROOT, 'src/game/world/data/terrain.json'), 'utf8'));
const DATUM = terrain.datum;
const today = new Date().toISOString().slice(0, 10);
const r1 = (v) => Math.round(v * 10) / 10;

/**
 * How each subject is modelled. `level`:
 *   landmark  hand-built from measurements (the generic generator is skipped or overlaid)
 *   front     generic massing from LiDAR plus a hand-built principal front
 *   facade    generic massing from LiDAR with the building's own facade description
 *   site      an open space: ground, paving and planting from survey data, with authored features
 *   generic   generic massing and a family style only
 */
const SUBJECTS = [
  { slug: 'sather-gate', name: 'Sather Gate', osm: null, level: 'landmark', component: 'src/game/world/landmarks/SatherGate.tsx', at: [0.25, -0.75],
    measured: ['position of the gate line and bridge (LiDAR section; map node)', 'pier positions, pier and arch heights (LiDAR section through the gate)', 'bridge length, width and 1.5 m rise; creek bed 3.6 m below the deck (LiDAR profile)'],
    estimated: ['bronze ornament (drawn after photographs, not surveyed)', 'pier mouldings and lamp globes', 'balustrade baluster spacing'],
    missing: ['the four bronze relief panels on the piers', 'night lighting'] },
  { slug: 'campanile', name: 'The Campanile (Sather Tower)', osm: 'w24024507', level: 'landmark', component: 'src/game/world/landmarks/Campanile.tsx',
    measured: ['position and 6 degree rotation (map footprint, LiDAR)', 'shaft 33 ft square tapering to 30 ft 6 in at 189 ft 6 in; pyramid from 224 ft 2 in (1914 engineering description)', 'cornice 70.2 m, parapet 72.7 m, drum 76 m, obelisk tips 77.4 m, top 92.4 m above the podium (LiDAR)', 'podium level, stairs and esplanade levels (LiDAR profiles on both axes)', 'balustrade walls, stairs, walks, canopy plan, plane-tree grid (map)', 'clock numerals and hands (photograph)'],
    estimated: ['belfry levels between the 1914 figures (scaled from a telephoto photograph, about 0.5 m)', 'slit window levels', 'depth of the recessed centre panel', 'south stair width, north step width', 'lamp standard positions', 'size of the 4.0 Ball'],
    missing: ['appearance of the entrance canopy (no photograph found)', 'the carillon', 'lightning rods', 'the interior and the observation deck (not public data)'] },
  { slug: 'sproul-hall', name: 'Sproul Hall', osm: 'w24025028', level: 'landmark', component: 'src/game/world/landmarks/SproulHall.tsx',
    measured: ['H plan: main block, two cross wings, rear addition (map footprint, LiDAR roof outlines)', 'portico floor 3.35 m above the plaza; wing eaves, main cornice, attic and ridge levels (LiDAR)', 'profile of the Mario Savio Steps: three flights and two terraces (LiDAR section)', 'bay counts 4 + 3 + 4 and the lettering over the door (photographs)'],
    estimated: ['column diameter and spacing', 'window sizes', 'entablature depth', 'east (rear) window count'],
    missing: ['the Savio Steps marker', 'aerials on the roof', 'north and south ends in detail (not seen in any photograph)'] },
  { slug: 'sproul-plaza', name: 'Upper Sproul Plaza', osm: null, level: 'site', component: 'src/game/world/landmarks/SproulPlaza.tsx', at: [2, 85],
    measured: ['paving bands and their boundaries (LiDAR intensity, aerial photograph)', 'band grid of the brick square, 7.25 m (LiDAR intensity)', "Ludwig's Fountain position and diameter (LiDAR, aerial)", 'levels along the plaza: -0.8 m at Bancroft, +0.58 m at Sproul Hall, 0 at the gate (LiDAR)', 'kerb line and height of the east lawns (LiDAR cross-sections)', '38 plane trees at their mapped positions with LiDAR heights', 'Free Speech Monument position (aerial photograph, LiDAR intensity)'],
    estimated: ['Free Speech Monument diameter', 'bollard spacing', 'lamp positions along the east kerb', 'student tables (typical term-day scene)'],
    missing: ['Golden Bear Cafe canopy', 'stairs and ramp down to Lower Sproul as built in 2015', 'bins and newspaper racks'] },
  { slug: 'doe-library', name: 'Doe Memorial Library', osm: 'r21101411', level: 'front', component: 'src/game/world/landmarks/DoeLibrary.tsx',
    measured: ['footprint and roofs (map, LiDAR)', 'north front length 69.2 m (map; Howard gives 224 ft 6 in)', 'terrace level and depth; two curved flights dropping 1.74 m (LiDAR profile)', 'eave 16.6 m and ridge 22.25 m above the terrace (LiDAR)', '16 columns in the rhythm 2 | 4 | 2 | centre | 2 | 4 | 2; lettering on the frieze (photographs)'],
    estimated: ['basement 5.1 m and column top 14.3 m (scaled from a square-on photograph)', 'column diameter', 'recess that holds the steps', 'pavilion positions (aerial photograph, about 2 m)'],
    missing: ['south block detail and its glass pyramid', 'bronze lamp standards', 'terrace balustrade balusters', 'link to the Bancroft Library', 'interiors'] },
  { slug: 'wheeler-hall', name: 'Wheeler Hall', osm: 'w1410826203', level: 'front', component: 'src/game/world/landmarks/WheelerHall.tsx',
    measured: ['footprint and roofs (map, LiDAR)', 'door level 7.10 m and the fall of the ground along the front (LiDAR)', '6 columns, 7 bays, 9 doorways, 6 urns, no pediment (verified counts)'],
    estimated: ['all heights of the front (from photographs)', 'column spacing 3.5 m, pavilion width 5.8 m', 'door and window sizes'],
    missing: ['recessed centres of the east and west sides', 'dormers', 'north doors', 'capitals with garlands'] },
  { slug: 'south-hall', name: 'South Hall', osm: 'w24024509', level: 'front', component: 'src/game/world/landmarks/SouthHall.tsx',
    measured: ['footprint 45.7 x 17.7 m and roof heights (map, LiDAR)', 'lawn level at the entrance (LiDAR)'],
    estimated: ['door 3 m above the lawn, stair flights, porch', 'chimney and dormer sizes and positions (from the east-front photograph)'],
    missing: ['true mansard profile (the roof is drawn at the LiDAR pitch)', 'west side and south end (no usable photograph)', 'cast-iron relief panels', 'most of the 19 chimney stacks'] },
  { slug: 'bancroft-library', name: 'Bancroft Library', osm: 'w24024508', level: 'facade', component: 'src/game/world/campus/buildingStyles.ts',
    measured: ['footprint, roof parts and heights (map, LiDAR)'], estimated: ['bay width 3.45 m (18 bays on the east front)', 'window sizes'], missing: ['entrance steps and door surround', 'attic window rhythm (3 per 2 bays)'] },
  { slug: 'dwinelle-hall', name: 'Dwinelle Hall', osm: 'r18934', level: 'facade', component: 'src/game/world/campus/buildingStyles.ts',
    measured: ['footprint, roof parts and heights (map, LiDAR)'], estimated: ['window rhythm'], missing: ['east entrance front with its balcony', 'Ishi Court colours', 'glazed 1998 addition'] },
  { slug: 'mlk-student-union', name: 'Martin Luther King Jr. Student Union', osm: 'w24025428', level: 'facade', component: 'src/game/world/campus/buildingStyles.ts',
    measured: ['footprint, roof parts and heights (map, LiDAR)'], estimated: ['pier spacing, panel and glass proportions'], missing: ['wrap-around balcony and roof trellis', 'glass pavilion on Bancroft Way', 'west addition, outdoor stair and bridge to Eshleman'] },
  { slug: 'eshleman-hall', name: 'Eshleman Hall', osm: 'w417682513', level: 'facade', component: 'src/game/world/campus/buildingStyles.ts',
    measured: ['footprint, roof parts and heights (map, LiDAR)'], estimated: ['window bands'], missing: ['three glass boxes of the north face', 'portal to Bancroft Way', 'bridge to the Student Union'] },
  { slug: 'lower-sproul-plaza', name: 'Lower Sproul Plaza', osm: null, level: 'generic', component: null, at: [-70, 108],
    measured: ['ground levels (LiDAR)', 'paths and steps (map)'], estimated: [], missing: ['striped paving', 'planters and benches', 'the Golden Bear column', 'main stair and ramp'] },
  { slug: 'memorial-glade', name: 'Memorial Glade', osm: null, level: 'generic', component: null, at: [64, -324],
    measured: ['lawn outline (map)', 'ground levels (LiDAR)', 'trees at the edges (LiDAR)'], estimated: [], missing: ['Memorial Pool setting', 'brick terrace with the round skylight', 'bronze plaques'] },
];

const byId = new Map(campus.buildings.map((b) => [b.id, b]));
let written = 0;
for (const s of SUBJECTS) {
  const dir = path.join(ROOT, 'research/buildings', s.slug);
  if (!existsSync(dir)) continue;
  const b = s.osm ? byId.get(s.osm) : null;
  let centre = s.at ?? null;
  let footprint = null;
  let lidar = null;
  if (b) {
    const xs = b.ring.map((p) => p[0]);
    const zs = b.ring.map((p) => p[1]);
    centre = [r1((Math.min(...xs) + Math.max(...xs)) / 2), r1((Math.min(...zs) + Math.max(...zs)) / 2)];
    let area = 0;
    for (let i = 0; i < b.ring.length; i++) {
      const [x0, z0] = b.ring[i];
      const [x1, z1] = b.ring[(i + 1) % b.ring.length];
      area += x0 * z1 - x1 * z0;
    }
    footprint = { source: `OpenStreetMap ${s.osm[0] === 'w' ? 'way' : 'relation'} ${s.osm.slice(1)} (ODbL)`, vertices: b.ring.length, areaM2: Math.round(Math.abs(area) / 2), extentM: [r1(Math.max(...xs) - Math.min(...xs)), r1(Math.max(...zs) - Math.min(...zs))] };
    if (b.g) {
      lidar = {
        source: 'USGS 3DEP LiDAR CA_AlamedaCounty_2021_B21 (public domain)',
        groundNAVD88: [r1(b.g[0] + DATUM), r1(b.g[1] + DATUM)],
        eaveNAVD88: b.eave !== undefined ? r1(b.eave + DATUM) : null,
        topNAVD88: b.top !== undefined ? r1(b.top + DATUM) : null,
        eaveAboveLowGround: b.eave !== undefined ? r1(b.eave - b.g[0]) : null,
        topAboveLowGround: b.top !== undefined ? r1(b.top - b.g[0]) : null,
        roofParts: b.parts?.length ?? 0,
        tileShare: b.tile ?? null,
      };
    }
  }
  const refs = existsSync(path.join(dir, 'references')) ? readdirSync(path.join(dir, 'references')).filter((f) => /\.(jpe?g|png)$/i.test(f)) : [];
  const latLon = centre ? toLatLon(centre[0], centre[1]) : null;
  const meta = {
    name: s.name,
    slug: s.slug,
    osmId: s.osm,
    centre: centre ? { campusFrame: { x: centre[0], z: centre[1] }, wgs84: latLon ? { lat: +latLon.lat.toFixed(6), lon: +latLon.lon.toFixed(6) } : null } : null,
    footprint,
    lidar,
    model: { level: s.level, component: s.component, measured: s.measured, estimated: s.estimated, notYetModelled: s.missing },
    research: { notes: 'notes.md', measurements: existsSync(path.join(dir, 'measurements.json')) ? 'measurements.json' : null, referenceImages: refs.length, imageSources: existsSync(path.join(dir, 'references/sources.json')) ? 'references/sources.json' : null },
    updated: today,
  };
  writeFileSync(path.join(dir, 'metadata.json'), JSON.stringify(meta, null, 1) + '\n');
  written++;
}
console.log(`wrote metadata.json for ${written} subjects`);

// ---- source manifest ---------------------------------------------------------------------
const used = [
  { id: 'osm', name: 'OpenStreetMap (via the Overpass API)', url: 'https://www.openstreetmap.org/', licence: 'ODbL 1.0', used: true, role: 'building footprints, paths, steps, barriers, land cover, streams, mapped trees and furniture', stored: 'research/geographic/*.geojson', script: 'scripts/import-geographic-data/fetch-osm.mjs', accessed: campus.meta?.osmBase ?? today },
  { id: 'usgs-3dep-lidar', name: 'USGS 3DEP LiDAR, CA_AlamedaCounty_2021_B21 (Entwine point tiles)', url: 'https://s3-us-west-2.amazonaws.com/usgs-lidar-public/CA_AlamedaCo_3_2021/ept.json', licence: 'Public domain (U.S. Geological Survey)', used: true, role: 'terrain, building heights and roof shapes, trees, surface intensity, landmark sections', stored: 'not committed (scripts/.cache/lidar, about 1.7 GB); derived rasters not committed; derived JSON in research/geographic', script: 'scripts/process-elevation/fetch_lidar_ept.py', accessed: '2026-12-06' },
  { id: 'usgs-3dep-dem', name: 'USGS 3DEP 1 m DEM, USGS_1M_10_x56y420_CA_AlamedaCounty_2021_B21', url: 'https://www.usgs.gov/3d-elevation-program', licence: 'Public domain (U.S. Geological Survey)', used: true, role: 'bare-earth terrain; registration check of the LiDAR ground returns', stored: 'not committed (scripts/.cache)', script: 'scripts/process-elevation/rasterize_lidar.py', accessed: '2026-12-06' },
  { id: 'usgs-3dep-regional', name: 'USGS 3DEP elevation ImageServer', url: 'https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer', licence: 'Public domain (U.S. Geological Survey)', used: true, role: 'coarse regional heights for the distant backdrop', stored: 'src/game/world/data/terrain.json (regional grid)', script: 'scripts/generate-terrain/terrain.py', accessed: '2026-12-06' },
  { id: 'usgs-naip', name: 'USGS NAIP Plus orthoimagery (4 band)', url: 'https://imagery.nationalmap.gov/arcgis/rest/services/USGSNAIPPlus/ImageServer', licence: 'Public domain (USDA / USGS)', used: true, role: 'ground cover classes (lawn, planting, earth, paving), roof colours, tile detection, layout checks', stored: 'research/aerial/*.jpg (reduced); tiles not committed', script: 'scripts/import-geographic-data/fetch_aerial.py', accessed: '2026-12-06' },
  { id: 'ambientcg', name: 'ambientCG surface textures', url: 'https://ambientcg.com/', licence: 'CC0 1.0', used: true, role: 'photographic textures for lawn, earth, asphalt, concrete, pavers, brick, roof tile', stored: 'src/assets/textures; research/licenses/textures.json', script: 'scripts/optimize-assets/fetch_textures.py', accessed: '2026-12-06' },
  { id: 'commons', name: 'Wikimedia Commons, Flickr (via Openverse), Internet Archive, Library of Congress', url: 'https://commons.wikimedia.org/', licence: 'per image: public domain, CC0, CC BY or CC BY-SA (recorded per image)', used: true, role: 'reference photographs for landmarks; used for comparison only, never as textures', stored: 'research/buildings/*/references with sources.json', script: null, accessed: '2026-12-06' },
];
const survey = JSON.parse(readFileSync(path.join(ROOT, 'research/_survey/sources-survey.json'), 'utf8'));
const manifest = {
  generated: today,
  note: 'Sources used by the pipeline, then every source that was assessed for the project with what was found there. "status" is what happened when the URL was requested on the date given.',
  used,
  assessed: survey.map((s) => ({ name: s.name, url: s.url, accessed: s.accessed, status: s.status, httpStatus: s.http_status ?? null, licence: s.licence ?? s.license ?? null, whatIsThere: s.what_is_there ?? null, usableFor: s.usable_for_project ?? null, limits: s.limitations ?? s.restrictions ?? null })),
};
writeFileSync(path.join(ROOT, 'research/sources.json'), JSON.stringify(manifest, null, 1) + '\n');
console.log(`wrote research/sources.json (${used.length} used, ${manifest.assessed.length} assessed)`);
