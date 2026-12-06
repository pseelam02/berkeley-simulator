import { useMemo } from 'react';
import { LEVEL, SAVIO_STEPS } from '../sites';
import { Inscription } from './Inscription';
import { LandmarkModel } from './LandmarkModel';
import { ModelBuilder, shade } from './ModelBuilder';

const STONE = '#e7e2d6';
const STONE_DARK = '#cfc9bb';
const BRONZE = '#4b3f30';
const GLASS = '#2f3f52';

/**
 * Landmark frame: origin at the foot of the central pavilion's west wall, at
 * terrace level. +z points west (out of the facade, towards the plaza) and +x
 * points south. The pavilion wall itself comes from the building footprint;
 * this adds the portico, doors, terrace and the Savio Steps.
 */
const ORIGIN = { x: 36.0, y: LEVEL.sproulHallTerrace, z: 81.4, rotY: -Math.PI / 2 };
const PORTICO = { halfWidth: 7.6, depth: 4.7, columnHeight: 11, podium: 0.36 };

function build(): ModelBuilder {
  const b = new ModelBuilder(ORIGIN.x, ORIGIN.y, ORIGIN.z, ORIGIN.rotY);
  const { halfWidth, depth, columnHeight, podium } = PORTICO;

  // Terrace paving and its low edge walls.
  const terraceFront = ORIGIN.x - SAVIO_STEPS.x1; // distance from the facade to the top of the steps
  b.box('paving', 43, 0.02, terraceFront + 3.4, -1.4, 0.012, (terraceFront - 3.4) / 2, '#ffffff');
  const stepsHalf = (SAVIO_STEPS.maxZ - SAVIO_STEPS.minZ) / 2;
  const stepsCentre = (SAVIO_STEPS.maxZ + SAVIO_STEPS.minZ) / 2 - ORIGIN.z;
  for (const side of [-1, 1]) {
    const inner = stepsCentre + side * (stepsHalf + 0.9);
    const outer = -1.4 + side * 21.5;
    b.solidBox('stone', Math.abs(outer - inner), 0.55, 0.45, (outer + inner) / 2, 0, terraceFront - 0.2, STONE_DARK);
    b.solidBox('stone', 0.45, 0.55, terraceFront + 2.4, outer, 0, (terraceFront - 2.8) / 2, STONE_DARK);
  }

  // Savio Steps, with stepped cheek walls.
  const rise = LEVEL.sproulHallTerrace - LEVEL.sproulPlaza;
  const run = SAVIO_STEPS.x1 - SAVIO_STEPS.x0;
  b.stairs(stepsCentre, -rise, terraceFront + run, 'z-', run, rise, stepsHalf * 2, '#dbd5c8');
  for (const side of [-1, 1]) {
    const x = stepsCentre + side * (stepsHalf + 0.45);
    b.solidBox('stone', 0.9, 1.25, run / 2, x, -rise, terraceFront + run * 0.75, STONE);
    b.solidBox('stone', 0.9, rise + 0.6, run / 2, x, -rise, terraceFront + run * 0.25, STONE);
    b.box('stone', 1.05, 0.14, run / 2 + 0.1, x, -rise + 1.25, terraceFront + run * 0.75, shade(STONE, 1.05));
    b.box('stone', 1.05, 0.14, run / 2 + 0.1, x, 0.6, terraceFront + run * 0.25, shade(STONE, 1.05));
  }
  // Apron joining the plaza paving to the foot of the steps.
  b.box('paving', stepsHalf * 2 + 2, 0.02, 4.2, stepsCentre, -rise + 0.012, terraceFront + run + 1.9, '#ffffff');

  // Portico: podium, four giant Ionic columns between corner piers, entablature.
  b.solidBox('stone', halfWidth * 2 + 0.6, podium, depth + 0.5, 0, 0, (depth + 0.5) / 2, STONE_DARK);
  b.solidBox('stone', halfWidth * 2 + 1.6, podium / 2, depth + 1.3, 0, 0, (depth + 1.3) / 2, shade(STONE_DARK, 0.96));
  const columnZ = depth - 0.9;
  for (const x of [-4.8, -1.6, 1.6, 4.8]) {
    b.column(x, podium, columnZ, columnHeight, 0.74, STONE, 'ionic');
    b.collide({ type: 'cylinder', x, y: podium + columnHeight / 2, z: columnZ, halfHeight: columnHeight / 2, radius: 0.78 });
  }
  for (const side of [-1, 1]) {
    const x = side * (halfWidth - 0.55);
    b.solidBox('stone', 1.15, columnHeight, 1.15, x, podium, columnZ, STONE);
    b.box('stone', 1.35, 0.4, 1.35, x, podium, columnZ, STONE_DARK);
    b.box('stone', 1.35, 0.35, 1.35, x, podium + columnHeight - 0.35, columnZ, shade(STONE, 1.04));
    // Side walls of the portico back to the facade.
    b.solidBox('stone', 0.7, columnHeight, columnZ - 0.5, x, podium, (columnZ - 0.5) / 2, STONE);
  }
  const top = podium + columnHeight;
  b.box('stone', halfWidth * 2, 0.7, depth, 0, top, depth / 2, STONE);
  b.box('stone', halfWidth * 2 + 0.1, 1.15, depth + 0.05, 0, top + 0.7, depth / 2, shade(STONE, 1.03));
  b.box('stone', halfWidth * 2 + 1.0, 0.42, depth + 0.55, 0, top + 1.85, depth / 2 + 0.05, STONE);
  b.box('stone', halfWidth * 2 + 0.2, 1.0, depth, 0, top + 2.27, depth / 2, STONE_DARK);

  // Entrance: three bronze doors with glazed transoms, tall windows above.
  for (const x of [-3.2, 0, 3.2]) {
    b.box('stone', 2.9, 4.9, 0.12, x, podium, 0.06, shade(STONE, 1.05));
    b.box('metal', 2.2, 3.3, 0.1, x, podium, 0.14, BRONZE);
    b.box('metal', 0.06, 3.3, 0.12, x, podium, 0.16, shade(BRONZE, 0.6));
    b.box('glass', 2.2, 1.15, 0.08, x, podium + 3.45, 0.14, GLASS);
    b.box('stone', 3.2, 0.3, 0.3, x, podium + 4.9, 0.15, STONE);
    b.box('glass', 2.2, 4.6, 0.06, x, podium + 5.7, 0.05, GLASS);
    b.box('stone', 0.08, 4.6, 0.09, x, podium + 5.7, 0.07, STONE);
    b.box('stone', 2.2, 0.08, 0.09, x, podium + 8.0, 0.07, STONE);
  }

  // Bronze lamp standards either side of the steps up to the doors.
  for (const side of [-1, 1]) {
    const x = side * (halfWidth + 1.4);
    b.box('stone', 0.9, 1.2, 0.9, x, 0, depth + 0.4, STONE_DARK);
    b.cylinder('metal', 0.07, 0.11, 2.0, x, 1.2, depth + 0.4, '#2c5a4e', 8);
    b.sphere('glow', 0.34, x, 3.5, depth + 0.4, '#fffdf4', 12);
    b.collideBox(x, 0, depth + 0.4, 0.9, 1.2, 0.9);
  }
  return b;
}

/** Sproul Hall's entrance front and the Savio Steps. */
export function SproulHall() {
  const inscription = useMemo(() => {
    const b = new ModelBuilder(ORIGIN.x, ORIGIN.y, ORIGIN.z, ORIGIN.rotY);
    return b.toWorld(0, PORTICO.podium + PORTICO.columnHeight + 1.27, PORTICO.depth + 0.06);
  }, []);

  return (
    <group name="sproul-hall">
      <LandmarkModel name="sproul-hall-portico" build={build} />
      <Inscription text="SPROUL HALL" position={inscription} rotY={ORIGIN.rotY} width={9} height={0.85} />
    </group>
  );
}
