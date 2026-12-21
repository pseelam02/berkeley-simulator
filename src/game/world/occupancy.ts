/**
 * Coarse map of what covers each 2 m cell of the campus. Scattering code asks
 * it "may I put a tree here?" instead of testing every building and path.
 */
import { campus, EXTENT } from './data/campus';
import type { Pt } from './data/types';
import { pointInPolygon, ringBounds } from './geo';
import { pathWidth } from './campus/pathStyle';
import { HIDDEN_BUILDINGS } from './sites';

export const OCC = {
  building: 1,
  path: 4,
  water: 16,
} as const;

const CELL = 2;
const NX = Math.ceil((EXTENT.maxX - EXTENT.minX) / CELL);
const NZ = Math.ceil((EXTENT.maxZ - EXTENT.minZ) / CELL);
const grid = new Uint8Array(NX * NZ);

const cellX = (x: number) => Math.floor((x - EXTENT.minX) / CELL);
const cellZ = (z: number) => Math.floor((z - EXTENT.minZ) / CELL);

function markPolygon(ring: Pt[], holes: Pt[][] | undefined, flag: number): void {
  const b = ringBounds(ring);
  const x0 = Math.max(0, cellX(b.minX));
  const x1 = Math.min(NX - 1, cellX(b.maxX));
  const z0 = Math.max(0, cellZ(b.minZ));
  const z1 = Math.min(NZ - 1, cellZ(b.maxZ));
  for (let iz = z0; iz <= z1; iz++) {
    const z = EXTENT.minZ + (iz + 0.5) * CELL;
    for (let ix = x0; ix <= x1; ix++) {
      const x = EXTENT.minX + (ix + 0.5) * CELL;
      if (pointInPolygon(x, z, ring, holes)) grid[iz * NX + ix] |= flag;
    }
  }
}

function markLine(pts: Pt[], radius: number, flag: number): void {
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i];
    const [bx, bz] = pts[i + 1];
    const x0 = Math.max(0, cellX(Math.min(ax, bx) - radius));
    const x1 = Math.min(NX - 1, cellX(Math.max(ax, bx) + radius));
    const z0 = Math.max(0, cellZ(Math.min(az, bz) - radius));
    const z1 = Math.min(NZ - 1, cellZ(Math.max(az, bz) + radius));
    const dx = bx - ax;
    const dz = bz - az;
    const len2 = dx * dx + dz * dz || 1;
    for (let iz = z0; iz <= z1; iz++) {
      const z = EXTENT.minZ + (iz + 0.5) * CELL;
      for (let ix = x0; ix <= x1; ix++) {
        const x = EXTENT.minX + (ix + 0.5) * CELL;
        const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / len2));
        if (Math.hypot(x - (ax + dx * t), z - (az + dz * t)) <= radius) grid[iz * NX + ix] |= flag;
      }
    }
  }
}

(function build() {
  for (const b of campus.buildings) {
    if (!HIDDEN_BUILDINGS.has(b.id)) markPolygon(b.ring, undefined, OCC.building);
  }
  // Only the bits read by Vegetation and StreetFurniture belong here.
  // In particular, don't rasterize the full woodland and lawn polygons.
  for (const area of campus.areas) {
    if (area.kind === 'water' || area.kind === 'pool' || area.kind === 'fountain') markPolygon(area.ring, area.holes, OCC.water);
  }
  for (const p of campus.paths) {
    const w = pathWidth(p) || (p.name === 'Sproul Plaza' ? 20 : 0);
    if (w > 0) markLine(p.pts, w / 2 + 1.2, OCC.path);
  }
  for (const way of campus.waterways) markLine(way.pts, 3.2, OCC.water);
})();

/** Flags (see OCC) for the cell containing (x, z); everything outside the map counts as built. */
export function occupancyAt(x: number, z: number): number {
  const ix = cellX(x);
  const iz = cellZ(z);
  if (ix < 0 || ix >= NX || iz < 0 || iz >= NZ) return OCC.building;
  return grid[iz * NX + ix];
}
