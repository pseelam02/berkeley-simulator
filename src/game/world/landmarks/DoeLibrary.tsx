/**
 * Doe Memorial Library's north front and entrance terrace (John Galen Howard, 1911).
 *
 * The walls, basement storey and roofs come from the map footprint and LiDAR (see Buildings).
 * This adds what makes the front: sixteen engaged columns in the rhythm 2 | 4 | 2 | centre |
 * 2 | 4 | 2 standing on the basement storey, the entablature lettered THE UNIVERSITY LIBRARY,
 * the bronze door at terrace level, the brick terrace with its four glass-roofed pavilions and
 * the semicircular steps cut into its outer edge. See research/buildings/doe-library/.
 *
 * Frame: origin at the middle of the north wall at terrace level, +z out of the front.
 */
import * as THREE from 'three';
import { SURFACE_TILE, surfaceMaterial } from '../campus/surfaceTextures';
import { ramp } from '../../physics/StaticColliders';
import { DOE, DOE_SITE } from '../sites';
import { padHeight } from '../terrain/heightfield';
import { Inscription } from './Inscription';
import { LandmarkModel } from './LandmarkModel';
import { ModelBuilder, shade } from './ModelBuilder';

const GRANITE = '#d9d5ca';
const GRANITE_DARK = '#c4c0b5';
const GLASS = '#1f262c';
/**
 * Levels above the terrace. The cornice top is fixed by LiDAR (the roof starts 16.6 m above the
 * terrace; Howard's "60 ft" is from the lawn in front); the others are scaled from a square-on
 * photograph: basement storey, then one giant storey of columns, then the entablature.
 */
const BASE = 5.1;
const COLUMN_TOP = 14.3;
const CORNICE = 16.6;
/** Ordinary window bays are about 4.7 m; the central bay is twice that. Columns are paired at the corners and beside the centre. */
const BAY = 4.7;
const PAIR = 1.6;

function columnPositions(): number[] {
  const half: number[] = [BAY, BAY + PAIR];
  for (let k = 1; k <= 4; k++) half.push(BAY + PAIR + BAY * k);
  half.push(BAY + PAIR + BAY * 5, BAY + PAIR + BAY * 5 + PAIR);
  return [...half.map((x) => -x).reverse(), ...half];
}

/** One great window of the reading room: dark glass in a bronze grid over a solid panel. */
function greatWindow(b: ModelBuilder, x: number, width: number): void {
  const sill = BASE + 2.5;
  const top = COLUMN_TOP - 1.0;
  b.box('glass', width, top - sill, 0.08, x, sill, 0.16, GLASS);
  const cols = Math.max(3, Math.round(width / 0.72));
  for (let i = 1; i < cols; i++) b.box('metal', 0.05, top - sill, 0.05, x - width / 2 + (width * i) / cols, sill, 0.2, '#4a5650');
  for (let j = 1; j < 5; j++) b.box('metal', width, 0.05, 0.05, x, sill + ((top - sill) * j) / 5, 0.2, '#4a5650');
  b.box('stone', width + 0.5, 0.2, 0.3, x, sill - 0.2, 0.22, shade(GRANITE, 1.05));
  b.box('stone', width + 0.2, 1.5, 0.12, x, BASE + 0.5, 0.16, shade(GRANITE, 0.96));
}

function build(): ModelBuilder {
  const b = new ModelBuilder(DOE_SITE.cx, padHeight('doe-forecourt'), DOE_SITE.cz, DOE_SITE.rotY);
  const half = DOE.front / 2;
  const brick = b.use(surfaceMaterial('brick', 6));

  // ---- north front: one giant storey of windows between engaged columns, over the basement ----
  // (The wall between the columns sits in their shade: it is drawn a tone darker than they are.)
  b.box('stone', half * 2, CORNICE - BASE, 0.14, 0, BASE, 0.07, shade(GRANITE, 0.86));
  b.box('stone', half * 2 - 3, 0.35, 0.8, 0, BASE - 0.35, 0.4, shade(GRANITE, 1.03));
  const columns = columnPositions();
  for (const x of columns) b.column(x, BASE, 0.34, COLUMN_TOP - BASE, 0.6, '#e6e2d8', 'corinthian', 16);
  for (let k = 1; k <= 5; k++) for (const s of [-1, 1]) greatWindow(b, s * (BAY + PAIR + BAY * (k - 0.5)), 2.8);
  // Central bay: the window is divided in three by two slender columns, over the doorway.
  greatWindow(b, 0, 6.6);
  for (const x of [-1.25, 1.25]) b.cylinder('stone', 0.2, 0.22, COLUMN_TOP - BASE - 3.5, x, BASE + 2.5, 0.3, GRANITE, 10);
  // Plain corner piers close the ends of the colonnade.
  for (const s of [-1, 1]) b.box('stone', 2.2, CORNICE - BASE, 0.5, s * (half - 1.1), BASE, 0.25, GRANITE);
  // Entablature: architrave, frieze (lettered over the central bay) and a projecting cornice.
  b.box('stone', half * 2 + 0.2, 0.7, 1.0, 0, COLUMN_TOP, 0.45, GRANITE);
  b.box('stone', half * 2 + 0.2, 0.95, 0.95, 0, COLUMN_TOP + 0.7, 0.43, shade(GRANITE, 0.98));
  b.box('stone', half * 2 + 1.0, 0.25, 1.4, 0, COLUMN_TOP + 1.65, 0.58, shade(GRANITE, 1.03));
  b.box('stone', half * 2 + 1.7, CORNICE - COLUMN_TOP - 1.9, 1.8, 0, COLUMN_TOP + 1.9, 0.72, shade(GRANITE, 1.05));
  // ---- the bar's own roof: a red tile gable 22 m up at the ridge (LiDAR), copper cresting and skylights ----
  const wingDepth = 20.7;
  const ridgeZ = -wingDepth / 2;
  const ridgeY = 22.25;
  const eaveZ = 1.45;
  const L = half + 0.9;
  const slope = Math.hypot(ridgeY - CORNICE, eaveZ - ridgeZ);
  const T = 2.3; // metres per repeat of the tile photograph
  const roof = new THREE.BufferGeometry();
  roof.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(
      [-L, CORNICE, eaveZ, L, CORNICE, eaveZ, L, ridgeY, ridgeZ, -L, ridgeY, ridgeZ, L, CORNICE, 2 * ridgeZ - eaveZ, -L, CORNICE, 2 * ridgeZ - eaveZ, -L, ridgeY, ridgeZ, L, ridgeY, ridgeZ],
      3,
    ),
  );
  roof.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, (2 * L) / T, 0, (2 * L) / T, slope / T, 0, slope / T, 0, 0, (2 * L) / T, 0, (2 * L) / T, slope / T, 0, slope / T], 2));
  roof.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]);
  roof.computeVertexNormals();
  b.add('tile', roof, '#ffffff');
  b.box('metal', L * 2, 0.35, 0.14, 0, ridgeY - 0.05, ridgeZ, '#4f8a78');
  b.box('metal', L * 2, 0.3, 0.12, 0, CORNICE, eaveZ, '#4f8a78');
  const pitch = Math.atan2(ridgeY - CORNICE, eaveZ - ridgeZ);
  for (const x of [-21, 0, 21]) {
    const sky = new THREE.BoxGeometry(x === 0 ? 9.5 : 14.5, 0.3, 4.4);
    sky.rotateX(pitch);
    b.add('glass', sky, '#6f8d92', x, (CORNICE + ridgeY) / 2 + 0.35, (eaveZ + ridgeZ) / 2 - 0.1);
  }
  // Each short end is a pediment broken by one great arched window.
  for (const s of [-1, 1]) {
    const gable = new THREE.Shape();
    gable.moveTo(-wingDepth / 2 - 1.2, 0);
    gable.lineTo(wingDepth / 2 + 1.2, 0);
    gable.lineTo(0, ridgeY - CORNICE - 0.1);
    gable.closePath();
    const g = new THREE.ExtrudeGeometry(gable, { depth: 0.5, bevelEnabled: false });
    g.rotateY((s * Math.PI) / 2);
    b.add('stone', g, GRANITE, s * (half + (s > 0 ? -0.1 : 0.1)), CORNICE, ridgeZ);
    b.arch('glass', 6.4, 5.6, 0.1, s * (half + 0.08), BASE + 1.8, ridgeZ, GLASS, { rotY: (s * Math.PI) / 2 });
    b.arch('stone', 7.4, 5.8, 0.06, s * (half + 0.04), BASE + 1.6, ridgeZ, shade(GRANITE, 1.05), { rotY: (s * Math.PI) / 2 });
  }
  // The bronze door, in the basement storey at terrace level, in a stone frame.
  b.box('stone', 4.4, BASE - 0.2, 0.5, 0, 0, 0.25, shade(GRANITE, 1.04));
  b.box('metal', 2.9, 4.1, 0.12, 0, 0, 0.5, '#3b4f45');
  b.box('metal', 0.06, 4.1, 0.05, 0, 0, 0.58, '#22302a');
  for (const y of [1.4, 2.8]) b.box('metal', 2.9, 0.06, 0.05, 0, y, 0.58, '#22302a');

  // ---- entrance terrace -------------------------------------------------------------------
  const depth = DOE.terraceDepth;
  const rh = DOE.recess.half;
  const rd = DOE.recess.depth;
  b.floor(brick, -half - 1, 0.7, half + 1, rd, 0.02, SURFACE_TILE.brick);
  for (const [x0, x1] of [[-half - 1, -rh], [rh, half + 1]] as const) {
    b.floor(brick, x0, rd, x1, depth, 0.02, SURFACE_TILE.brick);
    // Front wall of the terrace with its balustrade.
    b.box('stone', x1 - x0, 3.0, 0.5, (x0 + x1) / 2, -3.0, depth + 0.05, GRANITE_DARK);
    b.solidBox('stone', x1 - x0, 0.9, 0.4, (x0 + x1) / 2, 0, depth, GRANITE_DARK);
    b.box('stone', x1 - x0 + 0.1, 0.12, 0.5, (x0 + x1) / 2, 0.9, depth, shade(GRANITE, 1.04));
  }
  // Side walls of the recess that holds the steps.
  for (const s of [-1, 1]) {
    b.box('stone', 0.5, 3.0, depth - rd, s * rh, -3.0, (rd + depth) / 2, GRANITE_DARK);
    b.solidBox('stone', 0.4, 0.9, depth - rd, s * rh, 0, (rd + depth) / 2, GRANITE_DARK);
    b.box('stone', 0.5, 0.12, depth - rd + 0.1, s * rh, 0.9, (rd + depth) / 2, shade(GRANITE, 1.04));
  }
  b.floor('stone', -half - 1, 0.2, half + 1, 0.7, 0.025, 1, GRANITE_DARK);
  // Four low granite pavilions with glass pyramid roofs light the stacks below the terrace.
  for (const x of [-28.5, -17.5, 17.5, 28.5]) {
    b.solidBox('stone', 5.0, 1.15, 5.0, x, 0, 17.4, GRANITE);
    b.box('stone', 5.3, 0.16, 5.3, x, 1.15, 17.4, shade(GRANITE, 1.05));
    b.pyramid('glass', 4.4, 1.7, x, 1.31, 17.4, '#7d99a8');
  }

  // ---- the steps: two short curved flights fanning out from the terrace -----------------------
  // Each step is a half-drum; lower ones are wider, so together they make convex semicircular steps.
  const centre = rd - 4.6;
  const risers = 10;
  const riser = DOE.drop / risers;
  let r = 8.6; // the top step's edge is 16 m out from the wall on the axis
  for (let i = 1; i <= risers; i++) {
    r += i === risers / 2 + 1 ? 2.0 : 0.6; // a landing between the two flights
    const y = -riser * i;
    const drum = new THREE.CylinderGeometry(r, r, 2.4, 44, 1, false, -Math.PI / 2, Math.PI).translate(0, y - 1.2, 0);
    b.add('stone', drum, i % 2 ? '#d2cdc1' : '#c9c4b8', 0, 0, centre);
  }
  // The top landing between the terrace and the first step.
  b.floor('stone', -rh, rd, rh, centre + 0.1, 0.02, 1, '#cfcabe');
  b.add('stone', new THREE.CylinderGeometry(8.6, 8.6, 2.4, 44, 1, false, -Math.PI / 2, Math.PI).translate(0, -1.2, 0), '#cfcabe', 0, 0, centre);
  b.box('stone', rh * 2, 2.4, centre - rd + 0.2, 0, -2.4, (rd + centre) / 2, GRANITE_DARK);
  // To walk on: the top landing, then a fan of ramps for each flight with a level ring between them.
  b.collide({ type: 'cylinder', x: 0, y: -1.2, z: centre, halfHeight: 1.2, radius: 8.5 });
  const mid = -riser * (risers / 2 + 1);
  for (let k = 0; k < 9; k++) {
    const a = ((-80 + k * 20) * Math.PI) / 180;
    const at = (radius: number): [number, number] => [Math.sin(a) * radius, centre + Math.cos(a) * radius];
    const sector = (r0: number, y0: number, r1: number, y1: number) => {
      const [x0, z0] = at(r0);
      const [x1, z1] = at(r1);
      b.collide(ramp(x0, y0, z0, x1, y1, z1, ((r0 + r1) / 2) * 0.4, 0.6));
    };
    sector(12.0, mid, 8.5, 0); // upper flight
    sector(13.7, mid, 11.9, mid); // landing
    sector(16.0, -DOE.drop, 13.6, mid); // lower flight
  }
  return b;
}

/** Doe Memorial Library's north front, its lettering and the entrance terrace. */
export function DoeLibrary() {
  const origin = new ModelBuilder(DOE_SITE.cx, padHeight('doe-forecourt'), DOE_SITE.cz, DOE_SITE.rotY);
  return (
    <group name="doe-library">
      <LandmarkModel name="doe-north-front" build={build} />
      <Inscription text="THE UNIVERSITY LIBRARY" position={origin.toWorld(0, COLUMN_TOP + 1.17, 0.92)} rotY={DOE_SITE.rotY} width={9.0} height={0.6} color="#5f584b" />
    </group>
  );
}
