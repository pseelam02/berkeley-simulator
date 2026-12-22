/**
 * Sather Gate and the bridge over Strawberry Creek behind it.
 *
 * Dimensions are measured, not guessed: pier positions and heights, the height
 * of the arch, the side portals and the medallion, and the slope of the bridge
 * deck come from a LiDAR section through the gate (USGS 3DEP 2021); proportions
 * of the bronze work and the stone details come from photographs. See
 * research/buildings/sather-gate/.
 */
import { useMemo } from 'react';
import * as THREE from 'three';
import { ramp } from '../../physics/StaticColliders';
import { surfaceMaterial, SURFACE_TILE } from '../campus/surfaceTextures';
import { MeshBuffer } from '../meshBuffer';
import { SATHER_BRIDGE, SATHER_GATE } from '../sites';
import { addDrapedPolygon } from '../surfaces';
import { creekProfiles, heightAt } from '../terrain/heightfield';
import { Inscription } from './Inscription';
import { LandmarkModel } from './LandmarkModel';
import { ModelBuilder, shade } from './ModelBuilder';

const GRANITE = '#cfcabf';
const GRANITE_DARK = '#b9b3a6';
const MARBLE = '#efece4';
const BRONZE_DARK = '#3f7566';
const BRONZE = '#83b9a7';
const BRONZE_LIGHT = '#b9dfd0';

/** Measured layout, metres. x is across the gate, y above the paving, in the gate's own frame. */
const G = {
  innerPier: 5.0,
  outerPier: 9.0,
  pierWidth: 1.27,
  pierHeight: 5.3,
  /** Clear half-width between the bronze uprights of the centre opening. */
  clearHalf: 3.7,
  archSpring: 4.4,
  archCrown: 5.3,
  /** Radius of the arch's underside: a 7.4 m chord rising only 0.9 m. */
  archRadius: 8.05,
  bandDepth: 0.55,
  ringDepth: 0.5,
  nameHalf: 2.25,
  medallionTop: 7.8,
  sideTop: 4.7,
} as const;

/** Height of the underside of the arch at x. */
const archLow = (x: number) => G.archCrown - (G.archRadius - Math.sqrt(G.archRadius * G.archRadius - x * x));

// ---------------------------------------------------------------------------
// Bronze work, drawn as cast openwork with transparency
// ---------------------------------------------------------------------------
type Ctx = CanvasRenderingContext2D;

class BronzePainter {
  readonly canvas: HTMLCanvasElement;
  readonly g: Ctx;
  constructor(
    readonly x0: number,
    readonly y0: number,
    readonly x1: number,
    readonly y1: number,
    readonly ppm: number,
  ) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = Math.round((x1 - x0) * ppm);
    this.canvas.height = Math.round((y1 - y0) * ppm);
    this.g = this.canvas.getContext('2d')!;
    this.g.lineCap = 'round';
    this.g.lineJoin = 'round';
  }
  X(x: number): number {
    return (x - this.x0) * this.ppm;
  }
  Y(y: number): number {
    return (this.y1 - y) * this.ppm;
  }
  /** A cast bar: dark edge, verdigris body, pale highlight towards the upper left. */
  stroke(path: (g: Ctx) => void, width: number): void {
    const g = this.g;
    const w = width * this.ppm;
    g.beginPath();
    path(g);
    g.strokeStyle = BRONZE_DARK;
    g.lineWidth = w;
    g.stroke();
    g.beginPath();
    path(g);
    g.strokeStyle = BRONZE;
    g.lineWidth = Math.max(1, w * 0.76);
    g.stroke();
    g.save();
    g.translate(-w * 0.1, -w * 0.1);
    g.beginPath();
    path(g);
    g.strokeStyle = BRONZE_LIGHT;
    g.lineWidth = Math.max(1, w * 0.2);
    g.stroke();
    g.restore();
  }
  line(pts: Array<[number, number]>, width: number, closed = false): void {
    this.stroke((g) => {
      pts.forEach(([x, y], i) => (i ? g.lineTo(this.X(x), this.Y(y)) : g.moveTo(this.X(x), this.Y(y))));
      if (closed) g.closePath();
    }, width);
  }
  circle(cx: number, cy: number, r: number, width: number): void {
    this.stroke((g) => g.arc(this.X(cx), this.Y(cy), r * this.ppm, 0, Math.PI * 2), width);
  }
  fill(path: (g: Ctx) => void, color: string): void {
    this.g.beginPath();
    path(this.g);
    this.g.fillStyle = color;
    this.g.fill();
  }
  /** A scroll: a spiral that winds `turns` times inwards from radius r, starting at angle `a0`. */
  scroll(cx: number, cy: number, r: number, a0: number, turns: number, dir: 1 | -1, width: number): void {
    const pts: Array<[number, number]> = [];
    const n = Math.round(turns * 22);
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const a = a0 + dir * t * turns * Math.PI * 2;
      const rr = r * (1 - 0.78 * t);
      pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]);
    }
    this.line(pts, width);
  }
  /** Square panel with a round flower in it. */
  rosette(cx: number, cy: number, size: number, angle = 0): void {
    const h = size / 2;
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const corner = (dx: number, dy: number): [number, number] => [cx + dx * c - dy * s, cy + dx * s + dy * c];
    this.line([corner(-h, -h), corner(h, -h), corner(h, h), corner(-h, h)], size * 0.11, true);
    this.circle(cx, cy, size * 0.3, size * 0.09);
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2 + angle;
      this.line([[cx + Math.cos(a) * size * 0.08, cy + Math.sin(a) * size * 0.08], [cx + Math.cos(a) * size * 0.27, cy + Math.sin(a) * size * 0.27]], size * 0.07);
    }
    this.fill((g) => g.arc(this.X(cx), this.Y(cy), size * 0.07 * this.ppm, 0, Math.PI * 2), BRONZE_LIGHT);
  }
  /** Tall openwork panel: a stem with pairs of scrolls, a shell at the foot, a rosette at the head. */
  upright(xa: number, xb: number, ya: number, yb: number): void {
    const cx = (xa + xb) / 2;
    const w = xb - xa;
    this.line([[xa + 0.035, ya], [xa + 0.035, yb]], 0.07);
    this.line([[xb - 0.035, ya], [xb - 0.035, yb]], 0.07);
    this.line([[xa, ya + 0.03], [xb, ya + 0.03]], 0.07);
    const headY = yb - w / 2;
    this.rosette(cx, headY, w - 0.12);
    this.line([[xa, yb - w], [xb, yb - w]], 0.05);
    // Shell at the foot.
    const shellY = ya + 0.1;
    for (let k = -3; k <= 3; k++) {
      const a = Math.PI / 2 + (k * Math.PI) / 9;
      this.line([[cx, shellY], [cx + Math.cos(a) * w * 0.42, shellY + Math.sin(a) * w * 0.62]], 0.028);
    }
    this.stroke((g) => g.arc(this.X(cx), this.Y(shellY), w * 0.44 * this.ppm, Math.PI * 1.08, Math.PI * 1.92), 0.04);
    // Stem and scroll pairs.
    const from = ya + w * 0.85;
    const to = yb - w - 0.08;
    this.line([[cx, from], [cx, to]], 0.04);
    const pairs = Math.max(2, Math.round((to - from) / (w * 0.95)));
    const step = (to - from) / pairs;
    for (let k = 0; k < pairs; k++) {
      const y = from + (k + 0.5) * step;
      const r = Math.min(w * 0.2, step * 0.3);
      for (const side of [-1, 1] as const) {
        this.scroll(cx + side * (w * 0.24), y + r * 0.55, r, side === 1 ? Math.PI : 0, 1.35, side === 1 ? -1 : 1, 0.032);
        this.scroll(cx + side * (w * 0.24), y - r * 0.55, r, side === 1 ? Math.PI : 0, 1.35, side === 1 ? 1 : -1, 0.032);
      }
      this.fill((g) => g.arc(this.X(cx), this.Y(y), 0.035 * this.ppm, 0, Math.PI * 2), BRONZE_LIGHT);
    }
  }
  /** A row of open rings with a bead between neighbours, along a curve. */
  rings(xs: number[], yAt: (x: number) => number, r: number): void {
    xs.forEach((x, i) => {
      this.circle(x, yAt(x), r, 0.045);
      this.circle(x, yAt(x), r * 0.42, 0.03);
      if (i > 0) {
        const mx = (x + xs[i - 1]) / 2;
        this.fill((g) => g.arc(this.X(mx), this.Y(yAt(mx)), 0.035 * this.ppm, 0, Math.PI * 2), BRONZE);
      }
    });
  }
  /** Small upright leaves along an edge. */
  cresting(xa: number, xb: number, yAt: (x: number) => number, height: number): void {
    const n = Math.max(2, Math.round((xb - xa) / 0.14));
    for (let k = 0; k <= n; k++) {
      const x = xa + ((xb - xa) * k) / n;
      const y = yAt(x);
      this.line([[x - 0.045, y], [x, y + height], [x + 0.045, y]], 0.022);
    }
  }
  laurel(x0: number, y0: number, x1: number, y1: number, bulge: number, leaves: number): void {
    const pt = (t: number): [number, number] => [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t + Math.sin(t * Math.PI) * bulge];
    const stem: Array<[number, number]> = [];
    for (let k = 0; k <= 16; k++) stem.push(pt(k / 16));
    this.line(stem, 0.035);
    for (let k = 0; k < leaves; k++) {
      const t = (k + 0.5) / leaves;
      const [x, y] = pt(t);
      const [xn, yn] = pt(Math.min(1, t + 0.05));
      const along = Math.atan2(yn - y, xn - x);
      for (const side of [-1, 1]) {
        const a = along + side * 0.75;
        const len = 0.3 * (1 - t * 0.3);
        const g = this.g;
        g.save();
        g.translate(this.X(x + Math.cos(a) * len * 0.55), this.Y(y + Math.sin(a) * len * 0.55));
        g.rotate(-a);
        g.beginPath();
        g.ellipse(0, 0, len * 0.55 * this.ppm, len * 0.2 * this.ppm, 0, 0, Math.PI * 2);
        g.fillStyle = BRONZE_DARK;
        g.fill();
        g.beginPath();
        g.ellipse(-1, -1, len * 0.46 * this.ppm, len * 0.13 * this.ppm, 0, 0, Math.PI * 2);
        g.fillStyle = k % 2 ? BRONZE : BRONZE_LIGHT;
        g.fill();
        g.restore();
      }
      if (k % 3 === 1) this.fill((g) => g.arc(this.X(x), this.Y(y - 0.03), 0.03 * this.ppm, 0, Math.PI * 2), BRONZE_LIGHT);
    }
  }
}

/** The centre screen: two uprights, the arch with its name panel and ring band, the medallion and wreath. */
function drawCentre(): { canvas: HTMLCanvasElement; x0: number; x1: number; y0: number; y1: number } {
  const half = G.innerPier - G.pierWidth / 2;
  const p = new BronzePainter(-half, 0.3, half, 7.95, 190);
  const g = p.g;
  const low = archLow;
  const mid = (x: number) => low(x) + G.bandDepth;
  const top = (x: number) => mid(x) + G.ringDepth;

  // Uprights standing against the piers.
  p.upright(-half + 0.07, -G.clearHalf, 0.45, G.archSpring);
  p.upright(G.clearHalf, half - 0.07, 0.45, G.archSpring);
  // Clipped corners where each upright turns into the arch.
  for (const s of [-1, 1]) {
    p.rosette(s * (G.clearHalf + 0.32), G.archSpring + 0.36, 0.52, s * 0.5);
    p.line([[s * (half - 0.07), G.archSpring], [s * (half - 0.07), G.archSpring + 0.72], [s * (G.clearHalf - 0.05), mid(G.clearHalf - 0.05)]], 0.06);
  }

  // The arch: two chords and the panels between them.
  const curve = (f: (x: number) => number, xa: number, xb: number): Array<[number, number]> => {
    const pts: Array<[number, number]> = [];
    for (let k = 0; k <= 40; k++) {
      const x = xa + ((xb - xa) * k) / 40;
      pts.push([x, f(x)]);
    }
    return pts;
  };
  p.line(curve(low, -G.clearHalf, G.clearHalf), 0.08);
  p.line(curve(mid, -G.clearHalf, G.clearHalf), 0.07);

  // Name panel: the only solid part of the gate.
  const nh = G.nameHalf;
  g.beginPath();
  curve(low, -nh, nh).forEach(([x, y], i) => (i ? g.lineTo(p.X(x), p.Y(y + 0.06)) : g.moveTo(p.X(x), p.Y(y + 0.06))));
  curve(mid, nh, -nh).forEach(([x, y]) => g.lineTo(p.X(x), p.Y(y - 0.06)));
  g.closePath();
  g.fillStyle = '#4c8676';
  g.fill();
  g.strokeStyle = BRONZE_DARK;
  g.lineWidth = 3;
  g.stroke();
  // Beaded border.
  for (const f of [(x: number) => low(x) + 0.095, (x: number) => mid(x) - 0.095]) {
    for (let x = -nh + 0.08; x <= nh - 0.08; x += 0.055) p.fill((c) => c.arc(p.X(x), p.Y(f(x)), 0.013 * p.ppm, 0, Math.PI * 2), BRONZE_LIGHT);
  }
  // Raised serif capitals, letter-spaced, following the curve.
  const text = 'SATHER GATE';
  const letterH = 0.25;
  g.font = `700 ${Math.round(letterH * p.ppm * 1.32)}px Georgia, 'Times New Roman', serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const pitch = 0.335;
  Array.from(text).forEach((ch, i) => {
    const x = (i - (text.length - 1) / 2) * pitch;
    const y = (low(x) + mid(x)) / 2;
    const slope = Math.atan2(low(x + 0.05) - low(x - 0.05), 0.1);
    g.save();
    g.translate(p.X(x), p.Y(y));
    g.rotate(-slope);
    g.fillStyle = BRONZE_DARK;
    g.fillText(ch, 2, 3);
    g.fillStyle = '#c4e6d8';
    g.fillText(ch, 0, 0);
    g.restore();
  });
  // Laurel sprig at each end of the panel.
  for (const s of [-1, 1]) p.laurel(s * (nh - 0.42), (low(nh - 0.3) + mid(nh - 0.3)) / 2, s * (nh - 0.1), (low(nh) + mid(nh)) / 2, 0.02, 3);

  // Scroll panels and a rosette either side of the name panel.
  for (const s of [-1, 1]) {
    p.rosette(s * (nh + 0.3), (low(nh + 0.3) + mid(nh + 0.3)) / 2, 0.46, s * -Math.atan2(low(nh + 0.35) - low(nh + 0.25), 0.1));
    p.line([[s * (nh + 0.02), low(nh) + 0.02], [s * (nh + 0.02), mid(nh) - 0.02]], 0.05);
    p.line([[s * (nh + 0.58), low(nh + 0.58) + 0.02], [s * (nh + 0.58), mid(nh + 0.58) - 0.02]], 0.05);
    for (let x = nh + 0.82; x < G.clearHalf - 0.1; x += 0.42) {
      const y = (low(x) + mid(x)) / 2;
      p.scroll(s * x, y + 0.06, 0.14, s === 1 ? Math.PI : 0, 1.4, s === 1 ? -1 : 1, 0.034);
      p.scroll(s * (x + 0.2), y - 0.06, 0.14, s === 1 ? 0 : Math.PI, 1.4, s === 1 ? -1 : 1, 0.034);
    }
  }

  // Second tier: the band of open rings over the name panel.
  const rh = nh + 0.08;
  p.line(curve(top, -rh, rh), 0.06);
  for (const s of [-1, 1]) {
    p.line([[s * rh, mid(rh)], [s * rh, top(rh)]], 0.05);
    p.scroll(s * (rh + 0.17), mid(rh + 0.17) + 0.2, 0.17, s === 1 ? Math.PI : 0, 1.5, s === 1 ? 1 : -1, 0.04);
    const xs = [0, 1, 2, 3, 4].map((k) => s * (0.86 + k * 0.335));
    p.rings(xs, (x) => (mid(x) + top(x)) / 2, 0.15);
  }
  p.cresting(-rh, rh, top, 0.1);
  p.cresting(-G.clearHalf, -rh - 0.4, mid, 0.08);
  p.cresting(rh + 0.4, G.clearHalf, mid, 0.08);

  // Wreath and medallion: the highest point of the gate.
  const my = G.medallionTop - 0.72;
  p.laurel(-0.4, top(0) + 0.12, -1.6, top(1.6) + 0.14, 0.42, 9);
  p.laurel(0.4, top(0) + 0.12, 1.6, top(1.6) + 0.14, 0.42, 9);
  p.laurel(-0.5, top(0) + 0.3, -1.25, top(1.25) + 0.5, 0.3, 6);
  p.laurel(0.5, top(0) + 0.3, 1.25, top(1.25) + 0.5, 0.3, 6);
  g.save();
  g.beginPath();
  g.ellipse(p.X(0), p.Y(my), 0.6 * p.ppm, 0.7 * p.ppm, 0, 0, Math.PI * 2);
  g.clip();
  // Rays fanning from the star over a pierced ground; the longest point down.
  for (let k = 0; k < 44; k++) {
    const a = (k / 44) * Math.PI * 2;
    const len = 0.62 + 0.22 * Math.max(0, -Math.sin(a));
    p.line([[Math.cos(a) * 0.15, my + 0.16 + Math.sin(a) * 0.15], [Math.cos(a) * len, my + 0.16 + Math.sin(a) * len]], k % 2 ? 0.018 : 0.028);
  }
  g.restore();
  const star: Array<[number, number]> = [];
  for (let k = 0; k < 10; k++) {
    const a = Math.PI / 2 + (k / 10) * Math.PI * 2;
    const r = k % 2 ? 0.085 : 0.21;
    star.push([Math.cos(a) * r, my + 0.16 + Math.sin(a) * r]);
  }
  g.beginPath();
  star.forEach(([x, y], i) => (i ? g.lineTo(p.X(x), p.Y(y)) : g.moveTo(p.X(x), p.Y(y))));
  g.closePath();
  g.fillStyle = '#c4e6d8';
  g.fill();
  g.strokeStyle = BRONZE_DARK;
  g.lineWidth = 2.5;
  g.stroke();
  g.font = `700 ${Math.round(0.075 * p.ppm)}px Georgia, serif`;
  g.fillStyle = '#d5efe4';
  g.fillText('FIAT  LUX', p.X(0), p.Y(my - 0.2));
  // Egg-and-dart frame.
  p.stroke((c) => c.ellipse(p.X(0), p.Y(my), 0.6 * p.ppm, 0.7 * p.ppm, 0, 0, Math.PI * 2), 0.1);
  for (let k = 0; k < 40; k++) {
    const a = (k / 40) * Math.PI * 2;
    p.fill((c) => c.arc(p.X(Math.cos(a) * 0.6), p.Y(my + Math.sin(a) * 0.7), 0.02 * p.ppm, 0, Math.PI * 2), k % 2 ? BRONZE_LIGHT : BRONZE_DARK);
  }
  // Ribbon binding the wreath under the oval.
  p.line([[-0.3, my - 0.82], [0, my - 0.7], [0.3, my - 0.82]], 0.07);
  p.line([[-0.12, my - 0.74], [-0.24, my - 0.98]], 0.05);
  p.line([[0.12, my - 0.74], [0.24, my - 0.98]], 0.05);
  return { canvas: p.canvas, x0: p.x0, x1: p.x1, y0: p.y0, y1: p.y1 };
}

/** A side portal: two uprights and a two-tier flat lintel with a scroll ear at each top corner. */
function drawSide(): { canvas: HTMLCanvasElement; x0: number; x1: number; y0: number; y1: number } {
  const half = (G.outerPier - G.innerPier - G.pierWidth) / 2;
  const p = new BronzePainter(-half, 0.3, half, 5.0, 190);
  const inner = 0.85;
  const lintel = 3.0;
  p.upright(-half + 0.05, -inner, 0.4, lintel + 0.6);
  p.upright(inner, half - 0.05, 0.4, lintel + 0.6);
  // Lower tier: a scroll panel between the two rosette heads of the uprights.
  p.line([[-inner, lintel + 0.03], [inner, lintel + 0.03]], 0.07);
  p.line([[-half + 0.05, lintel + 0.6], [half - 0.05, lintel + 0.6]], 0.06);
  for (let x = -inner + 0.3; x < inner - 0.1; x += 0.42) {
    p.scroll(x, lintel + 0.37, 0.13, Math.PI, 1.4, -1, 0.034);
    p.scroll(x + 0.2, lintel + 0.25, 0.13, 0, 1.4, -1, 0.034);
  }
  // Upper tier: open rings.
  const ringY = lintel + 0.88;
  p.line([[-half + 0.05, lintel + 1.16], [half - 0.05, lintel + 1.16]], 0.07);
  p.line([[-half + 0.07, lintel + 0.6], [-half + 0.07, lintel + 1.16]], 0.06);
  p.line([[half - 0.07, lintel + 0.6], [half - 0.07, lintel + 1.16]], 0.06);
  p.rings([-3, -2, -1, 0, 1, 2, 3].map((k) => k * 0.335), () => ringY, 0.15);
  // Moulded cornice, leaf cresting and the corner ears.
  p.line([[-half + 0.02, lintel + 1.27], [half - 0.02, lintel + 1.27]], 0.1);
  p.cresting(-half + 0.3, half - 0.3, () => lintel + 1.33, 0.11);
  for (const s of [-1, 1] as const) p.scroll(s * (half - 0.17), lintel + 1.5, 0.17, s === 1 ? Math.PI : 0, 1.4, s === 1 ? 1 : -1, 0.045);
  return { canvas: p.canvas, x0: p.x0, x1: p.x1, y0: p.y0, y1: p.y1 };
}

function bronzeMaterial(canvas: HTMLCanvasElement): THREE.MeshStandardMaterial {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 16;
  return new THREE.MeshStandardMaterial({ map: texture, alphaTest: 0.4, roughness: 0.7, metalness: 0.05 });
}

// ---------------------------------------------------------------------------
// Stone
// ---------------------------------------------------------------------------
/** A square block with clipped corners, standing on y = 0. */
function chamfered(w: number, h: number, c: number): THREE.BufferGeometry {
  const a = w / 2;
  const s = new THREE.Shape();
  s.moveTo(-a + c, -a);
  s.lineTo(a - c, -a);
  s.lineTo(a, -a + c);
  s.lineTo(a, a - c);
  s.lineTo(a - c, a);
  s.lineTo(-a + c, a);
  s.lineTo(-a, a - c);
  s.lineTo(-a, -a + c);
  s.closePath();
  return new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false }).rotateX(-Math.PI / 2);
}

function pier(b: ModelBuilder, x: number): void {
  const w = G.pierWidth;
  b.box('stone', w + 0.16, 0.45, w + 0.16, x, 0, 0, GRANITE_DARK);
  // Five courses and a taller top course, with fine joints.
  const courses = [0.66, 0.66, 0.66, 0.66, 0.66, 0.97];
  let y = 0.45;
  courses.forEach((h, i) => {
    b.add('stone', chamfered(w, h - 0.012, 0.12), i % 2 ? GRANITE : shade(GRANITE, 0.985), x, y, 0);
    y += h;
  });
  b.box('stone', w - 0.06, y - 0.45, w - 0.06, x, 0.45, 0, shade(GRANITE, 0.72)); // the joints' shadow
  for (const s of [-1, 1]) {
    const zf = s * (w / 2 + 0.004);
    // Shallow sunk panels on the second and fourth courses.
    b.box('stone', w * 0.56, 0.44, 0.01, x, 0.45 + 0.66 + 0.11, zf, shade(GRANITE, 0.93));
    b.box('stone', w * 0.56, 0.44, 0.01, x, 0.45 + 0.66 * 3 + 0.11, zf, shade(GRANITE, 0.93));
    // White marble relief panel in the top course: a standing figure in a raised border.
    b.box('stone', 0.66, 1.06, 0.03, x, 3.67, zf, shade(MARBLE, 0.93));
    b.box('stone', 0.56, 0.96, 0.05, x, 3.72, zf, MARBLE);
    b.box('stone', 0.15, 0.56, 0.08, x, 3.86, zf, shade(MARBLE, 1.04));
    b.sphere('stone', 0.075, x, 4.5, zf + s * 0.02, shade(MARBLE, 1.04), 8);
    b.box('stone', 0.3, 0.09, 0.07, x, 4.26, zf, shade(MARBLE, 1.03));
  }
  // Leaf band, three flaring mouldings and the block the lamp stands on.
  b.box('stone', w + 0.05, 0.14, w + 0.05, x, y, 0, shade(GRANITE, 0.9));
  b.box('stone', w + 0.12, 0.1, w + 0.12, x, y + 0.14, 0, GRANITE);
  b.box('stone', w + 0.24, 0.11, w + 0.24, x, y + 0.24, 0, shade(GRANITE, 1.03));
  b.box('stone', w + 0.36, 0.12, w + 0.36, x, y + 0.35, 0, shade(GRANITE, 1.05));
  b.box('stone', w + 0.04, 0.1, w + 0.04, x, y + 0.47, 0, GRANITE);
  b.collideBox(x, 0, 0, w + 0.16, G.pierHeight, w + 0.16);

  // Lamp: four scrolled feet, a stem, a glass globe in bronze straps, a finial.
  const top = G.pierHeight;
  for (let k = 0; k < 4; k++) {
    const a = Math.PI / 4 + (k * Math.PI) / 2;
    b.box('metal', 0.1, 0.22, 0.46, x + Math.cos(a) * 0.3, top, Math.sin(a) * 0.3, BRONZE_DARK, { rotY: -a + Math.PI / 2 });
  }
  b.cylinder('metal', 0.1, 0.2, 0.3, x, top + 0.1, 0, BRONZE, 10);
  b.cylinder('metal', 0.07, 0.09, 0.18, x, top + 0.4, 0, BRONZE_DARK, 8);
  const gy = top + 0.58 + 0.475;
  b.add('metal', new THREE.TorusGeometry(0.485, 0.028, 6, 24).rotateX(Math.PI / 2), BRONZE, x, gy, 0);
  for (let k = 0; k < 2; k++) b.add('metal', new THREE.TorusGeometry(0.485, 0.02, 6, 24), BRONZE_DARK, x, gy, 0, { rotY: (k * Math.PI) / 2 });
  b.cylinder('metal', 0.03, 0.12, 0.2, x, gy + 0.46, 0, BRONZE, 8);
  b.sphere('metal', 0.06, x, gy + 0.7, 0, BRONZE_LIGHT, 8);
  b.cylinder('metal', 0, 0.03, 0.16, x, gy + 0.74, 0, BRONZE, 6);
}

const BALUSTER_PROFILE = [
  [0.085, 0], [0.085, 0.05], [0.055, 0.08], [0.09, 0.2], [0.075, 0.3], [0.045, 0.4], [0.06, 0.48], [0.085, 0.52], [0.085, 0.56],
].map(([r, y]) => new THREE.Vector2(r, y));

/** A classical balustrade along a line of points given at foot level. Dies stand at the points. */
function balustrade(b: ModelBuilder, pts: Array<[number, number, number]>, collide = true): void {
  for (let i = 0; i < pts.length; i++) {
    const [x, y, z] = pts[i];
    b.box('stone', 0.52, 1.04, 0.52, x, y, z, GRANITE);
    b.box('stone', 0.6, 0.08, 0.6, x, y + 1.04, z, shade(GRANITE, 1.05));
    if (i === pts.length - 1) break;
    const [x1, y1, z1] = pts[i + 1];
    const dx = x1 - x;
    const dy = y1 - y;
    const dz = z1 - z;
    const run = Math.hypot(dx, dz);
    const len = Math.hypot(run, dy);
    const place = { rotY: Math.atan2(dx, dz), rotX: -Math.atan2(dy, run) };
    const mx = (x + x1) / 2;
    const my = (y + y1) / 2;
    const mz = (z + z1) / 2;
    b.add('stone', new THREE.BoxGeometry(0.44, 0.2, len), GRANITE_DARK, mx, my + 0.1, mz, place);
    b.add('stone', new THREE.BoxGeometry(0.46, 0.16, len), shade(GRANITE, 1.04), mx, my + 0.86, mz, place);
    const n = Math.max(1, Math.round((run - 0.6) / 0.26));
    for (let k = 0; k < n; k++) {
      const t = (0.3 + ((run - 0.6) * (k + 0.5)) / n) / run;
      b.add('stone', new THREE.LatheGeometry(BALUSTER_PROFILE, 6), GRANITE, x + dx * t, y + dy * t + 0.2, z + dz * t);
    }
    if (collide) b.collide(ramp(x, y + 1.04, z, x1, y1 + 1.04, z1, 0.46, 1.04));
  }
}

const URN_PROFILE = [
  [0.0, 0], [0.34, 0], [0.34, 0.08], [0.16, 0.16], [0.13, 0.34], [0.3, 0.46], [0.5, 0.74], [0.56, 1.02], [0.5, 1.1], [0.62, 1.18], [0.62, 1.26], [0.5, 1.26], [0.0, 1.2],
].map(([r, y]) => new THREE.Vector2(r, y));

function urn(b: ModelBuilder, x: number, y: number, z: number): void {
  b.cylinder('stone', 0.5, 0.56, 0.16, x, y, z, GRANITE_DARK, 14);
  b.cylinder('stone', 0.46, 0.46, 0.86, x, y + 0.16, z, GRANITE, 14);
  b.cylinder('stone', 0.54, 0.5, 0.12, x, y + 1.02, z, shade(GRANITE, 1.04), 14);
  b.add('stone', new THREE.LatheGeometry(URN_PROFILE, 12), shade(GRANITE, 0.98), x, y + 1.14, z);
  b.collideBox(x, y, z, 1.1, 2.4, 1.1);
}

function buildGate(): ModelBuilder {
  const b = new ModelBuilder(SATHER_GATE.x, heightAt(SATHER_GATE.x, SATHER_GATE.z + 1.5), SATHER_GATE.z, 0);
  const half = G.innerPier - G.pierWidth / 2;
  for (const s of [-1, 1]) {
    pier(b, s * G.innerPier);
    pier(b, s * G.outerPier);
    // Rounded granite blocks the bronze uprights stand on.
    b.box('stone', 0.66, 0.45, 0.5, s * (G.clearHalf + 0.3), 0, 0, GRANITE);
    b.box('stone', 0.56, 0.4, 0.46, s * (G.innerPier + G.pierWidth / 2 + 0.3), 0, 0, GRANITE);
    b.box('stone', 0.56, 0.4, 0.46, s * (G.outerPier - G.pierWidth / 2 - 0.3), 0, 0, GRANITE);
    // Narrow bronze shoes and collars at arm's length on the main uprights.
    for(const x of [G.clearHalf+.07,half-.07]) {
      b.box('metal',.16,.14,.22,s*x,.45,0,BRONZE_DARK);
      for(const y of [.59,1.3]) b.box('metal',.13,.05,.21,s*x,y,0,BRONZE_LIGHT);
    }
    // Solid bars give the flat bronze screens their thickness when seen edge-on.
    for (const x of [G.clearHalf + 0.02, half - 0.05]) b.box('metal', 0.07, G.archSpring - 0.45, 0.17, s * x, 0.45, 0, BRONZE_DARK);
    for (const x of [G.innerPier + G.pierWidth / 2 + 0.07, G.innerPier + G.pierWidth / 2 + 0.52, G.outerPier - G.pierWidth / 2 - 0.07, G.outerPier - G.pierWidth / 2 - 0.52]) {
      b.box('metal', 0.06, 3.2, 0.17, s * x, 0.4, 0, BRONZE_DARK);
    }
    b.box('metal', G.outerPier - G.innerPier - G.pierWidth, 0.1, 0.2, s * (G.innerPier + G.outerPier) / 2, 4.5, 0, BRONZE_DARK);
    b.box('metal', 1.74, 0.07, 0.17, s * (G.innerPier + G.outerPier) / 2, 3.0, 0, BRONZE_DARK);
    // Two short brackets tie each upright to its pier.
    b.box('metal', 0.14, 0.06, 0.06, s * (half - 0.02), 3.3, 0, BRONZE);
    b.box('metal', 0.14, 0.06, 0.06, s * (half - 0.02), 4.0, 0, BRONZE);
  }
  // The arch's chords as solid curved bars.
  const seg = 18;
  for (let k = 0; k < seg; k++) {
    const xa = -G.clearHalf + (2 * G.clearHalf * k) / seg;
    const xb = xa + (2 * G.clearHalf) / seg;
    for (const [off, t] of [[0, 0.08], [G.bandDepth, 0.06]] as const) {
      const ya = archLow(xa) + off;
      const yb = archLow(xb) + off;
      b.add('metal', new THREE.BoxGeometry(Math.hypot(xb - xa, yb - ya) + 0.01, t, 0.17), BRONZE_DARK, (xa + xb) / 2, (ya + yb) / 2, 0, { rotZ: Math.atan2(yb - ya, xb - xa) });
    }
  }

  // Balustrades run out from the outer piers and curve away to the south, ending in urns.
  for (const s of [-1, 1]) {
    const x0 = s * (G.outerPier + G.pierWidth / 2 + 0.3);
    const pts: Array<[number, number, number]> = [[x0, 0, 0], [x0 + s * 3.4, 0, 0]];
    const cx = x0 + s * 3.4;
    const r = 5.2;
    for (let k = 1; k <= 4; k++) {
      const a = (k / 4) * (Math.PI * 0.42);
      pts.push([cx + s * Math.sin(a) * r, 0, r - Math.cos(a) * r]);
    }
    // Follow the real ground along the curve.
    const placed = pts.map(([x, , z]) => {
      const w = b.toWorld(x, 0, z);
      return [x, heightAt(w.x, w.z) - b.originY, z] as [number, number, number];
    });
    balustrade(b, placed);
    const end = placed[placed.length - 1];
    urn(b, end[0] + s * 0.5, end[1], end[2] + 1.2);
  }
  return b;
}

/** Deck height above the gate's paving at a given distance north of the gate line. */
function deckY(north: number): number {
  return 0.02 + (SATHER_BRIDGE.rise * Math.max(0, north - SATHER_BRIDGE.start)) / (SATHER_BRIDGE.length - SATHER_BRIDGE.start);
}

function buildBridge(): ModelBuilder {
  const b = new ModelBuilder(SATHER_GATE.x, heightAt(SATHER_GATE.x, SATHER_GATE.z + 1.5), SATHER_GATE.z, 0);
  const half = SATHER_BRIDGE.width / 2;
  const s0 = SATHER_BRIDGE.start;
  const s1 = SATHER_BRIDGE.length;
  const y0 = deckY(s0);
  const y1 = deckY(s1);
  const run = s1 - s0;
  const len = Math.hypot(run, y1 - y0);
  const tilt = { rotX: Math.atan2(y1 - y0, run) };
  const midZ = -(s0 + s1) / 2;
  const midY = (y0 + y1) / 2;

  // Deck slab.
  b.add('stone', new THREE.BoxGeometry(SATHER_BRIDGE.width + 0.7, 0.8, len), GRANITE_DARK, 0, midY - 0.41, midZ, tilt);
  b.collide(ramp(0, y0, -s0, 0, y1, -s1, SATHER_BRIDGE.width + 0.7, 0.8));

  // Where the creek passes under the bridge.
  let creekNorth = 11;
  let bed = -3.6;
  for (const c of creekProfiles) {
    c.pts.forEach(([x, z], i) => {
      if (Math.abs(x - SATHER_GATE.x) < 1.5 && z < SATHER_GATE.z - 3 && z > SATHER_GATE.z - 26) {
        creekNorth = SATHER_GATE.z - z;
        bed = c.waterY[i] - b.originY - 0.3;
      }
    });
  }
  // Spandrel walls with one segmental arch over the creek.
  const wallShape = () => {
    const s = new THREE.Shape();
    s.moveTo(s0, bed - 1.5);
    s.lineTo(s1, bed - 1.5);
    s.lineTo(s1, y1 - 0.75);
    s.lineTo(s0, y0 - 0.75);
    s.closePath();
    const a = 6.4;
    const spring = bed + 0.9;
    const crown = deckY(creekNorth) - 1.25;
    const rise = Math.max(0.6, crown - spring);
    const r = (a * a) / (2 * rise) + rise / 2;
    const hole = new THREE.Path();
    hole.moveTo(creekNorth - a, bed - 1.2);
    hole.lineTo(creekNorth + a, bed - 1.2);
    hole.lineTo(creekNorth + a, spring);
    const half0 = Math.asin(a / r);
    hole.absarc(creekNorth, spring + rise - r, r, Math.PI / 2 - half0, Math.PI / 2 + half0, false);
    hole.lineTo(creekNorth - a, bed - 1.2);
    s.holes.push(hole);
    return s;
  };
  for (const s of [-1, 1]) {
    const geometry = new THREE.ExtrudeGeometry(wallShape(), { depth: 0.7, bevelEnabled: false, curveSegments: 14 }).translate(0, 0, -0.35);
    b.add('stone', geometry, shade(GRANITE_DARK, 0.92), s * (half + 0.0), 0, 0, { rotY: Math.PI / 2 });
  }

  // Balustrades down both sides, a die every sixth of the way.
  for (const s of [-1, 1]) {
    const pts: Array<[number, number, number]> = [];
    for (let k = 0; k <= 6; k++) {
      const north = s0 + 0.9 + ((run - 1.2) * k) / 6;
      pts.push([s * (half - 0.05), deckY(north), -north]);
    }
    balustrade(b, pts);
    // Lamp standards on the newels at the north end.
    const [x, y, z] = pts[pts.length - 1];
    b.cylinder('metal', 0.07, 0.11, 2.6, x, y + 1.12, z, BRONZE_DARK, 8);
    b.sphere('glow', 0.26, x, y + 3.95, z, '#fffdf4', 12);
    urn(b, s * (half + 0.9), deckY(s1) - 0.1, -s1 - 1.4);
  }
  return b;
}

/** Deck paving: grey concrete panels divided by red brick bands, brick along both edges. */
function drawDeck(width: number, length: number): THREE.CanvasTexture {
  const ppm = 36;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width * ppm);
  canvas.height = Math.round(length * ppm);
  const g = canvas.getContext('2d')!;
  g.fillStyle = '#a9a69d';
  g.fillRect(0, 0, canvas.width, canvas.height);
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 9000; i++) {
    g.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.06)';
    g.fillRect(rnd() * canvas.width, rnd() * canvas.height, 2 + rnd() * 3, 2 + rnd() * 3);
  }
  const brick = (x: number, y: number, w: number, h: number) => {
    g.fillStyle = '#9c4f3e';
    g.fillRect(x * ppm, y * ppm, w * ppm, h * ppm);
    g.strokeStyle = 'rgba(60,25,18,0.45)';
    g.lineWidth = 1;
    const bw = 0.2 * ppm;
    const bh = 0.1 * ppm;
    for (let yy = y * ppm; yy < (y + h) * ppm; yy += bh) {
      for (let xx = x * ppm - (Math.round(yy / bh) % 2) * bw * 0.5; xx < (x + w) * ppm; xx += bw) g.strokeRect(xx, yy, bw, bh);
    }
  };
  brick(0, 0, 1.5, length);
  brick(width - 1.5, 0, 1.5, length);
  for (const x of [-4.6, -2.3, 0, 2.3, 4.6]) brick(width / 2 + x - 0.17, 0, 0.34, length);
  for (let y = 0.2; y < length; y += 6.9) brick(1.5, y, width - 3, 0.34);
  g.strokeStyle = 'rgba(70,68,62,0.5)';
  g.lineWidth = 1.5;
  for (let y = 0; y < length; y += 1.72) {
    g.beginPath();
    g.moveTo(1.5 * ppm, y * ppm);
    g.lineTo((width - 1.5) * ppm, y * ppm);
    g.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 16;
  return texture;
}

export function SatherGate() {
  const parts = useMemo(() => {
    const baseY = heightAt(SATHER_GATE.x, SATHER_GATE.z + 1.5);
    const centre = drawCentre();
    const side = drawSide();
    const plane = (d: { x0: number; x1: number; y0: number; y1: number }) => new THREE.PlaneGeometry(d.x1 - d.x0, d.y1 - d.y0);

    // Deck paving, tilted with the deck.
    const s0 = SATHER_BRIDGE.start;
    const s1 = SATHER_BRIDGE.length;
    const run = s1 - s0;
    const rise = deckY(s1) - deckY(s0);
    const deckGeometry = new THREE.PlaneGeometry(SATHER_BRIDGE.width - 0.5, Math.hypot(run, rise)).rotateX(-Math.PI / 2);
    const deckMaterial = new THREE.MeshStandardMaterial({ map: drawDeck(SATHER_BRIDGE.width - 0.5, run), roughness: 0.93 });

    // Red brick apron in front of the gate, laid over the real ground.
    const apron = new MeshBuffer();
    addDrapedPolygon(apron, [[SATHER_GATE.x - 13.5, SATHER_GATE.z - 0.7], [SATHER_GATE.x + 13.5, SATHER_GATE.z - 0.7], [SATHER_GATE.x + 13.5, SATHER_GATE.z + 5.4], [SATHER_GATE.x - 13.5, SATHER_GATE.z + 5.4]], undefined, 0.05, SURFACE_TILE.brick);

    return {
      baseY,
      centre: { geometry: plane(centre), material: bronzeMaterial(centre.canvas), y: (centre.y0 + centre.y1) / 2 },
      side: { geometry: plane(side), material: bronzeMaterial(side.canvas), y: (side.y0 + side.y1) / 2 },
      deck: { geometry: deckGeometry, material: deckMaterial, y: (deckY(s0) + deckY(s1)) / 2 + 0.012, z: -(s0 + s1) / 2, tilt: Math.atan2(rise, run) },
      apron: { geometry: apron.toGeometry(), material: surfaceMaterial('brick', 10) },
      globe: new THREE.SphereGeometry(0.475, 20, 14),
      glass: new THREE.MeshStandardMaterial({ color: '#b8c4c4', roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.38 }),
    };
  }, []);
  const sideX = (G.innerPier + G.outerPier) / 2;
  const globeY = G.pierHeight + 0.58 + 0.475;

  return (
    <group name="sather-gate">
      <LandmarkModel name="sather-gate-masonry" build={buildGate} />
      <LandmarkModel name="sather-bridge" build={buildBridge} />
      <mesh geometry={parts.apron.geometry} material={parts.apron.material} receiveShadow />
      <group position={[SATHER_GATE.x, parts.baseY, SATHER_GATE.z]}>
        <mesh geometry={parts.deck.geometry} material={parts.deck.material} position={[0, parts.deck.y, parts.deck.z]} rotation={[parts.deck.tilt, 0, 0]} receiveShadow />
        {/*
          Each bronze screen is two layers a hand's width apart, one facing south and one
          facing north, so the lettering reads the right way round from both sides.
        */}
        {[0, Math.PI].map((turn) => (
          <group key={turn} rotation={[0, turn, 0]}>
            <mesh geometry={parts.centre.geometry} material={parts.centre.material} position={[0, parts.centre.y, 0.075]} castShadow={turn === 0} />
            <mesh geometry={parts.side.geometry} material={parts.side.material} position={[sideX, parts.side.y, 0.075]} castShadow={turn === 0} />
            <mesh geometry={parts.side.geometry} material={parts.side.material} position={[-sideX, parts.side.y, 0.075]} castShadow={turn === 0} />
          </group>
        ))}
        {/* Cut into the south faces of the inner piers (read from photographs). */}
        {(
          [
            [-G.innerPier, ['ERECTED BY', 'JANE K SATHER', 'MDCCCCVIIII']],
            [G.innerPier, ['IN MEMORY OF', 'PEDER SATHER', '1810 - 1886']],
          ] as const
        ).map(([x, lines]) =>
          lines.map((text, i) => (
            <Inscription key={text} text={text} position={[x, 2.14 - i * 0.19, G.pierWidth / 2 + 0.012]} rotY={0} width={i === 1 ? 0.9 : 0.72} height={i === 1 ? 0.13 : 0.1} color="#7d786c" spacing={0.16} />
          )),
        )}
        {[-G.outerPier, -G.innerPier, G.innerPier, G.outerPier].map((x) => (
          <mesh key={x} geometry={parts.globe} material={parts.glass} position={[x, globeY, 0]} />
        ))}
      </group>
    </group>
  );
}
