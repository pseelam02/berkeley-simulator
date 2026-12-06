import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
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

function buildCloud(seed: number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const puffs = 5 + Math.floor(hash2(seed, 1) * 4);
  for (let i = 0; i < puffs; i++) {
    const r = 0.55 + hash2(seed, i + 2) * 0.6;
    const g = new THREE.IcosahedronGeometry(r, 1);
    g.scale(1.25, 0.62, 1);
    g.translate((i - puffs / 2) * 0.72 + hash2(i, seed) * 0.4, hash2(seed + 5, i) * 0.3, (hash2(i + 9, seed) - 0.5) * 1.1);
    parts.push(g);
  }
  // Merge by hand: all parts share the same attributes.
  const total = parts.reduce((n, g) => n + g.getAttribute('position').count, 0);
  const positions = new Float32Array(total * 3);
  let offset = 0;
  for (const g of parts) {
    positions.set(g.getAttribute('position').array as Float32Array, offset);
    offset += g.getAttribute('position').count * 3;
    g.dispose();
  }
  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.computeVertexNormals();
  return merged;
}

const CLOUD_COUNT = 22;
const CLOUD_RANGE = 3200;

/**
 * Everything beyond the playable campus: far ground falling away to the Bay,
 * the Berkeley hills to the east, and slow low-poly clouds.
 */
export function Backdrop() {
  const land = useMemo(buildLand, []);
  const landMaterial = useMemo(() => new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), []);
  const clouds = useRef<THREE.Group>(null);

  const cloudSet = useMemo(() => {
    const geometries = [0, 1, 2, 3].map((i) => buildCloud(i * 13 + 1));
    const material = new THREE.MeshLambertMaterial({ color: '#ffffff', emissive: '#b8c8dc', emissiveIntensity: 0.55, flatShading: true, fog: false });
    const items = Array.from({ length: CLOUD_COUNT }, (_, i) => {
      const scale = 70 + hash2(i, 3) * 130;
      return {
        geometry: geometries[i % geometries.length],
        position: [(hash2(i, 7) - 0.5) * 2 * CLOUD_RANGE, 330 + hash2(i, 11) * 260, (hash2(i, 17) - 0.5) * 2 * CLOUD_RANGE] as [number, number, number],
        scale: [scale, scale * 0.8, scale] as [number, number, number],
        rotation: hash2(i, 23) * Math.PI * 2,
      };
    });
    return { material, items };
  }, []);

  // Clouds drift east and wrap around.
  useFrame((_, dt) => {
    const group = clouds.current;
    if (!group) return;
    for (const cloud of group.children) {
      cloud.position.x += dt * 5.5;
      if (cloud.position.x > CLOUD_RANGE) cloud.position.x -= CLOUD_RANGE * 2;
    }
  });

  return (
    <group name="backdrop">
      <mesh geometry={land} material={landMaterial} />
      <group ref={clouds}>
        {cloudSet.items.map((cloud, i) => (
          <mesh key={i} geometry={cloud.geometry} material={cloudSet.material} position={cloud.position} scale={cloud.scale} rotation={[0, cloud.rotation, 0]} />
        ))}
      </group>
    </group>
  );
}
