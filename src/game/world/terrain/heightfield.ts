/**
 * The campus ground as a regular grid of heights.
 *
 * The grid is the real bare-earth surface: the USGS 1 m LiDAR elevation model
 * resampled to 2 m (terrain.bin). Three small, deliberate edits are made on top:
 *
 *   1. hand-built landmark surfaces (terraces, forecourts) are levelled so
 *      their modelled steps and paving meet the ground exactly;
 *   2. the creek bed is cut to the surveyed bed profile, because a 2 m grid
 *      rounds off a channel that is only a few metres wide;
 *   3. mapped footpaths are graded slightly, as a real path is level across
 *      its width even on a side slope.
 *
 * `heightAt` interpolates exactly the same triangles the terrain mesh and its
 * physics collider use, so anything placed with it sits precisely on the ground.
 */
import { EXTENT, campus, cover, terrainMeta, terrainSamples } from '../data/campus';
import type { Pt } from '../data/types';
import { clamp, densify, distToRing, pointInRing, ringBounds, smoothstep } from '../geo';
import { COVER } from '../data/types';
import { GROUND_EDGES, GROUND_PADS } from '../sites';

export const TERRAIN_STEP = terrainMeta.step;
export const TERRAIN_NX = terrainMeta.nx;
export const TERRAIN_NZ = terrainMeta.nz;

export interface CreekProfile {
  name: string;
  pts: Pt[];
  /** Water surface height at each point, never rising downstream. */
  waterY: number[];
}

const heights = new Float32Array(TERRAIN_NX * TERRAIN_NZ);
for (let i = 0; i < heights.length; i++) heights[i] = terrainSamples[i] * terrainMeta.unit;
/** The surveyed surface, kept so pads can ask what the ground was before any edit. */
const natural = heights.slice();

const padHeights = new Map<string, number>();
const creeks: CreekProfile[] = [];

function sample(grid: Float32Array, x: number, z: number): number {
  const gx = clamp((x - EXTENT.minX) / TERRAIN_STEP, 0, TERRAIN_NX - 1);
  const gz = clamp((z - EXTENT.minZ) / TERRAIN_STEP, 0, TERRAIN_NZ - 1);
  const ix = Math.min(TERRAIN_NX - 2, Math.floor(gx));
  const iz = Math.min(TERRAIN_NZ - 2, Math.floor(gz));
  const fx = gx - ix;
  const fz = gz - iz;
  const i = iz * TERRAIN_NX + ix;
  const a = grid[i];
  const b = grid[i + 1];
  const c = grid[i + TERRAIN_NX];
  const d = grid[i + TERRAIN_NX + 1];
  // Each cell is split along the b-c diagonal, matching the mesh in Terrain.tsx and the physics heightfield.
  if (fx + fz <= 1) return a + (b - a) * fx + (c - a) * fz;
  return d + (c - d) * (1 - fx) + (b - d) * (1 - fz);
}

/** The surveyed ground height at (x, z), before pads, creek and path edits. */
export function naturalHeightAt(x: number, z: number): number {
  return sample(natural, x, z);
}

/** Mean surveyed height over the inside of a ring. */
export function meanNaturalHeight(ring: Pt[]): number {
  const b = ringBounds(ring);
  let sum = 0;
  let n = 0;
  const step = Math.max(1, Math.min(b.maxX - b.minX, b.maxZ - b.minZ) / 12);
  for (let z = b.minZ + step / 2; z < b.maxZ; z += step) {
    for (let x = b.minX + step / 2; x < b.maxX; x += step) {
      if (!pointInRing(x, z, ring)) continue;
      sum += naturalHeightAt(x, z);
      n++;
    }
  }
  if (n === 0) return ring.reduce((s, [x, z]) => s + naturalHeightAt(x, z), 0) / ring.length;
  return sum / n;
}

function forCells(minX: number, minZ: number, maxX: number, maxZ: number, fn: (i: number, x: number, z: number) => void): void {
  const ix0 = Math.max(0, Math.floor((minX - EXTENT.minX) / TERRAIN_STEP));
  const ix1 = Math.min(TERRAIN_NX - 1, Math.ceil((maxX - EXTENT.minX) / TERRAIN_STEP));
  const iz0 = Math.max(0, Math.floor((minZ - EXTENT.minZ) / TERRAIN_STEP));
  const iz1 = Math.min(TERRAIN_NZ - 1, Math.ceil((maxZ - EXTENT.minZ) / TERRAIN_STEP));
  for (let iz = iz0; iz <= iz1; iz++) {
    const z = EXTENT.minZ + iz * TERRAIN_STEP;
    for (let ix = ix0; ix <= ix1; ix++) fn(iz * TERRAIN_NX + ix, EXTENT.minX + ix * TERRAIN_STEP, z);
  }
}

function applyPad(ring: Pt[], y: number | ((x: number, z: number) => number), flat: number, falloff: number): void {
  const reach = flat + falloff;
  const b = ringBounds(ring);
  forCells(b.minX - reach, b.minZ - reach, b.maxX + reach, b.maxZ + reach, (i, x, z) => {
    const d = pointInRing(x, z, ring) ? 0 : distToRing(x, z, ring);
    if (d >= reach) return;
    const w = d <= flat ? 1 : 1 - smoothstep(flat, reach, d);
    const target = typeof y === 'function' ? y(x, z) : y;
    heights[i] += (target - heights[i]) * w;
  });
}

/** Distance from (x, z) to a polyline, and the value of `values` interpolated at the nearest point. */
function nearestOnLine(x: number, z: number, pts: Pt[], values: number[], reach: number): [number, number] {
  // Both callers ignore samples outside their grading radius. Reject far
  // segments before projection and take a square root only for the winner.
  let best = reach * reach;
  let value = 0;
  for (let k = 0; k < pts.length - 1; k++) {
    const ax = pts[k][0];
    const az = pts[k][1];
    const bx = pts[k + 1][0];
    const bz = pts[k + 1][1];
    if (x < Math.min(ax, bx) - reach || x > Math.max(ax, bx) + reach || z < Math.min(az, bz) - reach || z > Math.max(az, bz) + reach) continue;
    const dx = bx - ax;
    const dz = bz - az;
    const t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1);
    const d = (x - (ax + dx * t)) ** 2 + (z - (az + dz * t)) ** 2;
    if (d < best) {
      best = d;
      value = values[k] + (values[k + 1] - values[k]) * t;
    }
  }
  return [Math.sqrt(best), value];
}

/** Cuts the channel of each open stream down to its surveyed bed. */
function cutCreeks(): void {
  const HALF_BED = 1.6;
  const BANK = 3.6;
  for (const way of campus.waterways) {
    if (!way.bed) continue;
    const pts = way.pts;
    const bed = way.bed;
    // Work in 60-point pieces so each cell only looks at nearby segments.
    for (let s = 0; s < pts.length - 1; s += 60) {
      const piece = pts.slice(s, s + 61);
      const pieceBed = bed.slice(s, s + 61);
      const b = ringBounds(piece);
      forCells(b.minX - BANK, b.minZ - BANK, b.maxX + BANK, b.maxZ + BANK, (i, x, z) => {
        const [d, bedY] = nearestOnLine(x, z, piece, pieceBed, BANK);
        if (d >= BANK) return;
        const w = d <= HALF_BED ? 1 : 1 - smoothstep(HALF_BED, BANK, d);
        // Only ever lower the ground: the banks keep their surveyed shape.
        const target = bedY - 0.05;
        if (heights[i] > target) heights[i] += (target - heights[i]) * w;
      });
    }
    const waterY: number[] = [];
    let level = Infinity;
    for (let k = 0; k < pts.length; k++) {
      level = Math.min(level, bed[k] + 0.22);
      waterY.push(level);
    }
    creeks.push({ name: way.name, pts, waterY });
    // The channel is hidden under trees in the aerial photograph, so the ground-cover map guesses
    // at it. A creek bed is bare earth and stones, and its banks carry low planting, not lawn.
    for (let k = 0; k < pts.length - 1; k++) {
      const [x0, z0] = pts[k];
      const [x1, z1] = pts[k + 1];
      const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 0.5));
      for (let j = 0; j < steps; j++) {
        const cx = x0 + ((x1 - x0) * j) / steps;
        const cz = z0 + ((z1 - z0) * j) / steps;
        for (let dz = -4.5; dz <= 4.5; dz += 0.5) {
          for (let dx = -4.5; dx <= 4.5; dx += 0.5) {
            const d = Math.hypot(dx, dz);
            if (d > 4.5) continue;
            const kind = cover.at(cx + dx, cz + dz);
            if (kind === COVER.asphalt || kind === COVER.concrete) continue;
            cover.set(cx + dx, cz + dz, d < 2.0 ? COVER.earth : COVER.planting);
          }
        }
      }
    }
  }
}

/** Levels the ground across the width of mapped footpaths and roads (a light touch: 2 m cells). */
function gradePaths(): void {
  for (const p of campus.paths) {
    if (p.kind === 'steps' || p.bridge || p.covered) continue;
    const half = p.kind === 'footway' || p.kind === 'path' || p.kind === 'cycleway' ? 1.4 : p.kind === 'service' || p.kind === 'pedestrian' ? 2.6 : 4.2;
    const line = densify(p.pts, 2);
    if (line.length < 3) continue;
    // Centreline profile, smoothed along the path.
    const prof = line.map(([x, z]) => naturalHeightAt(x, z));
    const smooth = prof.map((_, k) => {
      let s = 0;
      let n = 0;
      for (let j = Math.max(0, k - 2); j <= Math.min(prof.length - 1, k + 2); j++) {
        s += prof[j];
        n++;
      }
      return s / n;
    });
    const reach = half + 1.2;
    for (let s = 0; s < line.length - 1; s += 40) {
      const piece = line.slice(s, s + 41);
      const pieceY = smooth.slice(s, s + 41);
      const b = ringBounds(piece);
      forCells(b.minX - reach, b.minZ - reach, b.maxX + reach, b.maxZ + reach, (i, x, z) => {
        const [d, y] = nearestOnLine(x, z, piece, pieceY, reach);
        if (d >= reach) return;
        const w = (d <= half ? 1 : 1 - smoothstep(half, reach, d)) * 0.85;
        // Never move the ground by more than a step's height: real grading is subtle.
        heights[i] += clamp(y - heights[i], -0.6, 0.6) * w;
      });
    }
  }
}

(function build() {
  gradePaths();
  for (const pad of GROUND_PADS) {
    if (typeof pad.y === 'function') {
      applyPad(pad.ring, pad.y, pad.flat, pad.falloff);
      continue;
    }
    let y: number;
    if (pad.y === 'auto') y = meanNaturalHeight(pad.ring);
    else if (typeof pad.y === 'number') y = pad.y;
    else y = padHeights.get(pad.y.like) ?? meanNaturalHeight(pad.ring);
    if (pad.offset) y += pad.offset;
    padHeights.set(pad.id, y);
    applyPad(pad.ring, y, pad.flat, pad.falloff);
  }
  for (const edge of GROUND_EDGES) {
    const dx = edge.from === 'west' ? -1 : edge.from === 'east' ? 1 : 0;
    const dz = edge.from === 'north' ? -1 : edge.from === 'south' ? 1 : 0;
    forCells(edge.minX, edge.minZ, edge.maxX, edge.maxZ, (i, x, z) => {
      if (x < edge.minX || x > edge.maxX || z < edge.minZ || z > edge.maxZ) return;
      // Walk out of the rectangle to the first sample beyond it.
      let px = x;
      let pz = z;
      while (px >= edge.minX && px <= edge.maxX && pz >= edge.minZ && pz <= edge.maxZ) {
        px += dx * TERRAIN_STEP;
        pz += dz * TERRAIN_STEP;
      }
      heights[i] = sample(heights, px, pz);
    });
  }
  cutCreeks();
})();

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/** Ground height at (x, z). Outside the terrain grid the edge height is returned. */
export function heightAt(x: number, z: number): number {
  return sample(heights, x, z);
}

/** Raw grid access for the mesh and collider builders. */
export const terrainHeights: Float32Array = heights;

/** Height an authored pad was levelled to. */
export function padHeight(id: string): number {
  const y = padHeights.get(id);
  if (y === undefined) throw new Error(`No ground pad for "${id}"`);
  return y;
}

export const creekProfiles: readonly CreekProfile[] = creeks;

/** Unit ground normal at (x, z), from central differences. */
export function normalAt(x: number, z: number, out: { x: number; y: number; z: number }): void {
  const e = 1.2;
  const dx = (heightAt(x + e, z) - heightAt(x - e, z)) / (2 * e);
  const dz = (heightAt(x, z + e) - heightAt(x, z - e)) / (2 * e);
  const len = Math.hypot(dx, 1, dz);
  out.x = -dx / len;
  out.y = 1 / len;
  out.z = -dz / len;
}

/** Slope of the ground at (x, z) in degrees from horizontal. */
export function slopeAt(x: number, z: number): number {
  const e = 1.0;
  const dx = (heightAt(x + e, z) - heightAt(x - e, z)) / (2 * e);
  const dz = (heightAt(x, z + e) - heightAt(x, z - e)) / (2 * e);
  return (Math.atan(Math.hypot(dx, dz)) * 180) / Math.PI;
}
