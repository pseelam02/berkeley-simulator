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
import { broadleafGeometry, coniferGeometry, planeTreeGeometry, shrubGeometry } from './propGeometry';

type TreeModel = 'broadleaf' | 'plane' | 'conifer';

/** Height and crown radius of each tree model at scale 1, metres. */
const MODEL_SIZE: Record<TreeModel, { height: number; radius: number }> = {
  broadleaf: { height: 6.4, radius: 2.6 },
  plane: { height: 6.8, radius: 3.2 },
  conifer: { height: 20.3, radius: 3.1 },
};

const TREE_TINTS = [0.92, 1.0, 1.08];

/**
 * Trees and shrubs.
 *
 * Every tree is a real one: its position, height and crown width were measured
 * from the 2021 LiDAR canopy model (campus.trees). Shrubs fill the cells the
 * ground-cover map classifies as low planting.
 */
export function Vegetation() {
  const density = useSettings((s) => QUALITY[s.quality].vegetation);
  const geometry = useMemo(
    () => ({ broadleaf: broadleafGeometry(), plane: planeTreeGeometry(), conifer: coniferGeometry(), shrub: shrubGeometry() }),
    [],
  );
  const material = useMemo(() => new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.95 }), []);

  const { byModel, colliders } = useMemo(() => {
    const groups: Record<TreeModel, PropInstance[]> = { broadleaf: [], plane: [], conifer: [] };
    const shapes: ColliderShape[] = [];
    for (const [x, z, h, r, kind] of campus.trees) {
      if (isTreeless(x, z)) continue;
      const model: TreeModel = kind === TREE.conifer ? 'conifer' : kind === TREE.plane ? 'plane' : 'broadleaf';
      const size = MODEL_SIZE[model];
      const hsh = hash2(x * 1.7, z * 2.3);
      const tint = TREE_TINTS[Math.floor(hsh * TREE_TINTS.length)] * (kind === TREE.eucalyptus ? 0.86 : kind === TREE.oak ? 0.82 : 1);
      const wide = Math.max(1.3, r) / size.radius;
      const y = heightAt(x, z);
      groups[model].push({
        x,
        y: y - 0.12,
        z,
        rotY: hsh * Math.PI * 2,
        sx: wide,
        sy: h / size.height,
        sz: wide,
        color: new THREE.Color(tint * (0.97 + hsh * 0.08), tint, tint * (0.9 + hsh * 0.12)),
      });
      shapes.push({ type: 'cylinder', x, y: y + 1.7, z, halfHeight: 1.8, radius: Math.min(0.9, 0.16 + h * 0.014) });
    }
    return { byModel: groups, colliders: shapes };
  }, []);

  const shrubs = useMemo(() => {
    const out: PropInstance[] = [];
    const step = 2.6;
    for (let gz = EXTENT.minZ + 2; gz < EXTENT.maxZ - 2; gz += step) {
      for (let gx = EXTENT.minX + 2; gx < EXTENT.maxX - 2; gx += step) {
        const x = gx + hash2(gx, gz) * step;
        const z = gz + hash2(gz, gx) * step;
        if (cover.at(x, z) !== COVER.planting) continue;
        if (hash2(x * 3.1, z * 1.3) > density) continue;
        if (occupancyAt(x, z) & (OCC.building | OCC.path | OCC.water) || isKeptClear(x, z)) continue;
        const s = 0.7 + hash2(x, z * 2) * 0.8;
        out.push({
          x,
          y: heightAt(x, z) - 0.08,
          z,
          rotY: hash2(x * 3, z * 5) * 6.28,
          sx: s * (0.9 + hash2(x, z * 2) * 0.5),
          sy: s,
          sz: s,
          color: new THREE.Color().setHSL(0.27 + hash2(x, z) * 0.06, 0.4, 0.5 + hash2(z, x) * 0.14),
        });
      }
    }
    return out;
  }, [density]);

  return (
    <group name="vegetation">
      <InstancedProps instances={byModel.broadleaf} geometry={geometry.broadleaf.near} farGeometry={geometry.broadleaf.far} material={material} />
      <InstancedProps instances={byModel.plane} geometry={geometry.plane.near} farGeometry={geometry.plane.far} material={material} />
      <InstancedProps instances={byModel.conifer} geometry={geometry.conifer.near} farGeometry={geometry.conifer.far} material={material} />
      <InstancedProps instances={shrubs} geometry={geometry.shrub.near} material={material} range="near" castShadow={false} />
      <StaticColliders shapes={colliders} group="prop" />
    </group>
  );
}
