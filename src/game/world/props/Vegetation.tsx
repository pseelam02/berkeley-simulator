import { useMemo } from 'react';
import * as THREE from 'three';
import { QUALITY } from '../../quality';
import { useSettings } from '../../../state/settings';
import { StaticColliders, type ColliderShape } from '../../physics/StaticColliders';
import { campus, EXTENT } from '../data/campus';
import { hash2, mulberry32 } from '../geo';
import { isOpenGround, OCC, occupancyAt } from '../occupancy';
import { HIDDEN_BUILDINGS } from '../sites';
import { heightAt } from '../terrain/heightfield';
import { InstancedProps, type PropInstance } from './InstancedProps';
import { broadleafGeometry, coniferGeometry, planeTreeGeometry, shrubGeometry } from './propGeometry';

type TreeKind = 'broadleaf' | 'plane' | 'conifer';

interface Tree {
  kind: TreeKind;
  x: number;
  z: number;
  scale: number;
  /** 0..1, decides which trees remain at lower vegetation settings. */
  rank: number;
  /** Trees recorded in the map data are always kept. */
  mapped: boolean;
}

/** Where plane trees stand in formal rows: Sproul Plaza and the Campanile esplanade. */
function isFormalGrove(x: number, z: number): boolean {
  return (Math.abs(x - 2) < 18 && z > 4 && z < 166) || (x > 138 && x < 190 && z > -250 && z < -186);
}

function placeTrees(): { trees: Tree[]; shrubs: PropInstance[] } {
  const rng = mulberry32(4242);
  const trees: Tree[] = [];
  const cell = 5;
  const taken = new Map<string, Tree[]>();
  const key = (x: number, z: number) => `${Math.floor(x / cell)}:${Math.floor(z / cell)}`;
  const tooClose = (x: number, z: number, min: number) => {
    const cx = Math.floor(x / cell);
    const cz = Math.floor(z / cell);
    const r = Math.ceil(min / cell);
    for (let dz = -r; dz <= r; dz++) {
      for (let dx = -r; dx <= r; dx++) {
        for (const t of taken.get(`${cx + dx}:${cz + dz}`) ?? []) {
          if (Math.hypot(t.x - x, t.z - z) < min) return true;
        }
      }
    }
    return false;
  };
  const add = (tree: Tree) => {
    trees.push(tree);
    const k = key(tree.x, tree.z);
    const list = taken.get(k);
    if (list) list.push(tree);
    else taken.set(k, [tree]);
  };

  // 1. Trees surveyed in OpenStreetMap.
  for (const [x, z, kind] of campus.trees) {
    const formal = isFormalGrove(x, z);
    add({
      kind: formal || kind === 2 ? 'plane' : kind === 1 ? 'conifer' : 'broadleaf',
      x,
      z,
      scale: formal ? 0.95 + rng() * 0.15 : 0.95 + rng() * 0.45,
      rank: 0,
      mapped: true,
    });
  }

  // 2. Fill in: dense in mapped woodland, sparse on open ground, rare on lawns.
  const grid = 6;
  for (let gz = EXTENT.minZ + 4; gz < EXTENT.maxZ - 4; gz += grid) {
    for (let gx = EXTENT.minX + 4; gx < EXTENT.maxX - 4; gx += grid) {
      const x = gx + rng() * grid;
      const z = gz + rng() * grid;
      const roll = rng();
      const pick = rng();
      const size = rng();
      const rank = rng();
      if (z > 180) continue; // city blocks south of Bancroft Way
      if (!isOpenGround(x, z)) continue;
      const occ = occupancyAt(x, z);
      const chance = occ & OCC.wood ? 0.85 : occ & OCC.scrub ? 0 : occ & OCC.lawn ? 0.02 : 0.11;
      if (roll > chance) continue;
      const wood = (occ & OCC.wood) !== 0;
      const kind: TreeKind = wood ? (pick < 0.42 ? 'conifer' : 'broadleaf') : pick < 0.13 ? 'conifer' : pick < 0.3 ? 'plane' : 'broadleaf';
      if (tooClose(x, z, kind === 'conifer' ? 4.5 : 6)) continue;
      add({ kind, x, z, scale: kind === 'conifer' ? 0.65 + size * 0.6 : 0.9 + size * 0.6, rank, mapped: false });
    }
  }

  // 3. Shrubs: mapped scrub, woodland understorey and planting along building walls.
  const shrubs: PropInstance[] = [];
  const shrubTint = (x: number, z: number) => new THREE.Color().setHSL(0.27 + hash2(x, z) * 0.06, 0.4, 0.5 + hash2(z, x) * 0.14);
  const addShrub = (x: number, z: number, s: number) => {
    shrubs.push({ x, y: heightAt(x, z) - 0.08, z, rotY: hash2(x * 3, z * 5) * 6.28, sx: s * (0.9 + hash2(x, z * 2) * 0.5), sy: s, sz: s, color: shrubTint(x, z) });
  };
  for (let gz = EXTENT.minZ + 2; gz < EXTENT.maxZ - 2; gz += 3.5) {
    for (let gx = EXTENT.minX + 2; gx < EXTENT.maxX - 2; gx += 3.5) {
      const x = gx + rng() * 3.5;
      const z = gz + rng() * 3.5;
      const roll = rng();
      const size = rng();
      if (!isOpenGround(x, z)) continue;
      const occ = occupancyAt(x, z);
      const chance = occ & OCC.scrub ? 0.8 : occ & OCC.wood ? 0.16 : 0;
      if (roll < chance) addShrub(x, z, 0.8 + size * 0.9);
    }
  }
  for (const b of campus.buildings) {
    if (HIDDEN_BUILDINGS.has(b.id)) continue;
    const n = b.ring.length;
    for (let i = 0; i < n; i++) {
      const a = b.ring[i];
      const c = b.ring[(i + 1) % n];
      const len = Math.hypot(c[0] - a[0], c[1] - a[1]);
      if (len < 6) continue;
      const nx = (c[1] - a[1]) / len;
      const nz = -(c[0] - a[0]) / len;
      for (let d = 2.5 + rng() * 3; d < len - 2; d += 4.5 + rng() * 5) {
        const x = a[0] + ((c[0] - a[0]) * d) / len + nx * 1.7;
        const z = a[1] + ((c[1] - a[1]) * d) / len + nz * 1.7;
        const size = rng();
        if (z > 180) continue;
        if (occupancyAt(x, z) & (OCC.building | OCC.path | OCC.plaza | OCC.water)) continue;
        addShrub(x, z, 0.7 + size * 0.6);
      }
    }
  }
  return { trees, shrubs };
}

const TREE_TINTS = [0.92, 1.0, 1.08];

function toInstance(t: Tree): PropInstance {
  const h = hash2(t.x * 1.7, t.z * 2.3);
  const wide = t.scale * (0.92 + hash2(t.z, t.x) * 0.2);
  const tint = TREE_TINTS[Math.floor(h * TREE_TINTS.length)];
  return {
    x: t.x,
    y: heightAt(t.x, t.z) - 0.12,
    z: t.z,
    rotY: h * Math.PI * 2,
    sx: wide,
    sy: t.scale,
    sz: wide,
    color: new THREE.Color(tint * (0.97 + h * 0.08), tint, tint * (0.9 + h * 0.12)),
  };
}

/**
 * Trees and shrubs. Positions are computed once (the layout is deterministic,
 * so every player sees the same campus); the quality preset only decides how
 * many of the scattered ones are kept.
 */
export function Vegetation() {
  const density = useSettings((s) => QUALITY[s.quality].vegetation);
  const layout = useMemo(placeTrees, []);
  const geometry = useMemo(
    () => ({ broadleaf: broadleafGeometry(), plane: planeTreeGeometry(), conifer: coniferGeometry(), shrub: shrubGeometry() }),
    [],
  );
  const material = useMemo(() => new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.95 }), []);

  const { byKind, shrubs, colliders } = useMemo(() => {
    const kept = layout.trees.filter((t) => t.mapped || t.rank < density);
    const groups: Record<TreeKind, PropInstance[]> = { broadleaf: [], plane: [], conifer: [] };
    const shapes: ColliderShape[] = [];
    for (const t of kept) {
      groups[t.kind].push(toInstance(t));
      const y = heightAt(t.x, t.z);
      shapes.push({ type: 'cylinder', x: t.x, y: y + 1.7, z: t.z, halfHeight: 1.8, radius: Math.max(0.3, (t.kind === 'conifer' ? 0.42 : 0.3) * t.scale) });
    }
    return { byKind: groups, shrubs: layout.shrubs.filter((_, i) => hash2(i * 7.3, i * 1.9) < density), colliders: shapes };
  }, [layout, density]);

  return (
    <group name="vegetation">
      <InstancedProps instances={byKind.broadleaf} geometry={geometry.broadleaf.near} farGeometry={geometry.broadleaf.far} material={material} />
      <InstancedProps instances={byKind.plane} geometry={geometry.plane.near} farGeometry={geometry.plane.far} material={material} />
      <InstancedProps instances={byKind.conifer} geometry={geometry.conifer.near} farGeometry={geometry.conifer.far} material={material} />
      <InstancedProps instances={shrubs} geometry={geometry.shrub.near} material={material} range="near" castShadow={false} />
      <StaticColliders shapes={colliders} group="prop" />
    </group>
  );
}
