import { useMemo } from 'react';
import { useTileVisibility } from './useTileVisibility';
import * as THREE from 'three';
import { StaticColliders, type ColliderShape } from '../../physics/StaticColliders';
import { campus } from '../data/campus';
import type { CampusBuilding, Pt } from '../data/types';
import { clamp, orientedBox, pointInPolygon, ringArea, ringBounds, ringCentroid, type Bounds } from '../geo';
import { MeshBuffer, MeshBufferSet } from '../meshBuffer';
import { HIDDEN_BUILDINGS, LANDMARK_BUILDINGS, ROOF_OVERRIDES } from '../sites';
import { triangulate } from '../surfaces';
import { heightAt } from '../terrain/heightfield';
import { AUTHORED, resolveStyle, type BuildingStyle, type ResolvedStyle } from './buildingStyles';
import { authoredFacadeTexture, facadeTexture, tileNormalMap, tileTexture, type FacadeKind } from './facadeTextures';

type MaterialKey = `facade:${FacadeKind}` | `shop:${number}` | `bay:${string}` | `ground:${string}` | 'plain' | 'tile';

/** How far walls continue below the lowest adjacent ground. */
const FOUNDATION = 1.5;
const CORNICE_OUT = 0.28;
/** One repeat of the tile texture covers this many metres of roof. */
const TILE_REPEAT = 2.3;
const WHITE = new THREE.Color(1, 1, 1);
const DEG = Math.PI / 180;

interface Collision {
  vertices: number[];
  indices: number[];
}

/** One continuous roof surface with the wall-top level that goes with it. */
interface Part {
  ring: Pt[];
  holes: Pt[][];
  bounds: Bounds;
  pitched: boolean;
  /** Roof deck (flat) or eave (pitched). */
  level: number;
  /** Top of the wall below this roof: the eave, or the deck plus a parapet. */
  wallTop: number;
  ridge: number;
  pitch: number;
}

function partAt(parts: Part[], x: number, z: number, except?: Part): Part | null {
  let best: Part | null = null;
  for (const p of parts) {
    if (p === except || x < p.bounds.minX || x > p.bounds.maxX || z < p.bounds.minZ || z > p.bounds.maxZ) continue;
    if (!pointInPolygon(x, z, p.ring, p.holes)) continue;
    if (!best || p.level > best.level) best = p;
  }
  return best;
}

interface Run {
  t0: number;
  t1: number;
  y: number;
}

/**
 * Walks along the edge a -> c and groups it into stretches over which `levelAt`
 * returns (nearly) the same height. Stretches where it returns null are left out.
 */
function wallRuns(a: Pt, c: Pt, levelAt: (x: number, z: number) => number | null): Run[] {
  const dx = c[0] - a[0];
  const dz = c[1] - a[1];
  const len = Math.hypot(dx, dz);
  const n = Math.max(1, Math.round(len / 1.5));
  const samples: Array<number | null> = [];
  for (let k = 0; k < n; k++) {
    const t = (k + 0.5) / n;
    samples.push(levelAt(a[0] + dx * t, a[1] + dz * t));
  }
  // A single odd sample between two equal neighbours is noise at a part boundary.
  for (let k = 1; k < n - 1; k++) {
    const p = samples[k - 1];
    const q = samples[k + 1];
    if (p !== null && q !== null && Math.abs(p - q) < 0.25 && (samples[k] === null || Math.abs(samples[k]! - p) > 0.25)) samples[k] = p;
  }
  const runs: Run[] = [];
  let cur: Run | null = null;
  for (let k = 0; k < n; k++) {
    const y = samples[k];
    if (y === null) {
      cur = null;
      continue;
    }
    if (cur && Math.abs(cur.y - y) < 0.25) cur.t1 = (k + 1) / n;
    else runs.push((cur = { t0: k / n, t1: (k + 1) / n, y }));
  }
  return runs;
}

/** Sutherland-Hodgman clip of a polygon against an axis-aligned rectangle. */
function clipToRect(poly: Pt[], u0: number, v0: number, u1: number, v1: number): Pt[] {
  let out = poly;
  const edges: Array<[(p: Pt) => boolean, (p: Pt, q: Pt) => Pt]> = [
    [(p) => p[0] >= u0, (p, q) => [u0, p[1] + ((q[1] - p[1]) * (u0 - p[0])) / (q[0] - p[0])]],
    [(p) => p[0] <= u1, (p, q) => [u1, p[1] + ((q[1] - p[1]) * (u1 - p[0])) / (q[0] - p[0])]],
    [(p) => p[1] >= v0, (p, q) => [p[0] + ((q[0] - p[0]) * (v0 - p[1])) / (q[1] - p[1]), v0]],
    [(p) => p[1] <= v1, (p, q) => [p[0] + ((q[0] - p[0]) * (v1 - p[1])) / (q[1] - p[1]), v1]],
  ];
  for (const [inside, cross] of edges) {
    const input = out;
    out = [];
    for (let i = 0; i < input.length; i++) {
      const p = input[i];
      const q = input[(i + 1) % input.length];
      const pin = inside(p);
      const qin = inside(q);
      if (pin) out.push(p);
      if (pin !== qin) out.push(cross(p, q));
    }
    if (out.length < 3) return [];
  }
  return out;
}

const _e = new THREE.Vector3();
const _f = new THREE.Vector3();
const _n = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);

/** A roof triangle with its own flat normal and tile coordinates that run along the slope. */
function roofTriangle(buffer: MeshBuffer, p0: number[], p1: number[], p2: number[], color: THREE.Color): void {
  _e.set(p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]);
  _f.set(p2[0] - p0[0], p2[1] - p0[1], p2[2] - p0[2]);
  _n.crossVectors(_e, _f);
  if (_n.lengthSq() < 1e-10) return;
  let a = p0;
  let b = p1;
  let c = p2;
  if (_n.y < 0) {
    b = p2;
    c = p1;
    _n.negate();
  }
  _n.normalize();
  // Along the eave (horizontal) and up the slope.
  _e.crossVectors(UP, _n);
  if (_e.lengthSq() < 1e-6) _e.set(1, 0, 0);
  _e.normalize();
  _f.crossVectors(_n, _e);
  const uv = (p: number[]): [number, number] => [(p[0] * _e.x + p[1] * _e.y + p[2] * _e.z) / TILE_REPEAT, (p[0] * _f.x + p[1] * _f.y + p[2] * _f.z) / TILE_REPEAT];
  const i0 = buffer.vertex(a[0], a[1], a[2], _n.x, _n.y, _n.z, ...uv(a), color.r, color.g, color.b);
  const i1 = buffer.vertex(b[0], b[1], b[2], _n.x, _n.y, _n.z, ...uv(b), color.r, color.g, color.b);
  const i2 = buffer.vertex(c[0], c[1], c[2], _n.x, _n.y, _n.z, ...uv(c), color.r, color.g, color.b);
  buffer.triangle(i0, i1, i2);
}

/**
 * A pitched roof over an arbitrary outline: its height rises from the eaves
 * with the measured pitch until it reaches the measured ridge height. For a
 * rectangle that is a hip roof; L- and U-shapes get valleys in the right places.
 */
function addPitchedRoof(buffer: MeshBuffer, part: Part, eaves: Array<[Pt, Pt]>, theta: number, color: THREE.Color): void {
  const cos = Math.cos(theta);
  const sin = Math.sin(theta);
  const local = ([x, z]: Pt): Pt => [x * cos + z * sin, -x * sin + z * cos];
  const ring = part.ring.map(local);
  const holes = part.holes.map((h) => h.map(local));
  // Project each eave once. The grid samples the same segments many times.
  const segs = eaves.map(([a, b]) => {
    const [x, z] = local(a);
    const [bx, bz] = local(b);
    const dx = bx - x;
    const dz = bz - z;
    return { x, z, dx, dz, len2: dx * dx + dz * dz || 1 };
  });
  const rise = Math.max(0.2, part.ridge - part.level);
  const slope = Math.tan(clamp(part.pitch, 10, 52) * DEG);
  const hAt = (u: number, v: number): number => {
    if (segs.length === 0) return part.level + rise * 0.5;
    let best = Infinity;
    for (const { x, z, dx, dz, len2 } of segs) {
      const t = clamp(((u - x) * dx + (v - z) * dz) / len2, 0, 1);
      best = Math.min(best, (u - (x + dx * t)) ** 2 + (v - (z + dz * t)) ** 2);
    }
    return part.level + Math.min(rise, Math.sqrt(best) * slope);
  };
  const world = (u: number, v: number): number[] => [u * cos - v * sin, hAt(u, v), u * sin + v * cos];

  const b = ringBounds(ring);
  const w = b.maxX - b.minX;
  const d = b.maxZ - b.minZ;
  const target = clamp(Math.min(w, d) / 8, 0.9, 2.4);
  // An even number of cells puts the centre line (where a ridge usually is) on a cell edge.
  const nu = Math.max(2, 2 * Math.ceil(w / (2 * target)));
  const nv = Math.max(2, 2 * Math.ceil(d / (2 * target)));
  const su = w / nu;
  const sv = d / nv;
  const inside = (u: number, v: number) => pointInPolygon(u, v, ring, holes);

  // Adjacent cells share their corners. Keep one row on either side of
  // the scan line, including the projected vertex for solid roof cells.
  const row = (v: number) => Array.from({ length: nu + 1 }, (_, i) => {
    const u = b.minX + i * su;
    return inside(u, v) ? world(u, v) : null;
  });
  let next = row(b.minZ);
  for (let iv = 0; iv < nv; iv++) {
    const v0 = b.minZ + iv * sv;
    const v1 = b.minZ + (iv + 1) * sv;
    const current = next;
    next = row(v1);
    for (let iu = 0; iu < nu; iu++) {
      const u0 = b.minX + iu * su;
      const u1 = b.minX + (iu + 1) * su;
      const p00 = current[iu];
      const p10 = current[iu + 1];
      const p11 = next[iu + 1];
      const p01 = next[iu];
      const vertexInCell = ring.some((p) => p[0] > u0 && p[0] < u1 && p[1] > v0 && p[1] < v1);
      if (p00 && p10 && p11 && p01 && !vertexInCell) {
        const centre = hAt((u0 + u1) / 2, (v0 + v1) / 2);
        // Split along the diagonal that follows the real surface best (ridges, hips and valleys).
        if (Math.abs((p00[1] + p11[1]) / 2 - centre) <= Math.abs((p10[1] + p01[1]) / 2 - centre)) {
          roofTriangle(buffer, p00, p10, p11, color);
          roofTriangle(buffer, p00, p11, p01, color);
        } else {
          roofTriangle(buffer, p00, p10, p01, color);
          roofTriangle(buffer, p10, p11, p01, color);
        }
        continue;
      }
      if (!p00 && !p10 && !p11 && !p01 && !vertexInCell && !inside((u0 + u1) / 2, (v0 + v1) / 2)) continue;
      const piece = clipToRect(ring, u0, v0, u1, v1);
      if (piece.length < 3 || Math.abs(ringArea(piece)) < 0.01) continue;
      const tris = THREE.ShapeUtils.triangulateShape(piece.map(([x, y]) => new THREE.Vector2(x, y)), []);
      for (const [i0, i1, i2] of tris) {
        const cu = (piece[i0][0] + piece[i1][0] + piece[i2][0]) / 3;
        const cv = (piece[i0][1] + piece[i1][1] + piece[i2][1]) / 3;
        if (holes.length && !inside(cu, cv)) continue;
        roofTriangle(buffer, world(piece[i0][0], piece[i0][1]), world(piece[i1][0], piece[i1][1]), world(piece[i2][0], piece[i2][1]), color);
      }
    }
  }
}

function addBuilding(b: CampusBuilding, rs: ResolvedStyle, buffers: MeshBufferSet<MaterialKey>, collision: Collision): void {
  let style: BuildingStyle = rs.style;
  const area = Math.abs(ringArea(b.ring));
  const holes = b.holes ?? [];
  const [cx, cz] = ringCentroid(b.ring);
  const g0 = b.g ? b.g[0] : heightAt(cx, cz);
  const g1 = b.g ? b.g[1] : g0;
  const base = g0 - FOUNDATION;

  // ---- roof parts: measured, or one flat roof at a height guessed from tags ------
  const override = ROOF_OVERRIDES.get(b.id);
  const parapetH = override ? 0 : Math.min(style.parapet, 0.9);
  const measured = override ? [{ ring: b.ring, holes, top: override.wallTop }] : b.parts?.length ? b.parts : [{ ring: b.ring, holes, top: g1 + rs.height }];
  const parts: Part[] = measured.map((p: { ring: Pt[]; holes?: Pt[][]; top: number; eave?: number; ridge?: number; pitch?: number }) => {
    const pitched = p.eave !== undefined && p.ridge !== undefined;
    const level = pitched ? p.eave! : p.top;
    return {
      ring: p.ring,
      holes: p.holes ?? [],
      bounds: ringBounds(p.ring),
      pitched,
      level,
      wallTop: pitched ? level : level + parapetH,
      ridge: pitched ? p.ridge! : level,
      pitch: p.pitch ?? 0,
    };
  });
  const mainTop = override ? override.wallTop : b.eave !== undefined ? b.eave + (parts.some((p) => !p.pitched && Math.abs(p.level - b.eave!) < 0.3) ? parapetH : 0) : parts[0].wallTop;

  // ---- vertical layout of the facade -------------------------------------------------
  const tall = mainTop - g0;
  // A building with its own facade description uses its storey as the bay and floor module.
  const authored = b.name ? AUTHORED[b.name] : undefined;
  if (authored) style = { ...style, bay: authored.storey.width, floor: authored.storey.height };
  const groundSpec = authored?.ground && tall > authored.ground.height + 2.5 ? authored.ground : undefined;
  const shop = !authored && !!style.shopfront && tall > 6.5 && area > 70;
  // The plinth rises to just above the highest ground, so sloping sites show a basement wall.
  const plinthTop = Math.min(Math.max(g1 + 0.35, g0 + 0.6), g0 + style.floor);
  const shopTop = groundSpec ? plinthTop + groundSpec.height : shop ? plinthTop + 3.6 : plinthTop;
  const floorH = Math.max(2.6, (mainTop - shopTop) / Math.max(1, Math.round((mainTop - shopTop) / style.floor)));

  const wall = authored ? new THREE.Color(authored.plain ?? authored.storey.wall) : new THREE.Color(rs.wall).multiplyScalar(0.95 + rs.seed * 0.08);
  const wallLow = wall.clone().multiplyScalar(0.84); // darker towards the ground: cheap ambient occlusion
  const trim = new THREE.Color(style.trim);
  const plinth = trim.clone().multiplyScalar(0.78);
  const plinthLow = plinth.clone().multiplyScalar(0.8);
  const tiled = (b.tile ?? (style.roof === 'tile' ? 1 : 0)) > 0.12;
  // The tile photograph carries the colour; each roof is only nudged lighter or darker.
  const pitchedColor = tiled ? new THREE.Color(1.18, 1.05, 1.0).multiplyScalar(0.92 + rs.seed * 0.2) : new THREE.Color('#6d7178');
  const flatColor = b.roofRgb ? new THREE.Color().setRGB(b.roofRgb[0] / 255, b.roofRgb[1] / 255, b.roofRgb[2] / 255, THREE.SRGBColorSpace).multiplyScalar(0.82) : new THREE.Color(style.roofColor);

  const plain = buffers.get('plain');
  const facade = buffers.get(authored ? `bay:${b.name}` : `facade:${style.facade}`);
  const shopBuffer = groundSpec ? buffers.get(`ground:${b.name}`) : shop ? buffers.get(`shop:${Math.floor(rs.seed * 5)}`) : null;
  const groundBay = groundSpec ? groundSpec.width : 5.4;
  // An authored facade is drawn in its real colours, so it is not tinted.
  const facadeLow = authored ? WHITE : shop ? wall : wallLow;
  const facadeHigh = authored ? WHITE : wall;

  // ---- outer walls: follow the footprint, as tall as the roof part behind each stretch ----
  // Courtyard rings are walked backwards so the same maths yields normals pointing into the courtyard.
  const rings: Pt[][] = [b.ring, ...holes.map((h) => h.slice().reverse())];
  for (const ring of rings) {
    const n = ring.length;
    for (let i = 0; i < n; i++) {
      const a = ring[i];
      const c = ring[(i + 1) % n];
      const dx = c[0] - a[0];
      const dz = c[1] - a[1];
      const len = Math.hypot(dx, dz);
      if (len < 0.05) continue;
      const nx = dz / len;
      const nz = -dx / len;
      const bays = Math.max(1, Math.round(len / style.bay));
      const runs = wallRuns(a, c, (x, z) => partAt(parts, x - nx * 0.9, z - nz * 0.9)?.wallTop ?? mainTop);

      for (const run of runs) {
        const ax = a[0] + dx * run.t0;
        const az = a[1] + dz * run.t0;
        const bx = a[0] + dx * run.t1;
        const bz = a[1] + dz * run.t1;
        const runLen = len * (run.t1 - run.t0);
        const top = run.y;
        const low = top - g0 < 2.4;
        const flatTop = partAt(parts, (ax + bx) / 2 - nx * 0.9, (az + bz) / 2 - nz * 0.9)?.pitched === false;
        const corniceH = low ? 0.15 : Math.min(flatTop ? 0.5 : 0.75, (top - g0) * 0.1);
        const wallTop = top - corniceH;
        const pTop = Math.min(plinthTop, wallTop);
        const sTop = Math.min(shopTop, wallTop);

        plain.wall(ax, az, bx, bz, base, pTop, nx, nz, 0, 1, 0, 1, plinthLow, plinth);
        if (shopBuffer && sTop > pTop + 0.5) {
          if (runLen >= 3) shopBuffer.wall(ax, az, bx, bz, pTop, sTop, nx, nz, 0, Math.max(1, Math.round(runLen / groundBay)), 0, 1, WHITE, WHITE);
          else plain.wall(ax, az, bx, bz, pTop, sTop, nx, nz, 0, 1, 0, 1, wallLow, wall);
        }
        if (wallTop > sTop + 0.2) {
          const floors = Math.max(1, Math.round((wallTop - sTop) / floorH));
          if (len >= 2.6 && wallTop - sTop >= 2.2) facade.wall(ax, az, bx, bz, sTop, wallTop, nx, nz, run.t0 * bays, run.t1 * bays, 0, floors, facadeLow, facadeHigh);
          else plain.wall(ax, az, bx, bz, sTop, wallTop, nx, nz, 0, 1, 0, 1, shop ? wall : wallLow, wall);
        }

        // Projecting cornice: face, underside and top.
        const ox = nx * CORNICE_OUT;
        const oz = nz * CORNICE_OUT;
        const ex = run.t0 === 0 ? (-dx / len) * CORNICE_OUT : 0;
        const ez = run.t0 === 0 ? (-dz / len) * CORNICE_OUT : 0;
        const fx = run.t1 === 1 ? (dx / len) * CORNICE_OUT : 0;
        const fz = run.t1 === 1 ? (dz / len) * CORNICE_OUT : 0;
        const cax = ax + ox + ex;
        const caz = az + oz + ez;
        const cbx = bx + ox + fx;
        const cbz = bz + oz + fz;
        plain.wall(cax, caz, cbx, cbz, wallTop, top, nx, nz, 0, 1, 0, 1, trim, trim);
        plain.quad([ax, wallTop, az], [cax, wallTop, caz], [cbx, wallTop, cbz], [bx, wallTop, bz], [0, 0, 0, 0, 0, 0, 0, 0], plinth);
        plain.quad([ax, top, az], [bx, top, bz], [cbx, top, cbz], [cax, top, caz], [0, 0, 0, 0, 0, 0, 0, 0], trim);
        // Back of the parapet, seen from the roof and from above.
        if (flatTop && parapetH > 0.05) plain.wall(bx, bz, ax, az, top - parapetH - 0.05, top, -nx, -nz, 0, 1, 0, 1, plinth, trim);

        const v = collision.vertices.length / 3;
        collision.vertices.push(ax, base, az, bx, base, bz, bx, top, bz, ax, top, az);
        collision.indices.push(v, v + 1, v + 2, v, v + 2, v + 3);
      }
    }
  }

  // ---- roofs and the step walls between roof parts -----------------------------------
  const theta = orientedBox(b.ring).angle;
  for (const part of parts) {
    const eaves: Array<[Pt, Pt]> = [];
    const partRings: Pt[][] = [part.ring, ...part.holes.map((h) => h.slice().reverse())];
    for (const ring of partRings) {
      const n = ring.length;
      for (let i = 0; i < n; i++) {
        const a = ring[i];
        const c = ring[(i + 1) % n];
        const dx = c[0] - a[0];
        const dz = c[1] - a[1];
        const len = Math.hypot(dx, dz);
        if (len < 0.05) continue;
        const nx = dz / len;
        const nz = -dx / len;
        // What is just outside this stretch of the part's edge?  null = the open air beyond the
        // footprint (the facade handles that); otherwise the roof level of the neighbouring part.
        const outside = (x: number, z: number): number | null => {
          const qx = x + nx * 0.9;
          const qz = z + nz * 0.9;
          if (!pointInPolygon(qx, qz, b.ring, holes)) return null;
          const other = partAt(parts, qx, qz, part);
          return other ? (other.pitched ? other.level : other.level) : g1;
        };
        if (part.pitched) {
          // Eaves run wherever the roof is not butting against something taller.
          const n2 = Math.max(1, Math.round(len / 3));
          for (let k = 0; k < n2; k++) {
            const t0 = k / n2;
            const t1 = (k + 1) / n2;
            const mx = a[0] + dx * (t0 + t1) * 0.5;
            const mz = a[1] + dz * (t0 + t1) * 0.5;
            const o = outside(mx, mz);
            if (o === null || o < part.level + 0.6) eaves.push([[a[0] + dx * t0, a[1] + dz * t0], [a[0] + dx * t1, a[1] + dz * t1]]);
          }
        }
        const selfTop = part.pitched ? part.level : part.wallTop - parapetH * 0.5;
        for (const run of wallRuns(a, c, (x, z) => {
          const o = outside(x, z);
          return o === null || selfTop - o < 0.5 ? null : o;
        })) {
          const ax = a[0] + dx * run.t0;
          const az = a[1] + dz * run.t0;
          const bx = a[0] + dx * run.t1;
          const bz = a[1] + dz * run.t1;
          const drop = selfTop - run.y;
          const runLen = len * (run.t1 - run.t0);
          if (drop >= 3 && runLen >= 5) {
            facade.wall(ax, az, bx, bz, run.y - 0.1, selfTop, nx, nz, 0, Math.max(1, Math.round(runLen / style.bay)), 0, Math.max(1, Math.round(drop / floorH)), facadeHigh, facadeHigh);
          } else {
            plain.wall(ax, az, bx, bz, run.y - 0.1, selfTop, nx, nz, 0, 1, 0, 1, wallLow, wall);
          }
        }
      }
    }

    if (part.pitched) {
      addPitchedRoof(tiled ? buffers.get('tile') : plain, part, eaves, theta, pitchedColor);
    } else {
      const cap = triangulate(part.ring, part.holes);
      const first = plain.vertexCount;
      for (const [x, z] of cap.points) plain.vertex(x, part.level, z, 0, 1, 0, 0, 0, flatColor.r, flatColor.g, flatColor.b);
      for (const [i0, i1, i2] of cap.triangles) plain.triangle(first + i0, first + i1, first + i2);
    }
  }

  // Collision lid, so nothing can drop into a building from above.
  {
    const cap = triangulate(b.ring, holes);
    const first = collision.vertices.length / 3;
    for (const [x, z] of cap.points) collision.vertices.push(x, mainTop, z);
    for (const [i0, i1, i2] of cap.triangles) collision.indices.push(first + i0, first + i1, first + i2);
  }
}

function createMaterial(key: MaterialKey): THREE.Material {
  if (key === 'plain') return new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0 });
  if (key === 'tile') return new THREE.MeshStandardMaterial({ map: tileTexture(), normalMap: tileNormalMap(), vertexColors: true, roughness: 0.78, metalness: 0 });
  if (key.startsWith('bay:')) return new THREE.MeshStandardMaterial({ map: authoredFacadeTexture(AUTHORED[key.slice(4)].storey, 2), vertexColors: true, roughness: 0.9, metalness: 0 });
  if (key.startsWith('ground:')) return new THREE.MeshStandardMaterial({ map: authoredFacadeTexture(AUTHORED[key.slice(7)].ground!, 1), vertexColors: true, roughness: 0.9, metalness: 0 });
  if (key.startsWith('shop:')) return new THREE.MeshStandardMaterial({ map: facadeTexture('shop', Number(key.slice(5))), vertexColors: true, roughness: 0.85 });
  return new THREE.MeshStandardMaterial({ map: facadeTexture(key.slice(7) as FacadeKind), vertexColors: true, roughness: 0.9, metalness: 0 });
}

/** Buildings are grouped into square tiles so whole neighbourhoods can be culled when out of view. */
const TILE = 220;

/**
 * Every building that is not a hand-built landmark. Footprints come from
 * OpenStreetMap; wall heights, roof levels, roof pitches and the ground each
 * building stands on come from LiDAR (see scripts/generate-buildings/massing.py).
 */
export function Buildings() {
  const { meshes, colliders } = useMemo(() => {
    const tiles = new Map<string, MeshBufferSet<MaterialKey>>();
    const collision: Collision = { vertices: [], indices: [] };
    for (const b of campus.buildings) {
      if (HIDDEN_BUILDINGS.has(b.id) || LANDMARK_BUILDINGS.has(b.id)) continue;
      const [cx, cz] = ringCentroid(b.ring);
      const key = `${Math.floor(cx / TILE)},${Math.floor(cz / TILE)}`;
      let buffers = tiles.get(key);
      if (!buffers) tiles.set(key, (buffers = new MeshBufferSet<MaterialKey>()));
      addBuilding(b, resolveStyle(b, Math.abs(ringArea(b.ring)), cx, cz), buffers, collision);
    }
    const materials = new Map<MaterialKey, THREE.Material>();
    const list: Array<{ key: string; geometry: THREE.BufferGeometry; material: THREE.Material }> = [];
    for (const [tile, buffers] of tiles) {
      for (const [key, geometry] of buffers.entries()) {
        let material = materials.get(key);
        if (!material) materials.set(key, (material = createMaterial(key)));
        list.push({ key: `${tile}:${key}`, geometry, material });
      }
    }
    const shapes: ColliderShape[] = [
      { type: 'trimesh', vertices: new Float32Array(collision.vertices), indices: new Uint32Array(collision.indices) },
    ];
    return { meshes: list, colliders: shapes };
  }, []);

  const group = useTileVisibility();
  return (
    <group name="buildings" ref={group}>
      {meshes.map(({ key, geometry, material }) => (
        <mesh key={key} geometry={geometry} material={material} castShadow receiveShadow />
      ))}
      <StaticColliders shapes={colliders} group="world" />
    </group>
  );
}
