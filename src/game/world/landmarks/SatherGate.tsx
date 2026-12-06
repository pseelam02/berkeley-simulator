import { useMemo } from 'react';
import * as THREE from 'three';
import { ramp } from '../../physics/StaticColliders';
import { SATHER_BRIDGE } from '../sites';
import { heightAt } from '../terrain/heightfield';
import { LandmarkModel } from './LandmarkModel';
import { ModelBuilder, shade } from './ModelBuilder';

const GRANITE = '#ddd6c6';
const GRANITE_DARK = '#c4bcab';
const BRONZE = '#4a8272';
const BRONZE_DARK = '#2c5a4e';

/** Width and vertical extent (metres) of the bronze work over the central opening. */
const ARCH = { halfWidth: 2.95, bottom: 3.9, top: 8.95 };
const SIDE = { width: 2.6, bottom: 3.45, top: 5.55 };

/**
 * The bronze work over the roadway, drawn as line art with transparency:
 * two elliptical arches joined by pickets, the SATHER GATE name plate, scrolls
 * and the wreath-and-star crest. One textured quad stands in for thousands of
 * polygons of ironwork.
 */
function drawArch(): HTMLCanvasElement {
  const ppm = 176;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(ARCH.halfWidth * 2 * ppm);
  canvas.height = Math.round((ARCH.top - ARCH.bottom) * ppm);
  const g = canvas.getContext('2d')!;
  const X = (x: number) => (x + ARCH.halfWidth) * ppm;
  const Y = (y: number) => (ARCH.top - y) * ppm;
  g.lineCap = 'round';
  g.lineJoin = 'round';

  // Every stroke is drawn twice: a dark body and a lighter top edge, for a cast-metal look.
  const stroke = (path: () => void, width: number) => {
    path();
    g.strokeStyle = BRONZE_DARK;
    g.lineWidth = width * ppm;
    g.stroke();
    path();
    g.strokeStyle = BRONZE;
    g.lineWidth = width * ppm * 0.62;
    g.stroke();
    path();
    g.strokeStyle = '#7fb5a3';
    g.lineWidth = Math.max(1.5, width * ppm * 0.16);
    g.stroke();
  };
  const arc = (cy: number, rx: number, ry: number) => () => {
    g.beginPath();
    g.ellipse(X(0), Y(cy), rx * ppm, ry * ppm, 0, Math.PI, Math.PI * 2);
  };
  const line = (x0: number, y0: number, x1: number, y1: number) => () => {
    g.beginPath();
    g.moveTo(X(x0), Y(y0));
    g.lineTo(X(x1), Y(y1));
  };
  const scroll = (cx: number, cy: number, r: number, turns: number, flip: number, start = 0) => () => {
    g.beginPath();
    for (let i = 0; i <= 60; i++) {
      const t = i / 60;
      const a = start + t * turns * Math.PI * 2 * flip;
      const rr = r * (1 - t * 0.82);
      const px = X(cx + Math.cos(a) * rr);
      const py = Y(cy + Math.sin(a) * rr);
      if (i === 0) g.moveTo(px, py);
      else g.lineTo(px, py);
    }
  };

  const rx = 2.83;
  const lower = { cy: 4.3, ry: 1.75 };
  const upper = { cy: 5.75, ry: 1.65 };

  // Pickets between the two arches.
  for (let deg = 9; deg <= 171; deg += 4.5) {
    const a = (deg * Math.PI) / 180;
    const x = Math.cos(a) * rx;
    stroke(line(x, lower.cy + Math.sin(a) * lower.ry, x, upper.cy + Math.sin(a) * upper.ry), 0.035);
  }
  stroke(arc(lower.cy, rx, lower.ry), 0.17);
  stroke(arc(upper.cy, rx, upper.ry), 0.14);
  stroke(arc(lower.cy - 0.02, rx - 0.27, lower.ry - 0.25), 0.05);
  for (const s of [-1, 1]) {
    stroke(line(s * rx, ARCH.bottom + 0.05, s * rx, upper.cy), 0.16);
    stroke(scroll(s * 2.33, 4.62, 0.33, 1.6, s, s > 0 ? Math.PI : 0), 0.05);
    stroke(scroll(s * 1.72, 5.42, 0.26, 1.5, -s, s > 0 ? 0 : Math.PI), 0.045);
  }

  // Name plate.
  const plate = { x: 1.95, y0: 6.2, y1: 6.86 };
  g.fillStyle = '#1f433a';
  g.beginPath();
  g.roundRect(X(-plate.x), Y(plate.y1), plate.x * 2 * ppm, (plate.y1 - plate.y0) * ppm, 10);
  g.fill();
  g.lineWidth = 7;
  g.strokeStyle = BRONZE;
  g.stroke();
  g.lineWidth = 2;
  g.strokeStyle = '#86bcaa';
  g.stroke();
  g.fillStyle = '#d9f0e6';
  g.font = `700 ${Math.round(0.4 * ppm)}px Georgia, 'Times New Roman', serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  // Spread the letters like the cast inscription.
  const text = 'SATHER GATE';
  const spacing = 0.315 * ppm;
  const startX = X(0) - (spacing * (text.length - 1)) / 2;
  for (let i = 0; i < text.length; i++) g.fillText(text[i], startX + i * spacing, Y((plate.y0 + plate.y1) / 2) + 3);

  // Scrolls filling the head of the arch, and the crest above it.
  for (const s of [-1, 1]) {
    stroke(scroll(s * 0.62, 7.08, 0.2, 1.4, s, s > 0 ? Math.PI : 0), 0.04);
    stroke(scroll(s * 1.28, 7.0, 0.17, 1.3, -s, s > 0 ? 0 : Math.PI), 0.04);
    stroke(
      () => {
        g.beginPath();
        g.moveTo(X(s * 1.35), Y(7.3));
        g.quadraticCurveTo(X(s * 1.0), Y(8.25), X(s * 0.5), Y(8.1));
      },
      0.06,
    );
    stroke(scroll(s * 0.95, 7.72, 0.19, 1.4, s, s > 0 ? Math.PI * 0.5 : Math.PI * 0.5), 0.04);
  }
  stroke(() => {
    g.beginPath();
    g.arc(X(0), Y(8.08), 0.5 * ppm, 0, Math.PI * 2);
  }, 0.1);
  g.fillStyle = '#9fd0be';
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const r = (i % 2 ? 0.14 : 0.33) * ppm;
    g.lineTo(X(0) + Math.cos(a) * r, Y(8.08) + Math.sin(a) * r);
  }
  g.closePath();
  g.fill();
  stroke(line(0, 8.58, 0, 8.86), 0.07);
  return canvas;
}

/** Bronze grille over each pedestrian opening. */
function drawSidePanel(): HTMLCanvasElement {
  const ppm = 176;
  const w = SIDE.width;
  const h = SIDE.top - SIDE.bottom;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(w * ppm);
  canvas.height = Math.round(h * ppm);
  const g = canvas.getContext('2d')!;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  const P = (x: number, y: number): [number, number] => [x * ppm, (h - y) * ppm];
  const stroke = (pts: Array<[number, number]>, width: number, closed = false) => {
    for (const [color, k] of [[BRONZE_DARK, 1], [BRONZE, 0.62], ['#7fb5a3', 0.16]] as const) {
      g.beginPath();
      pts.forEach(([x, y], i) => {
        const [px, py] = P(x, y);
        if (i) g.lineTo(px, py);
        else g.moveTo(px, py);
      });
      if (closed) g.closePath();
      g.strokeStyle = color;
      g.lineWidth = Math.max(1.5, width * ppm * k);
      g.stroke();
    }
  };
  stroke([[0.07, 0.4], [w - 0.07, 0.4], [w - 0.07, h - 0.08], [0.07, h - 0.08]], 0.12, true);
  stroke([[0.07, 1.02], [w - 0.07, 1.02]], 0.07);
  for (let x = 0.3; x < w - 0.2; x += 0.2) stroke([[x, 1.05], [x, h - 0.12]], 0.03);
  // Lattice in the lower band with a medallion in the middle.
  for (let x = 0.07; x < w - 0.3; x += 0.41) {
    stroke([[x, 0.43], [x + 0.41, 0.99]], 0.035);
    stroke([[x + 0.41, 0.43], [x, 0.99]], 0.035);
  }
  const ring: Array<[number, number]> = [];
  for (let i = 0; i <= 24; i++) ring.push([w / 2 + Math.cos((i / 24) * Math.PI * 2) * 0.24, 0.71 + Math.sin((i / 24) * Math.PI * 2) * 0.24]);
  g.fillStyle = '#1f433a';
  g.beginPath();
  g.arc(...P(w / 2, 0.71), 0.24 * ppm, 0, Math.PI * 2);
  g.fill();
  stroke(ring, 0.06);
  // Drop pickets under the frame.
  for (let x = 0.2; x < w - 0.1; x += 0.2) stroke([[x, 0.4], [x, 0.14 + 0.1 * Math.abs(Math.sin(x * 7))]], 0.03);
  return canvas;
}

function ornamentMaterial(canvas: HTMLCanvasElement): THREE.MeshStandardMaterial {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return new THREE.MeshStandardMaterial({ map: texture, alphaTest: 0.45, roughness: 0.6, metalness: 0.15 });
}

function pylon(b: ModelBuilder, x: number, width: number, depth: number, height: number, globe: number): void {
  const shaftTop = height - 0.6;
  b.solidBox('stone', width + 0.34, 0.55, depth + 0.34, x, 0, 0, GRANITE_DARK);
  b.box('stone', width, shaftTop - 0.55, depth, x, 0.55, 0, GRANITE);
  b.collideBox(x, 0.55, 0, width, height - 0.55, depth);
  for (const side of [-1, 1]) {
    // Recessed panel and a pale relief plaque on the faces that look along the road.
    b.box('stone', width * 0.62, shaftTop - 2.6, 0.05, x, 1.25, side * (depth / 2 + 0.005), shade(GRANITE, 0.9));
    b.box('stone', width * 0.56, width * 0.56, 0.07, x, shaftTop - 1.25, side * (depth / 2 + 0.01), '#efeadf');
  }
  b.box('stone', width + 0.42, 0.3, depth + 0.42, x, shaftTop, 0, GRANITE);
  b.box('stone', width + 0.14, 0.3, depth + 0.14, x, shaftTop + 0.3, 0, shade(GRANITE, 1.04));
  // Lamp: bronze stem and collar under a glass globe.
  b.cylinder('metal', 0.07, 0.13, 0.42, x, height, 0, BRONZE_DARK, 8);
  b.cylinder('metal', 0.2, 0.1, 0.12, x, height + 0.38, 0, BRONZE, 10);
  b.sphere('glow', globe, x, height + 0.46 + globe, 0, '#fffdf4', 14);
}

function buildGate(): ModelBuilder {
  const b = new ModelBuilder(0, 0, 0, 0);
  for (const s of [-1, 1]) {
    pylon(b, s * 3.75, 1.6, 1.7, 6.35, 0.36);
    pylon(b, s * 7.85, 1.4, 1.5, 5.55, 0.32);
    // Bronze beam carrying the side grille.
    b.box('metal', 2.62, 0.14, 0.18, s * 5.85, SIDE.top - 0.02, 0, BRONZE_DARK);
    // Low wall running out from the gate, ending in a small pier.
    b.solidBox('stone', 2.5, 1.1, 0.5, s * 9.8, 0, -0.15, GRANITE);
    b.box('stone', 2.6, 0.14, 0.62, s * 9.8, 1.1, -0.15, shade(GRANITE, 1.04));
    b.solidBox('stone', 0.75, 1.5, 0.75, s * 11.35, 0, -0.15, GRANITE_DARK);
    b.pyramid('stone', 0.85, 0.3, s * 11.35, 1.5, -0.15, GRANITE, 0.4);
  }
  return b;
}

function buildBridge(): ModelBuilder {
  const b = new ModelBuilder(0, 0, 0, 0);
  const z0 = SATHER_BRIDGE.zSouth;
  const z1 = SATHER_BRIDGE.zNorth;
  const y0 = 0.02;
  const y1 = heightAt(0, z1 - 1.5) + 0.06;
  const run = z0 - z1;
  const length = Math.hypot(run, y1 - y0);
  const pitch = Math.atan2(y1 - y0, run);
  const yAt = (z: number) => y0 + ((y1 - y0) * (z0 - z)) / run;
  const midZ = (z0 + z1) / 2;
  const midY = (y0 + y1) / 2;
  const half = SATHER_BRIDGE.width / 2;
  const tilt = { rotX: pitch };

  // Deck: stone slab with a paved top.
  b.add('stone', new THREE.BoxGeometry(SATHER_BRIDGE.width + 0.5, 0.85, length), GRANITE_DARK, 0, midY - 0.43, midZ, tilt);
  b.add('paving', new THREE.BoxGeometry(SATHER_BRIDGE.width - 0.9, 0.04, length), '#ffffff', 0, midY + 0.01, midZ, tilt);
  b.collide(ramp(0, y0, z0, 0, y1, z1, SATHER_BRIDGE.width + 0.5, 0.85));

  // Abutments on each bank; the creek runs through the open span between them.
  for (const [za, zb] of [[z0, z0 - 5.6], [z1 + 6.2, z1]] as const) {
    const zc = (za + zb) / 2;
    const top = yAt(zc) - 0.8;
    b.solidBox('stone', SATHER_BRIDGE.width + 0.5, 5.2, Math.abs(za - zb), 0, top - 5.2, zc, shade(GRANITE_DARK, 0.92));
  }

  // Balustrades.
  for (const s of [-1, 1]) {
    const x = s * (half - 0.05);
    b.add('stone', new THREE.BoxGeometry(0.46, 0.2, length), GRANITE, x, midY + 0.1, midZ, tilt);
    b.add('stone', new THREE.BoxGeometry(0.5, 0.2, length), shade(GRANITE, 1.05), x, midY + 1.02, midZ, tilt);
    for (let z = z0 - 0.5; z > z1 + 0.3; z -= 0.44) b.box('stone', 0.14, 0.74, 0.14, x, yAt(z) + 0.2, z, shade(GRANITE, 0.97));
    for (let z = z0 - 0.3; z > z1 - 0.1; z -= (run - 0.6) / 5) {
      b.box('stone', 0.6, 1.3, 0.6, x, yAt(z), z, GRANITE);
      b.pyramid('stone', 0.7, 0.2, x, yAt(z) + 1.3, z, GRANITE_DARK, 0.5);
    }
    b.collide(ramp(x, y0 + 1.15, z0, x, y1 + 1.15, z1, 0.5, 1.15));
  }
  return b;
}

/** Sather Gate and the bridge over Strawberry Creek behind it. */
export function SatherGate() {
  const ornaments = useMemo(() => {
    const arch = ornamentMaterial(drawArch());
    const side = ornamentMaterial(drawSidePanel());
    const archGeometry = new THREE.PlaneGeometry(ARCH.halfWidth * 2, ARCH.top - ARCH.bottom);
    const sideGeometry = new THREE.PlaneGeometry(SIDE.width, SIDE.top - SIDE.bottom);
    return { arch, side, archGeometry, sideGeometry };
  }, []);
  const archY = (ARCH.top + ARCH.bottom) / 2;
  const sideY = (SIDE.top + SIDE.bottom) / 2;

  return (
    <group name="sather-gate">
      <LandmarkModel name="sather-gate-masonry" build={buildGate} />
      <LandmarkModel name="sather-bridge" build={buildBridge} />
      {/*
        Two layers a hand's width apart give the flat ironwork some depth. One
        faces south and one faces north, so the lettering reads the right way
        round from both sides of the gate.
      */}
      {[0, Math.PI].map((turn) => (
        <group key={turn} rotation={[0, turn, 0]}>
          <mesh geometry={ornaments.archGeometry} material={ornaments.arch} position={[0, archY, 0.09]} castShadow={turn === 0} />
          <mesh geometry={ornaments.sideGeometry} material={ornaments.side} position={[5.85, sideY, 0.09]} castShadow={turn === 0} />
          <mesh geometry={ornaments.sideGeometry} material={ornaments.side} position={[-5.85, sideY, 0.09]} castShadow={turn === 0} />
        </group>
      ))}
    </group>
  );
}
