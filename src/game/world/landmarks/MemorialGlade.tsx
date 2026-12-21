import * as THREE from 'three';
import { mulberry32 } from '../geo';
import { photoTexture } from '../photoTextures';
import { surfaceTexture } from '../campus/surfaceTextures';
import { MEMORIAL_POOL, STACKS } from '../sites';
import { LandmarkModel } from './LandmarkModel';
import { ModelBuilder } from './ModelBuilder';

const granite = '#cec7b9';
const brick = '#a15e49';
const light = '#e4decd';

// Surveyed centres, levels and diameters. Coping, hedge gaps and benches
// are photo estimates. The west approach keeps the mapped stair ramp.
function pool() {
  const p = MEMORIAL_POOL;
  const b = new ModelBuilder(p.x, p.y, p.z);
  b.cylinder('paving', 6.75, 6.75, 0.18, 0, -0.18, 0, light, 64);
  const water = b.use(new THREE.MeshStandardMaterial({ map: surfaceTexture('water'), roughness: 0.2, metalness: 0.1, vertexColors: true }));
  b.add(water, new THREE.CylinderGeometry(p.radius, p.radius, 0.2, 64), '#609592', 0, 0.06, 0);
  const hedge = b.use(new THREE.MeshStandardMaterial({ map: photoTexture('lawn:color'), roughness: 1, vertexColors: true }));
  const rng = mulberry32(3197);
  // The rim is low enough for the controller's autostep. Block the water
  // just inside it, leaving the granite lip accessible.
  b.collide({ type: 'cylinder', x: 0, y: 0.24, z: 0, radius: p.radius, halfHeight: 0.36 });
  for (let i = 0; i < 48; i++) {
    const a = (i * Math.PI) / 24;
    const x = Math.sin(a),
      z = Math.cos(a);
    b.box('stone', 0.506, 0.34, 0.8, x * 3.45, -0.035, z * 3.45, i % 2 ? granite : light, { rotY: a });
    // The entrances face Sather Road and the west stair, about 20° off the x axis.
    if (Math.abs(z * 0.94 - x * 0.34) < 0.32) continue;
    b.box(hedge, 1.09, 2.65, 1.6, x * 7.75, -0.28, z * 7.75, '#58834d', { rotY: a });
    for (let j = 0; j < 5; j++) {
      const radius = 7.12 + rng() * 0.32;
      b.add(
        hedge,
        new THREE.IcosahedronGeometry(0.68 + rng() * 0.22, 0),
        j % 2 ? '#5d954b' : '#669450',
        x * radius + (rng() - 0.5) * 0.5,
        j * 0.55 + 0.08,
        z * radius + (rng() - 0.5) * 0.5,
        { rotY: rng() * Math.PI },
      );
    }
    if (x < -0.6) b.box('stone', 0.84, 0.55, 0.6, x * 6.38, -0.06, z * 6.38, granite, { rotY: a });
    if (i % 2 === 0) b.collideBox(x * 7.75, -0.24, z * 7.75, 2, 2.7, 1.46, a);
  }
  for (const side of [-1, 1]) {
    const x = 5.37 - side * 0.73,
      z = 1.94 + side * 2.04;
    b.box('stone', 2, 0.54, 0.7, x, -0.08, z, granite, { rotY: -0.35 });
    b.collideBox(x, -0.08, z, 2, 0.54, 0.7, -0.35);
  }
  b.box('metal', 0.72, 0.02, 0.45, 5.78, 0.02, 1.85, '#826846', { rotY: -0.35 });
  return b;
}

function stacks() {
  const b = new ModelBuilder(STACKS.cx, STACKS.y, STACKS.cz, STACKS.rotY);
  // Only the exposed terrace. Leave recesses for both staircases.
  function slab(x0: number, z0: number, x1: number, z1: number) {
    b.solidBox('stone', x1 - x0, 5.5, z1 - z0, (x0 + x1) / 2, -5.5, (z0 + z1) / 2, granite);
  }
  slab(3.2, 0, 29.5, 37.5);
  slab(0, 0, 3.2, 13.1);
  slab(0, 21.2, 3.2, 37.5);
  slab(29.5, 3.2, 31.9, 37.5);
  slab(29.5, 0, 31.9, 0.7);
  b.box('stone', 12, 0.025, 31.2, 22, 0.001, 19, '#72834c');
  b.box('stone', 11, 0.025, 10, 9, 0.001, 29, '#72834c');
  for (const x of [3.4, 15.8, 28.2]) b.box('stone', 0.38, 0.04, 32, x, 0, 19, brick);
  for (const z of [3, 15.5, 23, 34.8]) b.box('stone', 25, 0.04, 0.38, 15.8, 0.001, z, brick);
  for (let i = 1; i <= 5; i++) {
    b.box('stone', 14, 0.022, 0.105, 8, 0, 1 + 2.4 * i, brick);
    b.box('stone', 0.105, 0.022, 11, 1 + 2.4 * i, 0, 6.65, brick);
  }
  // Ramp colliders follow the finished tread height. Landing levels are inferred.
  b.stairs(34.5, -2.38, -5.3, 'z+', 6.1, 1.13, 2.1, light);
  b.solidBox('stone', 2.1, 1.6, 2.2, 34.5, -2.85, 1.9, granite);
  b.stairs(33.45, -1.25, 1.9, 'x-', 3.95, 1.25, 2.1, light);
  b.stairs(-1.1, -4.53, 21.2, 'z-', 6, 2.23, 2.05, light);
  b.solidBox('stone', 5.35, 3, 2.1, 0.525, -5.3, 14.15, granite);
  b.stairs(2.06, -2.3, 15.2, 'z+', 6, 2.3, 2.18, light);
  // Group rails and pier caps into the same merged mesh as the walls.
  function rail(x: number, z: number, length: number, vertical = false) {
    const w = vertical ? 0.3 : length,
      d = vertical ? length : 0.3;
    b.collideBox(x, 0, z, w, 1.4, d);
    b.box('stone', w, 0.24, d, x, 0, z, granite);
    b.box('stone', w + 0.08, 0.17, d + 0.08, x, 1.23, z, light);
    const n = Math.ceil(length / 0.55);
    for (let i = 0; i <= n; i++) {
      const t = length * (i / n - 0.5),
        s = i % 7 === 0 ? 0.36 : 0.14;
      b.box('stone', s, 1, s, x + (vertical ? 0 : t), 0.24, z + (vertical ? t : 0), light);
    }
  }
  rail(15.95, 0.18, 31.9);
  rail(31.72, 20.25, 34.1, true);
  rail(0.18, 6.55, 13.1, true);
  rail(0.18, 29.35, 16.3, true);
  rail(3.35, 17.15, 8.1, true);
  rail(15.95, 37.3, 31.9);
  // Centre (84.1, -272.6) in the rotated frame. The 2021 roof returns
  // put the rim at +1.65 and the apex at +3.45 above terrace grade.
  const cx = 6.79,
    cz = 6.18;
  b.cylinder('stone', 4.35, 4.35, 1, cx, 0, cz, light, 48);
  b.cylinder('glass', 4.24, 4.24, 0.6, cx, 1, cz, '#78979f', 32);
  b.cylinder('stone', 4.35, 4.35, 0.09, cx, 1.56, cz, granite, 48);
  b.cylinder('glass', 0.08, 3.6, 1.8, cx, 1.65, cz, '#8ba5ae', 24);
  b.collide({ type: 'cylinder', x: cx, y: 0.825, z: cz, halfHeight: 0.825, radius: 4.35 });
  for (let i = 0; i < 24; i++) {
    const a = (i * Math.PI) / 12,
      x = Math.sin(a),
      z = Math.cos(a);
    b.box('metal', 0.055, 0.055, 4, cx + 1.8 * x, 2.54, cz + 1.8 * z, '#d6d9cd', { rotY: a, rotX: 0.464 });
    if (i % 3 !== 0) b.box('stone', 0.12, 0.62, 0.12, cx + 4.22 * x, 1, cz + 4.22 * z, light, { rotY: a });
  }
  return b;
}

export function MemorialGlade() {
  return (
    <>
      <LandmarkModel name="memorial-pool" build={pool} />
      <LandmarkModel name="main-stacks-terrace" build={stacks} />
    </>
  );
}
