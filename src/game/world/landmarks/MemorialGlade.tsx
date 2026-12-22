import * as THREE from 'three';
import { mulberry32 } from '../geo';
import { rippleSurface } from '../campus/water';
import { MEMORIAL_POOL, STACKS } from '../sites';
import { LandmarkModel } from './LandmarkModel';
import { ModelBuilder } from './ModelBuilder';

const granite = '#cec7b9';
const brick = '#a15e49';
const light = '#e4decd';

// Reference 06 shows staggered concentric courses of small granite setts.
// Bake the joints and contact shade into the existing plaza draw.
function poolPaving() {
  const canvas = document.createElement('canvas');
  const n = (canvas.width = canvas.height = 768);
  const g = canvas.getContext('2d')!;
  const rng = mulberry32(823);
  g.translate(n / 2, n / 2);
  g.fillStyle = '#737578';
  g.fillRect(-n / 2, -n / 2, n, n);
  for (let r = 209; r < 391; r += 8) {
    const count = Math.round((2 * Math.PI * r) / 13);
    const step = (Math.PI * 2) / count;
    const offset = rng() * step;
    for (let i = 0; i < count; i++) {
      const start = i * step + offset;
      const c = Math.floor(171 + rng() * 32);
      g.beginPath();
      g.arc(0, 0, r, start, start + step - 0.85 / r);
      g.strokeStyle = `rgb(${c + 3},${c + 1},${c})`;
      g.lineWidth = 7.15;
      g.stroke();
    }
  }
  const shadow = g.createRadialGradient(0, 0, 209, 0, 0, 384);
  for (const [t, alpha] of [
    [0, 0.55],
    [0.11, 0],
    [0.69, 0],
    [1, 0.4],
  ])
    shadow.addColorStop(t, `rgba(25,31,42,${alpha})`);
  g.fillStyle = shadow;
  g.fillRect(-384, -384, 768, 768);
  // A flush dedication plate in the setts, aligned across the approach.
  // The full inscription isn't legible in reference 06. Use the title and year.
  g.translate((5.74 * n) / 13.5, (2.1 * n) / 13.5);
  g.rotate(0.35 - Math.PI / 2);
  g.fillStyle = '#594b3a';
  g.fillRect(-30, -17, 60, 34);
  g.fillStyle = '#aa906b';
  g.fillRect(-29, -16, 58, 32);
  g.fillStyle = '#463928';
  g.font = 'bold 5px Georgia, serif';
  g.textAlign = 'center';
  g.fillText('MEMORIAL POOL', 0, -3);
  g.fillText('1997', 0, 7);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return new THREE.MeshStandardMaterial({ map, roughness: 0.94 });
}

// Rounded, irregular evergreen hedge with a dense interior. The silhouette
// and small leaf marks share one material across the two sides of the pool.
function evergreen() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const g = canvas.getContext('2d')!;
  const rng = mulberry32(78);
  g.fillStyle = '#273a2c';
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2900; i++) {
    const l = 15 + rng() * 26;
    g.fillStyle = `hsl(${96 + rng() * 40}, 29%, ${l}%)`;
    g.beginPath();
    g.ellipse(rng() * 256, rng() * 256, 1.5, 3 + rng() * 3, rng() * Math.PI, 0, Math.PI * 2);
    g.fill();
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(14, 4);
  return new THREE.MeshStandardMaterial({ map, vertexColors: true, roughness: 0.94 });
}

// Surveyed centres, levels and diameters. Coping, hedge gaps and benches
// are photo estimates. The west approach keeps the mapped stair ramp.
function pool() {
  const p = MEMORIAL_POOL;
  const b = new ModelBuilder(p.x, p.y, p.z);
  const paving = b.use(poolPaving());
  b.add(paving, new THREE.CircleGeometry(6.75, 80), '#ffffff', 0, 0.032, 0, { rotX: -Math.PI / 2 });
  const water = b.use(rippleSurface(new THREE.MeshStandardMaterial({ color: '#1b3027', roughness: 0.21 }), p));
  b.add(water, new THREE.CircleGeometry(p.radius, 96), '#ffffff', 0, 0.16, 0, { rotX: -Math.PI / 2 });
  const hedge = b.use(evergreen());
  // Recessed base and shallow chamfers catch the light around the rim.
  const profile = [
    [3.73, -0.08],
    [3.73, 0.16],
    [3.85, 0.16],
    [3.85, 0.282],
    [3.828, 0.305],
    [3.071, 0.305],
    [3.05, 0.285],
    [3.05, 0.1],
  ];
  const section = profile.map(([x, y]) => new THREE.Vector2(x, y));
  for (let i = 0; i < 16; i++) {
    const stone = new THREE.LatheGeometry(section, 8, (i * Math.PI) / 8, Math.PI / 8 - 0.0018);
    b.add('stone', stone, i % 2 ? '#c1bfb9' : '#c7c6bf');
  }
  // Two continuous hedge arcs with rounded shoulders. Break up both the
  // clipped outline and its highlights without putting spheres on a grid.
  const rng = mulberry32(3197);
  const arc = [
    [8.35, -0.3],
    [8.42, 1.7],
    [8.26, 2.3],
    [7.75, 2.58],
    [7.14, 2.43],
    [6.96, 2.12],
    [6.88, 1.48],
    [6.93, 0.74],
    [7.05, -0.28],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  for (const facing of [0, Math.PI]) {
    const start = facing - 0.35 - Math.PI / 2 + 0.32;
    const length = Math.PI - 0.64;
    const leaves = new THREE.LatheGeometry(arc, 128, start, length);
    const pos = leaves.getAttribute('position');
    for (let i = 0; i < pos.count; i++) {
      const scale = 1 + 0.024 * (rng() - 0.5);
      const y = pos.getY(i);
      const waviness = Math.sin(Math.floor(i / arc.length) * 0.31) * 0.08;
      pos.setXYZ(i, pos.getX(i) * scale, y + (y > 2 ? waviness + (rng() - 0.5) * 0.28 : 0), pos.getZ(i) * scale);
    }
    leaves.computeVertexNormals();
    b.add(hedge, leaves, '#d6dfc9');
    // Cap the ends beside the two entrances.
    for (const a of [start, start + length]) {
      b.box(hedge, 0.29, 2.47, 1.42, 7.69 * Math.sin(a), -0.16, 7.69 * Math.cos(a), '#b2bda8', { rotY: a });
    }
  }
  // The single dark lantern behind the west seat in reference 06.
  const lx = -6.78,
    lz = 0.43;
  b.cylinder('metal', 0.055, 0.09, 3.85, lx, 0, lz, '#242624', 10);
  b.cylinder('metal', 0.16, 0.19, 0.33, lx, 0, lz, '#252925', 10);
  b.cylinder('stone', 0.2, 0.115, 0.37, lx, 3.8, lz, '#fff0cd', 8);
  b.cylinder('metal', 0.04, 0.24, 0.14, lx, 4.17, lz, '#252925', 8);
  b.collide({ type: 'cylinder', x: lx, y: 1.8, z: lz, radius: 0.105, halfHeight: 1.88 });
  // The rim is low enough for the controller's autostep. Block the water
  // just inside it, leaving the granite lip accessible.
  b.collide({ type: 'cylinder', x: 0, y: 0.24, z: 0, radius: p.radius, halfHeight: 0.36 });
  for (let i = 0; i < 48; i++) {
    const a = (i * Math.PI) / 24;
    const x = Math.sin(a),
      z = Math.cos(a);
    // The entrances face Sather Road and the west stair, about 20° off the x axis.
    if (Math.abs(z * 0.94 - x * 0.34) < 0.32) continue;
    if (x * 0.94 + z * 0.34 < -0.55) {
      b.box('stone', 0.84, 0.42, 0.46, x * 6.38, -0.06, z * 6.38, '#858684', { rotY: a });
      b.box('stone', 0.84, 0.13, 0.6, x * 6.38, 0.36, z * 6.38, granite, { rotY: a });
      b.collideBox(x * 6.38, -0.06, z * 6.38, 0.84, 0.55, 0.6, a);
    }
    if (i % 2 === 0) b.collideBox(x * 7.75, -0.24, z * 7.75, 2, 2.7, 1.46, a);
  }
  for (const side of [-1, 1]) {
    const x = 5.37 - side * 0.73,
      z = 1.94 + side * 2.04;
    b.box('stone', 1.76, 0.41, 0.5, x, -0.08, z, '#898a89', { rotY: -0.35 });
    b.box('stone', 2, 0.13, 0.7, x, 0.33, z, granite, { rotY: -0.35 });
    b.collideBox(x, -0.08, z, 2, 0.54, 0.7, -0.35);
  }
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
