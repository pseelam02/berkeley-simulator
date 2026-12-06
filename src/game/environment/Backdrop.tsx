import { useMemo } from 'react';
import * as THREE from 'three';
import { EXTENT, terrainMeta } from '../world/data/campus';
import { clamp, hash2, lerp, smoothstep } from '../world/geo';
import { heightAt } from '../world/terrain/heightfield';
import { ATMOSPHERE } from './atmosphere';

const CENTER_X = (EXTENT.minX + EXTENT.maxX) / 2;
const CENTER_Z = (EXTENT.minZ + EXTENT.maxZ) / 2;

/** Smooth value noise in two dimensions, 0..1. */
function noise(x: number, z: number): number {
  const xi = Math.floor(x);
  const zi = Math.floor(z);
  const fx = x - xi;
  const fz = z - zi;
  const sx = fx * fx * (3 - 2 * fx);
  const sz = fz * fz * (3 - 2 * fz);
  const a = hash2(xi, zi);
  const b = hash2(xi + 1, zi);
  const c = hash2(xi, zi + 1);
  const d = hash2(xi + 1, zi + 1);
  return lerp(lerp(a, b, sx), lerp(c, d, sx), sz);
}

const REGION = terrainMeta.regional;
/** Height of the sea surface in the game's units. */
const SEA_LEVEL = -terrainMeta.datum;

/**
 * The lie of the land around the campus, from a coarse copy of the USGS
 * elevation model: the flatlands falling to the Bay in the west and the
 * Berkeley hills climbing in the east.
 */
function regionalHeight(x: number, z: number): number {
  const gx = clamp((x - REGION.x0) / REGION.step, 0, REGION.n - 1.001);
  const gz = clamp((z - REGION.z0) / REGION.step, 0, REGION.n - 1.001);
  const ix = Math.floor(gx);
  const iz = Math.floor(gz);
  const fx = gx - ix;
  const fz = gz - iz;
  const at = (i: number, j: number) => REGION.data[j * REGION.n + i];
  return lerp(lerp(at(ix, iz), at(ix + 1, iz), fx), lerp(at(ix, iz + 1), at(ix + 1, iz + 1), fx), fz);
}

/** Distance outside the campus terrain rectangle (0 inside). */
function outside(x: number, z: number): number {
  const dx = Math.max(EXTENT.minX - x, 0, x - EXTENT.maxX);
  const dz = Math.max(EXTENT.minZ - z, 0, z - EXTENT.maxZ);
  return Math.hypot(dx, dz);
}

function buildLand(): THREE.BufferGeometry {
  const rings = [150, 230, 300, 370, 450, 560, 700, 900, 1200, 1600, 2100, 2700, 3400, 4200, 5200, 6400, 7600, 8800];
  const segments = 96;
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const city = new THREE.Color('#9aa690');
  const green = new THREE.Color('#7f9a5c');
  const hill = new THREE.Color('#9a9f66');
  const forest = new THREE.Color('#5d7a4c');
  const bay = new THREE.Color('#7ea6c8');
  const haze = new THREE.Color(ATMOSPHERE.horizon);
  const c = new THREE.Color();

  for (const r of rings) {
    for (let s = 0; s < segments; s++) {
      const a = (s / segments) * Math.PI * 2;
      const x = CENTER_X + Math.cos(a) * r;
      const z = CENTER_Z + Math.sin(a) * r;
      const d = outside(x, z);
      // Under and beside the real terrain the backdrop sits just below it; further out it follows the region.
      const near = heightAt(clamp(x, EXTENT.minX, EXTENT.maxX), clamp(z, EXTENT.minZ, EXTENT.maxZ)) - 4;
      const y = lerp(near, regionalHeight(x, z), smoothstep(0, 260, d));
      positions.push(x, y, z);

      // Hills are where the land stands well above the campus.
      const hilly = smoothstep(40, 220, y);
      c.copy(y < 60 ? city : green).lerp(hill, hilly);
      c.lerp(forest, hilly * smoothstep(0.45, 0.7, noise(x / 260 + 9, z / 260)) * 0.8);
      if (y <= SEA_LEVEL + 0.5) c.copy(bay);
      // Bake in distance haze beyond the reach of the scene fog so far hills stay readable.
      c.lerp(haze, clamp((r - 1800) / 8000, 0, 0.6));
      colors.push(c.r, c.g, c.b);
    }
  }
  for (let i = 0; i < rings.length - 1; i++) {
    for (let s = 0; s < segments; s++) {
      const a = i * segments + s;
      const b = i * segments + ((s + 1) % segments);
      const d = a + segments;
      const e = b + segments;
      indices.push(a, d, b, b, d, e);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * Everything beyond the playable campus: far ground falling away to the Bay
 * and the Berkeley hills to the east. (Clouds are part of the sky.)
 */
export function Backdrop() {
  const land = useMemo(buildLand, []);
  const landMaterial = useMemo(() => new THREE.MeshLambertMaterial({ vertexColors: true }), []);
  return (
    <group name="backdrop">
      <mesh geometry={land} material={landMaterial} />
    </group>
  );
}
