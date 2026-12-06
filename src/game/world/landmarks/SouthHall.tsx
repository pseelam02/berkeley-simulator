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
/** The door sits a storey above the lawn; the cornice is about 14.8 m up and the central roof deck about 18.4 m. */
const DOOR = 3.0;
const CORNICE = 14.8;
const DECK = 18.4;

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

  // ---- central mansard: eight arched dormers (3 + 2 + 3), stacks and iron cresting ------------
  for (const x of [-9.0, -6.6, -4.2, -0.95, 0.95, 4.2, 6.6, 9.0]) {
    b.box('stone', 1.25, 2.3, 1.3, x, CORNICE + 0.3, -1.2, TRIM);
    b.arch('glass', 0.8, 1.2, 0.06, x, CORNICE + 0.55, -0.53, '#27323b');
    b.box('stone', 1.45, 0.14, 1.45, x, CORNICE + 2.6, -1.2, shade(TRIM, 0.9));
  }
  for (const x of [-7.4, 7.4]) {
    b.box('stone', 1.5, 3.0, 1.1, x, DECK - 0.6, -3.6, BRICK);
    b.box('stone', 1.7, 0.25, 1.3, x, DECK + 2.4, -3.6, shade(BRICK, 1.15));
  }
  b.box('metal', 25, 0.05, 0.05, 0, DECK + 0.75, -3.0, IRON);
  for (let x = -12.5; x <= 12.5; x += 0.5) b.box('metal', 0.03, 0.75, 0.03, x, DECK, -3.0, IRON);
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
