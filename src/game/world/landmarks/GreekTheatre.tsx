/**
 * Hearst Greek Theatre (John Galen Howard, 1903).
 *
 * Every level is measured from the 2021 LiDAR and agrees with W. D. Armes, *The Greek Theater at
 * Berkeley* (1905), to within about half a metre; see research/buildings/greek-theatre/ and GREEK
 * in sites.ts. The bowl is built as solid concrete sectors on ground that is dropped out of the
 * way, so the steps are crisp and every surface can be walked as in reality:
 *
 *   orchestra   a level floor (50 ft circle and apron) in front of the stage
 *   lower tier  12 broad, low steps carrying folding chairs, in six sections
 *   diazoma     the walkway between the tiers, level with the stage, behind a low parapet
 *   upper tier  the 6 ft wall, then 19 concrete rows (16 in x 30 in) split by 11 aisles of
 *               half-height steps into ten wedges; seat numbers painted along each row
 *   top         a parapet, the walk round the rim and the curb of the lawn above
 *   stage       raised 6 ft, closed on three sides by the 42 ft wall of 14 engaged Doric
 *               columns, panels, the royal door and two side doors, a triglyph frieze with
 *               round bosses and a heavy cornice; the side walls end in massive pylons
 *
 * Frame: origin at the centre of the orchestra, +z from the stage into the bowl, y above the datum.
 */
import { useFrame } from '@react-three/fiber';
import { useMemo } from 'react';
import { useSettings } from '../../../state/settings';
import * as THREE from 'three';
import { GREEK, greekFloorOutline } from '../sites';
import { LandmarkModel } from './LandmarkModel';
import { ModelBuilder, shade } from './ModelBuilder';

const DEG = Math.PI / 180;

// Colours: hand-finished Portland cement render and weathered concrete (photographs 01, 02, 07).
const RENDER = '#aca89f';
const RENDER_SHADE = '#959189';
const COLUMN = '#b9b5ab';
const PANEL = '#9b978e';
const SEAT_TOP = '#9f9a8f';
const SEAT_RISER = '#7d796f';
const LOWER_TOP = '#a59f93';
const LOWER_RISER = '#868177';
const FLOOR = '#b6b1a5';
const STAGE = '#93918b';
const STAGE_FRONT = '#7a776f';
const PARAPET = '#8f8a7f';
const DOOR = '#3c4144';
const OPENING = '#24282a';
const STONE_CHAIR = '#d9d3c5';
const CHAIR = '#9b907f';

type Edge = (r: number) => number;
const P = (r: number, a: number, y: number): [number, number, number] => [r * Math.sin(a), y, r * Math.cos(a)];

/** Collects quads as triangles, each wound so that its normal agrees with the hint given for it. */
class Faces {
  readonly flat: number[] = [];
  quad(p0: number[], p1: number[], p2: number[], p3: number[], hint: [number, number, number]) {
    this.tri(p0, p1, p2, hint);
    this.tri(p0, p2, p3, hint);
  }
  tri(a: number[], b: number[], c: number[], hint: [number, number, number]) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    if (nx * hint[0] + ny * hint[1] + nz * hint[2] >= 0) this.flat.push(...a, ...b, ...c);
    else this.flat.push(...a, ...c, ...b);
  }
  geometry(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.flat, 3));
    g.computeVertexNormals();
    return g;
  }
}

/**
 * A solid slice of the bowl: from radius r0 to r1, between the bowl angles given by `left(r)` and
 * `right(r)` (so aisle edges can stay parallel), from y0 up to y1. Returns the top and the sides
 * as separate geometries so they can be shaded differently. Faces point outwards.
 */
function sector(r0: number, r1: number, left: Edge, right: Edge, y0: number, y1: number): { top: THREE.BufferGeometry; sides: THREE.BufferGeometry } {
  const span = Math.max(right(r1) - left(r1), right(r0) - left(r0));
  const n = Math.max(1, Math.ceil(span / (2.5 * DEG)));
  const a = (r: number, i: number) => left(r) + ((right(r) - left(r)) * i) / n;
  const top = new Faces();
  const sides = new Faces();
  for (let i = 0; i < n; i++) {
    const mid = (a(r0, i) + a(r0, i + 1)) / 2;
    const radial: [number, number, number] = [Math.sin(mid), 0, Math.cos(mid)];
    const i0 = P(r0, a(r0, i), y1);
    const i1 = P(r0, a(r0, i + 1), y1);
    const o0 = P(r1, a(r1, i), y1);
    const o1 = P(r1, a(r1, i + 1), y1);
    top.quad(i0, o0, o1, i1, [0, 1, 0]);
    // Front (the riser, facing the orchestra) and back.
    sides.quad(P(r0, a(r0, i), y0), i0, i1, P(r0, a(r0, i + 1), y0), [-radial[0], 0, -radial[2]]);
    sides.quad(P(r1, a(r1, i + 1), y0), o1, o0, P(r1, a(r1, i), y0), radial);
  }
  // Ends: facing round the bowl, away from the slice.
  const endHint = (ang: number, sign: number): [number, number, number] => [sign * Math.cos(ang), 0, -sign * Math.sin(ang)];
  const aL = (left(r0) + left(r1)) / 2;
  const aR = (right(r0) + right(r1)) / 2;
  sides.quad(P(r1, a(r1, 0), y0), P(r1, a(r1, 0), y1), P(r0, a(r0, 0), y1), P(r0, a(r0, 0), y0), endHint(aL, -1));
  sides.quad(P(r0, a(r0, n), y0), P(r0, a(r0, n), y1), P(r1, a(r1, n), y1), P(r1, a(r1, n), y0), endHint(aR, 1));
  return { top: top.geometry(), sides: sides.geometry() };
}

/** Upward-facing quads given as a flat list of triangles. */
function upward(flat: number[]): THREE.BufferGeometry {
  const f = new Faces();
  for (let t = 0; t < flat.length; t += 9) f.tri(flat.slice(t, t + 3), flat.slice(t + 3, t + 6), flat.slice(t + 6, t + 9), [0, 1, 0]);
  return f.geometry();
}

/** Adds a solid (top and sides, each with its own colour) and its collision mesh. */
function solid(b: ModelBuilder, s: { top: THREE.BufferGeometry; sides: THREE.BufferGeometry }, top: string, sides: string, collide = true) {
  if (collide) {
    b.collideMesh(s.top);
    b.collideMesh(s.sides);
  }
  b.add('stone', s.top, top);
  b.add('stone', s.sides, sides);
}

/** Angle of the edge of an aisle of width w centred on bowl angle `at`, on the side `sign`, at radius r. */
const aisleEdge = (at: number, w: number, sign: number): Edge => (r) => at * DEG + sign * Math.asin(Math.min(1, w / 2 / r));

/** The wedges between a list of aisle centres (degrees), each bounded by the aisles' edges. */
function wedges(aisles: readonly number[], w: number, ends: [number, number] | null): Array<[Edge, Edge]> {
  const out: Array<[Edge, Edge]> = [];
  if (ends) out.push([() => ends[0] * DEG, aisleEdge(aisles[0], w, -1)]);
  for (let i = 0; i < aisles.length - 1; i++) out.push([aisleEdge(aisles[i], w, 1), aisleEdge(aisles[i + 1], w, -1)]);
  if (ends) out.push([aisleEdge(aisles[aisles.length - 1], w, 1), () => ends[1] * DEG]);
  return out;
}

/** A box given by its centre on the bowl ray at angle `a` (radians), radius r, base y; w across, d along the ray. */
function rayBox(b: ModelBuilder, a: number, r: number, y: number, w: number, h: number, d: number, color: string, collide = true) {
  const g = new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0).rotateY(a).translate(r * Math.sin(a), y, r * Math.cos(a));
  if (collide) b.collideMesh(g);
  b.add('stone', g, color);
}

function build(): ModelBuilder {
  const G = GREEK;
  const b = new ModelBuilder(G.x, 0, G.z, G.rotY);
  const span = G.span / DEG;
  const base = G.baseY;

  // ---- orchestra floor -------------------------------------------------------------------
  const outline = greekFloorOutline();
  const shape = new THREE.Shape(outline.map(([x, z]) => new THREE.Vector2(x, -z)));
  const floor = new THREE.ExtrudeGeometry(shape, { depth: G.orchestraY - base, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, base, 0);
  b.collideMesh(floor);
  b.add('stone', floor, FLOOR);
  // The 50 ft orchestra circle is picked out by a slightly darker ring in the floor (photograph 01).
  const ring = new THREE.RingGeometry(7.55, 7.7, 64).rotateX(-Math.PI / 2).translate(0, G.orchestraY + 0.006, 0);
  b.add('stone', ring, shade(FLOOR, 0.88));

  // ---- lower tier: 12 broad low steps, continuous (the aisles are only gaps in the chairs) -----
  const { r0: l0, r1: l1, steps } = G.lower;
  const tread = (l1 - l0) / steps;
  const lowerRise = (G.diazomaY - G.orchestraY) / steps;
  const ends: Edge[] = [() => -G.span, () => G.span];
  for (let i = 0; i < steps; i++) {
    const top = G.orchestraY + lowerRise * (i + 1);
    solid(b, sector(l0 + i * tread, l0 + (i + 1) * tread, ends[0], ends[1], base, top), i % 2 ? LOWER_TOP : shade(LOWER_TOP, 0.985).getStyle(), LOWER_RISER);
  }

  // ---- diazoma, its parapet and the 6 ft wall ------------------------------------------------
  solid(b, sector(l1, G.frontWall.r0, ends[0], ends[1], base, G.diazomaY), shade(FLOOR, 0.95).getStyle(), LOWER_RISER);
  for (const [le, re] of wedges(G.lowerAisles, 1.4, [-span, span])) {
    solid(b, sector(G.parapet.r0, G.parapet.r1, le, re, G.diazomaY, G.parapet.top), shade(PARAPET, 1.06).getStyle(), PARAPET);
  }
  // The two end aisles run along the ends of the seating, so the outer wedges stop an aisle's width short.
  const endEdge = (sign: number): Edge => (r) => sign * (G.span - Math.asin(G.aisleWidth / r));
  const inner = G.upperAisles.slice(1, -1);
  const upperWedges: Array<[Edge, Edge]> = [
    [endEdge(-1), aisleEdge(inner[0], G.aisleWidth, -1)],
    ...wedges(inner, G.aisleWidth, null),
    [aisleEdge(inner[inner.length - 1], G.aisleWidth, 1), endEdge(1)],
  ];
  for (const [le, re] of upperWedges) {
    solid(b, sector(G.frontWall.r0, G.frontWall.r1, le, re, base, G.frontWall.top), shade(PARAPET, 1.04).getStyle(), PARAPET);
  }

  // ---- upper tier: 19 rows in ten wedges --------------------------------------------------------
  const U = G.upper;
  const rowTop = (i: number) => U.firstTop + U.rise * i;
  const rowR = (i: number) => U.r0 + U.depth * i;
  const marks: number[] = [];
  for (let i = 0; i < U.rows; i++) {
    for (const [le, re] of upperWedges) {
      solid(b, sector(rowR(i), rowR(i + 1), le, re, base, rowTop(i)), SEAT_TOP, SEAT_RISER);
      // Painted seat numbers: a small white mark every 0.55 m near the front edge of the row (photograph 01).
      const r = rowR(i) + 0.12;
      const a0 = le(r);
      const a1 = re(r);
      const count = Math.floor(((a1 - a0) * r) / 0.55);
      for (let k = 0; k < count; k++) {
        const a = a0 + ((k + 0.5) * (a1 - a0)) / count;
        const c = Math.cos(a);
        const s = Math.sin(a);
        const y = rowTop(i) + 0.008;
        const hw = 0.06;
        const hd = 0.045;
        // Corners of a little rectangle in the row's own across/along directions.
        const ax = c, az = -s; // across
        const rx = s, rz = c; // along the ray
        const cx = r * s;
        const cz = r * c;
        const p = (u: number, v: number) => [cx + ax * u + rx * v, y, cz + az * u + rz * v];
        marks.push(...p(-hw, -hd), ...p(hw, -hd), ...p(hw, hd), ...p(-hw, -hd), ...p(hw, hd), ...p(-hw, hd));
      }
    }
  }
  b.add('stone', upward(marks), '#e9e6de');

  // Aisles of the upper tier: two half-height steps to each row, and a flight through the 6 ft wall.
  const half = U.rise / 2;
  for (const at of G.upperAisles) {
    const end = Math.abs(at) > 90 ? Math.sign(at) : 0;
    const angle = (r: number) => (end ? end * (G.span - Math.asin(G.aisleWidth / 2 / r)) : at * DEG);
    // Through the wall, from the diazoma up to the first row.
    const climb = rowTop(0) - half - G.diazomaY;
    const n = Math.round(climb / 0.2);
    const t = 0.3;
    for (let j = 0; j < n; j++) {
      const r = U.r0 - (n - j) * t + t / 2;
      rayBox(b, angle(r), r, base, G.aisleWidth, G.diazomaY + ((j + 1) * climb) / n - base, t, j % 2 ? LOWER_TOP : SEAT_TOP);
    }
    for (let i = 0; i < U.rows; i++) {
      for (let k = 0; k < 2; k++) {
        const r = rowR(i) + (k + 0.5) * (U.depth / 2);
        const top = rowTop(i) - half + k * half;
        rayBox(b, angle(r), r, base, G.aisleWidth, top - base, U.depth / 2 + 0.005, k ? SEAT_TOP : shade(SEAT_TOP, 1.05).getStyle());
      }
    }
  }

  // ---- top: parapet, walk and curb ----------------------------------------------------------------
  // Nine aisles open at the top; the two end aisles stop at the last row.
  // The openings in the back wall are a little wider than the aisles (1.6 m between the wall ends).
  for (const [le, re] of wedges(G.upperAisles.slice(1, -1), 1.6, [-span - 1.2, span + 1.2])) {
    solid(b, sector(G.backWall.r0, G.backWall.r1, le, re, base, G.backWall.top), shade(PARAPET, 1.05).getStyle(), PARAPET);
  }
  for (const at of G.upperAisles.slice(1, -1)) {
    const climb = G.topWalk.y - rowTop(U.rows - 1);
    // Two steps of 0.34 m through the 0.75 m wall: deep enough to stand on, low enough to step up.
    const depth = (G.backWall.r1 - G.backWall.r0) / 2;
    for (let j = 0; j < 2; j++) {
      rayBox(b, at * DEG, G.backWall.r0 + depth / 2 + j * depth, base, 1.6, rowTop(U.rows - 1) + ((j + 1) * climb) / 2 - base, depth + 0.01, SEAT_TOP);
    }
  }
  const rim: Edge[] = [() => -G.span - 1.6 * DEG, () => G.span + 1.6 * DEG];
  solid(b, sector(G.topWalk.r0, G.topWalk.r1, rim[0], rim[1], base, G.topWalk.y), shade(FLOOR, 0.93).getStyle(), PARAPET);
  solid(b, sector(G.curb.r0, G.curb.r1, rim[0], rim[1], G.topWalk.y - 1, G.curb.top), shade(PARAPET, 1.05).getStyle(), PARAPET);

  // ---- ends of the bowl: retaining walls along the end rays, a parapet above each tier ----------------
  for (const sign of [-1, 1]) {
    const inner: Edge = () => sign * G.span;
    const outer: Edge = (r) => sign * (G.span + Math.atan(1.0 / r));
    const [le, re] = sign < 0 ? [outer, inner] : [inner, outer];
    // Along the lower tier the wall steps up with the steps, a parapet's height above each (photograph 01).
    for (let i = 0; i < steps; i++) {
      solid(b, sector(l0 + i * tread, l0 + (i + 1) * tread, le, re, base, G.orchestraY + lowerRise * (i + 1) + 0.95), shade(PARAPET, 1.05).getStyle(), PARAPET);
    }
    solid(b, sector(l1, G.frontWall.r1, le, re, base, G.frontWall.top + 0.9), shade(PARAPET, 1.05).getStyle(), PARAPET);
    for (let i = 0; i < U.rows; i += 1) {
      solid(b, sector(rowR(i), rowR(i + 1), le, re, base, rowTop(i) + 0.95), shade(PARAPET, 1.05).getStyle(), PARAPET);
    }
  }

  // ---- stone chairs: 28 carved seats along the back step of the lower tier -----------------------
  const chairR = l1 - tread / 2;
  const chairY = G.diazomaY;
  const sections = wedges(G.lowerAisles, 1.4, [-span + 0.8, span - 0.8]);
  const perSection = [5, 4, 5, 5, 4, 5];
  sections.forEach(([le, re], si) => {
    const a0 = le(chairR);
    const a1 = re(chairR);
    const k = perSection[si];
    for (let i = 0; i < k; i++) {
      const a = a0 + ((i + 0.5) * (a1 - a0)) / k;
      const face = a + Math.PI;
      const x = chairR * Math.sin(a);
      const z = chairR * Math.cos(a);
      b.box('stone', 0.62, 0.46, 0.58, x, chairY, z, STONE_CHAIR, { rotY: face });
      const back = new THREE.BoxGeometry(0.66, 0.95, 0.14).translate(0, 0.475, -0.27).rotateY(face);
      b.add('stone', back, STONE_CHAIR, x, chairY + 0.46, z);
      for (const side of [-1, 1]) {
        const arm = new THREE.BoxGeometry(0.1, 0.24, 0.52).translate(side * 0.31, 0.12, 0).rotateY(face);
        b.add('stone', arm, shade(STONE_CHAIR, 0.96), x, chairY + 0.46, z);
      }
    }
  });

  // ---- stage --------------------------------------------------------------------------------------------
  const sx = G.wingIn;
  b.solidBox('stone', 2 * sx, G.stageY - base, G.wallFace - G.stageFront > 0 ? 0 : G.stageFront - G.wallFace, 0, base, (G.stageFront + G.wallFace) / 2, STAGE);
  // Front of the stage: a plain wall with a coping (photograph 07).
  b.box('stone', 2 * sx, G.stageY - G.orchestraY, 0.02, 0, G.orchestraY, G.stageFront + 0.011, STAGE_FRONT);
  b.box('stone', 2 * sx + 0.2, 0.12, 0.35, 0, G.stageY - 0.12, G.stageFront + 0.05, shade(STAGE, 1.06));

  buildStageWall(b);
  return b;
}

/** The scaenae frons: back wall, side walls and pylons, with their order and ornament. */
function buildStageWall(b: ModelBuilder) {
  const G = GREEK;
  const y0 = G.stageY;
  const top = G.wallTop;
  const face = G.wallFace;
  const sx = G.wingIn;
  const ox = G.wingOut;

  // Masses. The wings and pylons stand on the ground of the side passages, below the stage.
  b.solidBox('stone', 2 * ox, top - y0, G.wallBack - face < 0 ? face - G.wallBack : 0, 0, y0, (face + G.wallBack) / 2, RENDER);
  b.solidBox('stone', 11.8, top - y0, 1.5, 0, y0, G.wallBack - 0.75, RENDER_SHADE); // royal-door bay projects behind
  for (const side of [-1, 1]) {
    const cx = side * (sx + ox) / 2;
    b.solidBox('stone', ox - sx, top - G.baseY, G.wingFront - G.wallBack, cx, G.baseY, (G.wingFront + G.wallBack) / 2, RENDER);
    // Pylon: the front block steps forward a little and rises above the cornice in a plain attic.
    const px = side * (sx + ox + 0.4) / 2;
    b.solidBox('stone', ox - sx + 0.4, top - G.baseY, 4.2, px, G.baseY, G.wingFront - 1.9, RENDER);
    b.box('stone', ox - sx + 0.2, 1.05, 4.0, px, top, G.wingFront - 1.9, shade(RENDER, 1.02));
    b.box('stone', ox - sx + 0.5, 0.18, 4.3, px, top + 1.05, G.wingFront - 1.9, shade(RENDER, 0.94));
  }

  // Dado: the plain base the columns stand on.
  const dado = y0 + 2.0;
  // It stops at the royal door and at the two side doors, which open at stage level.
  const gaps: Array<[number, number]> = [[-10.9, -9.3], [-1.65, 1.65], [9.3, 10.9]];
  const cuts = [-sx, ...gaps.flat(), sx];
  for (let i = 0; i < cuts.length; i += 2) {
    const [xa, xb] = [cuts[i], cuts[i + 1]];
    b.box('stone', xb - xa, dado - y0, 0.16, (xa + xb) / 2, y0, face + 0.08, RENDER_SHADE);
    b.box('stone', xb - xa, 0.16, 0.3, (xa + xb) / 2, dado - 0.16, face + 0.15, shade(RENDER, 1.04));
  }
  // On the side walls, from the back corner to the side door.
  for (const side of [-1, 1]) {
    b.box('stone', 0.16, dado - y0, 5.8, side * (sx - 0.08), y0, face + 2.9, RENDER_SHADE);
  }

  // Order: twelve engaged columns on the back wall, one on each side wall (fourteen, Armes). Spacing
  // 3.0 m with a wider central bay for the royal door (photograph 01).
  const colR = 0.56;
  const capY = top - 2.85;
  const colH = capY - dado;
  const backCols = [2.6, 5.6, 8.6, 11.6, 14.6, 17.6].flatMap((x) => [-x, x]);
  for (const x of backCols) fluted(b, x, dado, face, colH, colR, 0);
  for (const side of [-1, 1]) fluted(b, side * sx, dado, face + 2.3, colH, colR, side * (Math.PI / 2));

  // Panels between the columns: a tall upper and a lower panel in each bay, framed by a raised moulding.
  const bays: Array<[number, number]> = [];
  const xs = [-sx, ...backCols.slice().sort((p, q) => p - q), sx];
  for (let i = 0; i < xs.length - 1; i++) if (Math.abs(xs[i] + xs[i + 1]) > 0.1) bays.push([xs[i], xs[i + 1]]);
  for (const [xa, xb] of bays) {
    const w = xb - xa - 2 * colR - 0.5;
    const cx = (xa + xb) / 2;
    const sideDoor = Math.abs(Math.abs(cx) - 10.1) < 0.6;
    const panels: Array<[number, number]> = sideDoor ? [[dado + 3.25, capY - 0.35]] : [[dado + 0.35, dado + 3.1], [dado + 3.4, capY - 0.35]];
    for (const [p0, p1] of panels) panel(b, cx, face, w, p0, p1, 0);
  }
  // Panels on the side walls between the column and the back corner, and towards the pylon.
  for (const side of [-1, 1]) {
    panel(b, side * sx, face + 1.0, 1.0, dado + 3.4, capY - 0.35, side * (Math.PI / 2));
    panel(b, side * sx, face + 4.6, 2.6, dado + 3.4, capY - 0.35, side * (Math.PI / 2));
  }

  // Royal door: a tall opening in an aedicule with architraves and a small cornice.
  b.box('stone', 2.4, 5.4, 0.06, 0, y0, face + 0.03, OPENING);
  b.box('stone', 0.42, 5.8, 0.3, -1.41, y0, face + 0.15, shade(RENDER, 1.05));
  b.box('stone', 0.42, 5.8, 0.3, 1.41, y0, face + 0.15, shade(RENDER, 1.05));
  b.box('stone', 3.3, 0.55, 0.32, 0, y0 + 5.8, face + 0.16, shade(RENDER, 1.05));
  b.box('stone', 3.9, 0.35, 0.6, 0, y0 + 6.35, face + 0.3, shade(RENDER, 0.97));
  // Two smaller plain doorways in the back wall, one in each side wall.
  for (const side of [-1, 1]) {
    door(b, side * 10.1, face, 0);
    door(b, side * sx, face + 6.6, side * (Math.PI / 2));
  }

  // Entablature: architrave, triglyph frieze with round bosses on the metopes, cornice. It runs
  // across the back wall, along the side walls and round the fronts of the pylons.
  const runs: Array<{ x0: number; z0: number; x1: number; z1: number }> = [
    { x0: -sx, z0: face, x1: sx, z1: face },
    { x0: -sx, z0: G.wingFront, x1: -sx, z1: face },
    { x0: sx, z0: face, x1: sx, z1: G.wingFront },
    { x0: -ox - 0.4, z0: G.wingFront + 0.2, x1: -sx, z1: G.wingFront + 0.2 },
    { x0: sx, z0: G.wingFront + 0.2, x1: ox + 0.4, z1: G.wingFront + 0.2 },
  ];
  for (const r of runs) entablature(b, r.x0, r.z0, r.x1, r.z1, capY, top);
}

/** A run of entablature along a wall face from (x0, z0) to (x1, z1); the face is on the left of the direction of travel. */
function entablature(b: ModelBuilder, x0: number, z0: number, x1: number, z1: number, y0: number, top: number) {
  const len = Math.hypot(x1 - x0, z1 - z0);
  const rot = Math.atan2(x1 - x0, z1 - z0) - Math.PI / 2; // box x axis along the run
  // Outward normal: to the right of travel for these runs (they are listed with the face on the right).
  const nx = -(z1 - z0) / len;
  const nz = (x1 - x0) / len;
  const at = (s: number, out: number): [number, number] => [x0 + ((x1 - x0) * s) / len + nx * out, z0 + ((z1 - z0) * s) / len + nz * out];
  const strip = (h: number, y: number, depth: number, color: string | THREE.Color) => {
    const [x, z] = at(len / 2, depth / 2);
    b.box('stone', len, h, depth, x, y, z, color, { rotY: rot });
  };
  const arch = y0 + 0.95;
  const frieze = arch + 1.05;
  strip(0.95, y0, 0.42, shade(RENDER, 1.03));
  strip(0.12, arch - 0.12, 0.5, shade(RENDER, 1.07));
  strip(frieze - arch, arch, 0.3, RENDER);
  // Triglyphs every 1.5 m, bosses between them.
  const n = Math.max(1, Math.round(len / 1.5));
  const step = len / n;
  for (let i = 0; i <= n; i++) {
    const [x, z] = at(i * step, 0.36);
    b.box('stone', 0.5, frieze - arch, 0.12, x, arch, z, shade(RENDER, 1.08), { rotY: rot });
    if (i < n) {
      const [mx, mz] = at((i + 0.5) * step, 0.33);
      const boss = new THREE.CylinderGeometry(0.2, 0.22, 0.12, 14).rotateX(Math.PI / 2).rotateY(rot);
      b.add('stone', boss, shade(RENDER, 1.1), mx, arch + (frieze - arch) / 2, mz);
    }
  }
  // Cornice: bed moulding, mutule band and the projecting crown.
  // The LiDAR sees the stage floor 0.2 m from the wall face and the cornice from 0.8 m: the crown projects ~0.65 m.
  strip(0.22, frieze, 0.42, shade(RENDER, 1.02));
  strip(0.28, frieze + 0.22, 0.55, shade(RENDER, 0.95));
  strip(top - frieze - 0.5, frieze + 0.5, 0.68, shade(RENDER, 1.06));
}

/** An engaged, fluted Doric column standing on the dado, its axis on the wall face. */
function fluted(b: ModelBuilder, x: number, y: number, z: number, h: number, r: number, rotY: number) {
  const capH = 0.55;
  const shaftH = h - capH;
  const flutes = 20;
  const g = new THREE.CylinderGeometry(r * 0.84, r, shaftH, flutes * 2, 1, false);
  const pos = g.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i);
    const pz = pos.getZ(i);
    const ang = Math.atan2(pz, px);
    const k = Math.round(((ang + Math.PI) / (2 * Math.PI)) * flutes * 2);
    if (k % 2 === 1 && Math.abs(pos.getY(i)) < shaftH / 2 + 0.001) {
      pos.setX(i, px * 0.9);
      pos.setZ(i, pz * 0.9);
    }
  }
  g.computeVertexNormals();
  b.add('stone', g, COLUMN, x, y + shaftH / 2, z, { rotY });
  // Echinus and abacus.
  b.add('stone', new THREE.CylinderGeometry(r * 1.18, r * 0.86, capH * 0.55, 24), COLUMN, x, y + shaftH + capH * 0.275, z);
  b.add('stone', new THREE.BoxGeometry(r * 2.5, capH * 0.45, r * 2.5), shade(COLUMN, 1.03), x, y + shaftH + capH * 0.55 + capH * 0.225, z, { rotY });
}

/** A framed, slightly sunk panel on the wall face at `z`, centred on x (turned by rotY for the side walls). */
function panel(b: ModelBuilder, x: number, z: number, w: number, y0: number, y1: number, rotY: number) {
  const out = (d: number): [number, number] => (rotY === 0 ? [x, z + d] : [x - Math.sign(rotY) * d, z]);
  const [px, pz] = out(0.03);
  b.box('stone', w, y1 - y0, 0.06, px, y0, pz, PANEL, { rotY });
  const [fx, fz] = out(0.07);
  const frame = shade(RENDER, 1.08);
  b.box('stone', w + 0.24, 0.12, 0.1, fx, y1, fz, frame, { rotY });
  b.box('stone', w + 0.24, 0.12, 0.1, fx, y0 - 0.12, fz, frame, { rotY });
  const [lx, lz] = rotY === 0 ? [x - w / 2 - 0.06, fz] : [fx, z - Math.sign(rotY) * (w / 2 + 0.06)];
  const [rx, rz] = rotY === 0 ? [x + w / 2 + 0.06, fz] : [fx, z + Math.sign(rotY) * (w / 2 + 0.06)];
  b.box('stone', 0.12, y1 - y0, 0.1, lx, y0, lz, frame, { rotY });
  b.box('stone', 0.12, y1 - y0, 0.1, rx, y0, rz, frame, { rotY });
}

/** A plain doorway (dark metal door in a moulded frame) on the wall face. */
function door(b: ModelBuilder, x: number, z: number, rotY: number) {
  const y0 = GREEK.stageY;
  const out = (d: number): [number, number] => (rotY === 0 ? [x, z + d] : [x - Math.sign(rotY) * d, z]);
  const [dx, dz] = out(0.03);
  b.box('stone', 1.3, 2.85, 0.06, dx, y0, dz, DOOR, { rotY });
  const [fx, fz] = out(0.08);
  b.box('stone', 1.8, 0.25, 0.14, fx, y0 + 2.85, fz, shade(RENDER, 1.06), { rotY });
}

/**
 * Folding chairs (photograph 01, and seen by the 2021 LiDAR): one row on each of the first eleven steps
 * of the lower tier, in the six sections between the aisles, and straight rows on the orchestra floor.
 * Drawn as one instanced mesh.
 */
function chairPlacements(): THREE.Matrix4[] {
  const G = GREEK;
  const { r0, r1, steps } = G.lower;
  const tread = (r1 - r0) / steps;
  const rise = (G.diazomaY - G.orchestraY) / steps;
  const world = new THREE.Matrix4().makeRotationY(G.rotY).setPosition(G.x, 0, G.z);
  const out: THREE.Matrix4[] = [];
  const span = G.span / DEG;
  for (let i = 0; i < steps - 1; i++) {
    const r = r0 + (i + 0.55) * tread;
    const y = G.orchestraY + rise * (i + 1);
    for (const [le, re] of wedges(G.lowerAisles, 1.4, [-span + 0.8, span - 0.8])) {
      const a0 = le(r);
      const a1 = re(r);
      const n = Math.floor(((a1 - a0) * r) / 0.56);
      for (let k = 0; k < n; k++) {
        const a = a0 + ((k + 0.5) * (a1 - a0)) / n;
        const m = new THREE.Matrix4().compose(
          new THREE.Vector3(r * Math.sin(a), y, r * Math.cos(a)),
          new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), a + Math.PI),
          new THREE.Vector3(1, 1, 1),
        );
        out.push(world.clone().multiply(m));
      }
    }
  }
  // On the orchestra: two blocks of straight rows facing the stage, either side of a central aisle,
  // from 2.5 m in front of the centre out to the edge of the circle (LiDAR 2021, photograph 01).
  for (let z = -2.2; z <= 8.6; z += 0.9) {
    for (const side of [-1, 1]) {
      for (let x = 0.75; x <= 8.0; x += 0.56) {
        if (Math.hypot(x, z) > 8.7) break;
        const m = new THREE.Matrix4().compose(
          new THREE.Vector3(side * x, G.orchestraY, z),
          new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI),
          new THREE.Vector3(1, 1, 1),
        );
        out.push(world.clone().multiply(m));
      }
    }
  }
  return out;
}

function chairGeometry(): THREE.BufferGeometry {
  const parts = [
    new THREE.BoxGeometry(0.44, 0.04, 0.4).translate(0, 0.45, 0.02),
    new THREE.BoxGeometry(0.44, 0.32, 0.03).translate(0, 0.7, -0.19),
    new THREE.BoxGeometry(0.03, 0.47, 0.03).translate(-0.2, 0.235, 0.18),
    new THREE.BoxGeometry(0.03, 0.47, 0.03).translate(0.2, 0.235, 0.18),
    new THREE.BoxGeometry(0.03, 0.86, 0.03).translate(-0.2, 0.43, -0.19),
    new THREE.BoxGeometry(0.03, 0.86, 0.03).translate(0.2, 0.43, -0.19),
  ];
  const merged = new THREE.BufferGeometry();
  const positions: number[] = [];
  const normals: number[] = [];
  for (const p of parts) {
    const g = p.toNonIndexed();
    positions.push(...(g.getAttribute('position').array as Float32Array));
    normals.push(...(g.getAttribute('normal').array as Float32Array));
    p.dispose();
    g.dispose();
  }
  merged.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  return merged;
}

function Chairs() {
  const low = useSettings((s) => s.quality === 'low');
  const mesh = useMemo(() => {
    const placements = chairPlacements();
    const material = new THREE.MeshStandardMaterial({ color: CHAIR, roughness: 0.7, metalness: 0.15 });
    const m = new THREE.InstancedMesh(chairGeometry(), material, placements.length);
    placements.forEach((p, i) => m.setMatrixAt(i, p));
    m.instanceMatrix.needsUpdate = true;
    m.castShadow = true;
    m.receiveShadow = true;
    m.computeBoundingSphere();
    return m;
  }, []);
  // Below a couple of pixels per seat the concrete tiers carry the silhouette.
  // Keep the seating visible while approaching from anywhere inside the bowl.
  useFrame(({ camera }) => {
    const bounds = mesh.boundingSphere!;
    const range = bounds.radius + (mesh.visible ? 205 : 185);
    mesh.visible = !low || camera.position.distanceToSquared(bounds.center) < range * range;
  });
  return <primitive object={mesh} />;
}

export function GreekTheatre() {
  return (
    <>
      <LandmarkModel build={build} name="greek-theatre" />
      {/* Movable furniture, kept out of the measured surfaces (scripts/accuracy). */}
      <group name="greek-theatre-chairs">
        <Chairs />
      </group>
    </>
  );
}
