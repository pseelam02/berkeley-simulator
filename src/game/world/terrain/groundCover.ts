/**
 * Paints the ground colour for the whole campus into one canvas texture:
 * lawns with mowing stripes, woodland floor, planting beds around buildings,
 * creek banks and worn shoulders under paths. Paths and plazas themselves are
 * real geometry on top (see campus/Paths.tsx), so their edges stay crisp.
 */
import * as THREE from 'three';
import { campus, EXTENT } from '../data/campus';
import type { Pt } from '../data/types';
import { mulberry32, ringBounds } from '../geo';
import { HIDDEN_BUILDINGS, SPROUL_PLAZA_RING } from '../sites';
import { PATH_WIDTH, pathWidth } from '../campus/pathStyle';

/** Texture pixels per metre. */
const SCALE = 2;

export const GROUND_COLORS = {
  base: '#7c9a52',
  lawn: '#86b853',
  lawnStripe: '#93c460',
  wood: '#5d7a3e',
  scrub: '#6c8b48',
  bed: '#5e7a44',
  mud: '#6a6248',
  city: '#b9b5ab',
  dirt: '#b3a584',
} as const;

export function createGroundCoverTexture(): THREE.CanvasTexture {
  const width = Math.round((EXTENT.maxX - EXTENT.minX) * SCALE);
  const height = Math.round((EXTENT.maxZ - EXTENT.minZ) * SCALE);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const g = canvas.getContext('2d')!;
  const X = (x: number) => (x - EXTENT.minX) * SCALE;
  const Z = (z: number) => (z - EXTENT.minZ) * SCALE;
  const rng = mulberry32(20260612);

  const trace = (ring: Pt[], close = true) => {
    g.beginPath();
    ring.forEach((p, i) => (i ? g.lineTo(X(p[0]), Z(p[1])) : g.moveTo(X(p[0]), Z(p[1]))));
    if (close) g.closePath();
  };
  const fillPolygon = (ring: Pt[], holes: Pt[][] | undefined, color: string) => {
    g.beginPath();
    for (const r of [ring, ...(holes ?? [])]) {
      r.forEach((p, i) => (i ? g.lineTo(X(p[0]), Z(p[1])) : g.moveTo(X(p[0]), Z(p[1]))));
      g.closePath();
    }
    g.fillStyle = color;
    g.fill('evenodd');
  };

  // Base ground cover with broad, soft colour variation.
  g.fillStyle = GROUND_COLORS.base;
  g.fillRect(0, 0, width, height);
  const tints = ['#6f8f49', '#8aa85c', '#93a85a', '#72964f', '#869c58'];
  for (let i = 0; i < 1400; i++) {
    const x = rng() * width;
    const y = rng() * height;
    const r = (6 + rng() * 26) * SCALE;
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    const tint = tints[Math.floor(rng() * tints.length)];
    grad.addColorStop(0, tint + '55');
    grad.addColorStop(1, tint + '00');
    g.fillStyle = grad;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }

  // City blocks south of Bancroft Way are paved, not planted.
  g.fillStyle = GROUND_COLORS.city;
  g.fillRect(0, Z(181), width, height - Z(181));

  // Woodland and scrub.
  for (const area of campus.areas) {
    if (area.kind === 'wood') fillPolygon(area.ring, area.holes, GROUND_COLORS.wood);
    else if (area.kind === 'scrub') fillPolygon(area.ring, area.holes, GROUND_COLORS.scrub);
    else if (area.kind === 'construction') fillPolygon(area.ring, area.holes, GROUND_COLORS.dirt);
  }
  // Leaf litter speckle inside woods.
  for (const area of campus.areas) {
    if (area.kind !== 'wood') continue;
    const b = ringBounds(area.ring);
    g.save();
    trace(area.ring);
    g.clip();
    const count = Math.min(900, ((b.maxX - b.minX) * (b.maxZ - b.minZ)) / 6);
    for (let i = 0; i < count; i++) {
      g.fillStyle = rng() < 0.5 ? '#4f6a3466' : '#7a704a55';
      const x = X(b.minX + rng() * (b.maxX - b.minX));
      const y = Z(b.minZ + rng() * (b.maxZ - b.minZ));
      g.fillRect(x, y, (1 + rng() * 3) * SCALE, (1 + rng() * 3) * SCALE);
    }
    g.restore();
  }

  // Planting beds hugging every building.
  g.lineJoin = 'round';
  for (const b of campus.buildings) {
    if (HIDDEN_BUILDINGS.has(b.id)) continue;
    trace(b.ring);
    g.strokeStyle = GROUND_COLORS.bed;
    g.lineWidth = 5 * SCALE;
    g.stroke();
  }

  // Lawns, with alternating mowing stripes.
  for (const area of campus.areas) {
    if (area.kind !== 'grass' && area.kind !== 'garden' && area.kind !== 'pitch') continue;
    fillPolygon(area.ring, area.holes, area.kind === 'garden' ? '#7fae58' : GROUND_COLORS.lawn);
    const b = ringBounds(area.ring);
    g.save();
    trace(area.ring);
    g.clip();
    g.fillStyle = GROUND_COLORS.lawnStripe;
    g.globalAlpha = 0.55;
    const stripe = 3.2;
    const diagonal = (b.maxX - b.minX) > (b.maxZ - b.minZ);
    for (let s = Math.floor((diagonal ? b.minZ : b.minX) / (stripe * 2)) * stripe * 2; s < (diagonal ? b.maxZ : b.maxX); s += stripe * 2) {
      if (diagonal) g.fillRect(X(b.minX), Z(s), (b.maxX - b.minX) * SCALE, stripe * SCALE);
      else g.fillRect(X(s), Z(b.minZ), stripe * SCALE, (b.maxZ - b.minZ) * SCALE);
    }
    g.globalAlpha = 1;
    if (area.kind === 'garden') {
      const flowers = ['#f6d35b', '#e879a6', '#ffffff', '#f08a4b'];
      for (let i = 0; i < 160; i++) {
        g.fillStyle = flowers[Math.floor(rng() * flowers.length)];
        g.fillRect(X(b.minX + rng() * (b.maxX - b.minX)), Z(b.minZ + rng() * (b.maxZ - b.minZ)), SCALE, SCALE);
      }
    }
    g.restore();
  }

  // Creek: muddy banks, darker bed.
  g.lineCap = 'round';
  for (const way of campus.waterways) {
    for (const [w, color] of [
      [15, '#66803f'],
      [8, GROUND_COLORS.mud],
      [4, '#4d5346'],
    ] as const) {
      trace(way.pts, false);
      g.strokeStyle = color;
      g.lineWidth = w * SCALE;
      g.stroke();
    }
  }

  // Worn shoulders under paths: hides the seam where path geometry meets grass.
  for (const p of campus.paths) {
    if (p.kind === 'steps' || p.bridge) continue;
    const w = pathWidth(p);
    if (w <= 0) continue;
    trace(p.pts, false);
    g.strokeStyle = w >= PATH_WIDTH.service ? '#8f8c82' : '#a69c80';
    g.globalAlpha = 0.85;
    g.lineWidth = (w + 0.7) * SCALE;
    g.stroke();
  }
  g.globalAlpha = 1;

  // Paved plazas get a matching ground colour so no green shows at their edges.
  for (const area of campus.areas) {
    if (area.kind === 'plaza') fillPolygon(area.ring, area.holes, '#b7ab95');
  }
  fillPolygon(SPROUL_PLAZA_RING, undefined, '#b7ab95');

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.flipY = false;
  texture.anisotropy = 8;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  return texture;
}

/** Small tiling grey noise multiplied over the ground so it never looks flat up close. */
export function createGroundDetailTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const g = canvas.getContext('2d')!;
  const image = g.createImageData(size, size);
  const rng = mulberry32(99);
  // Two octaves of value noise that wrap at the edges, plus fine grain.
  const lattice = (n: number) => Array.from({ length: n * n }, () => rng());
  const octaves = [
    { n: 8, grid: lattice(8), weight: 0.55 },
    { n: 32, grid: lattice(32), weight: 0.3 },
  ];
  const sample = (o: (typeof octaves)[number], u: number, v: number) => {
    const x = u * o.n;
    const y = v * o.n;
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    const fx = x - x0;
    const fy = y - y0;
    const sx = fx * fx * (3 - 2 * fx);
    const sy = fy * fy * (3 - 2 * fy);
    const at = (ix: number, iy: number) => o.grid[(iy % o.n) * o.n + (ix % o.n)];
    const a = at(x0, y0);
    const b = at(x0 + 1, y0);
    const c = at(x0, y0 + 1);
    const d = at(x0 + 1, y0 + 1);
    return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
  };
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let v = 0;
      for (const o of octaves) v += sample(o, x / size, y / size) * o.weight;
      v += rng() * 0.15;
      const c = Math.round(255 * (0.36 + v * 0.3));
      const i = (y * size + x) * 4;
      image.data[i] = image.data[i + 1] = image.data[i + 2] = c;
      image.data[i + 3] = 255;
    }
  }
  g.putImageData(image, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.NoColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 8;
  return texture;
}
