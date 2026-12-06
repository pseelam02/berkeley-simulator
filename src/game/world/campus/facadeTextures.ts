/**
 * Procedural facade textures. Each texture is one structural bay wide and one
 * storey tall and repeats across a wall. They are drawn in near-white so the
 * per-building wall colour (stored in vertex colours) tints them.
 */
import * as THREE from 'three';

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

function draw(kind: FacadeKind, variant: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const g = canvas.getContext('2d')!;
  const S = SIZE;
  g.fillStyle = '#e6e6e6';
  g.fillRect(0, 0, S, S);

  if (kind === 'classical') {
    // Tall window with stone surround, sill and a string course at the floor line.
    g.fillStyle = '#d2d2d2';
    g.fillRect(0, 0, 8, S);
    g.fillRect(S - 8, 0, 8, S);
    g.fillStyle = '#f7f7f7';
    g.fillRect(70, 38, 116, 180);
    g.fillStyle = '#bdbdbd';
    g.fillRect(70, 218, 116, 5);
    glass(g, 82, 50, 92, 160);
    g.fillStyle = '#eeeeee';
    g.fillRect(126, 50, 4, 160);
    g.fillRect(82, 104, 92, 4);
    g.fillRect(82, 158, 92, 4);
    g.fillStyle = '#fafafa';
    g.fillRect(62, 26, 132, 13);
    g.fillRect(64, 222, 128, 9);
    g.fillStyle = '#c9c9c9';
    g.fillRect(0, 244, S, 4);
    g.fillStyle = '#f2f2f2';
    g.fillRect(0, 248, S, 8);
  } else if (kind === 'ribbon') {
    // Mid-century strip windows over a plain spandrel.
    glass(g, 14, 62, S - 28, 104, '#5f7c96', '#31445a');
    g.fillStyle = '#f1f1f1';
    for (const x of [14, 90, 166, S - 20]) g.fillRect(x, 62, 6, 104);
    g.fillRect(14, 58, S - 28, 5);
    g.fillRect(14, 165, S - 28, 6);
    g.fillStyle = '#cfcfcf';
    g.fillRect(0, 240, S, 5);
    g.fillStyle = '#d9d9d9';
    g.fillRect(0, 0, 5, S);
  } else if (kind === 'punched') {
    // Simple window, as on dormitories and apartments.
    g.fillStyle = '#f4f4f4';
    g.fillRect(74, 64, 108, 120);
    glass(g, 82, 72, 92, 104, '#607a92', '#34465a');
    g.fillStyle = '#f0f0f0';
    g.fillRect(126, 72, 4, 104);
    g.fillStyle = '#c4c4c4';
    g.fillRect(70, 184, 116, 6);
    g.fillStyle = '#d6d6d6';
    g.fillRect(0, 246, S, 4);
  } else if (kind === 'grid') {
    // Curtain wall: mostly glass, thin mullions.
    glass(g, 0, 0, S, S, '#6d8ba6', '#3a5068');
    g.fillStyle = '#ededed';
    g.fillRect(0, 0, S, 10);
    g.fillRect(0, 0, 8, S);
    g.fillRect(124, 0, 6, S);
    g.fillStyle = 'rgba(20, 30, 45, 0.35)';
    g.fillRect(0, 178, S, 78);
    g.fillStyle = '#e2e2e2';
    g.fillRect(0, 176, S, 5);
  } else if (kind === 'garage') {
    // Open parking decks: dark slot under a concrete band.
    g.fillStyle = '#20252b';
    g.fillRect(0, 70, S, 110);
    g.fillStyle = '#d0d0d0';
    g.fillRect(0, 176, S, 6);
    g.fillRect(0, 0, 14, S);
  } else {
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

const cache = new Map<string, THREE.CanvasTexture>();

export function facadeTexture(kind: FacadeKind, variant = 0): THREE.CanvasTexture {
  const key = `${kind}:${kind === 'shop' ? variant % 5 : 0}`;
  let texture = cache.get(key);
  if (!texture) cache.set(key, (texture = finish(draw(kind, variant))));
  return texture;
}

/** Rows of clay barrel tiles; tinted by vertex colour. */
export function tileTexture(): THREE.CanvasTexture {
  const key = 'tile';
  let texture = cache.get(key);
  if (!texture) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 128;
    const g = canvas.getContext('2d')!;
    g.fillStyle = '#e9e9e9';
    g.fillRect(0, 0, 128, 128);
    for (let row = 0; row < 4; row++) {
      const y = row * 32;
      const grad = g.createLinearGradient(0, y, 0, y + 32);
      grad.addColorStop(0, 'rgba(255,255,255,0.35)');
      grad.addColorStop(0.75, 'rgba(0,0,0,0)');
      grad.addColorStop(1, 'rgba(0,0,0,0.42)');
      g.fillStyle = grad;
      g.fillRect(0, y, 128, 32);
    }
    for (let col = 0; col < 8; col++) {
      const x = col * 16;
      const grad = g.createLinearGradient(x, 0, x + 16, 0);
      grad.addColorStop(0, 'rgba(0,0,0,0.26)');
      grad.addColorStop(0.5, 'rgba(255,255,255,0.14)');
      grad.addColorStop(1, 'rgba(0,0,0,0.26)');
      g.fillStyle = grad;
      g.fillRect(x, 0, 16, 128);
    }
    cache.set(key, (texture = finish(canvas)));
  }
  return texture;
}
