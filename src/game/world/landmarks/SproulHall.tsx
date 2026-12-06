/**
 * Sproul Hall (Arthur Brown Jr., 1941) and the Mario Savio Steps.
 *
 * The plan (an H: a tall main block between two lower cross wings, with a low
 * addition at the back), every roof and floor level, and the profile of the
 * three terraced flights of steps are measured from LiDAR. The portico, bay
 * counts, window rows and lettering are from photographs. See
 * research/buildings/sproul-hall/.
 *
 * Landmark frame: origin on the main block's west wall at the centre of the
 * portico, at the level of the portico floor. +z points west, out of the
 * front towards the plaza; +x points south along the front.
 */
import { useMemo } from 'react';
import * as THREE from 'three';
import { bayMaterial, type BaySpec } from '../campus/bayTextures';
import { SURFACE_TILE, surfaceMaterial } from '../campus/surfaceTextures';
import { LEVEL } from '../sites';
import { Inscription } from './Inscription';
import { LandmarkModel } from './LandmarkModel';
import { ModelBuilder, shade } from './ModelBuilder';

const ORIGIN = { x: 38.9, y: LEVEL.sproulHallTerrace, z: 81.2, rotY: -Math.PI / 2 };

const WALL = '#d9d6cd';
const WALL_DARK = '#c3bfb4';
const STEP = '#cbc7bd';

/** Levels above the portico floor (LiDAR). */
const H = {
  plaza: LEVEL.sproulPlaza - LEVEL.sproulHallTerrace,
  cornice: 15.1,
  entablature: 2.3,
  pedimentApex: 17.8,
  attic: 18.7,
  ridge: 22.5,
  wingEave: 11.6,
  wingRidge: 13.9,
  rear: 5.2,
  /** Lowest ground around the building; walls are carried down to here. */
  footing: -4.2,
} as const;

/** Plan, in the landmark frame (from the map footprint and the LiDAR roof outlines). */
const P = {
  mainNorth: -27.8,
  mainSouth: 28.0,
  mainDepth: 19.6,
  porticoHalf: 9.05,
  northWing: { x0: -42.5, x1: -27.8, front: 10.3, back: -29.1 },
  southWing: { x0: 28.0, x1: 41.3, front: 9.8, back: -28.9 },
  rear: { x0: -25.8, x1: 25.2, back: -30.0 },
  columnSpacing: 4.3,
  columnZ: 2.7,
} as const;

// ---- facade bays -------------------------------------------------------------
const base = -H.footing; // height of the wall below the portico floor
const mainBay = (width: number): BaySpec => ({
  width,
  height: base + H.cornice,
  wall: WALL,
  courses: 0.52,
  rustication: base - 0.2,
  openings: [
    { sill: base + 1.0, width: 1.55, height: 2.9, panes: [3, 5] },
    { sill: base + 5.5, width: 1.55, height: 3.3, panes: [3, 6] },
    { sill: base + 10.3, width: 1.55, height: 2.0, panes: [3, 3] },
  ],
  bands: [
    { y: base - 0.25, height: 0.25 },
    { y: base + H.cornice - H.entablature, height: 0.5 },
    { y: base + H.cornice - 0.8, height: 0.8, dentils: true },
  ],
  frame: '#3a3f3f',
});
const porticoBay: BaySpec = {
  width: P.columnSpacing,
  height: H.cornice - H.entablature,
  wall: WALL,
  courses: 0.52,
  openings: [
    { sill: 0, width: 1.9, height: 3.9, kind: 'door', panes: [2, 4], surround: true },
    { sill: 5.5, width: 1.55, height: 3.3, panes: [3, 6], balcony: true },
    { sill: 10.3, width: 1.55, height: 2.0, panes: [3, 3] },
  ],
  frame: '#3a3f3f',
};
const atticBay = (width: number): BaySpec => ({
  width,
  height: H.attic - H.cornice,
  wall: WALL,
  courses: 0.52,
  openings: [{ sill: 1.2, width: 1.7, height: 1.0, panes: [3, 1] }],
  bands: [{ y: H.attic - H.cornice - 0.4, height: 0.4 }],
  frame: '#3a3f3f',
});
const wingBay = (width: number, balcony: boolean): BaySpec => ({
  width,
  height: base + H.wingEave,
  wall: WALL,
  courses: 0.52,
  rustication: base - 0.6,
  openings: [
    { sill: 1.0, width: 1.3, height: 0.9, panes: [2, 1] },
    { sill: base + 0.9, width: 1.5, height: 2.5, panes: [3, 4] },
    { sill: base + 4.6, width: 1.5, height: 2.7, panes: [3, 5], balcony },
    { sill: base + 8.4, width: 1.5, height: 1.8, panes: [3, 3] },
  ],
  bands: [
    { y: base - 0.65, height: 0.25 },
    { y: base + H.wingEave - 0.7, height: 0.7, dentils: true },
  ],
  frame: '#3a3f3f',
});
const rearBay: BaySpec = {
  width: 4.2,
  height: H.rear + 1.2,
  wall: WALL_DARK,
  openings: [{ sill: 2.3, width: 3.4, height: 1.9, panes: [4, 1] }],
  bands: [{ y: H.rear + 0.9, height: 0.3 }],
};

function build(): ModelBuilder {
  const b = new ModelBuilder(ORIGIN.x, ORIGIN.y, ORIGIN.z, ORIGIN.rotY);
  /** A wall of whole bays between two points. */
  const bays = (spec: (w: number) => BaySpec, x0: number, z0: number, x1: number, z1: number, y0: number, target: number, seed: number) => {
    const len = Math.hypot(x1 - x0, z1 - z0);
    const n = Math.max(1, Math.round(len / target));
    const s = spec(len / n);
    b.wall(b.use(bayMaterial(s, seed)), x0, z0, x1, z1, y0, y0 + s.height, 0, n);
  };

  // ---- main block ----------------------------------------------------------------
  const main = (w: number) => mainBay(w);
  bays(main, P.mainNorth, 0, -P.porticoHalf, 0, H.footing, 4.7, 1);
  bays(main, P.porticoHalf, 0, P.mainSouth, 0, H.footing, 4.7, 2);
  bays(main, P.mainSouth, -P.mainDepth, P.mainNorth, -P.mainDepth, H.footing, 3.72, 3);
  // Ends above the wings' roofs.
  b.box('stone', 0.3, H.cornice - H.wingEave + 0.5, P.mainDepth, P.mainNorth + 0.15, H.wingEave - 0.5, -P.mainDepth / 2, WALL);
  b.box('stone', 0.3, H.cornice - H.wingEave + 0.5, P.mainDepth, P.mainSouth - 0.15, H.wingEave - 0.5, -P.mainDepth / 2, WALL);
  // Projecting main cornice.
  const mainLen = P.mainSouth - P.mainNorth;
  const mainMid = (P.mainSouth + P.mainNorth) / 2;
  b.box('stone', mainLen + 0.9, 0.38, P.mainDepth + 0.9, mainMid, H.cornice - 0.38, -P.mainDepth / 2, shade(WALL, 1.04));
  // Attic storey, set back, with small wide windows (none behind the pediment).
  const set = 0.55;
  const attic = (w: number) => atticBay(w);
  bays(attic, P.mainNorth + set, -set, -P.porticoHalf, -set, H.cornice, 4.7, 4);
  bays(attic, P.porticoHalf, -set, P.mainSouth - set, -set, H.cornice, 4.7, 5);
  b.box('stone', P.porticoHalf * 2, H.attic - H.cornice, 0.2, 0, H.cornice, -set - 0.1, WALL);
  bays(attic, P.mainSouth - set, -P.mainDepth + set, P.mainNorth + set, -P.mainDepth + set, H.cornice, 3.72, 6);
  b.box('stone', 0.2, H.attic - H.cornice, P.mainDepth - 2 * set, P.mainNorth + set + 0.1, H.cornice, -P.mainDepth / 2, WALL);
  b.box('stone', 0.2, H.attic - H.cornice, P.mainDepth - 2 * set, P.mainSouth - set - 0.1, H.cornice, -P.mainDepth / 2, WALL);
  b.box('stone', mainLen - 2 * set + 0.7, 0.3, P.mainDepth - 2 * set + 0.7, mainMid, H.attic - 0.3, -P.mainDepth / 2, shade(WALL, 1.04));
  // The tile roof stands back from the attic's edge and rises at about 28 degrees to the surveyed ridge.
  const roofDepth = (2 * (H.ridge - H.attic)) / Math.tan((28 * Math.PI) / 180);
  b.hipRoof(mainLen - 2 * set - (P.mainDepth - 2 * set - roofDepth), roofDepth, H.ridge - H.attic, mainMid, H.attic, -P.mainDepth / 2, '#ffffff');
  b.collideBox(mainMid, H.footing, -P.mainDepth / 2, mainLen, H.attic - H.footing, P.mainDepth);

  // ---- wings -----------------------------------------------------------------------
  for (const [wing, seed, sign] of [[P.northWing, 10, -1], [P.southWing, 20, 1]] as const) {
    const w = wing.x1 - wing.x0;
    const len = wing.front - wing.back;
    const cx = (wing.x0 + wing.x1) / 2;
    const cz = (wing.front + wing.back) / 2;
    // West end: two bays, one iron balcony across both first-floor windows.
    bays((bw) => wingBay(bw, true), wing.x0, wing.front, wing.x1, wing.front, H.footing, 7.3, seed);
    bays((bw) => wingBay(bw, false), wing.x1, wing.back, wing.x0, wing.back, H.footing, 7.3, seed + 1);
    // Long sides.
    bays((bw) => wingBay(bw, false), wing.x0, wing.back, wing.x0, wing.front, H.footing, 4.4, seed + 2);
    bays((bw) => wingBay(bw, false), wing.x1, wing.front, wing.x1, wing.back, H.footing, 4.4, seed + 3);
    b.box('stone', w + 0.8, 0.34, len + 0.8, cx, H.wingEave - 0.34, cz, shade(WALL, 1.04));
    b.hipRoof(w + 1.3, len + 1.3, H.wingRidge - H.wingEave, cx, H.wingEave, cz, '#ffffff');
    b.collideBox(cx, H.footing, cz, w, H.wingEave - H.footing, len);
    // Low wall and planting edge where the forecourt meets the wing.
    void sign;
  }

  // ---- low flat-roofed addition at the back ------------------------------------------
  {
    const r = P.rear;
    const depth = -P.mainDepth - r.back;
    b.wall(b.use(bayMaterial(rearBay, 30)), r.x1, r.back, r.x0, r.back, -1.2, H.rear, 0, Math.round((r.x1 - r.x0) / rearBay.width));
    b.box('stone', r.x1 - r.x0, 0.25, depth, (r.x0 + r.x1) / 2, H.rear - 0.25, r.back + depth / 2, '#a9a69e');
    b.collideBox((r.x0 + r.x1) / 2, -1.5, r.back + depth / 2, r.x1 - r.x0, H.rear + 1.5, depth);
  }

  // ---- portico ---------------------------------------------------------------------------
  const colTop = H.cornice - H.entablature;
  const half = P.porticoHalf;
  // Wall behind the columns: three door bays, blank ends.
  const door = b.use(bayMaterial(porticoBay, 40));
  b.wall(door, -1.5 * P.columnSpacing, 0.02, 1.5 * P.columnSpacing, 0.02, 0, colTop, 0, 3);
  b.box('stone', half - 1.5 * P.columnSpacing, colTop, 0.3, -(half + 1.5 * P.columnSpacing) / 2, 0, -0.13, WALL);
  b.box('stone', half - 1.5 * P.columnSpacing, colTop, 0.3, (half + 1.5 * P.columnSpacing) / 2, 0, -0.13, WALL);
  // Four giant unfluted Ionic columns on tall plinth blocks, between plain end piers.
  const plinth = 1.55;
  for (const k of [-1.5, -0.5, 0.5, 1.5]) {
    const x = k * P.columnSpacing;
    b.solidBox('stone', 1.9, plinth, 1.9, x, 0, P.columnZ, WALL);
    b.box('stone', 2.02, 0.16, 2.02, x, plinth - 0.16, P.columnZ, shade(WALL, 1.04));
    b.column(x, plinth, P.columnZ, colTop - plinth, 0.72, WALL, 'ionic', 18);
    b.collide({ type: 'cylinder', x, y: colTop / 2, z: P.columnZ, halfHeight: colTop / 2, radius: 0.74 });
  }
  for (const s of [-1, 1]) {
    const x = s * (half - 0.82);
    b.solidBox('stone', 1.64, colTop, P.columnZ + 0.85, x, 0, (P.columnZ + 0.85) / 2, WALL);
    b.box('stone', 1.8, 0.4, P.columnZ + 1.0, x, colTop - 0.4, (P.columnZ + 0.85) / 2, shade(WALL, 1.04));
    b.box('stone', 1.76, plinth, P.columnZ + 0.95, x, 0, (P.columnZ + 0.85) / 2, shade(WALL, 0.97));
  }
  // Entablature: architrave, plain frieze, cornice.
  const depth = P.columnZ + 0.85;
  b.box('stone', half * 2, 0.8, depth, 0, colTop, depth / 2, WALL);
  b.box('stone', half * 2 + 0.1, 0.1, depth + 0.05, 0, colTop + 0.8, depth / 2, shade(WALL, 0.9));
  b.box('stone', half * 2, 0.75, depth, 0, colTop + 0.9, depth / 2, shade(WALL, 1.02));
  b.box('stone', half * 2 + 0.9, 0.65, depth + 0.45, 0, colTop + 1.65, depth / 2 + 0.1, shade(WALL, 1.05));
  // Low pediment with a plain tympanum and a raking cornice.
  const pediment = (w: number, rise: number, d: number) => {
    const s = new THREE.Shape();
    s.moveTo(-w / 2, 0);
    s.lineTo(w / 2, 0);
    s.lineTo(0, rise);
    s.closePath();
    return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false });
  };
  b.add('stone', pediment(half * 2 + 0.3, H.pedimentApex - H.cornice - 0.25, depth - 0.2), WALL, 0, H.cornice, 0);
  b.add('stone', pediment(half * 2 + 1.2, H.pedimentApex - H.cornice, 0.5), shade(WALL, 1.05), 0, H.cornice, depth - 0.15);
  // Ceiling of the porch and the floor it stands on.
  b.box('stone', half * 2, 0.2, depth, 0, colTop - 0.2, depth / 2, shade(WALL, 0.8));

  // ---- the Mario Savio Steps: three flights with two terraces --------------------------------
  const top = { z0: 0, z1: 4.0 };
  const f3 = { z0: 4.0, z1: 9.5, half: 12.1 };
  const t2 = { z0: 9.5, z1: 17.0, half: 14.7 };
  const f2 = { z0: 17.0, z1: 18.4, half: 14.7 };
  const t1 = { z0: 18.4, z1: 24.9, half: 16.6 };
  const f1 = { z0: 24.9, z1: 26.2, half: 19.9 };
  const yT2 = -2.05;
  const yT1 = -2.7;
  const cx = 0.1;
  const slab = (z0: number, z1: number, halfW: number, y: number, color: string | THREE.Color) => {
    b.solidBox('stone', halfW * 2, y - H.footing + 0.6, z1 - z0, cx, H.footing - 0.6, (z0 + z1) / 2, color);
  };
  slab(top.z0 + 0.02, top.z1, f3.half + 1.2, 0, STEP);
  b.stairs(cx, yT2, f3.z1, 'z-', f3.z1 - f3.z0, -yT2, f3.half * 2, STEP);
  slab(t2.z0, t2.z1, t2.half, yT2, shade(STEP, 0.98));
  b.stairs(cx, yT1, f2.z1, 'z-', f2.z1 - f2.z0, yT2 - yT1, f2.half * 2, STEP);
  slab(t1.z0, t1.z1, t1.half, yT1, shade(STEP, 0.98));
  b.stairs(cx, H.plaza, f1.z1, 'z-', f1.z1 - f1.z0, yT1 - H.plaza, f1.half * 2, STEP);
  // Brick panels framed in concrete on the terraces.
  const brick = b.use(surfaceMaterial('brick', 0));
  for (const [t, y] of [[t2, yT2], [t1, yT1]] as const) {
    for (let k = -2; k <= 2; k++) {
      const w = (t.half * 2 - 3) / 5;
      b.floor(brick, cx + k * w - w / 2 + 0.25, t.z0 + 0.6, cx + k * w + w / 2 - 0.25, t.z1 - 0.6, y + 0.012, SURFACE_TILE.brick);
    }
  }
  // Cheek walls beside the top flight, each ending in a block that carries a lamp standard.
  for (const s of [-1, 1]) {
    const x = cx + s * (f3.half + 0.6);
    b.solidBox('stone', 1.2, 0.9 - yT2, f3.z1 - f3.z0 + 0.6, x, yT2, (f3.z0 + f3.z1) / 2, WALL);
    b.box('stone', 1.34, 0.14, f3.z1 - f3.z0 + 0.74, x, 0.9, (f3.z0 + f3.z1) / 2, shade(WALL, 1.05));
    b.cylinder('metal', 0.06, 0.1, 2.9, x, 1.04, f3.z0 + 0.6, '#1d2422', 8);
    b.box('metal', 0.34, 0.5, 0.34, x, 3.94, f3.z0 + 0.6, '#1d2422');
    b.box('glow', 0.26, 0.38, 0.26, x, 4.0, f3.z0 + 0.6, '#fff6dc');
    b.pyramid('metal', 0.44, 0.22, x, 4.44, f3.z0 + 0.6, '#1d2422');
    // Planter boxes at the ends of the upper terrace.
    const px = cx + s * (t2.half - 1.6);
    b.solidBox('stone', 2.6, 0.85, 4.6, px, yT2, (t2.z0 + t2.z1) / 2 + 0.6, shade(STEP, 1.03));
    b.box('stone', 2.2, 0.06, 4.2, px, yT2 + 0.82, (t2.z0 + t2.z1) / 2 + 0.6, '#4d5c3a');
  }
  return b;
}

export function SproulHall() {
  const origin = useMemo(() => new ModelBuilder(ORIGIN.x, ORIGIN.y, ORIGIN.z, ORIGIN.rotY), []);
  return (
    <group name="sproul-hall">
      <LandmarkModel name="sproul-hall-model" build={build} />
      {/* On the lintel between the central door and the balconette above it. */}
      <Inscription text="SPROUL HALL" position={origin.toWorld(0, 4.62, 0.06)} rotY={ORIGIN.rotY} width={2.3} height={0.3} color="#4f4a40" />
      <Inscription text="ADMINISTRATION" position={origin.toWorld(0, 4.28, 0.06)} rotY={ORIGIN.rotY} width={1.5} height={0.15} color="#4f4a40" />
    </group>
  );
}
