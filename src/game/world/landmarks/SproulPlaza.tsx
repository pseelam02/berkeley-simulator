import { LEVEL, LUDWIGS_FOUNTAIN } from '../sites';
import { LandmarkModel } from './LandmarkModel';
import { ModelBuilder, shade } from './ModelBuilder';

const STONE = '#d8d1c1';
const BLUE = '#003262';
const GOLD = '#FDB515';

/** Student-group tabling spots under the trees at the north end of the plaza: [x, z, facing]. */
const TABLES: Array<[number, number, number]> = [
  [-10.6, 22, Math.PI / 2],
  [-10.6, 28.6, Math.PI / 2],
  [-10.6, 35.2, Math.PI / 2],
  [-11.2, 44, Math.PI / 2],
  [12.5, 22.6, -Math.PI / 2],
  [12.5, 29.2, -Math.PI / 2],
  [12.5, 46.5, -Math.PI / 2],
  [12.5, 53, -Math.PI / 2],
];

function buildFountain(): ModelBuilder {
  const { x, z, radius } = LUDWIGS_FOUNTAIN;
  const b = new ModelBuilder(x, LEVEL.sproulPlaza, z, 0);
  b.cylinder('stone', radius, radius + 0.08, 0.55, 0, 0, 0, STONE, 32);
  b.cylinder('stone', radius - 0.42, radius - 0.42, 0.06, 0, 0.5, 0, shade(STONE, 0.8), 32);
  b.cylinder('glass', radius - 0.5, radius - 0.5, 0.05, 0, 0.53, 0, '#58a9bd', 32);
  b.cylinder('stone', 1.15, 1.4, 0.8, 0, 0.5, 0, STONE, 16);
  b.cylinder('glass', 1.0, 1.0, 0.06, 0, 1.28, 0, '#7cc4d4', 16);
  // Jets.
  b.cylinder('glass', 0.05, 0.16, 1.5, 0, 1.3, 0, '#e4f6fb', 6);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    b.cylinder('glass', 0.03, 0.1, 0.8, Math.cos(a) * 0.72, 1.3, Math.sin(a) * 0.72, '#e4f6fb', 5);
  }
  b.collide({ type: 'cylinder', x: 0, y: 0.28, z: 0, halfHeight: 0.28, radius });
  b.collide({ type: 'cylinder', x: 0, y: 0.9, z: 0, halfHeight: 0.42, radius: 1.3 });
  return b;
}

function buildFurniture(): ModelBuilder {
  const b = new ModelBuilder(0, LEVEL.sproulPlaza, 0, 0);

  TABLES.forEach(([x, z, facing], i) => {
    const canopy = i % 2 ? GOLD : BLUE;
    const cloth = i % 2 ? BLUE : GOLD;
    const placement = { rotY: facing };
    for (const [px, pz] of [[-1.2, -1.2], [1.2, -1.2], [1.2, 1.2], [-1.2, 1.2]]) b.cylinder('metal', 0.035, 0.035, 2.15, x + px, 0, z + pz, '#d9dce0', 6);
    b.box('stone', 2.56, 0.24, 2.56, x, 2.02, z, shade(canopy, 0.86));
    b.pyramid('stone', 2.62, 0.82, x, 2.26, z, canopy);
    // Table with a cloth and a small stand-up sign.
    b.box('stone', 1.8, 0.74, 0.76, x, 0, z, cloth, placement);
    b.box('stone', 1.86, 0.04, 0.82, x, 0.74, z, shade(cloth, 1.12), placement);
    b.box('stone', 0.5, 0.34, 0.03, x + Math.sin(facing) * 0.12, 0.78, z + Math.cos(facing) * 0.12, '#f6f3ec', placement);
    b.collideBox(x, 0, z, 1.8, 0.78, 0.76, facing);
  });

  // Bollards across the Bancroft Way entrance.
  for (let x = -9.2; x <= 12.9; x += 2.2) {
    b.cylinder('metal', 0.13, 0.15, 0.92, x, 0, 166.6, '#343a40', 10);
    b.cylinder('metal', 0.16, 0.16, 0.07, x, 0.66, 166.6, GOLD, 10);
    b.sphere('metal', 0.14, x, 0.93, 166.6, '#343a40', 8);
    b.collide({ type: 'cylinder', x, y: 0.48, z: 166.6, halfHeight: 0.48, radius: 0.16 });
  }
  return b;
}

/** Ludwig's Fountain plus the things that make Upper Sproul feel lived in. */
export function SproulPlaza() {
  return (
    <group name="sproul-plaza">
      <LandmarkModel name="ludwigs-fountain" build={buildFountain} />
      <LandmarkModel name="sproul-furniture" build={buildFurniture} colliderGroup="prop" />
    </group>
  );
}
