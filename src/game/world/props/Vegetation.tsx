import { useFrame } from '@react-three/fiber';
import { useMemo } from 'react';
import * as THREE from 'three';
import { QUALITY } from '../../quality';
import { useSettings } from '../../../state/settings';
import { StaticColliders, type ColliderShape } from '../../physics/StaticColliders';
import { cover, EXTENT } from '../data/campus';
import { COVER, TREE } from '../data/types';
import { hash2 } from '../geo';
import { OCC, occupancyAt } from '../occupancy';
import { isKeptClear } from '../sites';
import { plantedTrees } from '../terrain/treeShade';
import { creekProfiles, heightAt } from '../terrain/heightfield';
import { InstancedProps, type PropInstance } from './InstancedProps';
import { shrubModel, treeMaterials, treeModels, treeWind, type TreeHabit } from './treeModels';

const HABITS: TreeHabit[] = ['broadleaf', 'oak', 'plane', 'pollard', 'redwood', 'eucalyptus'];

/** Which model a surveyed tree gets: its recorded kind where known, otherwise its shape. */
function habitOf(kind: number, height: number, radius: number): TreeHabit {
  if (kind === TREE.conifer) return 'redwood';
  // The campus's formal plane trees (Sproul Plaza, the Campanile esplanade) are pollarded and kept
  // under about 11 m; a plane left to grow is twice that.
  if (kind === TREE.plane) return height <= 11.5 ? 'pollard' : 'plane';
  if (kind === TREE.eucalyptus) return 'eucalyptus';
  if (kind === TREE.oak) return 'oak';
  // Broad and low crowns have the habit of the campus's coast live oaks.
  return radius / height > 0.42 && height < 17 ? 'oak' : 'broadleaf';
}

/**
 * Trees and shrubs.
 *
 * Every tree is a real one: its position, height and crown width were measured
 * from the 2021 LiDAR canopy model (campus.trees). Shrubs fill the cells the
 * ground-cover map classifies as low planting.
 */
export function Vegetation() {
  const density = useSettings((s) => QUALITY[s.quality].vegetation);
  const models = useMemo(treeModels, []);
  const materials = useMemo(treeMaterials, []);
  const shrub = useMemo(shrubModel, []);

  const { byHabit, colliders } = useMemo(() => {
    const groups = Object.fromEntries(HABITS.map((h) => [h, [] as PropInstance[]])) as Record<TreeHabit, PropInstance[]>;
    const shapes: ColliderShape[] = [];
    for (const [x, z, h, r, kind] of plantedTrees) {
      const habit = habitOf(kind, h, r);
      const model = models[habit];
      const hsh = hash2(x * 1.7, z * 2.3);
      const warm = hash2(z * 0.9, x * 1.3);
      // Individual trees differ a little in tone; oaks are darker, planes brighter.
      const tone = (habit === 'oak' ? 0.78 : habit === 'plane' || habit === 'pollard' ? 1.08 : 0.94) * (0.9 + hsh * 0.22);
      const wide = Math.max(habit === 'redwood' ? 1.6 : 1.4, r) / model.radius;
      const y = heightAt(x, z);
      groups[habit].push({
        x,
        y: y - 0.1,
        z,
        rotY: hsh * Math.PI * 2,
        sx: wide,
        sy: h,
        sz: wide * (0.9 + warm * 0.2),
        color: new THREE.Color(tone * (0.96 + warm * 0.1), tone, tone * (0.86 + warm * 0.14)),
      });
      shapes.push({ type: 'cylinder', x, y: y + 1.7, z, halfHeight: 1.8, radius: Math.min(1.0, 0.16 + h * 0.014) });
    }
    return { byHabit: groups, colliders: shapes };
  }, [models]);

  const shrubs = useMemo(() => {
    const out: PropInstance[] = [];
    const step = 2.4;
    for (let gz = EXTENT.minZ + 2; gz < EXTENT.maxZ - 2; gz += step) {
      for (let gx = EXTENT.minX + 2; gx < EXTENT.maxX - 2; gx += step) {
        const x = gx + hash2(gx, gz) * step;
        const z = gz + hash2(gz, gx) * step;
        if (cover.at(x, z) !== COVER.planting) continue;
        if (hash2(x * 3.1, z * 1.3) > density) continue;
        if (occupancyAt(x, z) & (OCC.building | OCC.path | OCC.water) || isKeptClear(x, z)) continue;
        const s = 0.8 + hash2(x, z * 2) * 0.9;
        const tone = 0.7 + hash2(z, x) * 0.3;
        out.push({ x, y: heightAt(x, z) - 0.06, z, rotY: hash2(x * 3, z * 5) * 6.28, sx: s * 1.25, sy: s, sz: s * 1.25, color: new THREE.Color(tone * 0.95, tone, tone * 0.85) });
      }
    }
    return out;
  }, [density]);

  // Stones line every open stream: a few big ones at the water's edge, smaller ones in the bed.
  const { stone, distantStone, stoneMaterial, stones } = useMemo(() => {
    const geometry = new THREE.IcosahedronGeometry(1, 1);
    const p = geometry.getAttribute('position');
    for (let i = 0; i < p.count; i++) {
      const k = 0.78 + hash2(p.getX(i) * 7.3 + p.getY(i) * 3.1, p.getZ(i) * 5.7) * 0.4;
      p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.62, p.getZ(i) * k);
    }
    geometry.computeVertexNormals();
    const out: PropInstance[] = [];
    for (const creek of creekProfiles) {
      let carry = 0;
      for (let i = 0; i < creek.pts.length - 1; i++) {
        const [x0, z0] = creek.pts[i];
        const [x1, z1] = creek.pts[i + 1];
        const len = Math.hypot(x1 - x0, z1 - z0);
        if (len < 1e-3) continue;
        for (let s = carry; s < len; s += 1.1) {
          const f = s / len;
          const cx = x0 + (x1 - x0) * f;
          const cz = z0 + (z1 - z0) * f;
          const h = hash2(cx * 1.9, cz * 2.7);
          if (h > 0.72) continue;
          const side = hash2(cz * 3.3, cx) < 0.5 ? -1 : 1;
          const off = side * (0.5 + hash2(cx * 5.1, cz * 1.7) * 1.5);
          const x = cx + (-(z1 - z0) / len) * off;
          const z = cz + ((x1 - x0) / len) * off;
          const size = Math.abs(off) > 1.25 ? 0.4 + h * 0.7 : 0.16 + h * 0.34;
          const tone = 0.7 + hash2(x * 9, z * 4) * 0.3;
          out.push({ x, y: heightAt(x, z) + size * 0.1, z, rotY: h * 20, sx: size, sy: size * (0.7 + h * 0.5), sz: size * (0.8 + hash2(z, x) * 0.5), color: new THREE.Color(tone, tone * 0.98, tone * 0.93) });
        }
        carry = (carry - len) % 1.1;
        if (carry < 0) carry += 1.1;
      }
    }
    // Use a 20-triangle silhouette for the hundreds of stones beyond
    // the near-detail range. They share the existing instanced batches.
    return {
      stone: geometry,
      distantStone: new THREE.IcosahedronGeometry(1, 0).scale(1, 0.62, 1),
      stoneMaterial: new THREE.MeshStandardMaterial({ color: '#8d897f', roughness: 0.95, metalness: 0 }),
      stones: out,
    };
  }, []);

  useFrame((_, dt) => {
    if (!useSettings.getState().reducedMotion) treeWind.value += Math.min(dt, 0.1);
  });

  return (
    <group name="vegetation">
      {HABITS.map((habit) => (
        <InstancedProps
          key={habit}
          instances={byHabit[habit]}
          geometry={models[habit].near}
          farGeometry={models[habit].far}
          material={materials[models[habit].foliage].near}
          farMaterial={materials[models[habit].foliage].far}
          chunkSize={160}
        />
      ))}
      <InstancedProps instances={shrubs} geometry={shrub} material={materials.leaf.near} range="near" castShadow={false} chunkSize={128} />
      <InstancedProps instances={stones} geometry={stone} farGeometry={distantStone} material={stoneMaterial} range="near" chunkSize={128} />
      <StaticColliders shapes={colliders} group="prop" />
    </group>
  );
}
