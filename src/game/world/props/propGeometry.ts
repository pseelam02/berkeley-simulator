/**
 * Low-poly geometry for repeated props. Each prop is a single merged geometry
 * with colours baked into its vertices, so a whole forest is a handful of
 * instanced draw calls.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

type Part = THREE.BufferGeometry;

/** Paints a geometry with a vertical gradient (darker underneath reads as shade). */
function paint(geometry: Part, bottom: string, top: string = bottom): Part {
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  g.deleteAttribute('uv');
  const pos = g.getAttribute('position');
  g.computeBoundingBox();
  const minY = g.boundingBox!.min.y;
  const span = Math.max(1e-6, g.boundingBox!.max.y - minY);
  const a = new THREE.Color(bottom);
  const b = new THREE.Color(top);
  const c = new THREE.Color();
  const colors = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    c.lerpColors(a, b, (pos.getY(i) - minY) / span);
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return g;
}

/** Lumpy foliage ball: an icosphere whose vertices are pushed in and out a little. */
function blob(radius: number, x: number, y: number, z: number, squash = 1, detail = 1, seed = 1): Part {
  const g = new THREE.IcosahedronGeometry(radius, detail);
  const pos = g.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i);
    const py = pos.getY(i);
    const pz = pos.getZ(i);
    // The same position must always get the same push or the faces come apart.
    const h = Math.sin(px * 12.9898 * seed + py * 78.233 + pz * 37.719) * 43758.5453;
    const k = 1 + ((h - Math.floor(h)) - 0.5) * 0.26;
    pos.setXYZ(i, px * k, py * k * squash, pz * k);
  }
  g.translate(x, y, z);
  return g;
}

function merge(parts: Part[]): THREE.BufferGeometry {
  const merged = mergeGeometries(parts, false)!;
  merged.computeVertexNormals();
  merged.computeBoundingSphere();
  for (const p of parts) p.dispose();
  return merged;
}

export interface PropGeometry {
  near: THREE.BufferGeometry;
  far?: THREE.BufferGeometry;
}

/** Round-crowned tree: oaks, maples and the general campus canopy. About 6.5 m tall at scale 1. */
export function broadleafGeometry(): PropGeometry {
  const trunk = '#6a4a33';
  return {
    near: merge([
      paint(new THREE.CylinderGeometry(0.16, 0.27, 3.2, 6).translate(0, 1.6, 0), '#5a3f2b', trunk),
      paint(blob(2.3, 0, 4.4, 0, 0.86, 1, 1), '#3f7a34', '#62a047'),
      paint(blob(1.6, 1.25, 3.7, 0.6, 0.85, 1, 2), '#3a7231', '#5a9743'),
      paint(blob(1.7, -1.05, 3.95, -0.8, 0.85, 1, 3), '#3c7532', '#5e9c45'),
    ]),
    far: merge([
      paint(new THREE.CylinderGeometry(0.18, 0.27, 3.2, 4).translate(0, 1.6, 0), trunk),
      paint(blob(2.7, 0, 4.2, 0, 0.82, 0, 1), '#427c36', '#5e9a45'),
    ]),
  };
}

/** Pollarded London plane, as on Sproul Plaza: pale trunk, wide flat crown. */
export function planeTreeGeometry(): PropGeometry {
  const trunk = '#b7ab95';
  return {
    near: merge([
      paint(new THREE.CylinderGeometry(0.2, 0.3, 3.6, 6).translate(0, 1.8, 0), '#9d927d', trunk),
      paint(blob(3.0, 0, 5.1, 0, 0.56, 1, 4), '#5f8f38', '#8ab651'),
      paint(blob(2.0, 1.6, 4.7, 0.8, 0.6, 1, 5), '#5a8a36', '#82ae4d'),
      paint(blob(2.1, -1.5, 4.8, -0.9, 0.6, 1, 6), '#5c8c37', '#86b24f'),
    ]),
    far: merge([
      paint(new THREE.CylinderGeometry(0.22, 0.3, 3.6, 4).translate(0, 1.8, 0), trunk),
      paint(blob(3.3, 0, 5.0, 0, 0.52, 0, 4), '#628f3a', '#84b04e'),
    ]),
  };
}

/** Coast redwood: tall straight trunk with stacked cones. About 20 m tall at scale 1. */
export function coniferGeometry(): PropGeometry {
  const cone = (r: number, h: number, y: number, sides: number) => new THREE.ConeGeometry(r, h, sides).translate(0, y, 0);
  return {
    near: merge([
      paint(new THREE.CylinderGeometry(0.2, 0.44, 15, 6).translate(0, 7.5, 0), '#6b3f2a', '#7d4d35'),
      paint(cone(3.1, 5.6, 6.6, 7), '#234a2c', '#346a3f'),
      paint(cone(2.6, 5.0, 10.0, 7), '#274f2f', '#397042'),
      paint(cone(2.1, 4.6, 13.2, 7), '#2a5432', '#3d7646'),
      paint(cone(1.5, 4.0, 16.1, 7), '#2d5a35', '#427c4a'),
      paint(cone(0.9, 3.4, 18.6, 7), '#30603a', '#47834e'),
    ]),
    far: merge([
      paint(new THREE.CylinderGeometry(0.24, 0.44, 8, 4).translate(0, 4, 0), '#74452f'),
      paint(cone(3.0, 9, 8.5, 5), '#26502f', '#3a7043'),
      paint(cone(1.9, 8, 15.5, 5), '#2c5a34', '#44804c'),
    ]),
  };
}

export function shrubGeometry(): PropGeometry {
  return { near: merge([paint(blob(1, 0, 0.55, 0, 0.72, 1, 7), '#3f6f33', '#6a9a4a')]) };
}

/** Park bench facing +z. */
export function benchGeometry(): PropGeometry {
  const wood = '#8d6540';
  const metal = '#2e3336';
  const box = (w: number, h: number, d: number, x: number, y: number, z: number) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
  return {
    near: merge([
      paint(box(1.7, 0.07, 0.46, 0, 0.46, 0.02), wood),
      paint(box(1.7, 0.4, 0.06, 0, 0.78, -0.2).rotateX(-0.12), '#7b5636', wood),
      paint(box(0.07, 0.46, 0.46, -0.72, 0.23, 0.02), metal),
      paint(box(0.07, 0.46, 0.46, 0.72, 0.23, 0.02), metal),
      paint(box(0.07, 0.42, 0.07, -0.72, 0.7, -0.21), metal),
      paint(box(0.07, 0.42, 0.07, 0.72, 0.7, -0.21), metal),
    ]),
  };
}

/** Campus lamp post without its globe (the globe is a separate, glowing instance). */
export function lampPostGeometry(): PropGeometry {
  const green = '#1f3a2e';
  return {
    near: merge([
      paint(new THREE.CylinderGeometry(0.16, 0.2, 0.5, 8).translate(0, 0.25, 0), '#182c23', green),
      paint(new THREE.CylinderGeometry(0.055, 0.085, 3.2, 8).translate(0, 2.1, 0), green),
      paint(new THREE.CylinderGeometry(0.14, 0.07, 0.16, 8).translate(0, 3.74, 0), green),
    ]),
  };
}

export const LAMP_GLOBE_HEIGHT = 4.02;

export function lampGlobeGeometry(): THREE.BufferGeometry {
  return new THREE.SphereGeometry(0.24, 12, 8).translate(0, LAMP_GLOBE_HEIGHT, 0);
}

/** Vertical banner hung from a lamp post; tinted per instance. */
export function bannerGeometry(): THREE.BufferGeometry {
  return new THREE.BoxGeometry(0.56, 1.25, 0.035).translate(0.4, 2.85, 0);
}
