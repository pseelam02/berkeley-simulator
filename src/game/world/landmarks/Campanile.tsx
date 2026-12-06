import { useMemo } from 'react';
import * as THREE from 'three';
import { CAMPANILE_SITE, CAMPANILE_TERRACE } from '../sites';
import { padHeight } from '../terrain/heightfield';
import { LandmarkModel } from './LandmarkModel';
import { ModelBuilder, shade } from './ModelBuilder';

const GRANITE = '#e4dfd2';
const GRANITE_RECESS = '#d6d1c3';
const GRANITE_DARK = '#c7c1b2';
const BRONZE = '#3f7366';
const SLIT = '#3b4048';

/** Half-width of the shaft; the real tower is 10.4 m square and 93.6 m tall. */
const HALF = 5.2;
const LEVELS = {
  plinth: 0.9,
  base: 6.9,
  shaft: 53.5,
  clock: 56.8,
  cornice: 60.0,
  belfry: 61.0,
  belfryTop: 72.5,
  crown: 74.0,
  spire: 75.0,
  spireTop: 89.0,
  top: 93.6,
} as const;

function clockTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const g = canvas.getContext('2d')!;
  const c = size / 2;
  g.fillStyle = '#d9d3c4';
  g.beginPath();
  g.arc(c, c, c - 2, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#efeadf';
  g.beginPath();
  g.arc(c, c, c - 26, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = '#2f5f54';
  g.lineWidth = 9;
  g.beginPath();
  g.arc(c, c, c - 30, 0, Math.PI * 2);
  g.stroke();
  g.lineWidth = 4;
  g.beginPath();
  g.arc(c, c, c - 104, 0, Math.PI * 2);
  g.stroke();
  // Roman numerals, each upright along its radius.
  const numerals = ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
  g.fillStyle = '#254c43';
  g.font = '700 50px Georgia, "Times New Roman", serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  numerals.forEach((n, i) => {
    const a = (i / 12) * Math.PI * 2;
    g.save();
    g.translate(c + Math.sin(a) * (c - 68), c - Math.cos(a) * (c - 68));
    g.rotate(a);
    g.fillText(n, 0, 0);
    g.restore();
  });
  // Hands at ten past three, to suit the afternoon light.
  const hand = (angle: number, length: number, width: number) => {
    g.save();
    g.translate(c, c);
    g.rotate(angle);
    g.fillStyle = '#1f3f38';
    g.beginPath();
    g.moveTo(-width, 26);
    g.lineTo(-width * 0.5, -length);
    g.lineTo(0, -length - 16);
    g.lineTo(width * 0.5, -length);
    g.lineTo(width, 26);
    g.closePath();
    g.fill();
    g.restore();
  };
  hand(((3 + 10 / 60) / 12) * Math.PI * 2, c * 0.46, 11);
  hand((10 / 60) * Math.PI * 2, c * 0.7, 8);
  g.fillStyle = '#1f3f38';
  g.beginPath();
  g.arc(c, c, 16, 0, Math.PI * 2);
  g.fill();
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

function build(): ModelBuilder {
  const site = CAMPANILE_SITE;
  const b = new ModelBuilder(site.cx, padHeight('campanile-terrace'), site.cz, site.rotY);
  const L = LEVELS;

  // Paved esplanade around the tower.
  const t = CAMPANILE_TERRACE;
  b.box('paving', t.x1 - t.x0, 0.02, t.z1 - t.z0, (t.x0 + t.x1) / 2, 0.012, (t.z0 + t.z1) / 2, '#ffffff');

  // Stepped plinth and the base storey with its doorway.
  b.box('stone', 13.8, 0.3, 13.8, 0, 0, 0, GRANITE_DARK);
  b.box('stone', 13.0, 0.3, 13.0, 0, 0.3, 0, GRANITE_DARK);
  b.box('stone', 12.2, 0.3, 12.2, 0, 0.6, 0, GRANITE);
  b.collideBox(0, 0, 0, 13.8, 0.45, 13.8).collideBox(0, 0, 0, 12.6, L.plinth, 12.6);
  b.box('stone', HALF * 2 + 0.9, L.base - L.plinth, HALF * 2 + 0.9, 0, L.plinth, 0, GRANITE);
  b.box('stone', HALF * 2 + 1.4, 0.5, HALF * 2 + 1.4, 0, L.base, 0, shade(GRANITE, 1.04));
  b.arch('stone', 3.6, 3.4, 0.5, 0, L.plinth, HALF + 0.5, shade(GRANITE, 1.06));
  b.arch('metal', 2.4, 3.0, 0.2, 0, L.plinth, HALF + 0.68, BRONZE);
  b.box('metal', 0.07, 3.0, 0.06, 0, L.plinth, HALF + 0.8, shade(BRONZE, 0.6));

  // Shaft: recessed faces between corner piers, with rows of slit windows.
  const shaftBase = L.base + 0.5;
  const shaftHeight = L.shaft - shaftBase;
  b.box('stone', HALF * 2, shaftHeight, HALF * 2, 0, shaftBase, 0, GRANITE_RECESS);
  const pier = 2.3;
  const pierAt = HALF - pier / 2 + 0.2;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) b.box('stone', pier, shaftHeight, pier, sx * pierAt, shaftBase, sz * pierAt, GRANITE);
  }
  for (let y = shaftBase + 4.5; y < L.shaft - 3; y += 5.4) {
    for (const offset of [-1.75, 0, 1.75]) {
      for (const side of [-1, 1]) {
        b.box('glass', 0.42, 1.55, 0.1, offset, y, side * (HALF + 0.02), SLIT);
        b.box('glass', 0.1, 1.55, 0.42, side * (HALF + 0.02), y, offset, SLIT);
      }
    }
  }
  for (const y of [22, 38]) b.box('stone', HALF * 2 + 0.5, 0.35, HALF * 2 + 0.5, 0, y, 0, shade(GRANITE, 1.03));
  b.collideBox(0, L.plinth, 0, HALF * 2 + 0.9, L.cornice - L.plinth, HALF * 2 + 0.9);

  // Clock stage and the cornice under the belfry.
  b.box('stone', HALF * 2 + 0.6, 0.6, HALF * 2 + 0.6, 0, L.shaft, 0, shade(GRANITE, 1.04));
  b.box('stone', HALF * 2 + 0.1, L.cornice - L.shaft - 0.6, HALF * 2 + 0.1, 0, L.shaft + 0.6, 0, GRANITE);
  b.box('stone', HALF * 2 + 1.0, 0.45, HALF * 2 + 1.0, 0, L.cornice, 0, GRANITE);
  b.box('stone', HALF * 2 + 1.9, 0.55, HALF * 2 + 1.9, 0, L.cornice + 0.45, 0, shade(GRANITE, 1.05));

  // Belfry: an open arcade of three arches on each face around a dark core.
  const belfryHeight = L.belfryTop - L.belfry;
  const opening = 1.75;
  const openings = [-2.55, 0, 2.55].map((x) => ({ x, width: opening, sill: 1.1, spring: belfryHeight - 2.6 }));
  for (let i = 0; i < 4; i++) {
    const rotY = (i * Math.PI) / 2;
    const d = HALF - 0.45;
    b.arcade('stone', HALF * 2, belfryHeight, 0.9, openings, Math.sin(rotY) * d, L.belfry, Math.cos(rotY) * d, GRANITE, { rotY });
  }
  b.box('stone', HALF * 2 - 2.2, belfryHeight, HALF * 2 - 2.2, 0, L.belfry, 0, '#4a4d52');
  for (const offset of [-2.55, 0, 2.55]) {
    for (const side of [-1, 1]) {
      // Balustrade panel in the foot of each arch.
      b.box('stone', opening + 0.1, 1.0, 0.22, offset, L.belfry + 0.1, side * (HALF - 0.15), GRANITE_DARK);
      b.box('stone', 0.22, 1.0, opening + 0.1, side * (HALF - 0.15), L.belfry + 0.1, offset, GRANITE_DARK);
    }
  }

  // Upper cornice, corner obelisks and the spire.
  b.box('stone', HALF * 2 + 0.9, 0.6, HALF * 2 + 0.9, 0, L.belfryTop, 0, GRANITE);
  b.box('stone', HALF * 2 + 2.0, 0.9, HALF * 2 + 2.0, 0, L.belfryTop + 0.6, 0, shade(GRANITE, 1.05));
  b.box('stone', HALF * 2 - 0.4, L.spire - L.crown, HALF * 2 - 0.4, 0, L.crown, 0, GRANITE);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const x = sx * (HALF - 0.1);
      const z = sz * (HALF - 0.1);
      b.box('stone', 1.6, 1.3, 1.6, x, L.crown, z, GRANITE);
      b.pyramid('stone', 1.2, 6.2, x, L.crown + 1.3, z, shade(GRANITE, 1.04), 0.42);
      b.pyramid('stone', 0.42, 0.8, x, L.crown + 7.5, z, GRANITE);
    }
  }
  b.pyramid('stone', HALF * 2 - 1.6, L.spireTop - L.spire, 0, L.spire, 0, shade(GRANITE, 1.06), 1.0);
  // Bronze lantern and finial.
  b.box('metal', 1.25, 1.5, 1.25, 0, L.spireTop, 0, BRONZE);
  b.pyramid('metal', 1.6, 0.9, 0, L.spireTop + 1.5, 0, shade(BRONZE, 0.8), 0.2);
  b.cylinder('metal', 0.07, 0.11, L.top - L.spireTop - 2.7, 0, L.spireTop + 2.4, 0, BRONZE, 6);
  b.sphere('metal', 0.3, 0, L.top - 0.3, 0, shade(BRONZE, 1.2), 10);
  return b;
}

/** Sather Tower: the 93.6 m bell tower and the paved esplanade it stands on. */
export function Campanile() {
  const clocks = useMemo(() => {
    const site = CAMPANILE_SITE;
    const origin = new ModelBuilder(site.cx, padHeight('campanile-terrace'), site.cz, site.rotY);
    const material = new THREE.MeshStandardMaterial({ map: clockTexture(), roughness: 0.7 });
    const geometry = new THREE.CircleGeometry(2.55, 48);
    const faces = [0, 1, 2, 3].map((i) => {
      const a = (i * Math.PI) / 2;
      const d = HALF + 0.12;
      return { position: origin.toWorld(Math.sin(a) * d, LEVELS.clock, Math.cos(a) * d), rotY: site.rotY + a };
    });
    return { material, geometry, faces };
  }, []);

  return (
    <group name="campanile">
      <LandmarkModel name="campanile-tower" build={build} />
      {clocks.faces.map((face, i) => (
        <mesh key={i} geometry={clocks.geometry} material={clocks.material} position={face.position} rotation={[0, face.rotY, 0]} />
      ))}
    </group>
  );
}
