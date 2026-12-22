import * as THREE from 'three';
import { mulberry32 } from '../geo';
import { photoTexture, photoTextureCopy } from '../photoTextures';
import { treeShadeGLSL, treeShadeUniform } from '../terrain/treeShade';
import { groundDetailTexture } from '../terrain/groundCover';
import type { Surface } from './pathStyle';

export type SurfaceKey = Surface | 'plaza' | 'steps' | 'water' | 'darkpavers' | 'band';

/** Metres covered by one repeat of each ground texture. */
export const SURFACE_TILE: Record<SurfaceKey, number> = {
  asphalt: 3.6,
  concrete: 1.5,
  paving: 3,
  brick: 1.25,
  dirt: 5,
  crossing: 2,
  plaza: 6,
  steps: 4,
  water: 5,
  // Twelve pavers to a repeat: about 0.4 m each.
  darkpavers: 4.8,
  band: 1.5,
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
      // The normal perturbation supplies the highlights. A low-contrast
      // base retains colour in the shaded channels under the trees.
      speckle(g, size, 1800, 11, 'rgba(255,255,255,.06)', 'rgba(0,0,0,.04)');
      break;
  }
  return canvas;
}

const cache = new Map<SurfaceKey, THREE.CanvasTexture>();

const copies = new Map<SurfaceKey, THREE.Texture>();

export function surfaceTexture(key: SurfaceKey): THREE.Texture {
  if (key === 'asphalt') return photoTexture('asphalt:color');
  if (key === 'concrete' || key === 'band') return photoTexture('concrete:color');
  if (key === 'brick') return photoTexture('brick:color');
  if (key === 'darkpavers') {
    // Laid diagonally to the walk.
    let copy = copies.get(key);
    if (!copy) copies.set(key, (copy = photoTextureCopy('darkpavers:color', (t) => (t.rotation = Math.PI / 4))));
    return copy;
  }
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

/** How each photograph is nudged to the colour the surface has on campus in sunlight. */
const SURFACE_TINT: Partial<Record<SurfaceKey, [number, number, number]>> = {
  asphalt: [0.78, 0.78, 0.78],
  concrete: [1.42, 1.42, 1.44],
  band: [1.62, 1.6, 1.56],
  brick: [0.98, 0.74, 0.68],
  darkpavers: [2.7, 2.62, 2.5],
};

const detail = { value: null as THREE.Texture | null };

/**
 * Ground-hugging material. Polygon offset keeps surfaces from flickering
 * against the terrain (and against each other) at long range; `layer` orders
 * overlapping surfaces, higher wins.
 */
export function surfaceMaterial(key: SurfaceKey, layer: number): THREE.MeshStandardMaterial {
  const tint = SURFACE_TINT[key] ?? [1, 1, 1];
  const material = new THREE.MeshStandardMaterial({
    map: surfaceTexture(key),
    color: new THREE.Color(tint[0], tint[1], tint[2]),
    vertexColors: true,
    roughness: key === 'water' ? 0.25 : 0.95,
    metalness: 0,
    polygonOffset: true,
    polygonOffsetFactor: -1 - layer * 0.5,
    polygonOffsetUnits: -4 - layer * 4,
  });
  if (key !== 'water' && key !== 'crossing') {
    // Paving is never one even colour: broad patches of wear and damp keep a repeated
    // photograph from reading as a grid of identical tiles.
    detail.value ??= groundDetailTexture();
    material.onBeforeCompile = (shader) => {
      shader.uniforms.uSurfaceDetail = detail;
      shader.uniforms.uTreeShade = treeShadeUniform();
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec2 vSurfacePos;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n\tvSurfacePos = ( modelMatrix * vec4( position, 1.0 ) ).xz;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\nvarying vec2 vSurfacePos;\nuniform sampler2D uSurfaceDetail;\n${treeShadeGLSL}`)
        .replace(
          '#include <map_fragment>',
          `#include <map_fragment>
        float grain = texture2D( uSurfaceDetail, vSurfacePos / 6.1 ).r;
        diffuseColor.rgb *= 0.78 + texture2D( uSurfaceDetail, vSurfacePos / 37.0 ).r * 0.3 + grain * 0.14;
        diffuseColor.rgb *= shadeUnderTrees(vSurfacePos, grain);`,
        );
    };
  }
  return material;
}
