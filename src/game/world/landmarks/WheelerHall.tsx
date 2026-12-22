/**
 * Wheeler Hall's south front (John Galen Howard, 1917).
 *
 * The walls and roofs come from the map footprint and LiDAR (see Buildings). This adds the
 * centre of the main front: a rusticated ground storey with arched doorways, six free-standing
 * giant Ionic columns making seven bays between two end pavilions, a flat entablature carrying
 * six urns (there is no pediment), and the long flight of steps that runs into the slope.
 * Counts are verified; sizes are estimated from photographs and the LiDAR ground profile.
 * See research/buildings/wheeler-hall/.
 *
 * Frame: origin at the middle of the south wall at door level, +x east, +z out of the front.
 */
import { SURFACE_TILE, surfaceMaterial } from '../campus/surfaceTextures';
import { siteToWorld, type Site } from '../site';
import { WHEELER } from '../sites';
import { heightAt } from '../terrain/heightfield';
import { LandmarkModel } from './LandmarkModel';
import { ModelBuilder, shade } from './ModelBuilder';

const GRANITE = '#d9d5ca';
const RUSTIC = '#cbc7bb';
const SITE: Site = { cx: WHEELER.x, cz: WHEELER.z, rotY: WHEELER.rotY, width: 64, depth: 0 };
/** Top of the rusticated ground storey, of the columns and of the entablature, above door level. */
const BASE = 5.0;
const COLUMN_TOP = 13.5;
const CORNICE = 15.0;

function build(): ModelBuilder {
  const b = new ModelBuilder(SITE.cx, WHEELER.doorY, SITE.cz, SITE.rotY);
  const ax = WHEELER.axis;
  const span = WHEELER.columnSpacing * 7;
  const x0 = ax - span / 2;
  const x1 = ax + span / 2;
  const brick = b.use(surfaceMaterial('brick', 6));

  // ---- landing and the steps that run into the slope ---------------------------------
  const west = x0 - WHEELER.pavilionWidth - 0.6;
  const east = 24;
  const landing = 4.8;
  b.floor(brick, west, 0.25, east, landing, 0.02, SURFACE_TILE.brick);
  b.box('stone', east - west, 3.0, landing, (west + east) / 2, -3.0, landing / 2, RUSTIC);
  b.collideBox((west + east) / 2, -3.0, landing / 2, east - west, 3.0, landing);
  const piece = 2;
  for (let x = west; x < east - 0.01; x += piece) {
    // As many risers as the fall of the ground in front needs here: about a dozen at the west end, none at the east.
    const [wx, wz] = siteToWorld(SITE, x + piece / 2, landing + 4.5);
    const fall = WHEELER.doorY - heightAt(wx, wz);
    const n = Math.min(16, Math.round(fall / 0.16));
    if (n > 0) b.stairs(x + piece / 2, -n * 0.16, landing + n * 0.36, 'z-', n * 0.36, n * 0.16, piece + 0.02, '#cfcabe');
  }
  // The flight stops against one massive plain granite block at its west end.
  b.solidBox('stone', 2.2, 3.4, landing + 5.5, west - 1.1, -2.4, (landing + 5.5) / 2, GRANITE);

  // ---- rusticated ground storey under the colonnade: seven arched doorways ------------------
  const doors = Array.from({ length: 7 }, (_, k) => ({ x: (k - 3) * WHEELER.columnSpacing, width: 2.1, sill: 0, spring: 2.85 }));
  b.arcade('stone', span + 0.6, BASE - 0.3, 0.7, doors, ax, 0, 0.75, RUSTIC);
  for (const d of doors) {
    // Paired wooden doors under a fanlight, set deep in each arch.
    b.box('stone', 2.1, 2.85, 0.1, ax + d.x, 0, 0.3, '#5b4332');
    b.box('stone', 0.05, 2.85, 0.12, ax + d.x, 0, 0.32, '#3c2c20');
    for(const side of [-1,1]) {
      b.box('glass',.74,1.28,.06,ax+d.x+side*.52,1.18,.36,'#34434c');
      b.box('metal',.05,.39,.075,ax+d.x+side*.15,.88,.4,'#b09a6b');
    }
    b.arch('glass', 2.1, 0.0, 0.08, ax + d.x, 2.85, 0.3, '#2b3540');
  }
  // Channelled joints of the rustication, as shadow lines across the storey.
  for (let y = 0.55; y < BASE - 0.4; y += 0.55) b.box('stone', span + 0.64, 0.05, 0.02, ax, y, 1.11, shade(RUSTIC, 0.62));
  b.box('stone', span + 1.0, 0.3, 1.35, ax, BASE - 0.3, 0.62, shade(GRANITE, 1.04));
  b.collideBox(ax, 0, 0.55, span + 0.6, BASE, 1.1);

  // ---- six giant Ionic columns on pedestals, iron railings between ---------------------------
  for (let k = 0; k < 6; k++) {
    const x = ax + (k - 2.5) * WHEELER.columnSpacing;
    b.box('stone', 1.25, 1.0, 1.25, x, BASE, 0.62, GRANITE);
    b.column(x, BASE + 1.0, 0.62, COLUMN_TOP - BASE - 1.0, 0.47, GRANITE, 'ionic', 16);
    if (k < 5) {
      b.box('metal', WHEELER.columnSpacing - 1.25, 0.05, 0.05, x + WHEELER.columnSpacing / 2, BASE + 0.9, 0.9, '#22272a');
      for (let i = 1; i < 12; i++) b.box('metal', 0.025, 0.9, 0.025, x + 0.62 + (i * (WHEELER.columnSpacing - 1.25)) / 12, BASE, 0.9, '#22272a');
    }
  }
  // Flat entablature (no pediment) with six urns standing over the columns.
  b.box('stone', span + 0.5, CORNICE - COLUMN_TOP - 0.35, 1.3, ax, COLUMN_TOP, 0.6, GRANITE);
  b.box('stone', span + 1.3, 0.35, 1.9, ax, CORNICE - 0.35, 0.8, shade(GRANITE, 1.05));
  for (let k = 0; k < 6; k++) {
    const x = ax + (k - 2.5) * WHEELER.columnSpacing;
    b.box('stone', 0.7, 0.3, 0.7, x, CORNICE, 0.75, GRANITE);
    b.cylinder('stone', 0.34, 0.14, 0.5, x, CORNICE + 0.3, 0.75, GRANITE, 10);
    b.sphere('stone', 0.42, x, CORNICE + 1.05, 0.75, shade(GRANITE, 1.03), 10);
    b.cylinder('stone', 0.08, 0.2, 0.35, x, CORNICE + 1.35, 0.75, GRANITE, 8);
  }

  // ---- end pavilions: paired pilasters either side of one tall arched window ------------------
  for (const s of [-1, 1]) {
    const cx = s < 0 ? x0 - WHEELER.pavilionWidth / 2 : x1 + WHEELER.pavilionWidth / 2;
    b.box('stone', WHEELER.pavilionWidth, CORNICE - BASE, 0.45, cx, BASE, 0.22, GRANITE);
    b.box('stone', WHEELER.pavilionWidth + 0.4, 0.35, 0.9, cx, CORNICE - 0.35, 0.4, shade(GRANITE, 1.05));
    // Attic block over the pavilion, taller than the attic behind the urns.
    b.box('stone', WHEELER.pavilionWidth - 0.3, 4.0, 0.4, cx, CORNICE, 0.1, GRANITE);
    b.box('stone', WHEELER.pavilionWidth, 0.3, 0.7, cx, CORNICE + 3.7, 0.2, shade(GRANITE, 1.05));
    b.box('glass', 1.3, 1.5, 0.06, cx, CORNICE + 1.2, 0.33, '#2b3540');
    for (const px of [-2.35, -1.75, 1.75, 2.35]) b.box('stone', 0.42, CORNICE - BASE - 1.6, 0.14, cx + px, BASE + 0.2, 0.5, shade(GRANITE, 1.04));
    b.arch('glass', 2.3, 5.4, 0.08, cx, BASE + 1.3, 0.47, '#2b3540');
    b.arch('stone', 2.9, 5.6, 0.06, cx, BASE + 1.2, 0.45, shade(GRANITE, 1.06));
    // Balcony on two consoles, with an iron railing.
    b.box('stone', 3.2, 0.22, 1.0, cx, BASE + 0.95, 0.9, shade(GRANITE, 1.03));
    for (const px of [-1.1, 1.1]) b.box('stone', 0.3, 0.7, 0.7, cx + px, BASE + 0.25, 0.75, GRANITE);
    b.box('metal', 3.1, 0.9, 0.04, cx, BASE + 1.17, 1.36, '#22272a');
    // Rusticated storey under the pavilion, with its own arched doorway.
    b.arcade('stone', WHEELER.pavilionWidth, BASE - 0.3, 0.5, [{ x: 0, width: 2.1, sill: 0, spring: 2.85 }], cx, 0, 0.45, RUSTIC);
    b.box('stone', 2.1, 2.85, 0.1, cx, 0, 0.12, '#5b4332');
    for (let y = 0.55; y < BASE - 0.4; y += 0.55) b.box('stone', WHEELER.pavilionWidth + 0.04, 0.05, 0.02, cx, y, 0.71, shade(RUSTIC, 0.62));
    b.collideBox(cx, 0, 0.35, WHEELER.pavilionWidth, BASE, 0.7);
  }
  return b;
}

export function WheelerHall() {
  return <LandmarkModel name="wheeler-south-front" build={build} />;
}
