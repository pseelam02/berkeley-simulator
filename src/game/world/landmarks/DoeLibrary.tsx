import { useMemo } from 'react';
import { BUILDING, DOE_FORECOURT, DOE_SITE } from '../sites';
import { siteToWorld } from '../site';
import { heightAt, padHeight } from '../terrain/heightfield';
import { Inscription } from './Inscription';
import { LandmarkModel } from './LandmarkModel';
import { ModelBuilder, shade } from './ModelBuilder';

const STONE = '#e6e1d4';
const STONE_DARK = '#d0cabb';
const GLASS = '#2c3b4d';
const BRONZE = '#3f7366';
const TILE = '#b8563f';

/** Height of the generated walls (see buildingStyles) and of the features added here, in metres. */
const WALL_TOP = 22;
const PODIUM = 3.6;
const COLUMN_HEIGHT = 14.2;
const COLUMN_SPACING = 5;
const COLUMN_COUNT = 12;
/** Depth of the north (reading room) wing, front to back. */
const WING_DEPTH = 20.6;
const STAIR_RUN = 7.5;

function build(): ModelBuilder {
  const site = DOE_SITE;
  const base = padHeight(BUILDING.doeLibrary);
  const b = new ModelBuilder(site.cx, base, site.cz, site.rotY);
  const front = site.depth / 2; // z of the north wall in the landmark frame
  const half = site.width / 2;

  // Forecourt paving.
  b.box('paving', DOE_FORECOURT.halfWidth * 2, 0.02, DOE_FORECOURT.depth + 0.5, 0, 0.012, front + DOE_FORECOURT.depth / 2 - 0.25, '#ffffff');

  // Podium the colonnade stands on, split by the entrance stair.
  const stairHalf = 8;
  const podiumHalf = (COLUMN_COUNT - 1) * COLUMN_SPACING * 0.5 + 3.2;
  for (const side of [-1, 1]) {
    const inner = side * stairHalf;
    const outer = side * podiumHalf;
    b.solidBox('stone', Math.abs(outer - inner), PODIUM, 1.5, (inner + outer) / 2, 0, front + 0.75, STONE_DARK);
    b.box('stone', Math.abs(outer - inner) + 0.1, 0.3, 1.7, (inner + outer) / 2, PODIUM - 0.3, front + 0.8, shade(STONE, 1.03));
  }
  // The landing behind the top of the stair carries the middle columns.
  b.solidBox('stone', stairHalf * 2, PODIUM, 1.5, 0, 0, front + 0.75, STONE_DARK);

  // Grand stair up to the entrance, with cheek blocks and bronze lamp standards.
  b.stairs(0, 0, front + 1.5 + STAIR_RUN, 'z-', STAIR_RUN, PODIUM, stairHalf * 2 - 1.6, '#dcd6c9');
  for (const side of [-1, 1]) {
    const x = side * (stairHalf - 0.4);
    b.solidBox('stone', 0.9, PODIUM + 0.5, STAIR_RUN * 0.45, x, 0, front + 1.5 + STAIR_RUN * 0.225, STONE);
    b.solidBox('stone', 0.9, PODIUM * 0.5, STAIR_RUN * 0.55, x, 0, front + 1.5 + STAIR_RUN * 0.725, STONE);
    b.solidBox('stone', 1.3, 1.5, 1.3, x, 0, front + 1.5 + STAIR_RUN + 0.75, STONE_DARK);
    b.cylinder('metal', 0.08, 0.13, 2.6, x, 1.5, front + 1.5 + STAIR_RUN + 0.75, BRONZE, 8);
    b.sphere('glow', 0.38, x, 4.4, front + 1.5 + STAIR_RUN + 0.75, '#fffdf4', 12);
  }

  // Colonnade: engaged Corinthian columns with tall arched windows between them.
  const columnZ = front + 0.78;
  for (let i = 0; i < COLUMN_COUNT; i++) {
    const x = (i - (COLUMN_COUNT - 1) / 2) * COLUMN_SPACING;
    b.column(x, PODIUM, columnZ, COLUMN_HEIGHT, 0.95, STONE, 'corinthian', 14);
    b.collide({ type: 'cylinder', x, y: PODIUM + COLUMN_HEIGHT / 2, z: columnZ, halfHeight: COLUMN_HEIGHT / 2, radius: 0.95 });
    if (i < COLUMN_COUNT - 1) {
      const bay = x + COLUMN_SPACING / 2;
      const isEntrance = i === COLUMN_COUNT / 2 - 1;
      if (isEntrance) {
        // Bronze doors under a glazed arch.
        b.box('stone', 3.5, 6.2, 0.3, bay, PODIUM, front + 0.12, shade(STONE, 1.05));
        b.box('metal', 2.7, 5.2, 0.2, bay, PODIUM, front + 0.22, '#35685b');
        b.box('metal', 0.07, 5.2, 0.06, bay, PODIUM, front + 0.34, '#1f4039');
        b.arch('glass', 2.7, 2.4, 0.12, bay, PODIUM + 6.5, front + 0.08, GLASS);
      } else {
        b.arch('glass', 2.7, 8.6, 0.12, bay, PODIUM + 1.5, front + 0.08, GLASS);
        b.box('stone', 2.9, 0.22, 0.3, bay, PODIUM + 1.3, front + 0.16, STONE);
        b.box('stone', 0.1, 9.6, 0.16, bay, PODIUM + 1.5, front + 0.1, STONE);
        b.box('stone', 2.7, 0.1, 0.16, bay, PODIUM + 5.6, front + 0.1, STONE);
      }
    }
  }
  // Plain corner pavilions frame the colonnade.
  for (const side of [-1, 1]) {
    const inner = podiumHalf;
    b.box('stone', half - inner + 0.2, WALL_TOP - 1.2, 0.9, side * (inner + (half - inner) / 2), 0, front + 0.4, STONE);
  }

  // Entablature across the colonnade.
  const entablature = PODIUM + COLUMN_HEIGHT;
  const span = podiumHalf * 2 + 0.6;
  b.box('stone', span, 1.1, 1.9, 0, entablature, front + 0.85, STONE);
  b.box('stone', span, 1.6, 1.8, 0, entablature + 1.1, front + 0.8, shade(STONE, 1.03));
  b.box('stone', span + 1.0, 0.6, 2.6, 0, entablature + 2.7, front + 1.0, STONE);

  // The reading-room wing rises above the rest of the building under a tiled hip roof.
  const attic = 3.4;
  const wingZ = front - WING_DEPTH / 2;
  b.box('stone', site.width + 0.4, attic, WING_DEPTH + 0.4, 0, WALL_TOP - 0.1, wingZ, STONE);
  b.box('stone', site.width + 1.4, 0.5, WING_DEPTH + 1.4, 0, WALL_TOP + attic - 0.1, wingZ, shade(STONE, 1.04));
  const roofY = WALL_TOP + attic + 0.4;
  const rise = 6.2;
  b.hipRoof(site.width + 2.4, WING_DEPTH + 2.4, rise, 0, roofY, wingZ, TILE);
  // Copper-framed skylight along the ridge.
  b.box('glass', site.width - WING_DEPTH - 6, 1.3, 3.4, 0, roofY + rise - 0.9, wingZ, '#6fa398');
  b.box('metal', site.width - WING_DEPTH - 5, 0.2, 3.8, 0, roofY + rise + 0.4, wingZ, '#5b8f84');

  // Great arched windows in both ends of the reading room.
  for (const side of [-1, 1]) {
    b.arch('glass', 8, 7.5, 0.14, side * (half + 0.06), 6.5, wingZ, GLASS, { rotY: (side * Math.PI) / 2 });
    b.arch('stone', 9, 7.9, 0.1, side * (half + 0.02), 6.1, wingZ, shade(STONE, 1.05), { rotY: (side * Math.PI) / 2 });
  }

  // Steps from the forecourt down towards Memorial Glade, where the ground falls away.
  const edge = front + DOE_FORECOURT.depth;
  const [wx, wz] = siteToWorld(site, 0, edge + 7);
  const drop = base - heightAt(wx, wz);
  if (drop > 0.45) {
    const run = Math.max(2.4, drop * 2.3);
    b.stairs(0, -drop, edge + run - 0.2, 'z-', run, drop, 22, '#d8d2c5');
    for (const side of [-1, 1]) b.solidBox('stone', 1.0, drop + 0.6, run + 0.4, side * 11.6, -drop, edge + run / 2 - 0.1, STONE_DARK);
  }
  return b;
}

/** Doe Memorial Library's north front: colonnade, entrance stair and tiled reading-room roof. */
export function DoeLibrary() {
  const inscription = useMemo(() => {
    const origin = new ModelBuilder(DOE_SITE.cx, padHeight(BUILDING.doeLibrary), DOE_SITE.cz, DOE_SITE.rotY);
    return origin.toWorld(0, PODIUM + COLUMN_HEIGHT + 1.9, DOE_SITE.depth / 2 + 1.72);
  }, []);

  return (
    <group name="doe-library">
      <LandmarkModel name="doe-north-front" build={build} />
      <Inscription text="THE UNIVERSITY LIBRARY" position={inscription} rotY={DOE_SITE.rotY} width={26} height={1.05} color="#6a6252" />
    </group>
  );
}
