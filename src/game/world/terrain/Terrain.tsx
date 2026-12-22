import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { QUALITY } from '../../quality';
import { runtime } from '../../../state/runtime';
import { useSettings } from '../../../state/settings';
import { EXTENT } from '../data/campus';
import { photoTexture } from '../photoTextures';
import { StaticColliders, type ColliderShape } from '../../physics/StaticColliders';
import { createCoverWeightsTexture, groundDetailTexture, createGroundTile } from './groundCover';
import { treeShadeGLSL, treeShadeUniform } from './treeShade';
import { TERRAIN_NX, TERRAIN_NZ, TERRAIN_STEP, terrainHeights } from './heightfield';

/** Cells per chunk side. Chunks let the renderer skip ground that is off screen. */
const CHUNK = 64;
const SKIRT_DEPTH = 30;

function heightIndex(ix: number, iz: number): number {
  return Math.min(TERRAIN_NZ - 1, Math.max(0, iz)) * TERRAIN_NX + Math.min(TERRAIN_NX - 1, Math.max(0, ix));
}

interface ChunkLevels {
  centre: THREE.Vector3;
  radius: number;
  /** Full, half and quarter resolution; coarser levels have a hanging skirt that hides seams. */
  levels: THREE.BufferGeometry[];
}

// Interior chunks share the same index buffers at each LOD. The clipped
// east and south boundaries each get their own topology.
function buildChunk(cx: number, cz: number, topology: Map<string, THREE.BufferAttribute>): ChunkLevels {
  const ix0 = cx * CHUNK;
  const iz0 = cz * CHUNK;
  const ix1 = Math.min(ix0 + CHUNK, TERRAIN_NX - 1);
  const iz1 = Math.min(iz0 + CHUNK, TERRAIN_NZ - 1);
  const w = ix1 - ix0 + 1;
  const d = iz1 - iz0 + 1;
  // Vertices: the grid, then a copy of the border ring dropped down for skirts.
  const border: number[] = [];
  for (let x = 0; x < w; x++) border.push(x);
  for (let z = 1; z < d; z++) border.push(z * w + (w - 1));
  for (let x = w - 2; x >= 0; x--) border.push((d - 1) * w + x);
  for (let z = d - 2; z >= 1; z--) border.push(z * w);
  const count = w * d + border.length;
  const positions = new Float32Array(count * 3);
  const normals = new Float32Array(count * 3);
  const uvs = new Float32Array(count * 2);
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
      const len = Math.sqrt(nx * nx + 1 + nz * nz);
      normals[v * 3] = nx / len;
      normals[v * 3 + 1] = 1 / len;
      normals[v * 3 + 2] = nz / len;
      uvs[v * 2] = (x - EXTENT.minX) / spanX;
      uvs[v * 2 + 1] = (z - EXTENT.minZ) / spanZ;
    }
  }
  border.forEach((src, k) => {
    const t = w * d + k;
    positions[t * 3] = positions[src * 3];
    positions[t * 3 + 1] = positions[src * 3 + 1] - 2.5;
    positions[t * 3 + 2] = positions[src * 3 + 2];
    normals[t * 3] = normals[src * 3];
    normals[t * 3 + 1] = normals[src * 3 + 1];
    normals[t * 3 + 2] = normals[src * 3 + 2];
    uvs[t * 2] = uvs[src * 2];
    uvs[t * 2 + 1] = uvs[src * 2 + 1];
  });
  const position = new THREE.BufferAttribute(positions, 3);
  const normal = new THREE.BufferAttribute(normals, 3);
  const uv = new THREE.BufferAttribute(uvs, 2);

  const indexFor = (stride: number) => {
    const key = `${w}:${d}:${stride}`;
    const existing = topology.get(key);
    if (existing) return existing;
    const indices: number[] = [];
    for (let z = 0; z < d - 1; z += stride) {
      const z2 = Math.min(d - 1, z + stride);
      for (let x = 0; x < w - 1; x += stride) {
        const x2 = Math.min(w - 1, x + stride);
        const a = z * w + x;
        const b = z * w + x2;
        const c = z2 * w + x;
        const e = z2 * w + x2;
        // Split along the b-c diagonal; heightfield.heightAt and the physics heightfield use the same split.
        indices.push(a, c, b, b, c, e);
      }
    }
    if (stride > 1) {
      // Skirt: join each coarse border vertex to its dropped copy.
      const ring: number[] = [];
      border.forEach((src, k) => {
        const x = src % w;
        const z = Math.floor(src / w);
        const onGrid = (x % stride === 0 || x === w - 1) && (z % stride === 0 || z === d - 1);
        if (onGrid) ring.push(k);
      });
      for (let k = 0; k < ring.length; k++) {
        const a = border[ring[k]];
        const b = border[ring[(k + 1) % ring.length]];
        const a2 = w * d + ring[k];
        const b2 = w * d + ring[(k + 1) % ring.length];
        indices.push(a, a2, b, b, a2, b2, a, b, a2, b, b2, a2);
      }
    }
    // At most 65×65 vertices plus 256 copies on the skirt.
    const index = new THREE.Uint16BufferAttribute(indices, 1);
    topology.set(key, index);
    return index;
  };
  // All levels share the same position buffer, including the skirt.
  const bounds = new THREE.Box3().setFromBufferAttribute(position);
  const sphere = new THREE.Sphere();
  bounds.getCenter(sphere.center);
  let radiusSq = 0;
  const p = new THREE.Vector3();
  for (let i = 0; i < count; i++) radiusSq = Math.max(radiusSq, p.fromBufferAttribute(position, i).distanceToSquared(sphere.center));
  sphere.radius = Math.sqrt(radiusSq);
  const level = (stride: number): THREE.BufferGeometry => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', position);
    geometry.setAttribute('normal', normal);
    geometry.setAttribute('uv', uv);
    geometry.setIndex(indexFor(stride));
    geometry.boundingBox = bounds;
    geometry.boundingSphere = sphere;
    return geometry;
  };
  const levels = [level(1), level(2), level(4)];
  return { centre: sphere.center.clone(), radius: sphere.radius, levels };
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
    uTreeShade: treeShadeUniform(),
    uWeights: { value: createCoverWeightsTexture() },
    uDetail: { value: groundDetailTexture() },
    uLawn: { value: photoTexture('lawn:color') },
    uEarth: { value: photoTexture('earth:color') },
    uAsphalt: { value: photoTexture('asphalt:color') },
    uConcrete: { value: photoTexture('concrete:color') },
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
${treeShadeGLSL}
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
	// Photographs, nudged to the colours these surfaces have on campus.
	vec3 gLawn = groundTile( uLawn, gp, 2.4 ) * vec3( 0.92, 1.0, 0.86 );
	vec3 gEarth = groundTile( uEarth, gp, 3.0 ) * vec3( 0.82, 0.9, 0.98 );
	vec3 gAsphalt = groundTile( uAsphalt, gp, 3.6 ) * 0.78;
	vec3 gConc = groundTile( uConcrete, gp, 1.5 ) * vec3( 1.42, 1.42, 1.44 );
	vec3 gPlant = groundTile( uPlanting, gp, 2.2 );
	vec3 gCol = gLawn * gw.r + gEarth * gw.g + gAsphalt * gw.b + gPlant * gw.a + gConc * gConcrete;
	float gMacro = texture2D( uDetail, gp / 41.0 ).r;
	float gMeso = texture2D( uDetail, gp / 7.3 ).r;
	gCol *= 0.8 + gMacro * 0.28 + gMeso * 0.12;
	// Steep ground: wall where the surroundings are paved, bare earth elsewhere.
	float gSteep = 1.0 - smoothstep( 0.56, 0.78, vGroundUp );
	vec3 gWall = mix( gEarth * 0.72, gConc * 0.8, clamp( gConcrete + gw.b, 0.0, 1.0 ) );
	gCol = mix( gCol, gWall, gSteep );
	diffuseColor.rgb *= gCol * shadeUnderTrees(gp, gMeso);
`,
      );
  };
  return material;
}

export function Terrain() {
  const { lodDistance, viewDistance } = useSettings((s) => QUALITY[s.quality]);
  const { chunks, skirt, collider, root } = useMemo(() => {
    const material = createGroundMaterial();
    const group = new THREE.Group();
    const topology = new Map<string, THREE.BufferAttribute>();
    const list: Array<ChunkLevels & { meshes: THREE.Mesh[] }> = [];
    for (let cz = 0; cz * CHUNK < TERRAIN_NZ - 1; cz++) {
      for (let cx = 0; cx * CHUNK < TERRAIN_NX - 1; cx++) {
        const chunk = buildChunk(cx, cz, topology);
        const meshes = chunk.levels.map((geometry, i) => {
          const mesh = new THREE.Mesh(geometry, material);
          mesh.receiveShadow = true;
          mesh.visible = i === 2;
          group.add(mesh);
          return mesh;
        });
        list.push({ ...chunk, meshes });
      }
    }
    return { chunks: list, skirt: buildSkirt(), collider: buildCollider(), root: group };
  }, []);
  const skirtMaterial = useMemo(() => new THREE.MeshStandardMaterial({ color: '#77705f', roughness: 1, side: THREE.DoubleSide }), []);
  const timer = useRef(0);

  // Ground near the viewer is drawn at full resolution; further away at half, then a quarter.
  useFrame((_, dt) => {
    timer.current -= dt;
    if (timer.current > 0) return;
    timer.current = 0.25;
    const cam = runtime.camera;
    const full = lodDistance * 1.5;
    const half = lodDistance * 3.6;
    for (const c of chunks) {
      const dist = Math.hypot(c.centre.x - cam.x, c.centre.y - cam.y, c.centre.z - cam.z) - c.radius;
      const outside = Math.hypot(c.centre.x - cam.x, c.centre.z - cam.z) - c.radius > viewDistance * 1.28;
      const level = outside ? -1 : dist < full ? 0 : dist < half ? 1 : 2;
      for (let i = 0; i < 3; i++) c.meshes[i].visible = i === level;
    }
  });

  return (
    <group name="terrain">
      <primitive object={root} />
      <mesh geometry={skirt} material={skirtMaterial} />
      <StaticColliders shapes={collider} group="world" />
    </group>
  );
}
