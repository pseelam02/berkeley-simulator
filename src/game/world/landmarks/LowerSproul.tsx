import { ramp } from '../../physics/StaticColliders';
import { rectRing } from '../geo';
import { MeshBuffer } from '../meshBuffer';
import { addDrapedPolygon } from '../surfaces';
import { LandmarkModel } from './LandmarkModel';
import { ModelBuilder } from './ModelBuilder';

const concrete = '#c9c7c1',
  steel = '#8c8f91',
  dark = '#5a5a58';
type Point = [number, number, number];

// research/buildings/lower-sproul-plaza/BUILD_SPEC.md §1. Heights and edges
// follow the m6/m7 sections. Counts, rail heights and widths are inferred.
// Signed campus coordinates are retained to make survey checks straightforward.
function approaches() {
  const b = new ModelBuilder(0, 0, 0);
  function flight(z: number, width: number, parts: [number, number, number][]) {
    for (let i = 1; i < parts.length; i++) {
      const [x0, y0] = parts[i - 1],
        [x1, y1, n] = parts[i];
      const run = x0 - x1;
      if (!n) {
        b.solidBox('stone', run, 1.3, width, (x0 + x1) / 2, y0 - 1.3, z, concrete);
        continue;
      }
      b.stairs(x1, y1, z, 'x+', run, y0 - y1, width, concrete, n);
      for (let t = 0; t < n; t++) b.box('stone', 0.055, 0.012, width, x1 + (run * t) / n + 0.03, y1 + ((y0 - y1) * (t + 1)) / n, z, dark);
      for (const side of [-1, 1]) rail([x1, y1, z + side * (width / 2 - 0.08)], [x0, y0, z + side * (width / 2 - 0.08)]);
    }
  }
  function rail([x, y, z]: Point, [u, v, w]: Point) {
    const length = Math.hypot(u - x, w - z),
      rotY = Math.atan2(u - x, w - z);
    const angle = -Math.atan2(v - y, length);
    b.box('metal', 0.06, 0.065, Math.hypot(length, v - y), (x + u) / 2, (y + v) / 2 + 0.87, (z + w) / 2, steel, { rotY, rotX: angle });
    for (let i = 0; i <= Math.ceil(length / 1.7); i++) {
      const t = i / Math.ceil(length / 1.7);
      b.box('metal', 0.052, 0.95, 0.052, x + (u - x) * t, y + (v - y) * t - 0.04, z + (w - z) * t, steel);
    }
    b.collide(ramp(x, y + 0.93, z, u, v + 0.93, w, 0.075, 1));
  }
  function run([x, y, z]: Point, [u, v, w]: Point, width = 1.8) {
    const length = Math.hypot(u - x, w - z),
      rotY = Math.atan2(u - x, w - z);
    const angle = -Math.atan2(v - y, length);
    b.box('stone', width, 0.42, Math.hypot(length, v - y) + 0.04, (x + u) / 2, (y + v) / 2 - 0.21, (z + w) / 2, concrete, { rotY, rotX: angle });
    b.collide(ramp(x, y, z, u, v, w, width, 0.45));
    for (const side of [-1, 1]) {
      const dx = side * (width / 2 - 0.03) * Math.cos(rotY),
        dz = -side * (width / 2 - 0.03) * Math.sin(rotY);
      rail([x + dx, y, z + dz], [u + dx, v, w + dz]);
    }
  }
  flight(68.1, 2.8, [
    [-21.8, 0.64, 0],
    [-23.5, 0.64, 0],
    [-24.6, 0.18, 3],
    [-28.7, 0.18, 0],
    [-32.3, -1.65, 12],
    [-36.6, -1.65, 0],
    [-38.4, -2.61, 6],
    [-40, -2.61, 0],
  ]);
  flight(80.5, 3, [
    [-21.8, 0.67, 0],
    [-25.8, 0.67, 0],
    [-28.1, -0.49, 8],
    [-30.6, -0.49, 0],
    [-31.3, -0.97, 3],
    [-33.1, -0.97, 0],
    [-35.7, -2.33, 9],
    [-38, -2.33, 0],
    [-38.8, -2.78, 3],
    [-40, -2.78, 0],
  ]);
  // Stop each leg at the edge of the shared slab so a tilted collider never crosses the stairs.
  run([-25.25, 0.18, 69.5], [-23.5, 0.67, 79]);
  run([-23.5, 0.67, 82], [-22.55, 0.75, 87.7]);
  b.solidBox('stone', 2.75, 0.5, 1.3, -22.16, 0.25, 88.35, concrete);
  run([-26.98, 0.18, 69.5], [-28.95, -0.49, 79]);
  run([-28.95, -0.49, 82], [-29.18, -0.71, 86]);
  b.solidBox('stone', 4.35, 0.85, 1.95, -30.3, -1.56, 86.96, concrete);
  run([-31.57, -0.71, 86], [-32.14, -0.97, 82]);
  run([-32.14, -0.97, 79], [-33.18, -1.65, 69.5]);
  run([-35.03, -1.65, 69.5], [-35.49, -1.65, 72.5]);
  run([-35.49, -1.65, 72.5], [-36.8, -2.33, 79]);
  run([-36.8, -2.33, 82], [-36.88, -2.48, 86]);
  b.solidBox('stone', 4, 0.9, 1.95, -37.98, -3.38, 86.96, concrete);
  b.solidBox('stone', 23, 5.3, 0.32, -32.5, -3.25, 66.35, '#aaa79e');
  for (const [x, z, w, d, top] of [
    [-30.36, 74.3, 1.4, 8.6, 0.38],
    [-33.96, 75.5, 1.18, 5.6, -0.5],
    [-26.2, 83.98, 1.45, 3.6, 0.94],
    [-34.13, 84.05, 1.92, 3.6, -0.4],
  ]) {
    b.solidBox('stone', w, top + 3, d, x, -3, z, '#9e9c96');
    b.box('stone', w - 0.25, 0.26, d - 0.25, x, top, z, '#526331');
  }
  // §4d. The exterior stair ends at a closed landing. Keep the underside
  // of the raised landing clear of the square, with a single round pier.
  const mid = -63.75;
  b.stairs(mid, -2.85, 104.6, 'z+', 6.7, 3.98, 4.5, concrete, 24);
  b.solidBox('stone', 4.5, 0.46, 4.4, mid, 0.67, 113.5, concrete);
  b.cylinder('stone', 0.3, 0.3, 3.6, mid, -2.9, 113.5, concrete, 12);
  b.collideBox(mid, -2.9, 113.5, 0.52, 3.6, 0.52);
  b.stairs(mid, 1.13, 115.7, 'z+', 5.3, 3.05, 4.5, concrete, 18);
  b.solidBox('stone', 4.5, 0.39, 2.3, mid, 3.79, 122.15, concrete);
  b.box('metal', 4.52, 0.1, 2.31, mid, 3.69, 122.15, '#e07a3a');
  for (const x of [-65.94, -61.56]) {
    rail([x, -2.85, 104.6], [x, 1.13, 111.3]);
    rail([x, 1.13, 111.3], [x, 1.13, 115.7]);
    rail([x, 1.13, 115.7], [x, 4.18, 121]);
    rail([x, 4.18, 121], [x, 4.18, 123.3]);
  }
  rail([-65.94, 4.18, 123.3], [-61.56, 4.18, 123.3]);
  return b;
}

function square() {
  const b = new ModelBuilder(0, 0, 0);
  const widths = [2.4, 0.6, 1.2, 3, 0.9, 1.8],
    tones = [concrete, '#b79e6b', concrete, '#a8a6a0', '#b79e6b', concrete];
  // Core of the lower square only. Drape the paving over the drainage gradient.
  for (let x = -98, i = 0; x < -62; i++) {
    const end = Math.min(-62, x + widths[i % widths.length]);
    const buffer = new MeshBuffer();
    addDrapedPolygon(buffer, rectRing(x, 83, end, 134), undefined, 0.058, 2.4);
    b.add('paving', buffer.toGeometry(), tones[i % tones.length]);
    x = end;
  }
  // Measured base and cap. Simple original silhouette of the gilded bear.
  // Its pose and proportions are estimated from the plaza reference.
  b.solidBox('stone', 3, 0.55, 3, -92.3, -3.12, 88, '#bdb9b0');
  b.solidBox('stone', 2.2, 0.17, 2.2, -92.3, -2.57, 88, concrete);
  b.solidBox('stone', 0.9, 4.6, 0.9, -92.3, -2.4, 88, '#bdb9b0');
  b.pyramid('stone', 0.9, 0.4, -92.3, 2.2, 88, concrete, 1.5);
  b.box('metal', 1.43, 0.15, 0.82, -92.3, 2.6, 88, '#c9a13b', { rotY: 0.7 });
  const bear = '#c9a13b';
  for (const dx of [-0.37, 0.37]) for (const dz of [-0.19, 0.19]) b.box('metal', 0.18, 0.58, 0.18, -92.3 + dx, 2.75, 88 + dz - dx * 0.65, bear);
  for (const dx of [-0.28, 0.14, 0.36]) b.sphere('metal', 0.39, -92.3 + dx, 3.34, 88 - dx * 0.65, bear, 9);
  b.sphere('metal', 0.27, -91.74, 3.53, 87.59, '#dbb954', 9);
  b.sphere('metal', 0.15, -91.52, 3.48, 87.42, bear, 8);
  for (const dx of [-0.11, 0.11]) b.sphere('metal', 0.074, -91.77 + dx, 3.77, 87.62 + dx, bear, 7);
  for (const [x, z, width, depth, h] of [
    [-80, 77.4, 9.6, 5.94, 0.71],
    [-70.5, 77.6, 6.1, 5.58, 0.79],
    [-63, 77.5, 6.4, 5.5, 1],
    [-64, 91.5, 4, 8, 0.64],
    [-64, 99.5, 4, 2, 0.67],
    // Keep the open path south of the west flight at x = -65.
    [-63, 127.75, 1.8, 3.5, 0.59],
    [-63, 133, 1.8, 5, 0.7],
    [-94, 135, 4, 3, 0.9],
    [-75, 135, 3, 3, 0.9],
  ]) {
    b.solidBox('stone', width, h + 0.35, depth, x, -3.15, z, '#9e9c96');
    b.box('stone', width - 0.4, 0.16, depth - 0.4, x, h - 2.8, z, '#5a713d');
    if (z === 135) for (let i = 0; i < 4; i++) b.box('stone', width, 0.065, 0.09, x, -2.45, z - depth / 2 - i * 0.11, '#a07850');
  }
  return b;
}

export function LowerSproul() {
  return (
    <>
      <LandmarkModel name="lower-sproul-stairs" build={approaches} />
      <LandmarkModel name="lower-sproul-square" build={square} />
    </>
  );
}
