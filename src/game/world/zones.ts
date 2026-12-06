/**
 * Names the place a point is in, for the HUD's location badge.
 *
 * Most names come straight from the map data (named lawns, plazas, paths and
 * buildings), so new areas are labelled automatically. A few hand-authored
 * zones cover the landmarks. To add one, append to AUTHORED.
 */
import { WORLD } from '../../../shared/constants';
import { campus } from './data/campus';
import type { Pt } from './data/types';
import { distToPolyline, distToRing, pointInPolygon, pointInRing, rectRing, ringBounds, type Bounds } from './geo';
import { pathWidth } from './campus/pathStyle';
import {
  BUILDING,
  BUILDING_NAME_OVERRIDES,
  CAMPANILE_TERRACE_RING,
  DOE_FORECOURT_RING,
  HIDDEN_BUILDINGS,
  LUDWIGS_FOUNTAIN,
  SAVIO_STEPS,
  SPROUL_PLAZA_RING,
} from './sites';

interface Zone {
  name: string;
  contains: (x: number, z: number) => boolean;
}

const inRing = (ring: Pt[]) => (x: number, z: number) => pointInRing(x, z, ring);
const within = (cx: number, cz: number, r: number) => (x: number, z: number) => Math.hypot(x - cx, z - cz) <= r;

const EDGE = 2.5;
const B = WORLD.playable;

/** Checked in order; the first match wins. */
const AUTHORED: Zone[] = [
  // The playable area ends at an invisible boundary; say so rather than leave the player guessing.
  { name: 'Edge of the simulated campus', contains: (x, z) => x < B.minX + EDGE || x > B.maxX - EDGE || z < B.minZ + EDGE || z > B.maxZ - EDGE },
  { name: 'Sather Gate', contains: (x, z) => Math.abs(x) < 12 && z > -6 && z < 9 },
  { name: 'Sather Gate Bridge', contains: (x, z) => Math.abs(x) < 8 && z <= -6 && z > -30 },
  { name: "Ludwig's Fountain", contains: within(LUDWIGS_FOUNTAIN.x, LUDWIGS_FOUNTAIN.z, LUDWIGS_FOUNTAIN.radius + 3) },
  { name: 'Savio Steps', contains: (x, z) => x > SAVIO_STEPS.x0 - 3 && x < SAVIO_STEPS.x1 && z > SAVIO_STEPS.minZ - 2 && z < SAVIO_STEPS.maxZ + 2 },
  { name: 'Sproul Hall', contains: inRing(rectRing(SAVIO_STEPS.x1, 56, 40, 104)) },
  { name: 'Upper Sproul Plaza', contains: (x, z) => pointInRing(x, z, SPROUL_PLAZA_RING) || (x > -21 && x < 18 && z > 1 && z < 168) },
  { name: 'Bancroft & Telegraph', contains: (x, z) => z >= 168 && Math.abs(x) < 16 },
  { name: 'The Campanile', contains: inRing(CAMPANILE_TERRACE_RING) },
  { name: 'Campanile Esplanade', contains: (x, z) => x > 146 && x < 194 && z > -248 && z < -190 },
  { name: 'Doe Memorial Library', contains: inRing(DOE_FORECOURT_RING) },
];

const LANDMARK_NAMES: Record<string, string> = {
  [BUILDING.sproulHall]: 'Sproul Hall',
  [BUILDING.doeLibrary]: 'Doe Memorial Library',
  [BUILDING.campanile]: 'The Campanile',
};

export function buildingDisplayName(id: string, fallback?: string): string | undefined {
  return LANDMARK_NAMES[id] ?? BUILDING_NAME_OVERRIDES[id] ?? fallback;
}

interface Named<T> {
  name: string;
  bounds: Bounds;
  item: T;
}

const namedAreas: Named<{ ring: Pt[]; holes?: Pt[][] }>[] = campus.areas
  .filter((a) => a.name && a.kind !== 'construction')
  .map((a) => ({ name: a.name!, bounds: ringBounds(a.ring), item: a }));

const namedPaths: Named<{ pts: Pt[]; reach: number }>[] = campus.paths
  .filter((p) => p.name && p.name !== 'Sproul Plaza')
  .map((p) => ({ name: p.name!, bounds: ringBounds(p.pts), item: { pts: p.pts, reach: Math.max(pathWidth(p), 3) / 2 + 1.5 } }));

const namedBuildings: Named<Pt[]>[] = campus.buildings
  .filter((b) => !HIDDEN_BUILDINGS.has(b.id) && buildingDisplayName(b.id, b.name))
  .map((b) => ({ name: buildingDisplayName(b.id, b.name)!, bounds: ringBounds(b.ring), item: b.ring }));

const inBounds = (b: Bounds, x: number, z: number, pad: number) => x >= b.minX - pad && x <= b.maxX + pad && z >= b.minZ - pad && z <= b.maxZ + pad;

const BUILDING_REACH = 16;

/** Human-readable name of the place at (x, z). */
export function locationAt(x: number, z: number): string {
  for (const zone of AUTHORED) if (zone.contains(x, z)) return zone.name;

  for (const a of namedAreas) {
    if (inBounds(a.bounds, x, z, 0) && pointInPolygon(x, z, a.item.ring, a.item.holes)) return a.name;
  }
  for (const way of campus.waterways) {
    if (distToPolyline(x, z, way.pts) < 5) return 'Strawberry Creek';
  }
  for (const p of namedPaths) {
    if (inBounds(p.bounds, x, z, p.item.reach) && distToPolyline(x, z, p.item.pts) <= p.item.reach) return p.name;
  }
  let best: string | null = null;
  let bestDistance = BUILDING_REACH;
  for (const b of namedBuildings) {
    if (!inBounds(b.bounds, x, z, BUILDING_REACH)) continue;
    const d = distToRing(x, z, b.item);
    if (d < bestDistance) {
      bestDistance = d;
      best = b.name;
    }
  }
  return best ?? 'UC Berkeley Campus';
}

/** Named places to label on the large map: [name, x, z]. */
export const MAP_LABELS: Array<[string, number, number]> = [
  ['Sather Gate', 0, -2],
  ['Upper Sproul Plaza', 2, 120],
  ['Sproul Hall', 52, 80],
  ['MLK Student Union', -36, 124],
  ['Lower Sproul', -86, 108],
  ['Dwinelle Hall', -86, -62],
  ['Wheeler Hall', 49, -112],
  ['South Hall', 104, -107],
  ['Doe Library', 36, -212],
  ['Bancroft Library', 90, -211],
  ['The Campanile', 178, -176],
  ['Memorial Glade', 62, -322],
  ['Moffitt Library', -74, -274],
  ['Evans Hall', 207, -349],
  ['California Hall', -43, -194],
  ['Social Sciences', 134, 31],
  ['Zellerbach Hall', -130, 103],
];
