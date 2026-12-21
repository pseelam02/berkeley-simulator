import { LandmarkModel } from './LandmarkModel';
import { ModelBuilder } from './ModelBuilder';

// Lower Sproul BUILD_SPEC 6c. Surveyed roof, estimated second-storey deck.
function connector() {
  const b = new ModelBuilder(-59.8, 0, 141.15);
  b.box('stone', 18, 0.6, 4.3, 0, 0.35, 0, '#e07a3a');
  b.box('glass', 18, 4.5, 4.1, 0, 0.95, 0, '#3f4e58');
  b.box('metal', 18, 0.33, 4.3, 0, 5.45, 0, '#c4c8cb');
  b.collideBox(0, 0.35, 0, 18, 5.43, 4.3);
  // Slim bearing posts sit at the landings clear of the passage.
  for (const x of [-8.66, 8.66]) for (const z of [-1.78, 1.78]) b.solidBox('metal', 0.32, 4, 0.32, x, -3.65, z, '#858986');
  for (const z of [-2.09, 2.09]) {
    for (const y of [0.74, 5.78]) b.box('metal', 18, 0.22, 0.12, 0, y, z, '#c4c8cb');
    for (let i = -6; i <= 6; i++) b.box('metal', 0.075, 4.5, 0.095, i * 1.5, 0.95, z, '#97a3ac');
  }
  return b;
}

function facades() {
  const b = new ModelBuilder(0, 0, 0);
  eshleman(b);
  union(b);
  return b;
}

// §6b. The projections' widths are photo estimates (±2 m). Keep the original
// footprint and its collision at street level. Tinted panels need no refraction.
function eshleman(b: ModelBuilder) {
  for (const [left, right, base, top, cols, rows, front] of [
    [-97, -69.2, 12.95, 18.6, 19, 2, 138.24],
    [-106, -86, 4.95, 12.95, 13, 4, 137.96],
    [-124, -108, 8.95, 17.2, 11, 4, 139.16],
    [-110, -69.2, 0.95, 4.95, 27, 2, 138.4],
  ]) {
    const w = right - left,
      h = top - base,
      x = (left + right) / 2;
    // The north wall bends behind the glazing. Return to it at each edge.
    b.box('glass', w, h, 141 - front, x, base, front + (141 - front) / 2, base > 12 ? '#4f6372' : base < 1 ? '#3f4e58' : '#7f97a6');
    for (let i = 0; i <= cols; i++) b.box('metal', i === 0 || i === cols ? 0.16 : 0.06, h, 0.14, left + (i * w) / cols, base, front, '#c4c8cb');
    for (let j = 0; j <= rows; j++) {
      const edge = j === 0 || j === rows;
      b.box('metal', w, edge ? 0.18 : 0.06, edge ? 0.34 : 0.12, x, base + (h * j) / rows - 0.06, front, '#bfc3c6');
    }
    b.collideBox(x, base, front + (141 - front) / 2, w, h, 141 - front);
  }
}

// §4a–b. Measured deck and trellis levels. The OSM outline already includes
// parts of the cantilever, so leave a small lip clear of the generated wall.
function union(b: ModelBuilder) {
  const white = '#e4e2dc';
  for (const [x, z, bays, length, rotation] of [
    [-30, 88.84, 10, 42.5, 0],
    [-8.58, 119.15, 15, 60.3, -Math.PI / 2],
    [-51.42, 119.15, 15, 60.3, Math.PI / 2],
    [-30, 149.42, 10, 42.5, Math.PI],
  ]) {
    const c = Math.cos(rotation),
      s = Math.sin(rotation);
    function beam(u: number, v: number, bottom: number, w: number, h: number, d: number, color: string) {
      b.box('metal', w, h, d, x + c * u + s * v, bottom, z - s * u + c * v, color, { rotY: rotation });
    }
    if (rotation !== Math.PI) {
      beam(0, 1, 5.92, length, 0.45, 2, '#ddd8cc');
      beam(0, 0, 7.25, length, 0.07, 0.08, '#95999d');
      for (let i = 0; i <= bays * 4; i++) beam(length * (i / (bays * 4) - 0.5), 0, 6.37, 0.05, 0.88, 0.05, '#95999d');
    }
    for (let i = 0; i < 8; i++) beam(0, i * 0.265, 18.3, length, 0.2, 0.08, white);
    for (let i = 0; i <= bays; i++) beam(length * (i / bays - 0.5), 1, 17.9, 0.15, 0.6, 2.1, white);
  }
}

export function CampusDetails() {
  return (
    <>
      <LandmarkModel name="mlk-connector" build={connector} />
      <LandmarkModel name="lower-sproul-facades" build={facades} />
    </>
  );
}
