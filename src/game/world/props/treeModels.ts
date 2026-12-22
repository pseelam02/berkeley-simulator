/**
 * Tree models. A tree is a tapering trunk with a few limbs and a crown made
 * of flat "cards" that each carry a painted cluster of leaves with transparent
 * gaps. Card normals point away from the middle of the crown, so the crown
 * shades like one rounded mass while its outline stays leafy.
 *
 * Every model is built at unit size (1 tall, with a known crown radius) and
 * stretched per tree to the height and crown width measured from LiDAR.
 */
import * as THREE from 'three';
import { mulberry32 } from '../geo';

export type TreeHabit = 'broadleaf' | 'oak' | 'plane' | 'pollard' | 'redwood' | 'eucalyptus';

export interface TreeModel {
  near: THREE.BufferGeometry;
  far: THREE.BufferGeometry;
  /** Crown radius of the unit model (its height is 1). */
  radius: number;
  foliage: 'leaf' | 'needle' | 'gum';
}

// ---------------------------------------------------------------------------
// Foliage atlases: 2 x 2 cells, three leaf clusters and one square of bark
// ---------------------------------------------------------------------------
const CELL = 256;
/** UV rectangle [u0, v0, u1, v1] of an atlas cell, inset so mipmaps do not bleed. */
const cellUv = (i: number, j: number): [number, number, number, number] => [i / 2 + 0.012, j / 2 + 0.012, (i + 1) / 2 - 0.012, (j + 1) / 2 - 0.012];
const LEAF_CELLS = [cellUv(0, 1), cellUv(1, 1), cellUv(0, 0)];
const BARK_CELL = cellUv(1, 0);

function drawAtlas(kind: 'leaf' | 'needle' | 'gum', bark: [string, string]): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = CELL * 2;
  const g = canvas.getContext('2d')!;
  const rng = mulberry32(kind === 'leaf' ? 5 : kind === 'needle' ? 9 : 13);
  const hsl = (h: number, s: number, l: number) => `hsl(${h.toFixed(0)},${s.toFixed(0)}%,${l.toFixed(0)}%)`;

  // Canvas cells: (0,0) top-left ... three foliage clusters, bark bottom-right.
  const cells: Array<[number, number]> = [[0, 0], [1, 0], [0, 1]];
  cells.forEach(([cx, cy], n) => {
    g.save();
    g.beginPath();
    g.rect(cx * CELL, cy * CELL, CELL, CELL);
    g.clip();
    g.translate(cx * CELL + CELL / 2, cy * CELL + CELL / 2);
    if (kind === 'needle') {
      // Drooping sprays: a twig with dense short needles on both sides.
      for (let s = 0; s < 15; s++) {
        const a = -Math.PI / 2 + (rng() - 0.5) * 2.3 + (n - 1) * 0.2;
        const len = 46 + rng() * 62;
        const ox = (rng() - 0.5) * 84;
        const oy = (rng() - 0.5) * 70 - 22;
        const light = 16 + rng() * 15;
        g.strokeStyle = hsl(28, 30, 22);
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(ox, oy);
        g.lineTo(ox + Math.cos(a) * -len, oy + Math.sin(a) * -len);
        g.stroke();
        for (let k = 0; k < len; k += 2.2) {
          const px = ox + Math.cos(a) * -k;
          const py = oy + Math.sin(a) * -k;
          const nl = 9 + rng() * 6;
          g.strokeStyle = hsl(104 + rng() * 22, 34 + rng() * 14, light + rng() * 10);
          g.lineWidth = 1.5;
          for (const side of [-1, 1]) {
            g.beginPath();
            g.moveTo(px, py);
            g.lineTo(px + Math.cos(a + side * 1.15) * nl, py + Math.sin(a + side * 1.15) * nl + 2.5);
            g.stroke();
          }
        }
      }
    } else {
      // Leaves are drawn near their real size: about 20 cm on a mature tree.
      const count = kind === 'gum' ? 130 : 380;
      for (let k = 0; k < count; k++) {
        // Leaves crowd the middle of the cluster and thin out to a ragged edge.
        const r = Math.pow(rng(), 0.62) * (CELL * 0.47);
        const a = rng() * Math.PI * 2;
        const x = Math.cos(a) * r * (kind === 'gum' ? 0.8 : 1);
        const y = Math.sin(a) * r;
        const front = k / count;
        const size = kind === 'gum' ? 9 + rng() * 6 : 4.6 + rng() * 4.4;
        const hue = kind === 'gum' ? 84 + rng() * 26 : 80 + rng() * 34;
        const sat = kind === 'gum' ? 15 + rng() * 14 : 32 + rng() * 24;
        const light = (kind === 'gum' ? 25 : 17) + front * 19 + rng() * 9;
        g.save();
        g.translate(x, y);
        g.rotate(kind === 'gum' ? Math.PI / 2 + (rng() - 0.5) * 1.2 : rng() * Math.PI * 2);
        g.beginPath();
        if (kind === 'gum') {
          // Long sickle-shaped leaf, hanging.
          g.moveTo(-size, 0);
          g.quadraticCurveTo(0, -size * 0.34, size, 0);
          g.quadraticCurveTo(0, size * 0.1, -size, 0);
        } else {
          g.moveTo(-size, 0);
          g.quadraticCurveTo(0, -size * 0.75, size, 0);
          g.quadraticCurveTo(0, size * 0.75, -size, 0);
        }
        g.fillStyle = hsl(hue, sat, light);
        g.fill();
        g.strokeStyle = hsl(hue, sat, light * 0.6);
        g.lineWidth = 1;
        g.stroke();
        if (kind === 'leaf') {
          g.strokeStyle = hsl(hue, sat * 0.8, light + 9);
          g.beginPath();
          g.moveTo(-size * 0.8, 0);
          g.lineTo(size * 0.8, 0);
          g.stroke();
        }
        g.restore();
      }
    }
    g.restore();
  });

  // Bark.
  const bx = CELL;
  const by = CELL;
  g.fillStyle = bark[0];
  g.fillRect(bx, by, CELL, CELL);
  // Exfoliating plates on the pale plane trees. Keep the bark in its
  // existing atlas quadrant so limbs and leaves share one instanced draw.
  g.save();
  g.beginPath();
  g.rect(bx, by, CELL, CELL);
  g.clip();
  if (kind === 'leaf') {
    const plates = ['#bcb49f', '#d1c9b1', '#8d8973', '#77735f', '#a4a08b', '#8a8172'];
    for (let i = 0; i < 530; i++) {
      const x = bx + rng() * CELL;
      const y = by + rng() * CELL;
      const r = 2 + 19 * (1 - i / 530) ** 2;
      g.fillStyle = plates[Math.floor(rng() * plates.length)];
      g.beginPath();
      for (let j = 0; j < 18; j++) {
        const a = j * Math.PI / 9;
        const radius = r * (0.55 + rng() * 0.65);
        g.lineTo(x + radius * Math.cos(a), y + radius * Math.sin(a) * 0.68);
      }
      g.fill();
    }
  } else {
    for (let k = 0; k < 520; k++) {
      g.fillStyle = rng() < 0.5 ? bark[1] : 'rgba(0,0,0,0.16)';
      const w = 2 + rng() * 5;
      g.fillRect(bx + rng() * CELL, by + rng() * CELL, w, w * (4 + rng() * 9));
    }
  }
  g.restore();
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

// ---------------------------------------------------------------------------
// Geometry
// ---------------------------------------------------------------------------
class TreeBuilder {
  private readonly pos: number[] = [];
  private readonly nor: number[] = [];
  private readonly uv: number[] = [];
  private readonly col: number[] = [];
  private readonly idx: number[] = [];

  /** A leaf card centred at c, facing direction n, shaded as part of a crown centred at `crown`. */
  card(c: THREE.Vector3, n: THREE.Vector3, size: number, roll: number, cell: number[], crown: THREE.Vector3, light: number, stretch = 1): void {
    const t = new THREE.Vector3().crossVectors(Math.abs(n.y) > 0.95 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0), n).normalize();
    const b = new THREE.Vector3().crossVectors(n, t).normalize();
    const cr = Math.cos(roll);
    const sr = Math.sin(roll);
    const tu = t.clone().multiplyScalar(cr).addScaledVector(b, sr);
    const bu = b.clone().multiplyScalar(cr).addScaledVector(t, -sr);
    const base = this.pos.length / 3;
    const [u0, v0, u1, v1] = cell;
    const corners: Array<[number, number, number, number]> = [[-1, -1, u0, v0], [1, -1, u1, v0], [1, 1, u1, v1], [-1, 1, u0, v1]];
    for (const [a, d, u, v] of corners) {
      const p = c.clone().addScaledVector(tu, a * size).addScaledVector(bu, d * size * stretch);
      this.pos.push(p.x, p.y, p.z);
      // Shade as a rounded mass: normals radiate from the crown's centre, lifted a little towards the sky.
      const m = p.clone().sub(crown).normalize().add(new THREE.Vector3(0, 0.35, 0)).normalize();
      this.nor.push(m.x, m.y, m.z);
      this.uv.push(u, v);
      // Cool the sheltered underside and warm the crown tips in vertex
      // colours, including on phones where real-time shadows are disabled.
      const sun = Math.max(0, Math.min(1, 0.48 + (p.y - crown.y) * 1.6));
      const l = light * (0.72 + 0.34 * sun);
      this.col.push(l * (0.86 + 0.25 * sun), l, l * (1.19 - 0.26 * sun));
    }
    this.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }

  /** A tapering limb from a to b. */
  limb(a: THREE.Vector3, b: THREE.Vector3, ra: number, rb: number, sides: number, tint: [number, number, number]): void {
    const axis = b.clone().sub(a);
    const len = axis.length();
    const g = new THREE.CylinderGeometry(rb, ra, len, sides, 1, true);
    g.translate(0, len / 2, 0);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis.normalize()));
    g.translate(a.x, a.y, a.z);
    const p = g.getAttribute('position');
    const n = g.getAttribute('normal');
    const u = g.getAttribute('uv');
    const base = this.pos.length / 3;
    const [u0, v0, u1, v1] = BARK_CELL;
    for (let i = 0; i < p.count; i++) {
      this.pos.push(p.getX(i), p.getY(i), p.getZ(i));
      this.nor.push(n.getX(i), n.getY(i), n.getZ(i));
      this.uv.push(u0 + (u1 - u0) * u.getX(i), v0 + (v1 - v0) * Math.min(1, u.getY(i)));
      this.col.push(...tint);
    }
    const index = g.getIndex()!;
    for (let i = 0; i < index.count; i++) this.idx.push(base + index.getX(i));
    g.dispose();
  }

  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setIndex(this.idx);
    g.computeBoundingSphere();
    g.computeBoundingBox();
    return g;
  }
}

interface CrownSpec {
  radius: number;
  /** Height where the bare trunk ends. */
  trunk: number;
  trunkRadius: number;
  /** Crown centre height and vertical half-size. */
  centre: number;
  half: number;
  cards: number;
  cardSize: number;
  bark: [number, number, number];
  limbs: number;
  seed: number;
  /** How much of the crown's inside is filled: 0 = shell only. */
  fill: number;
}

function domeTree(spec: CrownSpec, detail: 'near' | 'far'): THREE.BufferGeometry {
  const t = new TreeBuilder();
  const rng = mulberry32(spec.seed);
  const crown = new THREE.Vector3(0, spec.centre, 0);
  const sides = detail === 'near' ? 7 : 4;
  // Trunk with a slight lean, then limbs reaching into the crown.
  const top = new THREE.Vector3((rng() - 0.5) * 0.03, spec.trunk, (rng() - 0.5) * 0.03);
  t.limb(new THREE.Vector3(0, -0.01, 0), top, spec.trunkRadius, spec.trunkRadius * 0.7, sides, spec.bark);
  if (detail === 'near') {
    for (let k = 0; k < spec.limbs; k++) {
      const a = (k / spec.limbs) * Math.PI * 2 + rng();
      const reach = spec.radius * (0.45 + rng() * 0.3);
      const end = new THREE.Vector3(Math.cos(a) * reach, spec.centre + (rng() - 0.3) * spec.half * 0.7, Math.sin(a) * reach);
      t.limb(top.clone().setY(spec.trunk - rng() * 0.05), end, spec.trunkRadius * 0.5, spec.trunkRadius * 0.14, 5, spec.bark);
    }
    t.limb(top, new THREE.Vector3(top.x, spec.centre + spec.half * 0.5, top.z), spec.trunkRadius * 0.66, spec.trunkRadius * 0.12, 5, spec.bark);
  }
  const n = detail === 'near' ? spec.cards : Math.max(7, Math.round(spec.cards * 0.3));
  const size = spec.cardSize * (detail === 'near' ? 1 : 1.65);
  for (let k = 0; k < n; k++) {
    // Even spread of directions (golden-angle spiral), biased away from straight down.
    const y = 1 - (2 * (k + 0.5)) / n;
    const ring = Math.sqrt(1 - y * y);
    const a = k * 2.39996 + rng() * 0.5;
    const dir = new THREE.Vector3(Math.cos(a) * ring, y * 0.9 + 0.1, Math.sin(a) * ring).normalize();
    const depth = 1 - spec.fill * rng() * rng();
    const c = new THREE.Vector3(dir.x * spec.radius * 0.82 * depth, spec.centre + dir.y * spec.half * 0.84 * depth, dir.z * spec.radius * 0.82 * depth);
    const facing = dir.clone().add(new THREE.Vector3((rng() - 0.5) * 0.7, (rng() - 0.5) * 0.5, (rng() - 0.5) * 0.7)).normalize();
    // Leaves near the bottom and inside the crown sit in shade.
    const light = 0.5 + 0.38 * (dir.y * 0.5 + 0.5) + 0.12 * depth;
    t.card(c, facing, size * (0.85 + rng() * 0.35), rng() * Math.PI * 2, LEAF_CELLS[k % 3], crown, light);
  }
  return t.build();
}

/**
 * A pollarded London plane, as on Sproul Plaza and the Campanile esplanade: a stout pale trunk
 * that ends at about two fifths of the tree's height in a few thick limbs with swollen
 * knuckles, from which each year's shoots make a low, dense, flat-topped canopy.
 */
function pollardTree(detail: 'near' | 'far'): THREE.BufferGeometry {
  const t = new TreeBuilder();
  const rng = mulberry32(57);
  const bark: [number, number, number] = [1.12, 1.1, 0.98];
  const radius = 0.44;
  const head = 0.42;
  if (detail === 'near') {
    const base = new THREE.Vector3(0, 0.052, 0);
    t.limb(new THREE.Vector3(0, -0.02, 0), base, 0.059, 0.037, 10, [0.64, 0.61, 0.53]);
    t.limb(base, new THREE.Vector3(0, head, 0), 0.037, 0.032, 10, bark);
  } else {
    t.limb(new THREE.Vector3(0, -0.01, 0), new THREE.Vector3(0, head, 0), 0.037, 0.032, 5, bark);
  }
  const crown = new THREE.Vector3(0, 0.74, 0);
  const limbs = detail === 'near' ? 6 : 4;
  const knuckles: THREE.Vector3[] = [];
  for (let k = 0; k < limbs; k++) {
    const a = (k / limbs) * Math.PI * 2 + 0.4;
    const reach = 0.17 + rng() * 0.07;
    const end = new THREE.Vector3(Math.cos(a) * reach, 0.6 + rng() * 0.07, Math.sin(a) * reach);
    const elbow = new THREE.Vector3(Math.cos(a) * reach * 0.55, head + 0.07, Math.sin(a) * reach * 0.55);
    t.limb(new THREE.Vector3(0, head - 0.03, 0), elbow, 0.027, 0.023, 6, bark);
    t.limb(elbow, end, 0.023, 0.02, 6, bark);
    // The knuckle: a club where the shoots are cut back to every winter.
    t.limb(end, end.clone().add(new THREE.Vector3(0, 0.035, 0)), 0.031, 0.027, 6, bark);
    knuckles.push(end);
    if (detail === 'near') {
      for (let j = 0; j < 3; j++) {
        const b = a + (j - 1) * 0.9;
        t.limb(end, end.clone().add(new THREE.Vector3(Math.cos(b) * 0.1, 0.16 + rng() * 0.05, Math.sin(b) * 0.1)), 0.009, 0.003, 4, bark);
      }
    }
  }
  // Foliage: a broad shallow dome above the knuckles, densest at its rim.
  const cards = detail === 'near' ? 34 : 10;
  const size = detail === 'near' ? 0.2 : 0.33;
  for (let k = 0; k < cards; k++) {
    const y = 1 - (k + 0.5) / cards; // 1 = top of the dome, 0 = its rim
    const ring = Math.sqrt(1 - y * y * 0.8);
    const a = k * 2.39996 + rng() * 0.5;
    const c = new THREE.Vector3(Math.cos(a) * ring * radius * 0.86, 0.66 + y * 0.27 + (rng() - 0.5) * 0.04, Math.sin(a) * ring * radius * 0.86);
    const facing = new THREE.Vector3(Math.cos(a) * ring, 0.45 + y, Math.sin(a) * ring).normalize();
    t.card(c, facing, size * (0.85 + rng() * 0.35), rng() * Math.PI * 2, LEAF_CELLS[k % 3], crown, 0.62 + 0.36 * y);
  }
  void knuckles;
  return t.build();
}

function coneTree(radius: number, bark: [number, number, number], detail: 'near' | 'far'): THREE.BufferGeometry {
  const t = new TreeBuilder();
  const rng = mulberry32(31);
  t.limb(new THREE.Vector3(0, -0.01, 0), new THREE.Vector3(0, 0.96, 0), 0.021, 0.004, detail === 'near' ? 7 : 4, bark);
  const tiers = detail === 'near' ? 11 : 5;
  const around = detail === 'near' ? 5 : 3;
  for (let i = 0; i < tiers; i++) {
    const f = i / (tiers - 1);
    const y = 0.2 + f * 0.76;
    // Widest a third of the way up, tapering to a point.
    const r = radius * (f < 0.25 ? 0.72 + f * 1.12 : 1 - Math.pow((f - 0.25) / 0.75, 1.15) * 0.93);
    const crown = new THREE.Vector3(0, y - 0.06, 0);
    for (let k = 0; k < around; k++) {
      const a = (k / around) * Math.PI * 2 + i * 1.3 + rng() * 0.4;
      // Each spray hangs outwards and down from the trunk.
      const c = new THREE.Vector3(Math.cos(a) * r * 0.55, y - r * 0.2, Math.sin(a) * r * 0.55);
      const facing = new THREE.Vector3(Math.cos(a + Math.PI / 2), 0.25, Math.sin(a + Math.PI / 2)).normalize();
      const size = Math.max(0.035, r * 0.62) * (detail === 'near' ? 1 : 1.35);
      t.card(c, facing, size, (rng() - 0.5) * 0.3, LEAF_CELLS[(i + k) % 3], crown, 0.55 + f * 0.4, 1.15);
      if (detail === 'near') t.card(c, new THREE.Vector3(Math.cos(a), 0.55, Math.sin(a)).normalize(), size * 0.92, rng() * 0.4, LEAF_CELLS[(i + k + 1) % 3], crown, 0.5 + f * 0.4);
    }
  }
  return t.build();
}

let models: Record<TreeHabit, TreeModel> | null = null;

export function treeModels(): Record<TreeHabit, TreeModel> {
  if (models) return models;
  const dome = (spec: CrownSpec): { near: THREE.BufferGeometry; far: THREE.BufferGeometry; radius: number } => ({
    near: domeTree(spec, 'near'),
    far: domeTree(spec, 'far'),
    radius: spec.radius,
  });
  models = {
    // Generic deciduous canopy: trunk clear to about two fifths, rounded crown.
    broadleaf: { ...dome({ radius: 0.34, trunk: 0.4, trunkRadius: 0.02, centre: 0.67, half: 0.34, cards: 30, cardSize: 0.2, bark: [0.5, 0.42, 0.34], limbs: 4, seed: 3, fill: 0.5 }), foliage: 'leaf' },
    // Coast live oak: short trunk, heavy spreading limbs, crown wider than tall.
    oak: { ...dome({ radius: 0.5, trunk: 0.26, trunkRadius: 0.034, centre: 0.6, half: 0.4, cards: 34, cardSize: 0.25, bark: [0.36, 0.33, 0.3], limbs: 5, seed: 8, fill: 0.55 }), foliage: 'leaf' },
    // London plane as kept on campus: stout pale trunk, compact dense head.
    plane: { ...dome({ radius: 0.4, trunk: 0.44, trunkRadius: 0.032, centre: 0.72, half: 0.29, cards: 28, cardSize: 0.22, bark: [1.12, 1.1, 0.98], limbs: 5, seed: 12, fill: 0.4 }), foliage: 'leaf' },
    pollard: { near: pollardTree('near'), far: pollardTree('far'), radius: 0.44, foliage: 'leaf' },
    // Coast redwood: straight red-brown trunk, narrow cone of hanging sprays.
    redwood: { near: coneTree(0.17, [0.5, 0.3, 0.22], 'near'), far: coneTree(0.17, [0.5, 0.3, 0.22], 'far'), radius: 0.17, foliage: 'needle' },
    // Blue gum: very tall pale trunk bare for more than half its height, open grey-green crown.
    eucalyptus: { ...dome({ radius: 0.2, trunk: 0.55, trunkRadius: 0.014, centre: 0.78, half: 0.23, cards: 26, cardSize: 0.13, bark: [0.82, 0.78, 0.7], limbs: 4, seed: 21, fill: 0.7 }), foliage: 'gum' },
  };
  return models;
}

/** A low mound of leaves for planting beds. */
export function shrubModel(): THREE.BufferGeometry {
  const t = new TreeBuilder();
  const rng = mulberry32(44);
  const crown = new THREE.Vector3(0, 0.3, 0);
  for (let k = 0; k < 9; k++) {
    const a = (k / 9) * Math.PI * 2;
    const up = k % 3 === 0 ? 0.75 : 0.35;
    const dir = new THREE.Vector3(Math.cos(a) * (1 - up * 0.6), up, Math.sin(a) * (1 - up * 0.6)).normalize();
    t.card(new THREE.Vector3(dir.x * 0.55, 0.38 + dir.y * 0.32, dir.z * 0.55), dir, 0.55 + rng() * 0.15, rng() * 6.28, LEAF_CELLS[k % 3], crown, 0.6 + up * 0.35);
  }
  return t.build();
}

// ---------------------------------------------------------------------------
// Materials
// ---------------------------------------------------------------------------
export const treeWind = { value: 0 };

function foliageMaterial(map: THREE.Texture, alphaTest: number): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({ map, alphaTest, side: THREE.DoubleSide, vertexColors: true, roughness: 0.88, metalness: 0 });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uWind = treeWind;
    // Leaves sway a little; more towards the top of the tree. (Positions are in the unit model: 0..1 tall.)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uWind;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
	#ifdef USE_INSTANCING
		float swayPhase = instanceMatrix[3].x * 0.37 + instanceMatrix[3].z * 0.29;
		float swayAmount = smoothstep( 0.3, 1.0, position.y ) * 0.012;
		transformed.x += sin( uWind * 1.1 + swayPhase + position.y * 4.0 ) * swayAmount;
		transformed.z += cos( uWind * 0.83 + swayPhase * 1.3 + position.x * 9.0 ) * swayAmount;
	#endif`,
      );
    // A crown is lit as one mass: do not flip the rounded normals on the back of a card.
    shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;', ''));
  };
  return material;
}

let materials: Record<'leaf' | 'needle' | 'gum', { near: THREE.Material; far: THREE.Material }> | null = null;

export function treeMaterials(): Record<'leaf' | 'needle' | 'gum', { near: THREE.Material; far: THREE.Material }> {
  if (materials) return materials;
  const make = (kind: 'leaf' | 'needle' | 'gum', bark: [string, string]) => {
    const map = drawAtlas(kind, bark);
    // Distant crowns keep more of each card, so they do not thin out as the texture shrinks.
    return { near: foliageMaterial(map, 0.42), far: foliageMaterial(map, 0.2) };
  };
  materials = {
    leaf: make('leaf', ['#a59884', '#8a7c68']),
    needle: make('needle', ['#8a5a44', '#6e4533']),
    gum: make('gum', ['#cfc6b4', '#a89c86']),
  };
  return materials;
}
