/**
 * Coarse map of what covers each 2 m cell of the campus. Scattering code asks
 * it "may I put a tree here?" instead of testing every building and path.
 */
import { campus, EXTENT } from './data/campus';
import type { Pt } from './data/types';
import { pointInPolygon, ringBounds } from './geo';
import { pathWidth } from './campus/pathStyle';
import { HIDDEN_BUILDINGS, KEEP_CLEAR, SPROUL_PLAZA_RING } from './sites';

export const OCC = {
  building: 1,
  /** Within a few metres of a building wall. */
  nearBuilding: 2,
  path: 4,
  plaza: 8,
  water: 16,
  lawn: 32,
  wood: 64,
  scrub: 128,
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
  // Dilate buildings by two cells so canopies do not grow into walls.
  const near = new Uint8Array(NX * NZ);
  for (let iz = 0; iz < NZ; iz++) {
    for (let ix = 0; ix < NX; ix++) {
      if (!(grid[iz * NX + ix] & OCC.building)) continue;
      for (let dz = -2; dz <= 2; dz++) {
        for (let dx = -2; dx <= 2; dx++) {
          const x = ix + dx;
          const z = iz + dz;
          if (x >= 0 && x < NX && z >= 0 && z < NZ) near[z * NX + x] = 1;
        }
      }
    }
  }
  for (let i = 0; i < grid.length; i++) if (near[i]) grid[i] |= OCC.nearBuilding;

  for (const area of campus.areas) {
    if (area.kind === 'plaza') markPolygon(area.ring, area.holes, OCC.plaza);
    else if (area.kind === 'grass' || area.kind === 'pitch' || area.kind === 'garden') markPolygon(area.ring, area.holes, OCC.lawn);
    else if (area.kind === 'wood') markPolygon(area.ring, area.holes, OCC.wood);
    else if (area.kind === 'scrub') markPolygon(area.ring, area.holes, OCC.scrub);
    else if (area.kind === 'water' || area.kind === 'pool' || area.kind === 'fountain') markPolygon(area.ring, area.holes, OCC.water);
  }
  markPolygon(SPROUL_PLAZA_RING, undefined, OCC.plaza);
  for (const ring of KEEP_CLEAR) markPolygon(ring, undefined, OCC.plaza);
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

/** True if nothing solid or paved occupies the cell. */
export function isOpenGround(x: number, z: number): boolean {
  return (occupancyAt(x, z) & (OCC.building | OCC.nearBuilding | OCC.path | OCC.plaza | OCC.water)) === 0;
}
