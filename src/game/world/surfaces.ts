/**
 * Geometry helpers for things that lie on the ground: draped ribbons (paths,
 * roads, the creek), flat polygons (plazas, pools) and oriented boxes (bridge
 * decks, stair treads).
 */
import * as THREE from 'three';
import type { Pt } from './data/types';
import { densify } from './geo';
import type { MeshBuffer } from './meshBuffer';
import { heightAt } from './terrain/heightfield';

const WHITE = new THREE.Color(1, 1, 1);

/** Triangulates a polygon (with optional holes); triangles are wound to face up. */
export function triangulate(ring: Pt[], holes: Pt[][] = []): { points: Pt[]; triangles: number[][] } {
  const contour = ring.map(([x, z]) => new THREE.Vector2(x, z));
  const holeShapes = holes.map((h) => h.map(([x, z]) => new THREE.Vector2(x, z)));
  const points: Pt[] = [...ring, ...holes.flat()];
  const triangles = THREE.ShapeUtils.triangulateShape(contour, holeShapes).map((t) => {
    const [a, b, c] = t;
    const up = (points[b][1] - points[a][1]) * (points[c][0] - points[a][0]) - (points[b][0] - points[a][0]) * (points[c][1] - points[a][1]);
    return up >= 0 ? [a, b, c] : [a, c, b];
  });
  return { points, triangles };
}

/** Flat polygon at height `y`, textured with world-space UVs so adjoining surfaces line up. */
export function addFlatPolygon(buffer: MeshBuffer, ring: Pt[], holes: Pt[][] | undefined, y: number, tile: number, color: THREE.Color = WHITE): void {
  const { points, triangles } = triangulate(ring, holes ?? []);
  const first = buffer.vertexCount;
  for (const [x, z] of points) buffer.vertex(x, y, z, 0, 1, 0, x / tile, z / tile, color.r, color.g, color.b);
  for (const [a, b, c] of triangles) buffer.triangle(first + a, first + b, first + c);
}

export interface RibbonOptions {
  /** Height above the terrain. */
  lift: number;
  /** Metres covered by one repeat of the texture. */
  tile: number;
  /** Texture follows the ribbon (u across, v along) instead of world axes. Used for crossings and water. */
  aligned?: boolean;
  /** Fixed heights per input point instead of following the terrain (bridges, water). */
  heights?: number[];
  /** Round the two ends. */
  caps?: boolean;
  color?: THREE.Color;
}

/**
 * A strip of the given width following a polyline, draped over the terrain.
 * Wide ribbons are subdivided across their width so they follow cross slopes.
 */
export function addRibbon(buffer: MeshBuffer, pts: Pt[], width: number, options: RibbonOptions): void {
  const { lift, tile, aligned = false, heights, caps = true, color = WHITE } = options;
  if (pts.length < 2) return;
  const line = heights ? pts : densify(pts, 2.8);
  const n = line.length;
  const across = Math.max(1, Math.ceil(width / 3.2));
  const half = width / 2;
  const first = buffer.vertexCount;
  let along = 0;

  for (let i = 0; i < n; i++) {
    const prev = line[Math.max(0, i - 1)];
    const next = line[Math.min(n - 1, i + 1)];
    let tx = next[0] - prev[0];
    let tz = next[1] - prev[1];
    const tl = Math.hypot(tx, tz) || 1;
    tx /= tl;
    tz /= tl;
    if (i > 0) along += Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]);
    for (let j = 0; j <= across; j++) {
      const o = -half + (width * j) / across;
      const x = line[i][0] - tz * o;
      const z = line[i][1] + tx * o;
      const y = (heights ? heights[i] : heightAt(x, z)) + lift;
      const u = aligned ? (o + half) / tile : x / tile;
      const v = aligned ? along / tile : z / tile;
      buffer.vertex(x, y, z, 0, 1, 0, u, v, color.r, color.g, color.b);
    }
  }
  const row = across + 1;
  for (let i = 0; i < n - 1; i++) {
    for (let j = 0; j < across; j++) {
      const a = first + i * row + j;
      const b = a + 1;
      const c = a + row;
      const d = c + 1;
      // With the lateral axis (-tz, tx) these orders face up.
      buffer.triangle(a, b, c);
      buffer.triangle(b, d, c);
    }
  }

  if (caps && !heights) {
    for (const end of [0, n - 1]) {
      const inner = line[end === 0 ? 1 : n - 2];
      const p = line[end];
      const angle = Math.atan2(p[1] - inner[1], p[0] - inner[0]);
      addDisc(buffer, p[0], p[1], half, angle - Math.PI / 2, angle + Math.PI / 2, 6, lift, tile, aligned, color);
    }
    // Round joins hide the notch at sharp corners.
    for (let i = 1; i < pts.length - 1; i++) {
      const a1 = Math.atan2(pts[i][1] - pts[i - 1][1], pts[i][0] - pts[i - 1][0]);
      const a2 = Math.atan2(pts[i + 1][1] - pts[i][1], pts[i + 1][0] - pts[i][0]);
      let turn = Math.abs(a2 - a1);
      if (turn > Math.PI) turn = Math.PI * 2 - turn;
      if (turn > 0.45) addDisc(buffer, pts[i][0], pts[i][1], half, 0, Math.PI * 2, 10, lift, tile, aligned, color);
    }
  }
}

function addDisc(
  buffer: MeshBuffer, cx: number, cz: number, radius: number, from: number, to: number, segments: number,
  lift: number, tile: number, aligned: boolean, color: THREE.Color,
): void {
  const centre = buffer.vertex(cx, heightAt(cx, cz) + lift, cz, 0, 1, 0, aligned ? 0.5 : cx / tile, aligned ? 0 : cz / tile, color.r, color.g, color.b);
  let prev = -1;
  for (let k = 0; k <= segments; k++) {
    const a = from + ((to - from) * k) / segments;
    const x = cx + Math.cos(a) * radius;
    const z = cz + Math.sin(a) * radius;
    const v = buffer.vertex(x, heightAt(x, z) + lift, z, 0, 1, 0, aligned ? 0.5 : x / tile, aligned ? 0 : z / tile, color.r, color.g, color.b);
    // Increasing angle in (x, z) is clockwise seen from above, so centre -> next -> prev faces up.
    if (prev >= 0) buffer.triangle(centre, v, prev);
    prev = v;
  }
}

const _m = new THREE.Matrix4();
const _f = new THREE.Vector3();
const _r = new THREE.Vector3();
const _u = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);

/**
 * A box stretched between two points. Its top face runs from `a` to `b`;
 * `width` is horizontal and `thickness` hangs below the top face.
 */
export function addBeam(
  buffer: MeshBuffer,
  a: [number, number, number],
  b: [number, number, number],
  width: number,
  thickness: number,
  color: THREE.Color,
): void {
  _f.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const length = _f.length();
  if (length < 1e-4) return;
  _f.divideScalar(length);
  // Right-handed basis (right, up, forward) so the box is rotated, not mirrored.
  _r.crossVectors(UP, _f).normalize();
  _u.crossVectors(_f, _r).normalize();
  _m.makeBasis(_r, _u, _f);
  _m.setPosition((a[0] + b[0]) / 2 - (_u.x * thickness) / 2, (a[1] + b[1]) / 2 - (_u.y * thickness) / 2, (a[2] + b[2]) / 2 - (_u.z * thickness) / 2);
  const geometry = new THREE.BoxGeometry(width, thickness, length).applyMatrix4(_m);
  buffer.append(geometry, color);
  geometry.dispose();
}
