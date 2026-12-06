import { useMemo } from 'react';
import * as THREE from 'three';
import { EXTENT } from '../data/campus';
import { StaticColliders, type ColliderShape } from '../../physics/StaticColliders';
import { createCoverWeightsTexture, createGroundDetailTexture, createGroundTile } from './groundCover';
import { TERRAIN_NX, TERRAIN_NZ, TERRAIN_STEP, terrainHeights } from './heightfield';

/** Cells per chunk side. Chunks let the renderer skip ground that is off screen. */
const CHUNK = 64;
const SKIRT_DEPTH = 30;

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
  const indices = new Uint16Array((w - 1) * (d - 1) * 6);
  let i = 0;
  for (let z = 0; z < d - 1; z++) {
    for (let x = 0; x < w - 1; x++) {
      const a = z * w + x;
      const b = a + 1;
      const c = a + w;
      const e = c + 1;
      // Split along the b-c diagonal; heightfield.heightAt and the physics heightfield use the same split.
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
  return [
    {
      type: 'heightfield',
      nx: TERRAIN_NX,
      nz: TERRAIN_NZ,
      heights: terrainHeights,
      minX: EXTENT.minX,
      minZ: EXTENT.minZ,
      step: TERRAIN_STEP,
    },
  ];
}

/**
 * The ground shader blends five tiling surfaces by the weights in the cover
 * map, darkens and tints them with large-scale noise, and turns very steep
 * ground (retaining walls, cut banks) into bare wall or earth.
 */
function createGroundMaterial(): THREE.MeshStandardMaterial {
  const uniforms = {
    uWeights: { value: createCoverWeightsTexture() },
    uDetail: { value: createGroundDetailTexture() },
    uLawn: { value: createGroundTile('lawn') },
    uEarth: { value: createGroundTile('earth') },
    uAsphalt: { value: createGroundTile('asphalt') },
    uConcrete: { value: createGroundTile('concrete') },
    uPlanting: { value: createGroundTile('planting') },
  };
  const material = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.96, metalness: 0 });
  // A map must be set for the shader to carry vMapUv; it is replaced by the blend below.
  material.map = uniforms.uDetail.value;
  material.userData.uniforms = uniforms;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vGroundPos;\nvarying float vGroundUp;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n\tvGroundPos = position;\n\tvGroundUp = normal.y;');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec3 vGroundPos;
varying float vGroundUp;
uniform sampler2D uWeights;
uniform sampler2D uDetail;
uniform sampler2D uLawn;
uniform sampler2D uEarth;
uniform sampler2D uAsphalt;
uniform sampler2D uConcrete;
uniform sampler2D uPlanting;
vec3 groundTile( sampler2D tex, vec2 p, float size ) {
	// Two scales of the same tile hide its repetition.
	return texture2D( tex, p / size ).rgb * 0.62 + texture2D( tex, p / ( size * 4.7 ) + 0.37 ).rgb * 0.38;
}`,
      )
      .replace(
        '#include <map_fragment>',
        `
	vec4 gw = texture2D( uWeights, vMapUv );
	float gConcrete = clamp( 1.0 - gw.r - gw.g - gw.b - gw.a, 0.0, 1.0 );
	vec2 gp = vGroundPos.xz;
	vec3 gLawn = groundTile( uLawn, gp, 2.6 );
	vec3 gEarth = groundTile( uEarth, gp, 3.4 );
	vec3 gAsphalt = groundTile( uAsphalt, gp, 3.0 );
	vec3 gConc = groundTile( uConcrete, gp, 4.2 );
	vec3 gPlant = groundTile( uPlanting, gp, 2.2 );
	vec3 gCol = gLawn * gw.r + gEarth * gw.g + gAsphalt * gw.b + gPlant * gw.a + gConc * gConcrete;
	float gMacro = texture2D( uDetail, gp / 41.0 ).r;
	float gMeso = texture2D( uDetail, gp / 7.3 ).r;
	gCol *= 0.74 + gMacro * 0.34 + gMeso * 0.2;
	// Steep ground: wall where the surroundings are paved, bare earth elsewhere.
	float gSteep = smoothstep( 0.78, 0.56, vGroundUp );
	vec3 gWall = mix( gEarth * 0.72, gConc * 0.8, clamp( gConcrete + gw.b, 0.0, 1.0 ) );
	gCol = mix( gCol, gWall, gSteep );
	diffuseColor.rgb *= gCol;
`,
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
  const skirtMaterial = useMemo(() => new THREE.MeshStandardMaterial({ color: '#77705f', roughness: 1, side: THREE.DoubleSide }), []);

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
