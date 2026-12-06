import * as THREE from 'three';
import { mulberry32 } from '../geo';
import { photoTexture } from '../photoTextures';
import type { Surface } from './pathStyle';

export type SurfaceKey = Surface | 'plaza' | 'steps' | 'water';

/** Metres covered by one repeat of each ground texture. */
export const SURFACE_TILE: Record<SurfaceKey, number> = {
  asphalt: 3.6,
  concrete: 1.5,
  paving: 3,
  brick: 2,
  dirt: 5,
  crossing: 2,
  plaza: 6,
  steps: 4,
  water: 5,
};

function speckle(g: CanvasRenderingContext2D, size: number, count: number, seed: number, light: string, dark: string): void {
  const rng = mulberry32(seed);
  for (let i = 0; i < count; i++) {
    g.fillStyle = rng() < 0.5 ? light : dark;
    const s = 1 + rng() * 2.4;
    g.fillRect(rng() * size, rng() * size, s, s);
  }
}

function draw(key: SurfaceKey): HTMLCanvasElement {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const g = canvas.getContext('2d')!;
  switch (key) {
    case 'asphalt':
      g.fillStyle = '#666a6f';
      g.fillRect(0, 0, size, size);
      speckle(g, size, 1500, 11, 'rgba(255,255,255,0.035)', 'rgba(0,0,0,0.05)');
      break;
    case 'concrete':
    case 'steps':
      g.fillStyle = '#cbc6ba';
      g.fillRect(0, 0, size, size);
      speckle(g, size, 1800, 12, 'rgba(255,255,255,0.10)', 'rgba(0,0,0,0.06)');
      g.strokeStyle = 'rgba(90,85,75,0.38)';
      g.lineWidth = 2;
      if (key === 'concrete') {
        for (const p of [0, size / 2]) {
          g.beginPath();
          g.moveTo(p, 0);
          g.lineTo(p, size);
          g.moveTo(0, p);
          g.lineTo(size, p);
          g.stroke();
        }
      }
      break;
    case 'paving': {
      g.fillStyle = '#bcb09b';
      g.fillRect(0, 0, size, size);
      const rng = mulberry32(13);
      const n = 6;
      const cell = size / n;
      for (let y = 0; y < n; y++) {
        for (let x = 0; x < n; x++) {
          const shade = Math.round((rng() - 0.5) * 22);
          g.fillStyle = `rgb(${188 + shade}, ${176 + shade}, ${155 + shade})`;
          g.fillRect(x * cell + 1.5, y * cell + 1.5, cell - 3, cell - 3);
        }
      }
      break;
    }
    case 'brick': {
      g.fillStyle = '#8a5a48';
      g.fillRect(0, 0, size, size);
      const rng = mulberry32(14);
      const rows = 8;
      const h = size / rows;
      const w = size / 4;
      for (let r = 0; r < rows; r++) {
        for (let c = -1; c < 4; c++) {
          const shade = Math.round((rng() - 0.5) * 30);
          g.fillStyle = `rgb(${172 + shade}, ${104 + shade * 0.6}, ${80 + shade * 0.5})`;
          g.fillRect(c * w + (r % 2 ? w / 2 : 0) + 1.5, r * h + 1.5, w - 3, h - 3);
        }
      }
      break;
    }
    case 'dirt':
      g.fillStyle = '#a8946f';
      g.fillRect(0, 0, size, size);
      speckle(g, size, 3000, 15, 'rgba(255,240,210,0.12)', 'rgba(60,40,20,0.14)');
      break;
    case 'crossing':
      g.fillStyle = '#5f6266';
      g.fillRect(0, 0, size, size);
      g.fillStyle = '#e9e7df';
      g.fillRect(0, 0, size, size * 0.5);
      break;
    case 'plaza': {
      // Sproul Plaza: pale concrete fields divided by brick bands.
      g.fillStyle = '#cdc5b4';
      g.fillRect(0, 0, size, size);
      speckle(g, size, 2200, 16, 'rgba(255,255,255,0.10)', 'rgba(0,0,0,0.06)');
      g.strokeStyle = 'rgba(110,100,85,0.30)';
      g.lineWidth = 1.5;
      for (let i = 1; i < 4; i++) {
        g.beginPath();
        g.moveTo((i * size) / 4, 0);
        g.lineTo((i * size) / 4, size);
        g.moveTo(0, (i * size) / 4);
        g.lineTo(size, (i * size) / 4);
        g.stroke();
      }
      g.fillStyle = '#a8644c';
      g.fillRect(0, 0, size, 12);
      g.fillRect(0, 0, 12, size);
      g.fillStyle = 'rgba(60,30,20,0.25)';
      for (let i = 0; i < size; i += 16) {
        g.fillRect(i, 0, 1.5, 12);
        g.fillRect(0, i, 12, 1.5);
      }
      break;
    }
    case 'water':
      g.fillStyle = '#4f8f8c';
      g.fillRect(0, 0, size, size);
      for (let i = 0; i < 70; i++) {
        const rng = mulberry32(100 + i);
        g.strokeStyle = `rgba(215,240,240,${0.1 + rng() * 0.22})`;
        g.lineWidth = 1 + rng() * 2;
        const x = rng() * size;
        const y = rng() * size;
        g.beginPath();
        g.moveTo(x, y);
        g.quadraticCurveTo(x + 10, y + 14, x + (rng() - 0.5) * 12, y + 26 + rng() * 22);
        g.stroke();
      }
      break;
  }
  return canvas;
}

const cache = new Map<SurfaceKey, THREE.CanvasTexture>();

export function surfaceTexture(key: SurfaceKey): THREE.Texture {
  if (key === 'asphalt') return photoTexture('asphalt:color');
  if (key === 'concrete') return photoTexture('concrete:color');
  let texture = cache.get(key);
  if (!texture) {
    texture = new THREE.CanvasTexture(draw(key));
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.anisotropy = 8;
    cache.set(key, texture);
  }
  return texture;
}

/**
 * Ground-hugging material. Polygon offset keeps surfaces from flickering
 * against the terrain (and against each other) at long range; `layer` orders
 * overlapping surfaces, higher wins.
 */
export function surfaceMaterial(key: SurfaceKey, layer: number): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    map: surfaceTexture(key),
    // The photographs are darker than these surfaces look in sunlight; match the terrain shader.
    color: key === 'asphalt' ? new THREE.Color(0.78, 0.78, 0.78) : key === 'concrete' ? new THREE.Color(1.42, 1.42, 1.44) : new THREE.Color(1, 1, 1),
    vertexColors: true,
    roughness: key === 'water' ? 0.25 : 0.95,
    metalness: 0,
    polygonOffset: true,
    polygonOffsetFactor: -1 - layer * 0.5,
    polygonOffsetUnits: -4 - layer * 4,
  });
}
