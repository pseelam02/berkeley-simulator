import * as THREE from 'three';
import { ATMOSPHERE } from '../../environment/atmosphere';
import { campus, EXTENT } from '../data/campus';
import { isTreeless } from '../sites';

// Keep planting, collisions and ground shade on the same survey rows.
export const plantedTrees = campus.trees.filter(([x, z]) => {
  if (isTreeless(x, z)) return false;
  // A canopy peak on Newton Bridge and two inferred trunks on the Union stair.
  if (Math.hypot(x - 214.2, z + 474.8) < 0.5) return false;
  return !(x > -66 && x < -61.5 && z >= 104.5 && z <= 123.3);
});

const { minX, minZ, maxX, maxZ } = EXTENT;
const width = Math.ceil(maxX - minX);
const height = Math.ceil(maxZ - minZ);

// One texel per metre, shared between terrain, paths and plaza materials.
// Peaks under the trunks anchor the trees. Lower values approximate filtered
// light under each crown, projected along the same fixed sun as the scene.
function bakeShade() {
  const data = new Uint8Array(width * height);
  function stamp(x: number, z: number, radius: number, strength: number) {
    const u = x - minX - 0.5;
    const v = z - minZ - 0.5;
    const invR2 = 1 / (radius * radius);
    const right = Math.min(width - 1, u + radius);
    const bottom = Math.min(height - 1, v + radius);
    for (let j = Math.max(0, Math.ceil(v - radius)); j <= bottom; j++) {
      const dz2 = (j - v) ** 2;
      for (let i = Math.max(0, Math.ceil(u - radius)); i <= right; i++) {
        const fade = Math.min(1, (1 - ((i - u) ** 2 + dz2) * invR2) * 1.3);
        if (fade <= 0) continue;
        const k = j * width + i;
        data[k] = Math.max(data[k], strength * fade * fade * (3 - 2 * fade));
      }
    }
  }
  const sun = ATMOSPHERE.sunDirection;
  for (const [x, z, h, r] of plantedTrees) {
    const offset = (0.68 * h) / sun.y;
    stamp(x - sun.x * offset, z - sun.z * offset, Math.max(1.9, r * 1.3), 155);
    stamp(x, z, Math.min(2.6, 1.14 + 0.04 * h), 255);
  }
  const map = new THREE.DataTexture(data, width, height, THREE.RedFormat);
  map.magFilter = map.minFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  return map;
}

let shade: THREE.DataTexture | undefined;
export function treeShadeUniform() {
  return { value: (shade ??= bakeShade()) };
}

// With real-time shadows only keep the contact darkening by the roots.
export const treeShadeGLSL = `
uniform sampler2D uTreeShade;
vec3 shadeUnderTrees(vec2 p, float grain) {
  vec2 uv = (p - vec2(${minX.toFixed(1)}, ${minZ.toFixed(1)})) / vec2(${width}.0, ${height}.0);
  float cover = texture2D(uTreeShade, uv).r;
  #ifdef USE_SHADOWMAP
    float shade = .34 * smoothstep(.61, 1., cover);
  #else
    float shade = cover * (.84 - .27 * grain);
  #endif
  return vec3(1.) - shade * vec3(1., .92, .76);
}
`;
