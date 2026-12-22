/**
 * Upper Sproul Plaza: the banded paving, Ludwig's Fountain, the kerb walls of the
 * Sproul Hall lawns and the plaza's fixed furniture.
 *
 * Layout and levels are measured (LiDAR intensity, the aerial photograph, map data);
 * appearance follows the photographs in research/buildings/sproul-plaza/references.
 * What is estimated is said so where it is defined.
 */
import { useMemo } from 'react';
import * as THREE from 'three';
import { SURFACE_TILE, surfaceMaterial, type SurfaceKey } from '../campus/surfaceTextures';
import type { Pt } from '../data/types';
import { circleRing, mulberry32, rectRing } from '../geo';
import { MeshBufferSet } from '../meshBuffer';
import { FREE_SPEECH_MONUMENT, LUDWIGS_FOUNTAIN, SPROUL, SPROUL_KERBS, SPROUL_ZONES } from '../sites';
import { addDrapedPolygon } from '../surfaces';
import { heightAt, padHeight } from '../terrain/heightfield';
import { LandmarkModel } from './LandmarkModel';
import { ModelBuilder, shade } from './ModelBuilder';

const CONCRETE = '#b9b3a6';
const IRON = '#1d2422';
const BLUE = '#003262';
const GOLD = '#FDB515';

/** A strip of the given width from a to b. */
function strip(a: Pt, b: Pt, width: number): Pt[] {
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const len = Math.hypot(dx, dz) || 1;
  const nx = (-dz / len) * (width / 2);
  const nz = (dx / len) * (width / 2);
  return [
    [a[0] + nx, a[1] + nz],
    [b[0] + nx, b[1] + nz],
    [b[0] - nx, b[1] - nz],
    [a[0] - nx, a[1] - nz],
  ];
}

function buildPaving(): Array<{ key: SurfaceKey; geometry: THREE.BufferGeometry; material: THREE.Material }> {
  const set = new MeshBufferSet<SurfaceKey>();
  const drape = (key: SurfaceKey, ring: Pt[], lift = 0.035, holes?: Pt[][]) => addDrapedPolygon(set.get(key), ring, holes, lift, SURFACE_TILE[key]);
  const f = LUDWIGS_FOUNTAIN;
  // Nothing is laid under the fountain's basin.
  const basin = [circleRing(f.x, f.z, f.radius - 0.3, 40)];

  // Dark under the trees, light in the open: brick, dark pavers, brick, dark pavers, brick.
  drape('darkpavers', SPROUL_ZONES.northGrove);
  drape('darkpavers', SPROUL_ZONES.southGrove);
  drape('brick', SPROUL_ZONES.centre, 0.035, basin);
  drape('brick', SPROUL_ZONES.forecourt);
  drape('concrete', SPROUL_ZONES.cafeTerrace);

  // Pale concrete bands divide the brick square into panels.
  const [zn, zs] = SPROUL.centre;
  const [ux, uz] = SPROUL.unionCorner;
  // (Bands that would run through the fountain stop at the dark paving round it.)
  const gap = f.darkRing - 0.3;
  for (const x of SPROUL.bandX) {
    const end = x < ux ? uz : zs;
    if (Math.abs(x - f.x) < gap) {
      drape('band', strip([x, zn], [x, f.z - gap], 0.45), 0.04);
      drape('band', strip([x, f.z + gap], [x, end], 0.45), 0.04);
    } else drape('band', strip([x, zn], [x, end], 0.45), 0.04);
  }
  for (const z of SPROUL.bandZ) {
    const start = z > uz ? ux : SPROUL.centreWest;
    if (Math.abs(z - f.z) < gap) {
      drape('band', strip([start, z], [f.x - gap, z], 0.45), 0.04);
      drape('band', strip([f.x + gap, z], [13.3, z], 0.45), 0.04);
    } else drape('band', strip([start, z], [13.3, z], 0.45), 0.04);
  }
  // The two middle columns of panels are crossed by thin diagonal bands.
  for (let i = 2; i < 4; i++) {
    for (let k = 0; k < SPROUL.bandZ.length - 1; k++) {
      const x0 = SPROUL.bandX[i];
      const x1 = SPROUL.bandX[i + 1];
      const z0 = SPROUL.bandZ[k];
      const z1 = SPROUL.bandZ[k + 1];
      drape('band', strip([x0, z0], [x1, z1], 0.2), 0.04);
      drape('band', strip([x1, z0], [x0, z1], 0.2), 0.04);
    }
  }
  // The Free Speech Monument sits in a concrete panel on one of the grid's crossings.
  const m = FREE_SPEECH_MONUMENT;
  drape('band', rectRing(m.x - 1.25, m.z - 1.25, m.x + 1.25, m.z + 1.25), 0.045);
  // A band of grey paving carries the bollards across the Bancroft entrance.
  drape('band', strip([SPROUL.west, SPROUL.forecourt[0] + 0.4], [SPROUL.east + 0.6, SPROUL.forecourt[0] + 0.4], 0.9), 0.04);
  // Dark paving rings the fountain.
  drape('asphalt', circleRing(f.x, f.z, f.darkRing, 40), 0.05, basin);

  const layers: Partial<Record<SurfaceKey, number>> = { darkpavers: 8, brick: 8, concrete: 8, band: 9, asphalt: 10 };
  return set.entries().map(([key, geometry]) => ({ key, geometry, material: surfaceMaterial(key, layers[key] ?? 8) }));
}

function buildFountain(): ModelBuilder {
  const f = LUDWIGS_FOUNTAIN;
  const b = new ModelBuilder(f.x, padHeight('ludwigs-fountain'), f.z, 0);
  const R = f.radius;
  const inner = R - 0.85;
  const band = (r0: number, y0: number, r1: number, y1: number) => new THREE.LatheGeometry([new THREE.Vector2(r0, y0), new THREE.Vector2(r1, y1)], 56);
  // A broad flat-topped rim of exposed-aggregate concrete on a recessed dark base, so it seems to float.
  b.add('stone', band(R - 0.22, 0, R - 0.22, 0.13), shade(CONCRETE, 0.45));
  b.add('stone', band(R - 0.22, 0.13, R, 0.13), shade(CONCRETE, 0.6));
  b.add('stone', band(R, 0.13, R, f.rimHeight), CONCRETE);
  b.add('stone', band(R, f.rimHeight, inner, f.rimHeight), shade(CONCRETE, 1.06));
  b.add('stone', band(inner, f.rimHeight, inner, 0.05), shade(CONCRETE, 0.85));
  // Basin floor (painted blue) and shallow water.
  b.cylinder('stone', inner, inner, 0.05, 0, 0.02, 0, '#3f7fae', 56);
  b.cylinder('glass', inner - 0.02, inner - 0.02, 0.02, 0, 0.24, 0, '#5aa5cf', 56);
  // Five foam jets in a loose cluster.
  const rng = mulberry32(7);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.4;
    const r = i === 0 ? 0 : 0.75 + rng() * 0.25;
    const h = i === 0 ? 1.9 : 1.3 + rng() * 0.4;
    b.cylinder('glass', 0.035, 0.13, h, Math.cos(a) * r, 0.24, Math.sin(a) * r, '#f1fbff', 7);
    b.cylinder('glass', 0.22, 0.3, 0.07, Math.cos(a) * r, 0.24, Math.sin(a) * r, '#e8f6fb', 9);
  }
  b.collide({ type: 'cylinder', x: 0, y: f.rimHeight / 2, z: 0, halfHeight: f.rimHeight / 2, radius: R });
  return b;
}

/** Lamp standard with a glazed lantern head, as used around the plaza (about 4 m tall). */
function lamp(b: ModelBuilder, x: number, z: number): void {
  const y = heightAt(x, z);
  b.cylinder('metal', 0.11, 0.15, 0.5, x, y, z, IRON, 8);
  b.cylinder('metal', 0.05, 0.075, 3.0, x, y + 0.5, z, IRON, 8);
  b.box('metal', 0.4, 0.06, 0.4, x, y + 3.5, z, IRON);
  b.box('glow', 0.3, 0.46, 0.3, x, y + 3.56, z, '#fff3d6');
  b.pyramid('metal', 0.5, 0.26, x, y + 4.02, z, IRON);
  b.sphere('metal', 0.05, x, y + 4.3, z, IRON, 6);
  b.collide({ type: 'cylinder', x, y: y + 1.8, z, halfHeight: 1.8, radius: 0.12 });
}

function buildEdges(): ModelBuilder {
  const b = new ModelBuilder(0, 0, 0, 0);
  // Low concrete kerb walls holding the raised lawns on the east side.
  const x = SPROUL.east + 0.2;
  for (const [z0, z1] of SPROUL_KERBS) {
    const n = Math.max(1, Math.round((z1 - z0) / 3));
    const step = (z1 - z0) / n;
    let low = Infinity;
    let high = -Infinity;
    for (let i = 0; i < n; i++) {
      const zc = z0 + (i + 0.5) * step;
      const paving = heightAt(SPROUL.east - 1.8, zc);
      b.box('stone', 0.4, 1.05, step + 0.02, x, paving - 0.55, zc, i % 2 ? CONCRETE : shade(CONCRETE, 0.97));
      b.box('stone', 0.46, 0.05, step + 0.02, x, paving + 0.5, zc, shade(CONCRETE, 1.08));
      low = Math.min(low, paving);
      high = Math.max(high, paving);
    }
    b.collideBox(x, low - 0.5, (z0 + z1) / 2, 0.4, high - low + 1.05, z1 - z0);
  }
  // Lamp standards on the lawn edge behind the kerb. Spacing is estimated from photographs.
  for (const z of [18, 36, 54, 108, 126, 144]) lamp(b, SPROUL.east + 1.3, z);
  return b;
}

/** Student-group tables under the trees of the north grove (an ordinary term day): [x, z, facing]. */
const TABLES: Array<[number, number, number]> = [
  [-7.4, 27, Math.PI / 2],
  [-7.4, 34.2, Math.PI / 2],
  [-7.4, 49, Math.PI / 2],
  [9.2, 28, -Math.PI / 2],
  [9.2, 42, -Math.PI / 2],
  [9.2, 56.5, -Math.PI / 2],
];

function buildFurniture(): ModelBuilder {
  const b = new ModelBuilder(0, 0, 0, 0);

  TABLES.forEach(([x, z, facing], i) => {
    const y = heightAt(x, z);
    const cloth = i % 2 ? BLUE : GOLD;
    const placement = { rotY: facing };
    b.box('stone', 1.8, 0.72, 0.74, x, y, z, cloth, placement);
    b.box('stone', 1.86, 0.03, 0.8, x, y + 0.72, z, shade(cloth, 1.12), placement);
    // A tri-fold display board standing on the table.
    b.box('stone', 1.1, 0.7, 0.04, x - Math.sin(facing) * 0.2, y + 0.75, z - Math.cos(facing) * 0.2, '#f3efe6', placement);
    b.collideBox(x, y, z, 1.8, 0.75, 0.74, facing);
  });

  // Bollards across the Bancroft entrance (the line is mapped; the spacing is estimated).
  const zb = SPROUL.forecourt[0] + 0.4;
  for (let x = -8.1; x <= 14.75; x += 1.9) {
    const y = heightAt(x, zb);
    b.cylinder('metal', 0.085, 0.1, 0.95, x, y, zb, IRON, 10);
    b.sphere('metal', 0.095, x, y + 0.95, zb, IRON, 8);
    b.collide({ type: 'cylinder', x, y: y + 0.5, z: zb, halfHeight: 0.5, radius: 0.12 });
  }

  // Notice boards with small blue pitched roofs, between the trees of the south grove (mapped).
  for (const [x, z] of [[5.4, 110.5], [5.6, 118.1]] as const) {
    const y = heightAt(x, z);
    for (const s of [-1, 1]) b.box('metal', 0.09, 2.45, 0.09, x, y, z + s * 0.72, '#6b5a45');
    b.box('stone', 0.08, 1.25, 1.36, x, y + 0.95, z, '#e9e2cf');
    // Flyers.
    const rng = mulberry32(Math.round(z));
    for (let k = 0; k < 9; k++) {
      const hue = ['#f4d35e', '#ee964b', '#7fb7be', '#f6f4ef', '#d95d39', '#9bc53d'][Math.floor(rng() * 6)];
      for (const side of [-1, 1]) b.box('stone', 0.012, 0.3, 0.24, x + side * 0.047, y + 1.0 + Math.floor(k / 3) * 0.39, z - 0.42 + (k % 3) * 0.42, hue);
    }
    const roof = new THREE.CylinderGeometry(0.62, 0.62, 1.7, 3, 1);
    roof.rotateX(Math.PI / 2);
    roof.rotateZ(Math.PI / 2);
    roof.scale(1, 0.55, 1);
    b.add('metal', roof, '#2b4f86', x, y + 2.62, z);
    b.collideBox(x, y, z, 0.3, 2.3, 1.5);
  }

  // Cylindrical poster kiosk at the south-east corner of the forecourt (mapped).
  {
    const [x, z] = [18.4, 158.9];
    const y = heightAt(x, z);
    b.cylinder('stone', 1.0, 1.0, 2.5, x, y, z, '#d9d2bf', 24);
    b.cylinder('metal', 1.42, 1.42, 0.12, x, y + 2.5, z, '#3a3f44', 24);
    const rng = mulberry32(5);
    for (let k = 0; k < 18; k++) {
      const a = (k / 18) * Math.PI * 2;
      const hue = ['#f4d35e', '#ee964b', '#7fb7be', '#f6f4ef', '#d95d39', '#9bc53d', '#c9b1d9'][Math.floor(rng() * 7)];
      b.box('stone', 0.3, 0.42, 0.012, x + Math.sin(a) * 1.005, y + 0.8 + rng() * 1.1, z + Math.cos(a) * 1.005, hue, { rotY: a });
    }
    b.collide({ type: 'cylinder', x, y: y + 1.25, z, halfHeight: 1.25, radius: 1.0 });
  }
  return b;
}

const INSCRIPTION = "THIS SOIL AND THE AIR SPACE EXTENDING ABOVE IT SHALL NOT BE A PART OF ANY NATION AND SHALL NOT BE SUBJECT TO ANY ENTITY'S JURISDICTION • ";

/** The Free Speech Monument: a flush granite disc around a small hole of soil, inscribed round its rim. */
function monumentTexture(): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const g = canvas.getContext('2d')!;
  const c = size / 2;
  g.clearRect(0, 0, size, size);
  g.beginPath();
  g.arc(c, c, c - 2, 0, Math.PI * 2);
  g.fillStyle = '#b3ada6';
  g.fill();
  const rng = mulberry32(64);
  g.save();
  g.clip();
  for (let i = 0; i < 26000; i++) {
    g.fillStyle = rng() < 0.5 ? 'rgba(255,255,255,0.16)' : rng() < 0.5 ? 'rgba(40,36,34,0.22)' : 'rgba(150,110,100,0.18)';
    const s = 1 + rng() * 2.4;
    g.fillRect(rng() * size, rng() * size, s, s);
  }
  g.restore();
  g.strokeStyle = 'rgba(60,56,52,0.55)';
  g.lineWidth = 4;
  g.beginPath();
  g.arc(c, c, c - 4, 0, Math.PI * 2);
  g.stroke();
  // The shallow cut around the centre casts a thin shadow on the soil.
  g.beginPath();
  g.arc(c,c,size*.046,0,Math.PI*2);
  g.fillStyle='#332b25';
  g.fill();
  // The hole of soil in the middle.
  g.beginPath();
  g.arc(c, c, size * 0.042, 0, Math.PI * 2);
  g.fillStyle = '#4a3a2c';
  g.fill();
  // Lettering cut round the rim, reading clockwise.
  g.fillStyle = 'rgba(52,48,44,0.92)';
  g.font = '600 31px Georgia, "Times New Roman", serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const radius = c - 46;
  for (let i = 0; i < INSCRIPTION.length; i++) {
    const a = (i / INSCRIPTION.length) * Math.PI * 2 - Math.PI / 2;
    g.save();
    g.translate(c + Math.cos(a) * radius, c + Math.sin(a) * radius);
    g.rotate(a + Math.PI / 2);
    g.fillText(INSCRIPTION[i], 0, 0);
    g.restore();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

export function SproulPlaza() {
  const paving = useMemo(buildPaving, []);
  const monument = useMemo(() => {
    const m = FREE_SPEECH_MONUMENT;
    const geometry = new THREE.CircleGeometry(m.radius, 48);
    geometry.rotateX(-Math.PI / 2);
    const material = new THREE.MeshStandardMaterial({ map: monumentTexture(), transparent: true, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -60 });
    return { geometry, material, position: [m.x, heightAt(m.x, m.z) + 0.06, m.z] as [number, number, number] };
  }, []);
  return (
    <group name="sproul-plaza">
      {paving.map(({ key, geometry, material }) => (
        <mesh key={key} geometry={geometry} material={material} receiveShadow />
      ))}
      <mesh geometry={monument.geometry} material={monument.material} position={monument.position} receiveShadow />
      <LandmarkModel name="ludwigs-fountain" build={buildFountain} />
      <LandmarkModel name="sproul-edges" build={buildEdges} />
      <LandmarkModel name="sproul-furniture" build={buildFurniture} colliderGroup="prop" />
    </group>
  );
}
