/**
 * South Hall's east (entrance) front (David Farquharson, 1873): the oldest building on campus.
 *
 * Walls and roof come from the map footprint and LiDAR (see Buildings). This adds the entrance,
 * a full storey above the lawn, reached by a double stair running left and right along the wall
 * from a landing under a one-bay porch; the brick chimney breasts on the two wings with their
 * stacks; and the dormers and iron cresting of the mansard. Positions along the front follow
 * the photographs in research/buildings/south-hall/; sizes are estimated from them.
 *
 * Frame: origin at the middle of the east wall on the lawn, +z out of the front (east), +x north.
 */
import { SOUTH_HALL } from '../sites';
import { Inscription } from './Inscription';
import { LandmarkModel } from './LandmarkModel';
import { ModelBuilder, shade } from './ModelBuilder';

const BRICK = '#8c4a39';
const STONE = '#9b978f';
const TRIM = '#cfc6b3';
const IRON = '#1c1f21';
/**
 * Levels above the ground at the site origin (10.05 m above the datum), measured from the 2021
 * LiDAR in research/buildings/south-hall/measurements.json (`mansard_accuracy_sprint`):
 * cornice 24.7, central curb 28.3, central ridge 30.5, wing decks 27.6 (datum metres).
 */
const DOOR = 3.0;
const CORNICE = 24.7 - 10.05;
const DECK = 28.3 - 10.05;
const RIDGE = 30.5 - 10.05;
const WING_DECK = 27.6 - 10.05;
/** The steep slate faces stand at about 70 degrees (LiDAR sections, estimated from 0.5 m cells). */
const STEEP = Math.tan((70 * Math.PI) / 180);
/** Footprint in the model frame (east front on z = 0, west face at negative z), from the map ring. */
const WING_X = 22.75;
const CENTRAL_X0 = -12.4;
const CENTRAL_X1 = 12.5;
const WING_Z = -16.22;
const CENTRAL_Z = -17.42;
/** Slate laid in bands of blue-grey and weathered red-purple (photographs 09-12). */
const SLATE = ['#5c6572', '#63606a'];
const UPPER = '#8a8e93';

/** A steep slate face in alternating colour bands, from `y0` to `y1`. */
function slateFace(b: ModelBuilder, x0: number, z0: number, x1: number, z1: number, y0: number, y1: number, deck: boolean) {
  const bands = 4;
  for (let i = 0; i < bands; i++) {
    const ya = y0 + ((y1 - y0) * i) / bands;
    const yb = y0 + ((y1 - y0) * (i + 1)) / bands;
    const inset = (ya - y0) / STEEP;
    b.mansard('stone', x0 + inset, z0 + inset, x1 - inset, z1 - inset, ya, yb, (yb - ya) / STEEP, SLATE[i % 2], deck && i === bands - 1);
  }
}

function build(): ModelBuilder {
  const s = SOUTH_HALL;
  const b = new ModelBuilder(s.x, s.groundY, s.z, s.rotY);

  // ---- double stair and porch ----------------------------------------------------------
  // Each flight is a little over two window bays long in the photographs.
  const run = 7.0;
  b.solidBox('stone', 3.6, DOOR, 2.4, 0, 0, 1.2, STONE);
  for (const side of [-1, 1]) {
    b.stairs(side * (1.8 + run), 0, 1.25, side > 0 ? 'x-' : 'x+', run, DOOR, 2.1, '#a39f96');
    // Stone balustrade on the outer side of each flight.
    const slope = Math.atan2(DOOR, run) * -side;
    b.box('stone', Math.hypot(run, DOOR), 0.85, 0.24, side * (1.8 + run / 2), DOOR / 2 + 0.2, 2.42, shade(STONE, 1.08), { rotZ: slope });
    b.solidBox('stone', 0.5, 1.4, 0.5, side * (1.8 + run + 0.25), 0, 2.42, STONE);
  }
  b.box('stone', 3.6, 0.9, 0.24, 0, DOOR, 2.42, shade(STONE, 1.08));
  // One-bay porch: paired columns each side carrying an entablature and a balustrade.
  for (const side of [-1, 1]) {
    for (const z of [1.35, 2.0]) b.cylinder('stone', 0.13, 0.15, 3.3, side * 1.35, DOOR, z, TRIM, 10);
    b.box('stone', 0.5, 0.25, 1.1, side * 1.35, DOOR + 3.3, 1.68, TRIM);
  }
  b.box('stone', 3.4, 0.5, 2.3, 0, DOOR + 3.55, 1.15, TRIM);
  b.box('stone', 3.5, 0.75, 0.16, 0, DOOR + 4.05, 2.2, shade(TRIM, 0.95));
  // Door with a glazed transom.
  b.box('stone', 1.9, 3.5, 0.2, 0, DOOR, 0.1, TRIM);
  b.box('stone', 1.35, 2.5, 0.1, 0, DOOR, 0.22, '#6e3526');
  b.box('glass', 1.35, 0.7, 0.08, 0, DOOR + 2.55, 0.22, '#27323b');

  // Recessed door panels and the central meeting stile, inferred from the porch photos.
  for(const side of [-1,1]){
    for(const y of [.26,1.37]) b.box('stone',.47,.89,.04,side*.34,DOOR+y,.28,'#512b22');
    b.box('metal',.04,.31,.08,side*.11,DOOR+.97,.32,'#ad8b53');
  }
  b.box('stone',.052,2.5,.09,0,DOOR,.29,'#422319');
  // ---- wings: a brick chimney breast in the middle of each face, running up into a stack ----
  const wing = s.front / 2 - 5.15;
  for (const side of [-1, 1]) {
    b.box('stone', 1.9, CORNICE - 2.6, 0.45, side * wing, 2.6, 0.22, BRICK);
    b.box('stone', 2.0, 3.6, 1.3, side * wing, CORNICE, -0.5, BRICK);
    b.box('stone', 2.25, 0.3, 1.55, side * wing, CORNICE + 3.6, -0.5, shade(BRICK, 1.15));
    // Round dormers either side of the stack.
    for (const dx of [-3.1, 3.1]) {
      b.box('stone', 1.2, 1.5, 1.0, side * wing + dx, CORNICE + 0.35, -1.0, TRIM);
      b.cylinder('glass', 0.42, 0.42, 0.06, side * wing + dx, CORNICE + 0.75, -0.48, '#27323b', 14);
    }
  }

  // ---- the roof: 70-degree slate mansards, a low ridged roof on the centre, flat wing decks ----
  // Wings: steep slate up to their decks.
  slateFace(b, -WING_X, WING_Z, CENTRAL_X0, 0, CORNICE, WING_DECK, true);
  slateFace(b, CENTRAL_X1, WING_Z, WING_X, 0, CORNICE, WING_DECK, true);
  // Centre: steep slate to the curb, then a 16-degree roof to a ridge along the building.
  slateFace(b, CENTRAL_X0, CENTRAL_Z, CENTRAL_X1, 0, CORNICE, DECK, false);
  const curbRun = (DECK - CORNICE) / STEEP;
  const upperW = CENTRAL_X1 - CENTRAL_X0 - 2 * curbRun;
  const upperD = -CENTRAL_Z - 2 * curbRun;
  // Pale grey metal, rising 16 degrees from the curb to a ridge along the building (photograph 12, LiDAR).
  const ux0 = CENTRAL_X0 + curbRun;
  const uz0 = CENTRAL_Z + curbRun;
  b.mansard('metal', ux0, uz0, ux0 + upperW, uz0 + upperD, DECK, RIDGE, upperD / 2 - 0.01, UPPER, true);
  // Copper-coloured flashing along the cornice top.
  b.mansard('metal', -WING_X - 0.05, CENTRAL_Z - 0.05, WING_X + 0.05, 0.05, CORNICE - 0.12, CORNICE, 0, '#8a6a45');

  // ---- central mansard: eight arched dormers (3 + 2 + 3) on each long face ----------------------
  // East as photographed; west assumed the same (no modern free photograph of it: estimated).
  const dormers = [-9.0, -6.6, -4.2, -0.95, 0.95, 4.2, 6.6, 9.0];
  for (const [face, sign] of [[0, -1], [CENTRAL_Z, 1]] as const) {
    for (const x of dormers) {
      // Tall arched dormers (photographs 09, 10): the glass fills most of the slate face.
      b.box('stone', 1.3, 2.9, 1.3, x, CORNICE + 0.2, face + sign * 1.2, TRIM);
      b.arch('glass', 0.85, 1.75, 0.06, x, CORNICE + 0.4, face + sign * 0.53, '#27323b', sign > 0 ? { rotY: Math.PI } : undefined);
      b.box('stone', 1.5, 0.16, 1.45, x, CORNICE + 3.1, face + sign * 1.2, shade(TRIM, 0.9));
    }
  }
  // Chimney stacks on the central roof: four, at the positions and height the LiDAR finds
  // (tops 32.3 m above the datum; local maxima of the last-return surface, 0.5 m cells).
  const stackTop = 32.3 - 10.05;
  for (const [x, z] of [[-6.5, -6.5], [-4.8, -10.5], [4.7, -10.5], [6.8, -6.6]] as const) {
    b.box('stone', 1.8, stackTop - 0.3 - (DECK - 0.5), 1.5, x, DECK - 0.5, z, BRICK);
    b.box('stone', 2.0, 0.3, 1.7, x, stackTop - 0.3, z, shade(BRICK, 1.15));
  }
  // West wing chimney breasts and round dormers, mirroring the east (estimated).
  for (const side of [-1, 1]) {
    b.box('stone', 1.9, CORNICE - 2.6, 0.45, side * wing, 2.6, WING_Z - 0.22, BRICK);
    b.box('stone', 2.0, 3.6, 1.3, side * wing, CORNICE, WING_Z + 0.5, BRICK);
    b.box('stone', 2.25, 0.3, 1.55, side * wing, CORNICE + 3.6, WING_Z + 0.5, shade(BRICK, 1.15));
    for (const dx of [-3.1, 3.1]) {
      b.box('stone', 1.2, 1.5, 1.0, side * wing + dx, CORNICE + 0.35, WING_Z + 1.0, TRIM);
      b.cylinder('glass', 0.42, 0.42, 0.06, side * wing + dx, CORNICE + 0.75, WING_Z + 0.48, '#27323b', 14);
    }
  }

  // ---- black iron cresting, about 1 m high, round every curb -------------------------------
  const crest = (x0: number, z0: number, x1: number, z1: number, y: number) => {
    const edges: Array<[number, number, number, number]> = [[x0, z0, x1, z0], [x1, z0, x1, z1], [x1, z1, x0, z1], [x0, z1, x0, z0]];
    for (const [ax, az, bx, bz] of edges) {
      const len = Math.hypot(bx - ax, bz - az);
      const along = Math.abs(bx - ax) > Math.abs(bz - az);
      b.box('metal', along ? len : 0.05, 0.05, along ? 0.05 : len, (ax + bx) / 2, y + 0.95, (az + bz) / 2, IRON);
      const n = Math.round(len / 0.5);
      for (let i = 0; i <= n; i++) b.box('metal', 0.03, 0.95, 0.03, ax + ((bx - ax) * i) / n, y, az + ((bz - az) * i) / n, IRON);
    }
  };
  crest(CENTRAL_X0 + curbRun, CENTRAL_Z + curbRun, CENTRAL_X1 - curbRun, -curbRun, DECK);
  const wingRun = (WING_DECK - CORNICE) / STEEP;
  crest(-WING_X + wingRun, WING_Z + wingRun, CENTRAL_X0 - wingRun, -wingRun, WING_DECK);
  crest(CENTRAL_X1 + wingRun, WING_Z + wingRun, WING_X - wingRun, -wingRun, WING_DECK);
  return b;
}

export function SouthHall() {
  const origin = new ModelBuilder(SOUTH_HALL.x, SOUTH_HALL.groundY, SOUTH_HALL.z, SOUTH_HALL.rotY);
  return (
    <group name="south-hall">
      <LandmarkModel name="south-hall-front" build={build} />
      {/* Gilt lettering on the transom over the door. */}
      <Inscription text="SOUTH HALL" position={origin.toWorld(0, DOOR + 2.9, 0.28)} rotY={SOUTH_HALL.rotY} width={1.2} height={0.2} color="#d8b45a" />
    </group>
  );
}
