import { useMemo } from 'react';
import * as THREE from 'three';
import { EXTENT } from '../data/campus';
import { StaticColliders, type ColliderShape } from '../../physics/StaticColliders';
import { createGroundCoverTexture, createGroundDetailTexture } from './groundCover';
import { TERRAIN_NX, TERRAIN_NZ, TERRAIN_STEP, terrainHeights } from './heightfield';

/** Cells per chunk side. Chunks let the renderer skip ground that is off screen. */
const CHUNK = 32;
const SKIRT_DEPTH = 14;

function heightIndex(ix: number, iz: number): number {
  return Math.min(TERRAIN_NZ - 1, Math.max(0, iz)) * TERRAIN_NX + Math.min(TERRAIN_NX - 1, Math.max(0, ix));
}

function buildChunk(cx: number, cz: number): THREE.BufferGeometry {
  const ix0 = cx * CHUNK;
  const iz0 = cz * CHUNK;
  const ix1 = Math.min(ix0 + CHUNK, TERRAIN_NX - 1);
  const iz1 = Math.min(iz0 + CHUNK, TERRAIN_NZ - 1);
  const w = ix1 - ix0 + 1;
  const d = iz1 - iz0 + 1;
  const positions = new Float32Array(w * d * 3);
  const normals = new Float32Array(w * d * 3);
  const uvs = new Float32Array(w * d * 2);
  const spanX = EXTENT.maxX - EXTENT.minX;
  const spanZ = EXTENT.maxZ - EXTENT.minZ;

  let v = 0;
  for (let iz = iz0; iz <= iz1; iz++) {
    for (let ix = ix0; ix <= ix1; ix++, v++) {
      const x = EXTENT.minX + ix * TERRAIN_STEP;
      const z = EXTENT.minZ + iz * TERRAIN_STEP;
      positions[v * 3] = x;
      positions[v * 3 + 1] = terrainHeights[iz * TERRAIN_NX + ix];
      positions[v * 3 + 2] = z;
      // Normals come from the whole grid, so lighting is continuous across chunk edges.
      const dx = terrainHeights[heightIndex(ix + 1, iz)] - terrainHeights[heightIndex(ix - 1, iz)];
      const dz = terrainHeights[heightIndex(ix, iz + 1)] - terrainHeights[heightIndex(ix, iz - 1)];
      const nx = -dx / (2 * TERRAIN_STEP);
      const nz = -dz / (2 * TERRAIN_STEP);
      const len = Math.hypot(nx, 1, nz);
      normals[v * 3] = nx / len;
      normals[v * 3 + 1] = 1 / len;
      normals[v * 3 + 2] = nz / len;
      uvs[v * 2] = (x - EXTENT.minX) / spanX;
      uvs[v * 2 + 1] = (z - EXTENT.minZ) / spanZ;
    }
  }
  const indices = new Uint32Array((w - 1) * (d - 1) * 6);
  let i = 0;
  for (let z = 0; z < d - 1; z++) {
    for (let x = 0; x < w - 1; x++) {
      const a = z * w + x;
      const b = a + 1;
      const c = a + w;
      const e = c + 1;
      // Split along the b-c diagonal; heightfield.heightAt assumes the same split.
      indices[i++] = a;
      indices[i++] = c;
      indices[i++] = b;
      indices[i++] = b;
      indices[i++] = c;
      indices[i++] = e;
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geometry.setIndex(new THREE.BufferAttribute(indices, 1));
  geometry.computeBoundingSphere();
  geometry.computeBoundingBox();
  return geometry;
}

/** A wall hanging down from the terrain's outer edge so the world never shows a gap at its rim. */
function buildSkirt(): THREE.BufferGeometry {
  const positions: number[] = [];
  const indices: number[] = [];
  const edge = (ix: number, iz: number) => {
    positions.push(EXTENT.minX + ix * TERRAIN_STEP, terrainHeights[iz * TERRAIN_NX + ix], EXTENT.minZ + iz * TERRAIN_STEP);
    positions.push(EXTENT.minX + ix * TERRAIN_STEP, terrainHeights[iz * TERRAIN_NX + ix] - SKIRT_DEPTH, EXTENT.minZ + iz * TERRAIN_STEP);
  };
  const strip = (cells: Array<[number, number]>) => {
    const base = positions.length / 3;
    for (const [ix, iz] of cells) edge(ix, iz);
    for (let k = 0; k < cells.length - 1; k++) {
      const a = base + k * 2;
      indices.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
    }
  };
  const range = (n: number) => Array.from({ length: n }, (_, k) => k);
  strip(range(TERRAIN_NX).map((ix) => [ix, 0]));
  strip(range(TERRAIN_NX).map((ix) => [ix, TERRAIN_NZ - 1]));
  strip(range(TERRAIN_NZ).map((iz) => [0, iz]));
  strip(range(TERRAIN_NZ).map((iz) => [TERRAIN_NX - 1, iz]));
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function buildCollider(): ColliderShape[] {
  const vertices = new Float32Array(TERRAIN_NX * TERRAIN_NZ * 3);
  for (let iz = 0; iz < TERRAIN_NZ; iz++) {
    for (let ix = 0; ix < TERRAIN_NX; ix++) {
      const v = (iz * TERRAIN_NX + ix) * 3;
      vertices[v] = EXTENT.minX + ix * TERRAIN_STEP;
      vertices[v + 1] = terrainHeights[iz * TERRAIN_NX + ix];
      vertices[v + 2] = EXTENT.minZ + iz * TERRAIN_STEP;
    }
  }
  const indices = new Uint32Array((TERRAIN_NX - 1) * (TERRAIN_NZ - 1) * 6);
  let i = 0;
  for (let iz = 0; iz < TERRAIN_NZ - 1; iz++) {
    for (let ix = 0; ix < TERRAIN_NX - 1; ix++) {
      const a = iz * TERRAIN_NX + ix;
      const b = a + 1;
      const c = a + TERRAIN_NX;
      const e = c + 1;
      indices[i++] = a;
      indices[i++] = c;
      indices[i++] = b;
      indices[i++] = b;
      indices[i++] = c;
      indices[i++] = e;
    }
  }
  return [{ type: 'trimesh', vertices, indices }];
}

function createGroundMaterial(): THREE.MeshStandardMaterial {
  const detail = createGroundDetailTexture();
  const repeatX = (EXTENT.maxX - EXTENT.minX) / 7;
  const repeatZ = (EXTENT.maxZ - EXTENT.minZ) / 7;
  const material = new THREE.MeshStandardMaterial({ map: createGroundCoverTexture(), roughness: 1, metalness: 0 });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uDetail = { value: detail };
    shader.uniforms.uDetailRepeat = { value: new THREE.Vector2(repeatX, repeatZ) };
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D uDetail;\nuniform vec2 uDetailRepeat;')
      .replace(
        '#include <map_fragment>',
        '#include <map_fragment>\n\tdiffuseColor.rgb *= 0.55 + texture2D( uDetail, vMapUv * uDetailRepeat ).r * 0.9;',
      );
  };
  return material;
}

export function Terrain() {
  const { chunks, skirt, collider } = useMemo(() => {
    const list: THREE.BufferGeometry[] = [];
    for (let cz = 0; cz * CHUNK < TERRAIN_NZ - 1; cz++) {
      for (let cx = 0; cx * CHUNK < TERRAIN_NX - 1; cx++) list.push(buildChunk(cx, cz));
    }
    return { chunks: list, skirt: buildSkirt(), collider: buildCollider() };
  }, []);
  const material = useMemo(createGroundMaterial, []);
  const skirtMaterial = useMemo(() => new THREE.MeshStandardMaterial({ color: '#6f8550', roughness: 1, side: THREE.DoubleSide }), []);

  return (
    <group name="terrain">
      {chunks.map((geometry, i) => (
        <mesh key={i} geometry={geometry} material={material} receiveShadow />
      ))}
      <mesh geometry={skirt} material={skirtMaterial} />
      <StaticColliders shapes={collider} group="world" />
    </group>
  );
}
