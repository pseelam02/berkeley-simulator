import { useMemo } from 'react';
import * as THREE from 'three';
import { StaticColliders, type ColliderShape } from '../../physics/StaticColliders';
import { campus } from '../data/campus';
import type { CampusBuilding, Pt } from '../data/types';
import { offsetRing, orientedBox, pointInRing, ringArea, ringCentroid } from '../geo';
import { MeshBufferSet } from '../meshBuffer';
import { HIDDEN_BUILDINGS, LANDMARK_BUILDINGS } from '../sites';
import { padHeight } from '../terrain/heightfield';
import { resolveStyle, type ResolvedStyle } from './buildingStyles';
import { facadeTexture, tileTexture, type FacadeKind } from './facadeTextures';

type MaterialKey = `facade:${FacadeKind}` | `shop:${number}` | 'plain' | 'tile';

/** How far walls continue below the ground floor, so sloping ground never exposes a gap. */
const FOUNDATION = 3.2;
const CORNICE_OUT = 0.3;
const EAVE_OUT = 0.75;
/** One repeat of the tile texture covers this many metres of roof. */
const TILE_REPEAT = 1.7;
const WHITE = new THREE.Color(1, 1, 1);

interface Collision {
  vertices: number[];
  indices: number[];
}

/** Triangulates a footprint (with optional courtyards) and returns triangles wound to face up. */
function triangulate(ring: Pt[], holes: Pt[][]): { points: Pt[]; triangles: number[][] } {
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

function addBuilding(b: CampusBuilding, rs: ResolvedStyle, buffers: MeshBufferSet<MaterialKey>, collision: Collision): void {
  const { style } = rs;
  const area = Math.abs(ringArea(b.ring));
  const base = padHeight(b.id);
  const top = base + rs.height;
  const flat = style.roof === 'flat';
  const parapet = flat ? style.parapet : 0.15;
  const crown = top + parapet;
  const corniceH = Math.min(flat ? 0.55 : 0.8, rs.height * 0.12);
  const wallTop = top - corniceH;
  const shop = !!style.shopfront && rs.height > 6.5 && area > 70;
  const plinthTop = base + (shop ? 0.25 : Math.min(1.0, rs.height * 0.12));
  const shopTop = shop ? base + 3.9 : plinthTop;
  const floors = Math.max(1, Math.round((wallTop - shopTop) / style.floor));

  const wall = new THREE.Color(rs.wall).multiplyScalar(0.95 + rs.seed * 0.08);
  const wallLow = wall.clone().multiplyScalar(0.84); // darker towards the ground: cheap ambient occlusion
  const trim = new THREE.Color(style.trim);
  const plinth = trim.clone().multiplyScalar(0.78);
  const plinthLow = plinth.clone().multiplyScalar(0.8);
  const roofColor = new THREE.Color(style.roofColor);

  const plain = buffers.get('plain');
  const facade = buffers.get(`facade:${style.facade}`);
  const shopBuffer = shop ? buffers.get(`shop:${Math.floor(rs.seed * 5)}`) : null;
  const holes = b.holes ?? [];
  const capY = flat ? crown - 0.25 : top;

  // Courtyard rings are walked backwards so the same maths yields normals pointing into the courtyard.
  const rings: Pt[][] = [b.ring, ...holes.map((h) => h.slice().reverse())];
  for (const ring of rings) {
    const n = ring.length;
    const cornice = offsetRing(ring, CORNICE_OUT);
    for (let i = 0; i < n; i++) {
      const a = ring[i];
      const c = ring[(i + 1) % n];
      const dx = c[0] - a[0];
      const dz = c[1] - a[1];
      const len = Math.hypot(dx, dz);
      if (len < 0.05) continue;
      const nx = dz / len;
      const nz = -dx / len;

      plain.wall(a[0], a[1], c[0], c[1], base - FOUNDATION, plinthTop, nx, nz, 0, 1, 0, 1, plinthLow, plinth);
      if (shopBuffer) {
        if (len >= 3) shopBuffer.wall(a[0], a[1], c[0], c[1], plinthTop, shopTop, nx, nz, 0, Math.max(1, Math.round(len / 5.4)), 0, 1, WHITE, WHITE);
        else plain.wall(a[0], a[1], c[0], c[1], plinthTop, shopTop, nx, nz, 0, 1, 0, 1, wallLow, wall);
      }
      if (len >= 2.6) {
        const bays = Math.max(1, Math.round(len / style.bay));
        facade.wall(a[0], a[1], c[0], c[1], shopTop, wallTop, nx, nz, 0, bays, 0, floors, shop ? wall : wallLow, wall);
      } else {
        plain.wall(a[0], a[1], c[0], c[1], shopTop, wallTop, nx, nz, 0, 1, 0, 1, shop ? wall : wallLow, wall);
      }

      // Projecting cornice: face, underside and top.
      const ca = cornice[i];
      const cc = cornice[(i + 1) % n];
      plain.wall(ca[0], ca[1], cc[0], cc[1], wallTop, crown, nx, nz, 0, 1, 0, 1, trim, trim);
      plain.quad([a[0], wallTop, a[1]], [ca[0], wallTop, ca[1]], [cc[0], wallTop, cc[1]], [c[0], wallTop, c[1]], [0, 0, 0, 0, 0, 0, 0, 0], plinth);
      plain.quad([a[0], crown, a[1]], [c[0], crown, c[1]], [cc[0], crown, cc[1]], [ca[0], crown, ca[1]], [0, 0, 0, 0, 0, 0, 0, 0], trim);
      if (flat) plain.wall(c[0], c[1], a[0], a[1], capY, crown, -nx, -nz, 0, 1, 0, 1, plinth, trim);

      // Collision: one tall quad per wall.
      const v = collision.vertices.length / 3;
      collision.vertices.push(a[0], base - FOUNDATION, a[1], c[0], base - FOUNDATION, c[1], c[0], crown, c[1], a[0], crown, a[1]);
      collision.indices.push(v, v + 1, v + 2, v, v + 2, v + 3);
    }
  }

  // Roof.
  const cap = triangulate(b.ring, holes);
  const addCap = (y: number, color: THREE.Color) => {
    const first = plain.vertexCount;
    for (const [x, z] of cap.points) plain.vertex(x, y, z, 0, 1, 0, 0, 0, color.r, color.g, color.b);
    for (const [i0, i1, i2] of cap.triangles) plain.triangle(first + i0, first + i1, first + i2);
  };
  {
    const first = collision.vertices.length / 3;
    for (const [x, z] of cap.points) collision.vertices.push(x, crown, z);
    for (const [i0, i1, i2] of cap.triangles) collision.indices.push(first + i0, first + i1, first + i2);
  }

  if (flat) {
    addCap(capY, roofColor);
    // Rooftop plant room breaks up the skyline of larger blocks.
    if (area > 450 && holes.length === 0) {
      const [cx, cz] = ringCentroid(b.ring);
      if (pointInRing(cx, cz, b.ring)) {
        const box = orientedBox(b.ring);
        const w = Math.min(box.w * 0.34, 14);
        const d = Math.min(box.d * 0.34, 12);
        const h = 2.6 + rs.seed * 1.4;
        const geometry = new THREE.BoxGeometry(w, h, d).rotateY(-box.angle).translate(cx, capY + h / 2, cz);
        plain.append(geometry, trim.clone().multiplyScalar(0.86));
      }
    }
    return;
  }

  const tiles = style.roof === 'tile' ? buffers.get('tile') : plain;
  const slope = (p0: [number, number, number], p1: [number, number, number], p2: [number, number, number], p3: [number, number, number]) => {
    // p0-p1 is the eave, p3-p2 the upper edge. Flip if the winding would face downwards.
    const ny = (p1[2] - p0[2]) * (p3[0] - p0[0]) - (p1[0] - p0[0]) * (p3[2] - p0[2]);
    const eave = Math.hypot(p1[0] - p0[0], p1[2] - p0[2]) / TILE_REPEAT;
    const run = Math.hypot(p3[0] - p0[0], p3[1] - p0[1], p3[2] - p0[2]) / TILE_REPEAT;
    const upper = Math.hypot(p2[0] - p3[0], p2[2] - p3[2]) / TILE_REPEAT;
    const inset = (eave - upper) / 2;
    if (ny >= 0) tiles.quad(p0, p1, p2, p3, [0, 0, eave, 0, eave - inset, run, inset, run], roofColor);
    else tiles.quad(p1, p0, p3, p2, [eave, 0, 0, 0, inset, run, eave - inset, run], roofColor);
  };

  const box = orientedBox(b.ring);
  // Only true rectangles get a single hipped roof; L-, U- and E-shaped footprints would have it
  // bridge their courtyards, so they get a roof that follows the outline instead.
  const rectangular = holes.length === 0 && area / (box.w * box.d) > 0.92;
  const eaveY = top + 0.12;

  if (style.roof === 'tile' && rectangular) {
    // Hipped roof over the footprint's bounding rectangle.
    const ux = Math.cos(box.angle);
    const uz = Math.sin(box.angle);
    const longIsU = box.w >= box.d;
    const lx = longIsU ? ux : -uz;
    const lz = longIsU ? uz : ux;
    const sx = longIsU ? -uz : ux;
    const sz = longIsU ? ux : uz;
    const L = (longIsU ? box.w : box.d) / 2 + EAVE_OUT;
    const S = (longIsU ? box.d : box.w) / 2 + EAVE_OUT;
    const rise = Math.min(S * 0.5, 7);
    const ridge = Math.max(0, L - S);
    const at = (l: number, s: number, y: number): [number, number, number] => [box.cx + lx * l + sx * s, y, box.cz + lz * l + sz * s];
    const c0 = at(-L, -S, eaveY);
    const c1 = at(L, -S, eaveY);
    const c2 = at(L, S, eaveY);
    const c3 = at(-L, S, eaveY);
    const r0 = at(-ridge, 0, eaveY + rise);
    const r1 = at(ridge, 0, eaveY + rise);
    slope(c0, c1, r1, r0);
    slope(c2, c3, r0, r1);
    slope(c1, c2, r1, r1);
    slope(c3, c0, r0, r0);
    return;
  }

  // Any other shape: a tiled (or slate) skirt sloping in from the eaves to a flat top.
  const mansard = style.roof === 'mansard';
  let inset = mansard ? 1.7 : Math.min(5, Math.max(2.2, Math.min(box.w, box.d) * 0.28));
  let inner: Pt[] | null = null;
  if (holes.length === 0) {
    for (let attempt = 0; attempt < 2 && !inner; attempt++, inset /= 2) {
      const candidate = offsetRing(b.ring, -inset);
      const ok = ringArea(candidate) > area * 0.3 && candidate.every(([x, z]) => pointInRing(x, z, b.ring));
      if (ok) inner = candidate;
    }
  }
  if (!inner) {
    addCap(top + 0.1, roofColor);
    return;
  }
  const rise = mansard ? 3.0 : inset * 0.5;
  const outer = offsetRing(b.ring, mansard ? 0.2 : EAVE_OUT);
  for (let i = 0; i < outer.length; i++) {
    const j = (i + 1) % outer.length;
    slope([outer[i][0], eaveY, outer[i][1]], [outer[j][0], eaveY, outer[j][1]], [inner[j][0], eaveY + rise, inner[j][1]], [inner[i][0], eaveY + rise, inner[i][1]]);
  }
  const topCap = triangulate(inner, []);
  const first = plain.vertexCount;
  const capColor = roofColor.clone().multiplyScalar(0.9);
  for (const [x, z] of topCap.points) plain.vertex(x, eaveY + rise, z, 0, 1, 0, 0, 0, capColor.r, capColor.g, capColor.b);
  for (const [i0, i1, i2] of topCap.triangles) plain.triangle(first + i0, first + i1, first + i2);
}

function createMaterial(key: MaterialKey): THREE.Material {
  if (key === 'plain') return new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0 });
  if (key === 'tile') return new THREE.MeshStandardMaterial({ map: tileTexture(), vertexColors: true, roughness: 0.82, metalness: 0 });
  if (key.startsWith('shop:')) return new THREE.MeshStandardMaterial({ map: facadeTexture('shop', Number(key.slice(5))), vertexColors: true, roughness: 0.85 });
  return new THREE.MeshStandardMaterial({ map: facadeTexture(key.slice(7) as FacadeKind), vertexColors: true, roughness: 0.9, metalness: 0 });
}

/**
 * Every building that is not a hand-built landmark, generated from its
 * OpenStreetMap footprint. All of them are merged into a few meshes (one per
 * material) plus one static collision mesh.
 */
export function Buildings() {
  const { meshes, colliders } = useMemo(() => {
    const buffers = new MeshBufferSet<MaterialKey>();
    const collision: Collision = { vertices: [], indices: [] };
    for (const b of campus.buildings) {
      if (HIDDEN_BUILDINGS.has(b.id) || LANDMARK_BUILDINGS.has(b.id)) continue;
      const [cx, cz] = ringCentroid(b.ring);
      addBuilding(b, resolveStyle(b, Math.abs(ringArea(b.ring)), cx, cz), buffers, collision);
    }
    const shapes: ColliderShape[] = [
      { type: 'trimesh', vertices: new Float32Array(collision.vertices), indices: new Uint32Array(collision.indices) },
    ];
    return {
      meshes: buffers.entries().map(([key, geometry]) => ({ key, geometry, material: createMaterial(key) })),
      colliders: shapes,
    };
  }, []);

  return (
    <group name="buildings">
      {meshes.map(({ key, geometry, material }) => (
        <mesh key={key} geometry={geometry} material={material} castShadow receiveShadow />
      ))}
      <StaticColliders shapes={colliders} group="world" />
    </group>
  );
}
