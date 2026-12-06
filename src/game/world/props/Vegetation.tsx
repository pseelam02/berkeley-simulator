import { useFrame } from '@react-three/fiber';
import { useMemo } from 'react';
import * as THREE from 'three';
import { QUALITY } from '../../quality';
import { useSettings } from '../../../state/settings';
import { StaticColliders, type ColliderShape } from '../../physics/StaticColliders';
import { campus, cover, EXTENT } from '../data/campus';
import { COVER, TREE } from '../data/types';
import { hash2 } from '../geo';
import { OCC, occupancyAt } from '../occupancy';
import { isKeptClear, isTreeless } from '../sites';
import { heightAt } from '../terrain/heightfield';
import { InstancedProps, type PropInstance } from './InstancedProps';
import { shrubModel, treeMaterials, treeModels, treeWind, type TreeHabit } from './treeModels';

const HABITS: TreeHabit[] = ['broadleaf', 'oak', 'plane', 'redwood', 'eucalyptus'];

/** Which model a surveyed tree gets: its recorded kind where known, otherwise its shape. */
function habitOf(kind: number, height: number, radius: number): TreeHabit {
  if (kind === TREE.conifer) return 'redwood';
  if (kind === TREE.plane) return 'plane';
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
    for (const [x, z, h, r, kind] of campus.trees) {
      if (isTreeless(x, z)) continue;
      const habit = habitOf(kind, h, r);
      const model = models[habit];
      const hsh = hash2(x * 1.7, z * 2.3);
      const warm = hash2(z * 0.9, x * 1.3);
      // Individual trees differ a little in tone; oaks are darker, planes brighter.
      const tone = (habit === 'oak' ? 0.78 : habit === 'plane' ? 1.08 : 0.94) * (0.9 + hsh * 0.22);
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

  useFrame((_, dt) => {
    treeWind.value += dt;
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
      <StaticColliders shapes={colliders} group="prop" />
    </group>
  );
}
