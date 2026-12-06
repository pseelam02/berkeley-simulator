/**
 * Ground materials. What covers each half-metre of the campus (lawn, planting,
 * bare earth, asphalt, concrete) comes from cover.png, which was classified
 * from LiDAR and aerial imagery. Here that map becomes a blend-weight texture,
 * and each class gets a small tiling texture that the terrain shader mixes.
 */
import * as THREE from 'three';
import { cover } from '../data/campus';
import { COVER } from '../data/types';
import { mulberry32 } from '../geo';

/**
 * RGBA blend weights at the resolution of cover.png:
 * R = lawn, G = earth, B = asphalt, A = planting. Whatever is left is concrete.
 */
export function createCoverWeightsTexture(): THREE.DataTexture {
  const { width, height, data } = cover;
  const out = new Uint8Array(width * height * 4);
  for (let i = 0; i < data.length; i++) {
    const c = data[i];
    const o = i * 4;
    if (c === COVER.lawn) out[o] = 255;
    else if (c === COVER.earth) out[o + 1] = 255;
    else if (c === COVER.asphalt) out[o + 2] = 255;
    else if (c === COVER.planting) out[o + 3] = 255;
  }
  const texture = new THREE.DataTexture(out, width, height, THREE.RGBAFormat, THREE.UnsignedByteType);
  texture.colorSpace = THREE.NoColorSpace;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

export type GroundKind = 'lawn' | 'earth' | 'asphalt' | 'concrete' | 'planting';

const BASE: Record<GroundKind, [number, number, number]> = {
  lawn: [96, 128, 62],
  earth: [128, 108, 82],
  asphalt: [84, 85, 88],
  concrete: [168, 163, 153],
  planting: [58, 84, 46],
};

/** Value noise that wraps at the texture edges, so the tile repeats without a seam. */
function wrappedNoise(size: number, cells: number, rng: () => number): Float32Array {
  const lattice = Float32Array.from({ length: cells * cells }, () => rng());
  const out = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (x / size) * cells;
      const v = (y / size) * cells;
      const x0 = Math.floor(u);
      const y0 = Math.floor(v);
      const fx = u - x0;
      const fy = v - y0;
      const sx = fx * fx * (3 - 2 * fx);
      const sy = fy * fy * (3 - 2 * fy);
      const at = (ix: number, iy: number) => lattice[(iy % cells) * cells + (ix % cells)];
      const a = at(x0, y0);
      const b = at(x0 + 1, y0);
      const c = at(x0, y0 + 1);
      const d = at(x0 + 1, y0 + 1);
      out[y * size + x] = a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
    }
  }
  return out;
}

/**
 * A procedural tiling albedo for one ground class. These are stand-ins with
 * the right colour and grain; assets/textures can override them (see
 * loadGroundPhotoTextures in Terrain.tsx).
 */
export function createGroundTile(kind: GroundKind): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const g = canvas.getContext('2d')!;
  const image = g.createImageData(size, size);
  const rng = mulberry32({ lawn: 11, earth: 23, asphalt: 37, concrete: 41, planting: 53 }[kind]);
  const coarse = wrappedNoise(size, 6, rng);
  const mid = wrappedNoise(size, 24, rng);
  const fine = wrappedNoise(size, 96, rng);
  const [r0, g0, b0] = BASE[kind];
  for (let i = 0; i < size * size; i++) {
    const grain = rng();
    let v: number;
    let hue = 0;
    if (kind === 'lawn') {
      v = 0.78 + coarse[i] * 0.18 + mid[i] * 0.16 + fine[i] * 0.22 + grain * 0.1;
      hue = (mid[i] - 0.5) * 26;
    } else if (kind === 'planting') {
      v = 0.62 + coarse[i] * 0.3 + mid[i] * 0.36 + fine[i] * 0.3;
      hue = (fine[i] - 0.5) * 30;
    } else if (kind === 'earth') {
      v = 0.74 + coarse[i] * 0.22 + mid[i] * 0.2 + fine[i] * 0.16 + grain * 0.12;
      hue = (coarse[i] - 0.5) * 18;
    } else if (kind === 'asphalt') {
      v = 0.86 + coarse[i] * 0.1 + fine[i] * 0.08 + (grain > 0.93 ? 0.2 : grain * 0.1);
    } else {
      v = 0.88 + coarse[i] * 0.1 + mid[i] * 0.06 + grain * 0.07;
    }
    const o = i * 4;
    image.data[o] = Math.min(255, r0 * v + hue * 0.5);
    image.data[o + 1] = Math.min(255, g0 * v + hue * 0.2);
    image.data[o + 2] = Math.min(255, b0 * v - hue * 0.3);
    image.data[o + 3] = 255;
  }
  g.putImageData(image, 0, 0);
  if (kind === 'earth') {
    // Leaf litter and twigs.
    for (let i = 0; i < 260; i++) {
      g.fillStyle = ['#7b6a45', '#5f5238', '#8c7a50', '#4f5a36'][Math.floor(rng() * 4)];
      g.globalAlpha = 0.5;
      g.save();
      g.translate(rng() * size, rng() * size);
      g.rotate(rng() * Math.PI);
      g.fillRect(-2, -0.7, 4 + rng() * 3, 1.4);
      g.restore();
    }
    g.globalAlpha = 1;
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 8;
  return texture;
}

/** Small tiling grey noise multiplied over the ground so large areas never look uniform. */
export function createGroundDetailTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const g = canvas.getContext('2d')!;
  const image = g.createImageData(size, size);
  const rng = mulberry32(99);
  const a = wrappedNoise(size, 5, rng);
  const b = wrappedNoise(size, 17, rng);
  for (let i = 0; i < size * size; i++) {
    const c = Math.round(255 * (0.3 + a[i] * 0.45 + b[i] * 0.25));
    image.data[i * 4] = image.data[i * 4 + 1] = image.data[i * 4 + 2] = c;
    image.data[i * 4 + 3] = 255;
  }
  g.putImageData(image, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.NoColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 4;
  return texture;
}

let sharedDetail: THREE.CanvasTexture | null = null;

/** One shared copy of the tiling noise, for surfaces that only need broad tonal variation. */
export function groundDetailTexture(): THREE.CanvasTexture {
  return (sharedDetail ??= createGroundDetailTexture());
}
