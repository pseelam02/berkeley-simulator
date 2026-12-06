/**
 * The campus ground as a regular grid of heights.
 *
 * Built once at start-up from the real elevation samples in campus.json:
 *   1. smooth and upsample the 12 m elevation grid to a 3 m grid;
 *   2. flatten the ground under every building and authored plaza ("pads");
 *   3. carve the open stretches of Strawberry Creek.
 *
 * `heightAt` interpolates exactly the same triangles the terrain mesh and its
 * physics collider use, so anything placed with it sits precisely on the ground.
 */
import { campus, EXTENT } from '../data/campus';
import type { Pt } from '../data/types';
import { clamp, densify, distToPolyline, distToRing, pointInRing, ringBounds, smoothstep } from '../geo';
import { BUILDING_PAD_Y, GROUND_PADS, HIDDEN_BUILDINGS, isAuthoredForecourt } from '../sites';

export const TERRAIN_STEP = 3;
export const TERRAIN_NX = Math.round((EXTENT.maxX - EXTENT.minX) / TERRAIN_STEP) + 1;
export const TERRAIN_NZ = Math.round((EXTENT.maxZ - EXTENT.minZ) / TERRAIN_STEP) + 1;

const CREEK_DEPTH = 2.7;
const CREEK_INNER = 1.3;
const CREEK_OUTER = 8.5;
const BUILDING_PAD_FLAT = 4.5;
const BUILDING_PAD_FALLOFF = 8;

export interface CreekProfile {
  name: string;
  pts: Pt[];
  /** Water surface height at each point, never rising downstream. */
  waterY: number[];
}

// ---------------------------------------------------------------------------
// 1. Natural terrain from the elevation samples
// ---------------------------------------------------------------------------
const dem = (() => {
  const { nx, nz, data } = campus.elevation;
  const src = Float32Array.from(data);
  const out = new Float32Array(src.length);
  // One 3x3 binomial pass removes sample noise without flattening real slopes.
  for (let iz = 0; iz < nz; iz++) {
    for (let ix = 0; ix < nx; ix++) {
      let sum = 0;
      let weight = 0;
      for (let dz = -1; dz <= 1; dz++) {
        for (let dx = -1; dx <= 1; dx++) {
          const x = clamp(ix + dx, 0, nx - 1);
          const z = clamp(iz + dz, 0, nz - 1);
          const w = (dx === 0 ? 2 : 1) * (dz === 0 ? 2 : 1);
          sum += src[z * nx + x] * w;
          weight += w;
        }
      }
      out[iz * nx + ix] = sum / weight;
    }
  }
  return out;
})();

function catmullRom(p0: number, p1: number, p2: number, p3: number, t: number): number {
  return 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t * t * t);
}

/** Natural ground height before any flattening or carving (bicubic over the elevation samples). */
export function naturalHeightAt(x: number, z: number): number {
  const { x0, z0, step, nx, nz } = campus.elevation;
  const gx = clamp((x - x0) / step, 0, nx - 1);
  const gz = clamp((z - z0) / step, 0, nz - 1);
  const ix = Math.min(nx - 2, Math.floor(gx));
  const iz = Math.min(nz - 2, Math.floor(gz));
  const tx = gx - ix;
  const tz = gz - iz;
  const rows: number[] = [];
  for (let k = -1; k <= 2; k++) {
    const row = clamp(iz + k, 0, nz - 1) * nx;
    rows.push(
      catmullRom(
        dem[row + clamp(ix - 1, 0, nx - 1)],
        dem[row + ix],
        dem[row + ix + 1],
        dem[row + clamp(ix + 2, 0, nx - 1)],
        tx,
      ),
    );
  }
  return catmullRom(rows[0], rows[1], rows[2], rows[3], tz);
}

// ---------------------------------------------------------------------------
// 2 + 3. Build the final grid
// ---------------------------------------------------------------------------
const heights = new Float32Array(TERRAIN_NX * TERRAIN_NZ);
const padHeights = new Map<string, number>();
const creeks: CreekProfile[] = [];

function averageNaturalHeight(ring: Pt[]): number {
  let sum = 0;
  for (const [x, z] of ring) sum += naturalHeightAt(x, z);
  return sum / ring.length;
}

function applyPad(ring: Pt[], y: number, flat: number, falloff: number): void {
  const reach = flat + falloff;
  const b = ringBounds(ring);
  const ix0 = Math.max(0, Math.floor((b.minX - reach - EXTENT.minX) / TERRAIN_STEP));
  const ix1 = Math.min(TERRAIN_NX - 1, Math.ceil((b.maxX + reach - EXTENT.minX) / TERRAIN_STEP));
  const iz0 = Math.max(0, Math.floor((b.minZ - reach - EXTENT.minZ) / TERRAIN_STEP));
  const iz1 = Math.min(TERRAIN_NZ - 1, Math.ceil((b.maxZ + reach - EXTENT.minZ) / TERRAIN_STEP));
  for (let iz = iz0; iz <= iz1; iz++) {
    const z = EXTENT.minZ + iz * TERRAIN_STEP;
    for (let ix = ix0; ix <= ix1; ix++) {
      const x = EXTENT.minX + ix * TERRAIN_STEP;
      const d = pointInRing(x, z, ring) ? 0 : distToRing(x, z, ring);
      if (d >= reach) continue;
      const w = d <= flat ? 1 : 1 - smoothstep(flat, reach, d);
      const i = iz * TERRAIN_NX + ix;
      heights[i] += (y - heights[i]) * w;
    }
  }
}

function sampleGrid(x: number, z: number): number {
  const gx = clamp((x - EXTENT.minX) / TERRAIN_STEP, 0, TERRAIN_NX - 1);
  const gz = clamp((z - EXTENT.minZ) / TERRAIN_STEP, 0, TERRAIN_NZ - 1);
  const ix = Math.min(TERRAIN_NX - 2, Math.floor(gx));
  const iz = Math.min(TERRAIN_NZ - 2, Math.floor(gz));
  const fx = gx - ix;
  const fz = gz - iz;
  const i = iz * TERRAIN_NX + ix;
  const a = heights[i];
  const b = heights[i + 1];
  const c = heights[i + TERRAIN_NX];
  const d = heights[i + TERRAIN_NX + 1];
  // Each cell is split along the b-c diagonal, matching the mesh indices in Terrain.tsx.
  if (fx + fz <= 1) return a + (b - a) * fx + (c - a) * fz;
  return d + (c - d) * (1 - fx) + (b - d) * (1 - fz);
}

function carveCreeks(): void {
  for (const way of campus.waterways) {
    const pts = densify(way.pts, 2.5);
    const b = ringBounds(pts);
    const ix0 = Math.max(0, Math.floor((b.minX - CREEK_OUTER - EXTENT.minX) / TERRAIN_STEP));
    const ix1 = Math.min(TERRAIN_NX - 1, Math.ceil((b.maxX + CREEK_OUTER - EXTENT.minX) / TERRAIN_STEP));
    const iz0 = Math.max(0, Math.floor((b.minZ - CREEK_OUTER - EXTENT.minZ) / TERRAIN_STEP));
    const iz1 = Math.min(TERRAIN_NZ - 1, Math.ceil((b.maxZ + CREEK_OUTER - EXTENT.minZ) / TERRAIN_STEP));
    const nearest = new Float32Array((ix1 - ix0 + 1) * (iz1 - iz0 + 1)).fill(Infinity);

    for (let iz = iz0; iz <= iz1; iz++) {
      const z = EXTENT.minZ + iz * TERRAIN_STEP;
      for (let ix = ix0; ix <= ix1; ix++) {
        const x = EXTENT.minX + ix * TERRAIN_STEP;
        const d = distToPolyline(x, z, pts);
        nearest[(iz - iz0) * (ix1 - ix0 + 1) + (ix - ix0)] = d;
        if (d < CREEK_OUTER) heights[iz * TERRAIN_NX + ix] -= CREEK_DEPTH * (1 - smoothstep(CREEK_INNER, CREEK_OUTER, d));
      }
    }

    // Water must never flow uphill: take the running minimum of the bed going downstream.
    const waterY: number[] = [];
    let level = Infinity;
    for (const [x, z] of pts) {
      level = Math.min(level, sampleGrid(x, z) + 0.28);
      waterY.push(level);
    }
    // Where a pad left the bed above the water line, dig it down to stay submerged.
    for (let iz = iz0; iz <= iz1; iz++) {
      const z = EXTENT.minZ + iz * TERRAIN_STEP;
      for (let ix = ix0; ix <= ix1; ix++) {
        if (nearest[(iz - iz0) * (ix1 - ix0 + 1) + (ix - ix0)] > 2.6) continue;
        const x = EXTENT.minX + ix * TERRAIN_STEP;
        let best = 0;
        let bestD = Infinity;
        for (let k = 0; k < pts.length; k++) {
          const d = (pts[k][0] - x) ** 2 + (pts[k][1] - z) ** 2;
          if (d < bestD) {
            bestD = d;
            best = k;
          }
        }
        const i = iz * TERRAIN_NX + ix;
        heights[i] = Math.min(heights[i], waterY[best] - 0.3);
      }
    }
    creeks.push({ name: way.name, pts, waterY });
  }
}

(function build() {
  for (let iz = 0; iz < TERRAIN_NZ; iz++) {
    for (let ix = 0; ix < TERRAIN_NX; ix++) {
      heights[iz * TERRAIN_NX + ix] = naturalHeightAt(EXTENT.minX + ix * TERRAIN_STEP, EXTENT.minZ + iz * TERRAIN_STEP);
    }
  }
  for (const b of campus.buildings) {
    if (HIDDEN_BUILDINGS.has(b.id)) continue;
    const y = BUILDING_PAD_Y[b.id] ?? averageNaturalHeight(b.ring);
    padHeights.set(b.id, y);
    applyPad(b.ring, y, BUILDING_PAD_FLAT, BUILDING_PAD_FALLOFF);
  }
  // Paved squares from the map are made level so a flat polygon can sit on them.
  for (const area of campus.areas) {
    if (area.kind !== 'plaza' || isAuthoredForecourt(area)) continue;
    const y = averageNaturalHeight(area.ring);
    padHeights.set(area.id, y);
    applyPad(area.ring, y, 4.5, 6);
  }
  for (const pad of GROUND_PADS) {
    let y: number;
    if (pad.y === 'auto') y = averageNaturalHeight(pad.ring);
    else if (typeof pad.y === 'number') y = pad.y;
    else y = padHeights.get(pad.y.like) ?? averageNaturalHeight(pad.ring);
    padHeights.set(pad.id, y);
    applyPad(pad.ring, y, pad.flat, pad.falloff);
  }
  carveCreeks();
})();

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/** Ground height at (x, z). Outside the terrain grid the edge height is returned. */
export function heightAt(x: number, z: number): number {
  return sampleGrid(x, z);
}

/** Raw grid access for the mesh and collider builders. */
export const terrainHeights: Float32Array = heights;

/** Height a building's (or authored pad's) ground was flattened to. */
export function padHeight(id: string): number {
  const y = padHeights.get(id);
  if (y === undefined) throw new Error(`No ground pad for "${id}"`);
  return y;
}

export const creekProfiles: readonly CreekProfile[] = creeks;

/** Unit ground normal at (x, z), from central differences. */
export function normalAt(x: number, z: number, out: { x: number; y: number; z: number }): void {
  const e = 1.5;
  const dx = (sampleGrid(x + e, z) - sampleGrid(x - e, z)) / (2 * e);
  const dz = (sampleGrid(x, z + e) - sampleGrid(x, z - e)) / (2 * e);
  const len = Math.hypot(dx, 1, dz);
  out.x = -dx / len;
  out.y = 1 / len;
  out.z = -dz / len;
}
