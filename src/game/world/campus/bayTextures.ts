/**
 * Facade textures drawn from a description of one structural bay.
 *
 * A bay is the slice of wall belonging to one column of windows, from the
 * plinth to the cornice. Describing it in metres (where each window sits, how
 * big it is, which bands cross the wall) lets every building have its own
 * vertical composition instead of one tile repeated on every floor. The
 * texture repeats sideways along the wall and is stretched once up its height.
 *
 * Lighting is painted in: reveals are shadowed at the top and on one side,
 * sills and bands catch light, glass reflects a graded sky.
 */
import * as THREE from 'three';
import { mulberry32 } from '../geo';

export interface BayOpening {
  /** Height of the sill above the bottom of the bay, metres. */
  sill: number;
  width: number;
  height: number;
  /** Round-headed opening: `height` then includes the arch. */
  arch?: boolean;
  kind?: 'window' | 'door' | 'louvre' | 'panel';
  /** Glazing bars: columns and rows of panes. */
  panes?: [number, number];
  /** Projecting stone frame around the opening. */
  surround?: boolean;
  /** Small cornice (hood) over the opening. */
  hood?: boolean;
  /** Wrought-iron balconette across the foot of the opening. */
  balcony?: boolean;
  /** Offset of the opening's centre from the middle of the bay. */
  offset?: number;
  /** Colour of an infill panel (kind 'panel'). */
  color?: string;
}

export interface BayBand {
  /** Bottom of the band above the bottom of the bay. */
  y: number;
  height: number;
  color?: string;
  /** Dentils or brackets under a cornice band. */
  dentils?: boolean;
}

export interface BaySpec {
  width: number;
  height: number;
  /** Wall colour (drawn near full brightness; the building's vertex colour tints it). */
  wall: string;
  /** Height of masonry courses to rule across the wall, metres; 0 for a smooth wall. */
  courses?: number;
  /** Rusticated base: deep-jointed blocks up to this height. */
  rustication?: number;
  /** Vertical fins or pilasters at the edges of the bay, metres wide. */
  pier?: number;
  pierColor?: string;
  openings: BayOpening[];
  bands?: BayBand[];
  /** Colour of window frames and glazing bars. */
  frame?: string;
  /** Colour of surrounds, sills, hoods and bands where it differs from the wall (stone dressings on brick). */
  trim?: string;
  /** Brick bond instead of ashlar courses. */
  brick?: boolean;
  /** Fully glazed wall behind the openings' mullions (curtain wall). */
  curtain?: boolean;
}

const PPM = 44;

function shadeHex(hex: string, k: number): string {
  const c = new THREE.Color(hex);
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(Math.pow(Math.max(0, v), 1 / 2.2) * 255 * k)));
  // Work in display space so "20% darker" looks 20% darker.
  const d = new THREE.Color().copy(c).convertLinearToSRGB();
  return `rgb(${Math.round(Math.min(255, d.r * 255 * k))},${Math.round(Math.min(255, d.g * 255 * k))},${Math.round(Math.min(255, d.b * 255 * k))})`.replace('NaN', String(f(0)));
}

function drawGlass(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, seed: number): void {
  const grad = g.createLinearGradient(0, y, 0, y + h);
  // Reflected sky at the top, darker room below.
  grad.addColorStop(0, '#6f8fae');
  grad.addColorStop(0.45, '#3f5870');
  grad.addColorStop(1, '#22303f');
  g.fillStyle = grad;
  g.fillRect(x, y, w, h);
  const rng = mulberry32(seed);
  // Blinds, lights and reflections differ from pane to pane.
  if (rng() < 0.35) {
    g.fillStyle = 'rgba(214,206,186,0.5)';
    g.fillRect(x, y, w, h * (0.25 + rng() * 0.5));
  }
  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();
  g.fillStyle = 'rgba(190,215,238,0.16)';
  g.beginPath();
  g.moveTo(x, y + h * 0.6);
  g.lineTo(x + w * 0.75, y);
  g.lineTo(x + w, y);
  g.lineTo(x, y + h);
  g.closePath();
  g.fill();
  g.restore();
}

export function drawBay(spec: BaySpec, seed = 1): HTMLCanvasElement {
  const W = Math.max(16, Math.round(spec.width * PPM));
  const H = Math.max(16, Math.round(spec.height * PPM));
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const g = canvas.getContext('2d')!;
  const X = (x: number) => (x + spec.width / 2) * PPM;
  const Y = (y: number) => H - y * PPM;
  const rng = mulberry32(seed * 977 + 13);
  const trim = (k: number) => (spec.trim ? shadeHex(spec.trim, k / 1.07) : shadeHex(spec.wall, k));

  // ---- wall
  g.fillStyle = spec.wall;
  g.fillRect(0, 0, W, H);
  if (spec.curtain) drawGlass(g, 0, 0, W, H, seed);
  // Weathering: slightly darker towards the ground and under the top, with faint streaks.
  const wash = g.createLinearGradient(0, 0, 0, H);
  wash.addColorStop(0, 'rgba(0,0,0,0.05)');
  wash.addColorStop(0.08, 'rgba(0,0,0,0)');
  wash.addColorStop(0.8, 'rgba(0,0,0,0)');
  wash.addColorStop(1, 'rgba(0,0,0,0.1)');
  g.fillStyle = wash;
  g.fillRect(0, 0, W, H);
  if (!spec.curtain) {
    for (let i = 0; i < W * H * 0.012; i++) {
      g.fillStyle = rng() < 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.035)';
      g.fillRect(rng() * W, rng() * H, 1 + rng() * 2, 1 + rng() * 3);
    }
  }
  if (spec.brick) {
    const bh = 0.075 * PPM;
    const bw = 0.215 * PPM;
    g.strokeStyle = 'rgba(225,215,200,0.34)';
    g.lineWidth = 1;
    for (let row = 0, y = H; y > 0; y -= bh, row++) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(W, y);
      g.stroke();
      for (let x = (row % 2) * bw * 0.5; x < W; x += bw) {
        if (rng() < 0.3) {
          g.fillStyle = rng() < 0.5 ? 'rgba(0,0,0,0.07)' : 'rgba(255,220,190,0.06)';
          g.fillRect(x, y - bh, bw, bh);
        }
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x, y - bh);
        g.stroke();
      }
    }
  } else if (spec.courses) {
    g.strokeStyle = 'rgba(70,64,54,0.2)';
    g.lineWidth = 1;
    for (let y = spec.courses; y < spec.height; y += spec.courses) {
      g.beginPath();
      g.moveTo(0, Math.round(Y(y)) + 0.5);
      g.lineTo(W, Math.round(Y(y)) + 0.5);
      g.stroke();
    }
    // A vertical joint here and there.
    for (let row = 0, y = 0; y < spec.height; y += spec.courses, row++) {
      const x = ((row * 0.618) % 1) * W;
      g.beginPath();
      g.moveTo(Math.round(x) + 0.5, Y(y));
      g.lineTo(Math.round(x) + 0.5, Y(y + spec.courses));
      g.stroke();
    }
  }
  if (spec.rustication) {
    const course = 0.55;
    for (let y = 0; y < spec.rustication - 0.01; y += course) {
      g.fillStyle = 'rgba(40,36,30,0.34)';
      g.fillRect(0, Y(y) - 2, W, 3);
      g.fillStyle = 'rgba(255,255,255,0.16)';
      g.fillRect(0, Y(y + course) + 1, W, 2);
    }
  }

  // ---- piers / pilasters at the bay edges
  if (spec.pier) {
    const pw = (spec.pier / 2) * PPM;
    g.fillStyle = spec.pierColor ?? shadeHex(spec.wall, 1.04);
    g.fillRect(0, 0, pw, H);
    g.fillRect(W - pw, 0, pw, H);
    g.fillStyle = 'rgba(0,0,0,0.2)';
    g.fillRect(pw, 0, 2.5, H);
    g.fillStyle = 'rgba(255,255,255,0.14)';
    g.fillRect(W - pw - 1.5, 0, 1.5, H);
  }

  // ---- openings
  const frame = spec.frame ?? '#3d4347';
  spec.openings.forEach((o, index) => {
    const cx = o.offset ?? 0;
    const x0 = X(cx - o.width / 2);
    const x1 = X(cx + o.width / 2);
    const yb = Y(o.sill);
    const yt = Y(o.sill + o.height);
    const w = x1 - x0;
    const h = yb - yt;
    const r = w / 2;
    const path = () => {
      g.beginPath();
      if (o.arch) {
        g.moveTo(x0, yb);
        g.lineTo(x0, yt + r);
        g.arc((x0 + x1) / 2, yt + r, r, Math.PI, 0);
        g.lineTo(x1, yb);
      } else {
        g.rect(x0, yt, w, h);
      }
      g.closePath();
    };
    if (o.surround) {
      // Stone frame standing proud of the wall: lit on top and left, shaded right and below.
      const m = 0.16 * PPM;
      g.save();
      g.lineJoin = 'miter';
      path();
      g.lineWidth = m * 2;
      g.strokeStyle = trim(1.07);
      g.stroke();
      g.restore();
      g.fillStyle = 'rgba(0,0,0,0.16)';
      g.fillRect(x1 + m, yt, 2.5, h + m);
    }
    if (o.hood) {
      const hw = w + 0.5 * PPM;
      g.fillStyle = trim(1.1);
      g.fillRect((x0 + x1) / 2 - hw / 2, yt - 0.34 * PPM, hw, 0.16 * PPM);
      g.fillStyle = 'rgba(0,0,0,0.3)';
      g.fillRect((x0 + x1) / 2 - hw / 2, yt - 0.18 * PPM, hw, 0.07 * PPM);
    }
    g.save();
    path();
    g.clip();
    if (o.kind === 'panel') {
      g.fillStyle = o.color ?? '#b5745c';
      g.fillRect(x0, yt, w, h);
    } else if (o.kind === 'louvre') {
      g.fillStyle = '#5b6064';
      g.fillRect(x0, yt, w, h);
      g.fillStyle = 'rgba(0,0,0,0.35)';
      for (let y = yt; y < yb; y += 5) g.fillRect(x0, y, w, 2);
    } else {
      drawGlass(g, x0, yt, w, h, seed * 31 + index * 7);
      if (o.kind === 'door') {
        g.fillStyle = 'rgba(20,24,28,0.45)';
        g.fillRect(x0, yb - Math.min(h, 2.3 * PPM), w, Math.min(h, 2.3 * PPM));
      }
      // Frame and glazing bars.
      g.strokeStyle = frame;
      g.lineWidth = Math.max(2, 0.07 * PPM);
      path();
      g.stroke();
      const [cols, rows] = o.panes ?? [2, 3];
      g.lineWidth = Math.max(1, 0.035 * PPM);
      for (let c = 1; c < cols; c++) {
        g.beginPath();
        g.moveTo(x0 + (w * c) / cols, yt);
        g.lineTo(x0 + (w * c) / cols, yb);
        g.stroke();
      }
      for (let k = 1; k < rows; k++) {
        g.beginPath();
        g.moveTo(x0, yt + (h * k) / rows);
        g.lineTo(x1, yt + (h * k) / rows);
        g.stroke();
      }
      // The reveal's shadow falls across the top and one side of the glass.
      const top = g.createLinearGradient(0, yt, 0, yt + 0.34 * PPM);
      top.addColorStop(0, 'rgba(0,0,0,0.5)');
      top.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = top;
      g.fillRect(x0, yt, w, 0.34 * PPM + (o.arch ? r : 0));
      const side = g.createLinearGradient(x0, 0, x0 + 0.2 * PPM, 0);
      side.addColorStop(0, 'rgba(0,0,0,0.38)');
      side.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = side;
      g.fillRect(x0, yt, 0.2 * PPM, h);
    }
    g.restore();
    if (o.kind !== 'door' && o.kind !== 'panel') {
      // Sill: a light top edge with a shadow beneath.
      g.fillStyle = trim(1.1);
      g.fillRect(x0 - 0.1 * PPM, yb, w + 0.2 * PPM, 0.09 * PPM);
      g.fillStyle = 'rgba(0,0,0,0.26)';
      g.fillRect(x0 - 0.1 * PPM, yb + 0.09 * PPM, w + 0.2 * PPM, 0.07 * PPM);
    }
    if (o.balcony) {
      const bw = w + 0.5 * PPM;
      const bx = (x0 + x1) / 2 - bw / 2;
      g.fillStyle = trim(1.08);
      g.fillRect(bx, yb, bw, 0.14 * PPM);
      g.fillStyle = 'rgba(0,0,0,0.3)';
      g.fillRect(bx, yb + 0.14 * PPM, bw, 0.12 * PPM);
      g.strokeStyle = '#1f2224';
      g.lineWidth = 1.6;
      g.strokeRect(bx + 2, yb - 0.85 * PPM, bw - 4, 0.85 * PPM);
      for (let x = bx + 6; x < bx + bw - 3; x += 5) {
        g.beginPath();
        g.moveTo(x, yb - 0.85 * PPM);
        g.lineTo(x, yb);
        g.stroke();
      }
    }
  });

  // ---- bands (string courses, cornices) run across the whole bay
  for (const band of spec.bands ?? []) {
    const yb = Y(band.y);
    const h = band.height * PPM;
    g.fillStyle = band.color ?? trim(1.08);
    g.fillRect(0, yb - h, W, h);
    g.fillStyle = 'rgba(255,255,255,0.2)';
    g.fillRect(0, yb - h, W, Math.max(1.5, h * 0.16));
    g.fillStyle = 'rgba(0,0,0,0.3)';
    g.fillRect(0, yb, W, Math.max(2, h * 0.3));
    if (band.dentils) {
      g.fillStyle = 'rgba(0,0,0,0.25)';
      for (let x = 0; x < W; x += 9) g.fillRect(x, yb - h * 0.34, 4.5, h * 0.3);
    }
  }
  return canvas;
}

const cache = new Map<string, THREE.CanvasTexture>();

/** Texture for a bay description; identical descriptions share one texture. */
export function bayTexture(spec: BaySpec, seed = 1): THREE.CanvasTexture {
  const key = JSON.stringify(spec) + seed;
  let texture = cache.get(key);
  if (!texture) {
    texture = new THREE.CanvasTexture(drawBay(spec, seed));
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.ClampToEdgeWrapping;
    texture.anisotropy = 8;
    cache.set(key, texture);
  }
  return texture;
}

const materials = new Map<THREE.Texture, THREE.MeshStandardMaterial>();

export function bayMaterial(spec: BaySpec, seed = 1): THREE.MeshStandardMaterial {
  const map = bayTexture(spec, seed);
  let material = materials.get(map);
  if (!material) materials.set(map, (material = new THREE.MeshStandardMaterial({ map, vertexColors: true, roughness: 0.9, metalness: 0 })));
  return material;
}
