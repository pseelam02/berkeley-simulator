/**
 * Sather Tower ("the Campanile", John Galen Howard, 1914) and its podium.
 *
 * Every level and plan size is measured: the 1914 engineering description gives
 * the shaft (33 ft square tapering to 30 ft 6 in at 189 ft 6 in; pyramid from
 * 224 ft 2 in; 303 ft overall), LiDAR gives the cornice, parapet, drum, obelisk
 * tips and the top, and a telephoto photograph scaled to those gives the rest.
 * The podium, its stairs and balustrades follow the map and LiDAR ground
 * profiles. See research/buildings/campanile/.
 *
 * Landmark frame: origin at the tower's centre on the podium paving;
 * +x = the tower's east, +z = its south (the tower is turned 6 degrees from
 * the Sproul Plaza axis). The entrance is on the north face (-z) and the main
 * brick stair climbs to the podium from the west (-x).
 */
import { useMemo } from 'react';
import * as THREE from 'three';
import { SURFACE_TILE, surfaceMaterial, type SurfaceKey } from '../campus/surfaceTextures';
import type { Pt } from '../data/types';
import { mulberry32 } from '../geo';
import { MeshBufferSet } from '../meshBuffer';
import { siteRect } from '../site';
import { CAMPANILE, CAMPANILE_SITE } from '../sites';
import { addDrapedPolygon } from '../surfaces';
import { padHeight } from '../terrain/heightfield';
import { LandmarkModel } from './LandmarkModel';
import { ModelBuilder, shade } from './ModelBuilder';

const GRANITE = '#dcd9d2';
const GRANITE_SHADE = '#c9c5bc';
/** The podium's walls and balustrades: the same granite, weathered darker than the tower. */
const WALL = '#bdb8ad';
const WHITE = '#e9ebe6';
const BRONZE = '#5d8275';
const BRONZE_DARK = '#2f4a42';
const DARK = '#1c2024';
const BRICK = '#9a5443';

/** Heights above the podium paving, metres. */
const L = CAMPANILE.levels;
/** Half-width of the shaft at the base and at its top. */
const H0 = CAMPANILE.baseWidth / 2;
const H1 = CAMPANILE.topWidth / 2;
const halfAt = (y: number) => H0 + ((H1 - H0) * Math.min(y, L.shaftTop)) / L.shaftTop;
/** Each face: a corner pier at each end (a fifth of the width) and a centre panel set back between them. */
const PIER = 0.2;
const INSET = 0.22;

// ---------------------------------------------------------------------------
// Textures
// ---------------------------------------------------------------------------
function canvasTexture(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, repeat = true): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext('2d')!);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  if (repeat) texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 8;
  return texture;
}

/** Granite ashlar: courses about 0.55 m high with staggered joints and faint weather streaks. One repeat = 4.4 m. */
function ashlarTexture(): THREE.CanvasTexture {
  return canvasTexture(512, 512, (g) => {
    const rng = mulberry32(21);
    g.fillStyle = '#f1f0ec';
    g.fillRect(0, 0, 512, 512);
    const course = 64;
    for (let row = 0; row < 8; row++) {
      const offset = (row % 2) * 85 + rng() * 30;
      for (let x = -200; x < 512; x += 170) {
        const tone = 236 + Math.round((rng() - 0.5) * 16);
        g.fillStyle = `rgb(${tone},${tone - 1},${tone - 4})`;
        g.fillRect(x + offset, row * course, 170, course);
      }
      g.fillStyle = 'rgba(70,66,60,0.28)';
      g.fillRect(0, row * course, 512, 1.5);
      for (let x = -200; x < 512; x += 170) g.fillRect(x + offset, row * course, 1.5, course);
    }
    for (let i = 0; i < 5000; i++) {
      g.fillStyle = rng() < 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(60,60,60,0.06)';
      g.fillRect(rng() * 512, rng() * 512, 1.5, 1.5);
    }
    // Faint vertical streaks from a century of rain.
    for (let i = 0; i < 26; i++) {
      const grad = g.createLinearGradient(0, 0, 0, 512);
      grad.addColorStop(0, 'rgba(90,90,84,0)');
      grad.addColorStop(0.5, `rgba(90,90,84,${0.03 + rng() * 0.05})`);
      grad.addColorStop(1, 'rgba(90,90,84,0)');
      g.fillStyle = grad;
      g.fillRect(rng() * 512, 0, 4 + rng() * 18, 512);
    }
  });
}

/** A band of interlaced circles with rosettes (guilloche). One repeat = one circle. */
function guillocheTexture(): THREE.CanvasTexture {
  return canvasTexture(128, 128, (g) => {
    g.fillStyle = '#e4e2dc';
    g.fillRect(0, 0, 128, 128);
    g.lineWidth = 9;
    for (const [dx, tone] of [[2, 'rgba(60,58,52,0.5)'], [0, '#f6f5f1']] as const) {
      g.strokeStyle = tone;
      for (const cx of [0, 128]) {
        g.beginPath();
        g.arc(cx + dx, 64 + dx, 50, 0, Math.PI * 2);
        g.stroke();
      }
      g.beginPath();
      g.arc(64 + dx, 64 + dx, 50, 0, Math.PI * 2);
      g.stroke();
    }
    for (const cx of [0, 64, 128]) {
      g.fillStyle = 'rgba(60,58,52,0.45)';
      g.beginPath();
      g.arc(cx + 2, 66, 15, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#f4f3ee';
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2;
        g.beginPath();
        g.arc(cx + Math.cos(a) * 8, 64 + Math.sin(a) * 8, 5.5, 0, Math.PI * 2);
        g.fill();
      }
    }
  });
}

/** Carved foliage frieze over a row of dentils. One repeat = 1.1 m wide, 1.35 m tall. */
function friezeTexture(): THREE.CanvasTexture {
  return canvasTexture(128, 160, (g) => {
    g.fillStyle = '#dedcd5';
    g.fillRect(0, 0, 128, 160);
    // Scrolling leaves: light relief with shadow.
    for (const [o, tone] of [[2, 'rgba(50,48,44,0.5)'], [0, '#f5f4ef']] as const) {
      g.strokeStyle = tone;
      g.lineWidth = 7;
      g.lineCap = 'round';
      for (const s of [-1, 1]) {
        g.beginPath();
        g.moveTo(64 + o, 118 + o);
        g.bezierCurveTo(64 + s * 22 + o, 96 + o, 64 + s * 54 + o, 100 + o, 64 + s * 46 + o, 58 + o);
        g.bezierCurveTo(64 + s * 40 + o, 28 + o, 64 + s * 12 + o, 30 + o, 64 + s * 20 + o, 58 + o);
        g.stroke();
      }
      g.beginPath();
      g.moveTo(64 + o, 120 + o);
      g.lineTo(64 + o, 14 + o);
      g.stroke();
      g.beginPath();
      g.ellipse(64 + o, 26 + o, 9, 15, 0, 0, Math.PI * 2);
      g.stroke();
    }
    // Dentils along the top of the band (the texture's top edge is the cornice side).
    g.fillStyle = '#f2f1ec';
    g.fillRect(0, 0, 128, 4);
    g.fillStyle = 'rgba(40,38,34,0.6)';
    g.fillRect(0, 4, 128, 20);
    g.fillStyle = '#eeede8';
    for (let x = 4; x < 128; x += 16) g.fillRect(x, 4, 9, 17);
    g.fillStyle = 'rgba(40,38,34,0.35)';
    g.fillRect(0, 128, 128, 4);
    g.fillStyle = '#f0efea';
    g.fillRect(0, 132, 128, 28);
  });
}

/** One of the parapet's three sunk panels with its carved device. One repeat = one panel bay. */
function parapetTexture(): THREE.CanvasTexture {
  return canvasTexture(192, 160, (g) => {
    g.fillStyle = '#e6e4de';
    g.fillRect(0, 0, 192, 160);
    g.fillStyle = 'rgba(50,48,44,0.42)';
    g.fillRect(34, 30, 124, 104);
    g.fillStyle = '#d3d0c8';
    g.fillRect(40, 36, 118, 98);
    // Palmette: a fan of leaves over a small scroll.
    for (const [o, tone] of [[2, 'rgba(50,48,44,0.55)'], [0, '#f6f5f0']] as const) {
      g.strokeStyle = tone;
      g.lineWidth = 6;
      g.lineCap = 'round';
      for (let k = -3; k <= 3; k++) {
        const a = -Math.PI / 2 + k * 0.36;
        g.beginPath();
        g.moveTo(98 + o, 116 + o);
        g.lineTo(98 + Math.cos(a) * (54 - Math.abs(k) * 5) + o, 116 + Math.sin(a) * (58 - Math.abs(k) * 6) + o);
        g.stroke();
      }
      g.beginPath();
      g.arc(98 + o, 118 + o, 8, 0, Math.PI * 2);
      g.stroke();
    }
    g.fillStyle = '#f4f3ee';
    g.fillRect(0, 0, 192, 12);
    g.fillStyle = 'rgba(40,38,34,0.3)';
    g.fillRect(0, 12, 192, 4);
  });
}

/**
 * A clock: no dial plate, only bronze numerals and hands standing on the granite
 * (17 ft across). Numerals stand with their feet towards the centre.
 */
function clockTexture(): THREE.CanvasTexture {
  return canvasTexture(1024, 1024, (g) => {
    const c = 512;
    const scale = 1024 / 5.6; // the texture covers 5.6 m
    const R = 2.6 * scale;
    const numerals = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
    const pass = (dx: number, dy: number, fill: string) => {
      g.fillStyle = fill;
      g.font = '500 96px "Times New Roman", Georgia, serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      numerals.forEach((n, i) => {
        const a = (i / 12) * Math.PI * 2;
        g.save();
        g.translate(c + Math.sin(a) * (R - 52) + dx, c - Math.cos(a) * (R - 52) + dy);
        g.rotate(a);
        g.scale(0.82, 1);
        g.fillText(n, 0, 0);
        g.restore();
      });
      // Leaf-shaped hands with a round counterweight on the tail, on a rosette hub.
      const hand = (angle: number, length: number, width: number, tail: number) => {
        g.save();
        g.translate(c + dx, c + dy);
        g.rotate(angle);
        g.beginPath();
        g.moveTo(-width * 0.5, 0);
        g.quadraticCurveTo(-width, -length * 0.45, 0, -length);
        g.quadraticCurveTo(width, -length * 0.45, width * 0.5, 0);
        g.lineTo(width * 0.4, tail);
        g.lineTo(-width * 0.4, tail);
        g.closePath();
        g.fill();
        g.beginPath();
        g.arc(0, tail + width * 0.9, width * 1.15, 0, Math.PI * 2);
        g.fill();
        g.restore();
      };
      hand(((2 + 52 / 60) / 12) * Math.PI * 2, R * 0.62, 30, R * 0.2);
      hand((52 / 60) * Math.PI * 2, R * 0.9, 24, R * 0.3);
      g.beginPath();
      g.arc(c + dx, c + dy, 44, 0, Math.PI * 2);
      g.fill();
    };
    // The bronze stands proud of the wall: a soft shadow below and to one side, then the metal.
    pass(11, 14, 'rgba(30,32,32,0.62)');
    pass(0, 0, '#587a6d');
    g.strokeStyle = '#33524a';
    g.lineWidth = 5;
    for (const r of [30, 16]) {
      g.beginPath();
      g.arc(c, c, r, 0, Math.PI * 2);
      g.stroke();
    }
  }, false);
}

// ---------------------------------------------------------------------------
// Geometry helpers
// ---------------------------------------------------------------------------
/** Outward direction and "to the right, seen from outside" direction of face k (0 = south, 1 = east, 2 = north, 3 = west). */
function faceAxes(k: number): { nx: number; nz: number; tx: number; tz: number; rotY: number } {
  const a = (k * Math.PI) / 2;
  return { nx: Math.round(Math.sin(a)), nz: Math.round(Math.cos(a)), tx: Math.round(Math.cos(a)), tz: -Math.round(Math.sin(a)), rotY: a };
}

/**
 * The shaft: a square prism whose faces each have a centre panel set back between
 * corner piers, tapering from half-width H0 at the foot to H1 at the top.
 */
function shaftGeometry(y0: number, y1: number, tile: number, part: 'faces' | 'returns'): THREE.BufferGeometry {
  const pos: number[] = [];
  const uv: number[] = [];
  for (let k = 0; k < 4; k++) {
    const { nx, nz, tx, tz } = faceAxes(k);
    const at = (u: number, off: number, y: number, h: number): [number, number, number] => [tx * u * h + nx * (h + off), y, tz * u * h + nz * (h + off)];
    // Profile along the face in units of the half-width: [u, offset from the face plane].
    const p = 1 - 2 * PIER;
    const profile: Array<[number, number]> = [
      [-1, 0],
      [-p, 0],
      [-p, -INSET],
      [p, -INSET],
      [p, 0],
      [1, 0],
    ];
    for (let i = 0; i < profile.length - 1; i++) {
      const [ua, oa] = profile[i];
      const [ub, ob] = profile[i + 1];
      if ((ua === ub) !== (part === 'returns')) continue;
      const a0 = at(ua, oa, y0, halfAt(y0));
      const b0 = at(ub, ob, y0, halfAt(y0));
      const a1 = at(ua, oa, y1, halfAt(y1));
      const b1 = at(ub, ob, y1, halfAt(y1));
      const s0 = (k * 2 + ua + 1) * H0 + (i >= 2 ? INSET : 0) + (i >= 4 ? INSET : 0);
      const s1 = s0 + (ua === ub ? INSET : (ub - ua) * H0);
      pos.push(...a0, ...b0, ...b1, ...a0, ...b1, ...a1);
      uv.push(s0 / tile, y0 / tile, s1 / tile, y0 / tile, s1 / tile, y1 / tile, s0 / tile, y0 / tile, s1 / tile, y1 / tile, s0 / tile, y1 / tile);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.computeVertexNormals();
  return geometry;
}

/** A turned stone baluster of the given height, standing on y = 0. */
function balusterGeometry(height: number, radius: number): THREE.BufferGeometry {
  const pts = [
    [0.55, 0],
    [0.55, 0.08],
    [0.4, 0.13],
    [1.0, 0.36],
    [0.62, 0.62],
    [0.42, 0.8],
    [0.6, 0.9],
    [0.6, 1],
  ].map(([r, y]) => new THREE.Vector2(r * radius, y * height));
  return new THREE.LatheGeometry(pts, 6);
}

/** Stone balustrade along a line at height y: plinth, runs of balusters between blocks, coping. */
function balustrade(b: ModelBuilder, a: Pt, c: Pt, y: number, color: string): void {
  const dx = c[0] - a[0];
  const dz = c[1] - a[1];
  const len = Math.hypot(dx, dz);
  const rotY = Math.atan2(-dz, dx);
  const mx = (a[0] + c[0]) / 2;
  const mz = (a[1] + c[1]) / 2;
  b.box('stone', len, 0.16, 0.42, mx, y, mz, color, { rotY });
  b.box('stone', len + 0.1, 0.17, 0.48, mx, y + 0.83, mz, shade(color, 1.05), { rotY });
  const bays = Math.max(1, Math.round(len / 3.1));
  const bay = len / bays;
  for (let i = 0; i <= bays; i++) {
    const f = (i * bay) / len;
    b.box('stone', 0.5, 0.67, 0.44, a[0] + dx * f, y + 0.16, a[1] + dz * f, color, { rotY });
  }
  for (let i = 0; i < bays; i++) {
    const count = Math.max(2, Math.round((bay - 0.5) / 0.3));
    for (let k = 0; k < count; k++) {
      const f = (i * bay + 0.25 + ((k + 0.5) * (bay - 0.5)) / count) / len;
      b.add('stone', balusterGeometry(0.67, 0.11), shade(color, 1.03), a[0] + dx * f, y + 0.16, a[1] + dz * f);
    }
  }
  b.collideBox(mx, y - 0.2, mz, len, 1.2, 0.5, rotY);
}

// ---------------------------------------------------------------------------
// The tower
// ---------------------------------------------------------------------------
function buildTower(): ModelBuilder {
  const site = CAMPANILE_SITE;
  const b = new ModelBuilder(site.cx, padHeight('campanile-terrace'), site.cz, site.rotY);
  const ashlar = b.use(new THREE.MeshStandardMaterial({ map: ashlarTexture(), vertexColors: true, roughness: 0.86, metalness: 0 }));
  const band = (material: THREE.Material) => b.use(material);
  const guilloche = band(new THREE.MeshStandardMaterial({ map: guillocheTexture(), vertexColors: true, roughness: 0.88 }));
  const frieze = band(new THREE.MeshStandardMaterial({ map: friezeTexture(), vertexColors: true, roughness: 0.88 }));
  const parapet = band(new THREE.MeshStandardMaterial({ map: parapetTexture(), vertexColors: true, roughness: 0.88 }));
  /** A textured strip round all four faces at distance `d` from the axis. */
  const ring = (material: string, d: number, y0: number, y1: number, repeats: number, color = GRANITE) => {
    for (let k = 0; k < 4; k++) {
      const { nx, nz, tx, tz } = faceAxes(k);
      b.wall(material, nx * d - tx * d, nz * d - tz * d, nx * d + tx * d, nz * d + tz * d, y0, y1, 0, repeats, 0, 1, color);
    }
  };
  /** A square course (a moulding) of half-width `d`. */
  const course = (d: number, y0: number, y1: number, color: string | THREE.Color = GRANITE) => b.box('stone', d * 2, y1 - y0, d * 2, 0, y0, 0, color);

  // ---- shaft -----------------------------------------------------------------
  course(H0 + 0.22, 0, 0.9, GRANITE_SHADE);
  course(H0 + 0.12, 0.9, 1.15, GRANITE);
  b.add(ashlar, shaftGeometry(1.15, L.shaftTop, 4.4, 'faces'), GRANITE);
  // The step back to the centre panel is narrow and always in its own shade.
  b.add(ashlar, shaftGeometry(1.15, L.shaftTop, 4.4, 'returns'), shade(GRANITE, 0.62));
  // The centre panel ends in a sunk border under the string course.
  for (let k = 0; k < 4; k++) {
    const { nx, nz, tx, tz, rotY } = faceAxes(k);
    const h = halfAt(L.shaftTop - 0.6);
    const w = h * (1 - 2 * PIER) * 2;
    b.box('stone', w, 0.55, INSET, nx * (h - INSET / 2) + tx * 0, L.shaftTop - 0.55, nz * (h - INSET / 2) + tz * 0, GRANITE, { rotY });
    // One slit window per storey on the centre line.
    for (const y of L.slits) {
      const d = halfAt(y) - INSET + 0.015;
      b.box('glass', 0.3, 1.5, 0.05, nx * d, y - 0.75, nz * d, DARK, { rotY });
      b.box('stone', 0.5, 0.1, 0.09, nx * d, y - 0.86, nz * d, shade(GRANITE, 1.04), { rotY });
    }
  }
  b.collideBox(0, 0, 0, H0 * 2 + 0.4, L.top, H0 * 2 + 0.4);

  // ---- string course under the belfry: a guilloche band between mouldings ----------
  course(H1 + 0.22, L.shaftTop, L.shaftTop + 0.28, shade(GRANITE, 1.03));
  course(H1 + 0.08, L.shaftTop + 0.28, L.shaftTop + 1.2);
  ring(guilloche, H1 + 0.085, L.shaftTop + 0.28, L.shaftTop + 1.2, Math.round((H1 * 2) / 0.92));
  course(H1 + 0.32, L.shaftTop + 1.2, L.belfryFloor, shade(GRANITE, 1.04));

  // ---- belfry: three arches a face on two columns, balustrades below ------------------
  const by = L.belfryFloor;
  const bh = L.friezeFoot - by;
  const opening = 1.7;
  const pitch = 2.1;
  // Each opening runs down to the belfry floor; its foot is closed by a balustrade up to the sill.
  const openings = [-pitch, 0, pitch].map((x) => ({ x, width: opening, sill: 0.12, spring: L.archSpring - by }));
  for (let k = 0; k < 4; k++) {
    const { nx, nz, tx, tz, rotY } = faceAxes(k);
    const d = H1 - 0.3;
    b.arcade('stone', H1 * 2 - 0.02, bh, 0.6, openings, nx * d, by, nz * d, GRANITE, { rotY });
    // Plain corner piers stand a little proud, leaving the arcade in a shallow recess.
    for (const s of [-1, 1]) b.box('stone', 1.5, bh, 0.14, nx * (H1 + 0.02) + tx * s * (H1 - 0.75), by, nz * (H1 + 0.02) + tz * s * (H1 - 0.75), GRANITE, { rotY });
    b.box('stone', H1 * 2 - 3, 0.5, 0.14, nx * (H1 + 0.02), L.friezeFoot - 0.5, nz * (H1 + 0.02), GRANITE, { rotY });
    for (const ox of [-pitch, 0, pitch]) {
      const px = (off: number, out: number) => nx * (H1 + out) + tx * (ox + off);
      const pz = (off: number, out: number) => nz * (H1 + out) + tz * (ox + off);
      // Balustrade in the foot of each arch.
      b.box('stone', opening, L.sill - by - 0.25, 0.08, px(0, -0.42), by + 0.1, pz(0, -0.42), shade(GRANITE_SHADE, 0.6), { rotY });
      for (let i = 0; i < 5; i++) b.add('stone', balusterGeometry(L.sill - by - 0.35, 0.12), GRANITE, px(-0.68 + i * 0.34, -0.2), by + 0.12, pz(-0.68 + i * 0.34, -0.2));
      b.box('stone', opening + 0.1, 0.14, 0.34, px(0, -0.2), L.sill - 0.2, pz(0, -0.2), shade(GRANITE, 1.05), { rotY });
      // Metal grille (vertical bars with a few cross bars) in front of the dark bell chamber.
      for (let i = 0; i < 6; i++) b.box('metal', 0.035, L.archCrown - L.sill - 0.1, 0.035, px(-0.7 + i * 0.28, -0.5), L.sill, pz(-0.7 + i * 0.28, -0.5), '#3a3f42', { rotY });
      for (const y of [L.sill + 1.7, L.sill + 3.4, L.archSpring]) b.box('metal', opening, 0.04, 0.03, px(0, -0.5), y, pz(0, -0.5), '#3a3f42', { rotY });
    }
    // Slender columns with leafy capitals carry the arches.
    for (const cx of [-pitch * 1.5, -pitch / 2, pitch / 2, pitch * 1.5]) {
      const x = nx * (H1 - 0.02) + tx * cx;
      const z = nz * (H1 - 0.02) + tz * cx;
      b.cylinder('stone', 0.17, 0.19, L.archSpring - L.sill - 0.45, x, L.sill, z, shade(GRANITE, 1.04), 10);
      b.cylinder('stone', 0.3, 0.18, 0.45, x, L.archSpring - 0.45, z, shade(GRANITE, 1.06), 8);
      b.box('stone', 0.5, 0.14, 0.5, x, L.sill - 0.06, z, GRANITE, { rotY });
    }
  }
  // The bell chamber behind the grilles.
  b.box('stone', H1 * 2 - 1.6, bh, H1 * 2 - 1.6, 0, by, 0, '#2a2c2e');
  for (const [x, z, r] of [[-1.2, 0.4, 0.75], [0.9, -0.8, 0.6], [0.4, 1.3, 0.5]] as const) b.cylinder('metal', r * 0.55, r, r * 1.1, x, L.sill + 1.2, z, '#4a3f2c', 10);

  // ---- frieze, dentils and the main cornice -------------------------------------------------
  course(H1 + 0.06, L.friezeFoot, L.friezeFoot + 1.35);
  ring(frieze, H1 + 0.065, L.friezeFoot, L.friezeFoot + 1.35, Math.round((H1 * 2) / 1.1));
  course(H1 + 0.3, L.friezeFoot + 1.35, L.friezeFoot + 1.55, shade(GRANITE, 1.02));
  course(H1 + 0.5, L.friezeFoot + 1.55, L.cornice - 0.25, shade(GRANITE, 1.04));
  course(H1 + 0.65, L.cornice - 0.25, L.cornice, shade(GRANITE, 1.06));

  // ---- crown: parapet, corner obelisks with bronze flames, drum, pyramid, lantern ------------------
  const ph = 4.5; // the parapet stands on the wall line
  course(ph, L.cornice, L.cornice + 0.3, GRANITE);
  for (let k = 0; k < 4; k++) {
    const { nx, nz, tx, tz } = faceAxes(k);
    const inner = ph - 0.75;
    b.wall(parapet, nx * ph - tx * inner, nz * ph - tz * inner, nx * ph + tx * inner, nz * ph + tz * inner, L.cornice + 0.3, L.parapet - 0.2, 0, 3, 0, 1, GRANITE);
    b.box('stone', inner * 2, L.parapet - L.cornice - 0.5, 0.4, nx * (ph - 0.21), L.cornice + 0.3, nz * (ph - 0.21), GRANITE_SHADE, { rotY: faceAxes(k).rotY });
    b.box('stone', inner * 2, 0.2, 0.56, nx * (ph - 0.18), L.parapet - 0.2, nz * (ph - 0.18), shade(GRANITE, 1.05), { rotY: faceAxes(k).rotY });
  }
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const x = sx * (ph - 0.5);
      const z = sz * (ph - 0.5);
      b.box('stone', 1.5, L.parapet - L.cornice - 0.3, 1.5, x, L.cornice + 0.3, z, GRANITE);
      b.box('stone', 1.62, 0.16, 1.62, x, L.parapet - 0.16, z, shade(GRANITE, 1.05));
      b.pyramid('stone', 1.1, L.obeliskTip - L.parapet - 0.8, x, L.parapet, z, shade(GRANITE, 1.03), 0.3);
      // Bronze flame finial.
      b.cylinder('metal', 0.02, 0.17, 0.62, x, L.obeliskTip - 0.62, z, BRONZE, 7);
      b.sphere('metal', 0.19, x, L.obeliskTip - 0.66, z, BRONZE, 8);
    }
  }
  const drum = CAMPANILE.drumWidth / 2;
  b.box('stone', drum * 2, L.pyramidFoot - L.cornice - 0.3, drum * 2, 0, L.cornice, 0, WHITE);
  course(drum + 0.14, L.pyramidFoot - 0.3, L.pyramidFoot, shade(WHITE, 1.02));
  for (let k = 0; k < 4; k++) {
    const { nx, nz, rotY } = faceAxes(k);
    b.box('stone', 1.2, 1.5, 0.06, nx * (drum + 0.03), L.parapet + 0.5, nz * (drum + 0.03), shade(WHITE, 0.94), { rotY });
    b.box('glass', 0.8, 1.1, 0.04, nx * (drum + 0.07), L.parapet + 0.7, nz * (drum + 0.07), '#3c4144', { rotY });
  }
  // A steep four-sided pyramid of smooth white stone.
  b.pyramid('stone', CAMPANILE.pyramidBase, L.lanternFoot - L.pyramidFoot, 0, L.pyramidFoot, 0, WHITE, CAMPANILE.pyramidTop);
  b.box('stone', 1.7, 0.45, 1.7, 0, L.lanternFoot, 0, WHITE);
  b.box('stone', 1.35, 0.45, 1.35, 0, L.lanternFoot + 0.45, 0, shade(WHITE, 0.97));
  // Bronze lantern: glazed sides, a flared roof whose corners turn up into spikes, and a spike on top.
  const ly = L.lanternFoot + 0.9;
  b.box('metal', 0.95, 0.16, 0.95, 0, ly, 0, BRONZE_DARK);
  b.box('glow', 0.72, 1.55, 0.72, 0, ly + 0.16, 0, '#ffefc2');
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box('metal', 0.09, 1.55, 0.09, sx * 0.4, ly + 0.16, sz * 0.4, BRONZE_DARK);
  for (const y of [0.65, 1.15]) b.box('metal', 0.84, 0.04, 0.84, 0, ly + y, 0, BRONZE_DARK);
  b.pyramid('metal', 1.45, 0.75, 0, ly + 1.71, 0, BRONZE_DARK, 0.16);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const spike = new THREE.CylinderGeometry(0.012, 0.045, 0.9, 5).translate(0, 0.45, 0);
      spike.rotateZ(-sx * 0.75).rotateY(sz * sx > 0 ? -Math.PI / 4 : Math.PI / 4);
      b.add('metal', spike, BRONZE_DARK, sx * 0.68, ly + 1.72, sz * 0.68);
    }
  }
  b.cylinder('metal', 0.02, 0.05, L.top - (ly + 2.46), 0, ly + 2.46, 0, BRONZE_DARK, 6);
  return b;
}

// ---------------------------------------------------------------------------
// The podium, its stairs and what stands on it
// ---------------------------------------------------------------------------
function buildPodium(): ModelBuilder {
  const site = CAMPANILE_SITE;
  const b = new ModelBuilder(site.cx, padHeight('campanile-terrace'), site.cz, site.rotY);
  const P = CAMPANILE.podium;
  const ashlar = b.use(new THREE.MeshStandardMaterial({ map: ashlarTexture(), vertexColors: true, roughness: 0.9, metalness: 0 }));
  const paving = b.use(surfaceMaterial('concrete', 6));
  const brick = b.use(surfaceMaterial('brick', 6));

  // Pale paving round the foot of the tower.
  b.floor(paving, -P.paved, -P.paved, P.paved, P.paved, 0.02, SURFACE_TILE.concrete);
  b.collideBox(0, -0.5, 0, P.paved * 2, 0.5, P.paved * 2);

  // L-shaped balustrades on the four corners, on top of the retaining walls of the raised podium.
  for (const wall of P.walls) {
    for (let i = 0; i < wall.length - 1; i++) {
      const [a, c] = [wall[i], wall[i + 1]];
      const len = Math.hypot(c[0] - a[0], c[1] - a[1]);
      const rotY = Math.atan2(-(c[1] - a[1]), c[0] - a[0]);
      b.box('stone', len + 0.5, 4.2, 0.5, (a[0] + c[0]) / 2, -4.2, (a[1] + c[1]) / 2, WALL, { rotY });
      for (const side of [-1, 1]) {
        // Coursed face on both sides of the wall.
        const ox = Math.sin(rotY) * 0.255 * side;
        const oz = Math.cos(rotY) * 0.255 * side;
        const [p, q] = side > 0 ? [a, c] : [c, a];
        b.wall(ashlar, p[0] + ox, p[1] + oz, q[0] + ox, q[1] + oz, -4.2, -0.14, 0, len / 4.4, -4.2 / 4.4, 0, WALL);
      }
      b.box('stone', len + 0.62, 0.14, 0.62, (a[0] + c[0]) / 2, -0.14, (a[1] + c[1]) / 2, shade(GRANITE, 1.03), { rotY });
      b.collideBox((a[0] + c[0]) / 2, -4.2, (a[1] + c[1]) / 2, len + 0.5, 4.2, 0.5, rotY);
      balustrade(b, a, c, 0, WALL);
    }
  }

  // West: the main stair, 22 red brick steps between granite cheek walls with metal handrails.
  const w = P.westStair;
  b.stairs(w.foot, w.footY, 0, 'x+', w.top - w.foot, w.topY - w.footY, w.width, BRICK);
  for (const s of [-1, 1]) {
    const z = s * (w.width / 2 + 0.3);
    const n = 6;
    for (let i = 0; i < n; i++) {
      // Cheek wall stepping down with the flight.
      const x0 = w.foot + ((w.top - w.foot) * i) / n;
      const x1 = w.foot + ((w.top - w.foot) * (i + 1)) / n;
      const top = w.footY + ((w.topY - w.footY) * (i + 1)) / n + 0.5;
      b.box('stone', x1 - x0 + 0.02, top + 4.2, 0.6, (x0 + x1) / 2, -4.2, z, i % 2 ? WALL : shade(WALL, 0.97));
      b.box('stone', x1 - x0 + 0.06, 0.1, 0.68, (x0 + x1) / 2, top, z, shade(WALL, 1.06));
    }
    b.collideBox((w.foot + w.top) / 2, -4.2, z, w.top - w.foot, 4.2 + w.topY + 0.5, 0.6);
    // Handrail.
    const rail = s * (w.width / 2 - 0.25);
    const run = w.top - w.foot;
    const slope = Math.atan2(w.topY - w.footY, run);
    b.box('metal', Math.hypot(run, w.topY - w.footY), 0.05, 0.05, (w.foot + w.top) / 2, (w.footY + w.topY) / 2 + 0.95, rail, '#2b2f31', { rotZ: slope });
    for (let i = 0; i <= 5; i++) b.cylinder('metal', 0.022, 0.022, 0.95, w.foot + (run * i) / 5, w.footY + ((w.topY - w.footY) * i) / 5 + 0.02, rail, '#2b2f31', 6);
  }
  // The landing between the head of the stair and the paving round the tower.
  b.floor(brick, w.top, -w.width / 2, -P.paved, w.width / 2, w.topY + 0.012, SURFACE_TILE.brick);
  b.box('stone', -P.paved - w.top, 0.6, w.width, (w.top - P.paved) / 2, w.topY - 0.6, 0, GRANITE_SHADE);
  b.collideBox((w.top - P.paved) / 2, w.topY - 0.6, 0, -P.paved - w.top, 0.6, w.width);

  // South: two narrow flights, one each side of the tower's axis.
  for (const x of P.southStairs.x) {
    const s = P.southStairs;
    b.stairs(x, s.footY, s.foot, 'z-', s.foot - s.top, s.topY - s.footY, s.width, BRICK);
    for (const side of [-1, 1]) b.solidBox('stone', 0.4, s.topY - s.footY + 1.3, s.foot - s.top + 0.6, x + side * (s.width / 2 + 0.2), s.footY - 0.8, (s.foot + s.top) / 2, GRANITE);
    b.floor(brick, x - s.width / 2, s.top, x + s.width / 2, P.paved, s.topY + 0.012, SURFACE_TILE.brick);
    b.box('stone', s.width, 0.6, s.top - P.paved, x, s.topY - 0.6, (s.top + P.paved) / 2, GRANITE_SHADE);
  }

  // North end of the esplanade: brick steps down to the road.
  const n = P.northSteps;
  b.stairs(n.x, n.footY, n.foot, 'z+', n.top - n.foot, n.topY - n.footY, n.width, BRICK);
  // Bridge the last terrain cell. Without a level landing, stopping at
  // the crest lets the capsule fall just behind the ramp's vertical edge.
  b.solidBox('stone', n.width, 0.45, 2, n.x, n.topY - 0.45, n.top + 1, BRICK);
  b.floor(brick, n.x - n.width / 2, n.top, n.x + n.width / 2, n.top + 2, n.topY + 0.012, SURFACE_TILE.brick);
  for (const side of [-1, 1]) b.solidBox('stone', 0.45, n.topY - n.footY + 1.2, n.top - n.foot + 0.5, n.x + side * (n.width / 2 + 0.22), n.footY - 0.7, (n.foot + n.top) / 2, GRANITE);

  // Lamp standards carrying a cluster of globes stand below the podium's west corners
  // (seen in photographs; their positions are estimated).
  for (const z of [-12.5, 12.5]) {
    const x = -21.5;
    const y = w.footY + 0.2;
    b.cylinder('metal', 0.09, 0.13, 3.3, x, y, z, '#1f2523', 8);
    b.sphere('glow', 0.24, x, y + 3.75, z, '#fff6de', 10);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      b.box('metal', 0.5, 0.04, 0.04, x + Math.cos(a) * 0.25, y + 3.2, z + Math.sin(a) * 0.25, '#1f2523', { rotY: -a });
      b.sphere('glow', 0.2, x + Math.cos(a) * 0.5, y + 3.38, z + Math.sin(a) * 0.5, '#fff6de', 9);
    }
    b.collide({ type: 'cylinder', x, y: y + 1.7, z, halfHeight: 1.7, radius: 0.14 });
  }

  // Entrance canopy on the north face (a flat steel canopy added in the 1950s; its detail is not documented).
  const c = P.canopy;
  b.box('metal', c.x1 - c.x0, 0.16, c.z1 - c.z0, (c.x0 + c.x1) / 2, c.height - 0.16, (c.z0 + c.z1) / 2, '#d7d8d4');
  b.box('metal', c.x1 - c.x0 + 0.1, 0.06, c.z1 - c.z0 + 0.1, (c.x0 + c.x1) / 2, c.height, (c.z0 + c.z1) / 2, '#8d9290');
  for (const x of [c.x0 + 0.15, c.x1 - 0.15]) {
    b.cylinder('metal', 0.06, 0.06, c.height - 0.16, x, 0, c.z0 + 0.15, '#6c7273', 8);
    b.collide({ type: 'cylinder', x, y: c.height / 2, z: c.z0 + 0.15, halfHeight: c.height / 2, radius: 0.08 });
  }
  // Entrance doorway in the north face.
  b.box('stone', 2.3, 2.9, 0.12, 0, 1.15, -H0 - 0.02, shade(GRANITE, 1.05));
  b.box('glass', 1.7, 2.5, 0.1, 0, 1.15, -H0 - 0.06, '#22282c');

  // Bronze bust of Abraham Lincoln on a tall pedestal against the south face (placed 1921).
  const l = P.lincoln;
  b.solidBox('stone', 0.62, 1.75, 0.62, l[0], 0, l[1], GRANITE);
  b.box('stone', 0.74, 0.12, 0.74, l[0], 1.75, l[1], shade(GRANITE, 1.05));
  b.box('metal', 0.5, 0.3, 0.3, l[0], 1.87, l[1], BRONZE_DARK);
  b.sphere('metal', 0.17, l[0], 2.36, l[1] + 0.02, BRONZE_DARK, 10);
  b.cylinder('metal', 0.07, 0.11, 0.14, l[0], 2.13, l[1], BRONZE_DARK, 8);

  // Granite square inscribed to John Galen Howard, in the paving north of the entrance.
  const h = P.howard;
  b.floor('stone', h[0] - 1.15, h[1] - 0.95, h[0] + 1.15, h[1] + 0.95, 0.03, 1, '#bfbab0');

  // The "4.0 Ball": a stone ball on a pedestal where the esplanade's paths cross
  // ("set here by the university cadets May 1905"). Its size is estimated.
  const ball = P.ball;
  b.cylinder('stone', 0.42, 0.5, 0.75, ball[0], ball[2], ball[1], GRANITE_SHADE, 12);
  b.cylinder('stone',.49,.49,.075,ball[0],ball[2]+.69,ball[1],'#d6d1c3',24);
  b.cylinder('stone',.56,.58,.09,ball[0],ball[2],ball[1],GRANITE_SHADE,24);
  b.sphere('stone', 0.36, ball[0], ball[2] + 1.08, ball[1], '#b8b3a8', 24);
  b.collide({ type: 'cylinder', x: ball[0], y: ball[2] + 0.7, z: ball[1], halfHeight: 0.7, radius: 0.5 });
  return b;
}

/** Brick walks of the esplanade north of the tower, laid over the real ground. */
function buildWalks(): Array<{ key: SurfaceKey; geometry: THREE.BufferGeometry; material: THREE.Material }> {
  const set = new MeshBufferSet<SurfaceKey>();
  for (const [x0, z0, x1, z1] of CAMPANILE.podium.walks) {
    addDrapedPolygon(set.get('brick'), siteRect(CAMPANILE_SITE, x0, z0, x1, z1), undefined, 0.04, SURFACE_TILE.brick);
  }
  return set.entries().map(([key, geometry]) => ({ key, geometry, material: surfaceMaterial(key, 8) }));
}

export function Campanile() {
  const walks = useMemo(buildWalks, []);
  const clocks = useMemo(() => {
    // (The numerals keep their own colour: they are not tinted by the granite.)
    const site = CAMPANILE_SITE;
    const origin = new ModelBuilder(site.cx, padHeight('campanile-terrace'), site.cz, site.rotY);
    const material = new THREE.MeshStandardMaterial({ map: clockTexture(), transparent: true, alphaTest: 0.08, roughness: 0.55, metalness: 0.25 });
    const geometry = new THREE.PlaneGeometry(5.6, 5.6);
    const d = halfAt(L.clock) - INSET + 0.04;
    const faces = [0, 1, 2, 3].map((k) => {
      const { nx, nz, rotY } = faceAxes(k);
      return { position: origin.toWorld(nx * d, L.clock, nz * d), rotY: site.rotY + rotY };
    });
    return { material, geometry, faces };
  }, []);

  return (
    <group name="campanile">
      {walks.map(({ key, geometry, material }) => (
        <mesh key={key} geometry={geometry} material={material} receiveShadow />
      ))}
      <LandmarkModel name="campanile-tower" build={buildTower} />
      <LandmarkModel name="campanile-podium" build={buildPodium} />
      {clocks.faces.map((face, i) => (
        <mesh key={i} geometry={clocks.geometry} material={clocks.material} position={face.position} rotation={[0, face.rotY, 0]} />
      ))}
    </group>
  );
}
