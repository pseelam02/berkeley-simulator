/**
 * Procedural facade textures. Each texture is one structural bay wide and one
 * storey tall and repeats across a wall. They are drawn in near-white so the
 * per-building wall colour (stored in vertex colours) tints them.
 */
import * as THREE from 'three';
import { photoTexture } from '../photoTextures';
import { drawBay, type BaySpec } from './bayTextures';

export type FacadeKind = 'classical' | 'ribbon' | 'punched' | 'grid' | 'shop' | 'garage';

const SIZE = 256;

function finish(canvas: HTMLCanvasElement): THREE.CanvasTexture {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 8;
  return texture;
}

function glass(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, top = '#5a7591', bottom = '#2b3a4d'): void {
  const grad = g.createLinearGradient(0, y, 0, y + h);
  grad.addColorStop(0, top);
  grad.addColorStop(1, bottom);
  g.fillStyle = grad;
  g.fillRect(x, y, w, h);
  // A diagonal sky reflection sells the surface as glass.
  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();
  g.fillStyle = 'rgba(200, 225, 245, 0.16)';
  g.beginPath();
  g.moveTo(x, y + h * 0.55);
  g.lineTo(x + w * 0.7, y);
  g.lineTo(x + w, y);
  g.lineTo(x, y + h * 0.95);
  g.closePath();
  g.fill();
  g.restore();
}

/**
 * One storey of one bay for each family of building, in metres. Walls are drawn near white so
 * the per-building wall colour (stored in vertex colours) tints them.
 */
const WALL = '#f0efec';
const BAYS: Record<Exclude<FacadeKind, 'shop'>, BaySpec> = {
  // Beaux-Arts: a tall many-paned window in a stone surround, a string course at each floor.
  classical: { width: 4.2, height: 4.5, wall: WALL, courses: 0.5, openings: [{ sill: 1.05, width: 1.5, height: 2.75, panes: [3, 5], surround: true }], bands: [{ y: 0, height: 0.2 }] },
  // Plain punched window, as on stucco halls, dormitories and apartments.
  punched: { width: 3.6, height: 3.6, wall: WALL, openings: [{ sill: 0.95, width: 1.35, height: 1.75, panes: [2, 3] }] },
  // Post-war: a strip of windows between concrete spandrels.
  ribbon: { width: 5.2, height: 4.0, wall: WALL, openings: [{ sill: 1.0, width: 4.9, height: 1.85, panes: [4, 1] }], bands: [{ y: 0, height: 0.16 }, { y: 2.85, height: 0.1 }], frame: '#5d6468' },
  // Curtain wall: glass from floor to floor behind thin mullions, an opaque band at each slab.
  grid: { width: 4.0, height: 4.2, wall: WALL, curtain: true, pier: 0.14, pierColor: '#dfe3e4', openings: [], bands: [{ y: 0, height: 0.55, color: '#b9c3c8' }, { y: 2.5, height: 0.07, color: '#dfe3e4' }] },
  // Open parking decks: a dark slot under each concrete band.
  garage: { width: 6.0, height: 3.0, wall: WALL, openings: [{ sill: 1.1, width: 5.6, height: 1.55, kind: 'panel', color: '#23282c' }], bands: [{ y: 0, height: 0.2 }] },
};
/** Each texture holds this many different bays, so neighbouring windows are not identical. */
const ACROSS = 4;
const UP = 2;

function drawShop(variant: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const g = canvas.getContext('2d')!;
  const S = SIZE;
  g.fillStyle = '#e6e6e6';
  g.fillRect(0, 0, S, S);
  {
    // Shopfront with awning; the awning colour varies between textures.
    const awnings = ['#b8433a', '#2f6f5a', '#27508a', '#d39b21', '#7a3f7a'];
    g.fillStyle = '#dcdcdc';
    g.fillRect(0, 0, S, S);
    glass(g, 16, 92, 132, 132, '#6a879f', '#27384a');
    glass(g, 164, 78, 70, 170, '#58728a', '#22313f');
    g.fillStyle = '#efefef';
    g.fillRect(148, 78, 16, 178);
    g.fillRect(234, 78, 22, 178);
    g.fillRect(0, 78, 16, 178);
    g.fillRect(16, 224, 132, 32);
    g.fillStyle = awnings[variant % awnings.length];
    g.beginPath();
    g.moveTo(0, 40);
    g.lineTo(S, 40);
    g.lineTo(S, 82);
    g.lineTo(0, 82);
    g.closePath();
    g.fill();
    g.fillStyle = 'rgba(255,255,255,0.28)';
    for (let x = 0; x < S; x += 32) g.fillRect(x, 40, 16, 42);
    g.fillStyle = 'rgba(0,0,0,0.25)';
    g.fillRect(0, 82, S, 6);
  }
  return canvas;
}

function draw(spec: BaySpec, up = UP): HTMLCanvasElement {
  const first = drawBay(spec, 1);
  const canvas = document.createElement('canvas');
  canvas.width = first.width * ACROSS;
  canvas.height = first.height * up;
  const g = canvas.getContext('2d')!;
  for (let j = 0; j < up; j++) {
    for (let i = 0; i < ACROSS; i++) g.drawImage(i + j === 0 ? first : drawBay(spec, 2 + i + j * ACROSS), i * first.width, j * first.height);
  }
  return canvas;
}

const cache = new Map<string, THREE.CanvasTexture>();

export function facadeTexture(kind: FacadeKind, variant = 0): THREE.CanvasTexture {
  const key = `${kind}:${kind === 'shop' ? variant % 5 : 0}`;
  let texture = cache.get(key);
  if (!texture) {
    if (kind === 'shop') texture = finish(drawShop(variant));
    else {
      texture = finish(draw(BAYS[kind]));
      // Texture coordinates count bays and storeys; one image spans several of each.
      texture.repeat.set(1 / ACROSS, 1 / UP);
    }
    cache.set(key, texture);
  }
  return texture;
}

/**
 * Texture for a building with its own facade description: `storeys` = 2 for an upper storey
 * that repeats up the wall, 1 for a ground storey drawn once. Texture coordinates count bays
 * across and storeys up, as for the generic kinds.
 */
export function authoredFacadeTexture(spec: BaySpec, storeys: 1 | 2): THREE.CanvasTexture {
  const key = `authored:${storeys}:${JSON.stringify(spec)}`;
  let texture = cache.get(key);
  if (!texture) {
    texture = finish(draw(spec, storeys));
    texture.repeat.set(1 / ACROSS, 1 / storeys);
    cache.set(key, texture);
  }
  return texture;
}

/** Red clay roof tile (photograph); tinted by vertex colour. */
export function tileTexture(): THREE.Texture {
  return photoTexture('rooftile:color');
}

export function tileNormalMap(): THREE.Texture {
  return photoTexture('rooftile:normal');
}
