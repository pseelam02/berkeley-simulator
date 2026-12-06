import { useFrame } from '@react-three/fiber';
import { useMemo } from 'react';
import { campus } from '../data/campus';
import type { CampusArea } from '../data/types';
import { ringCentroid } from '../geo';
import { MeshBuffer, MeshBufferSet } from '../meshBuffer';
import { isAuthoredForecourt, SPROUL_PLAZA_RING } from '../sites';
import { addDrapedPolygon, addFlatPolygon, addRibbon } from '../surfaces';
import { creekProfiles, heightAt } from '../terrain/heightfield';
import { SURFACE_TILE, surfaceMaterial, type SurfaceKey } from './surfaceTextures';

function plazaSurface(area: CampusArea): SurfaceKey {
  switch (area.surface) {
    case 'concrete':
      return 'concrete';
    case 'asphalt':
      return 'asphalt';
    case 'bricks':
    case 'brick':
      return 'brick';
    default:
      return 'paving';
  }
}

/**
 * Paved squares, laid over the real ground, plus open water: the creek, pools
 * and fountain basins.
 */
export function Plazas() {
  const { meshes, water } = useMemo(() => {
    const buffers = new MeshBufferSet<SurfaceKey>();
    for (const area of campus.areas) {
      if (area.kind !== 'plaza' || isAuthoredForecourt(area)) continue;
      const key = plazaSurface(area);
      addDrapedPolygon(buffers.get(key), area.ring, area.holes, 0.03, SURFACE_TILE[key]);
    }
    addDrapedPolygon(buffers.get('plaza'), SPROUL_PLAZA_RING, undefined, 0.035, SURFACE_TILE.plaza);

    const waterBuffer = new MeshBuffer();
    for (const creek of creekProfiles) {
      addRibbon(waterBuffer, creek.pts, 3.0, { lift: 0, tile: SURFACE_TILE.water, aligned: true, heights: creek.waterY, caps: false });
    }
    for (const area of campus.areas) {
      if (area.kind !== 'water' && area.kind !== 'pool' && area.kind !== 'fountain') continue;
      const [cx, cz] = ringCentroid(area.ring);
      addFlatPolygon(waterBuffer, area.ring, area.holes, heightAt(cx, cz) + 0.18, SURFACE_TILE.water);
    }

    const layers: Partial<Record<SurfaceKey, number>> = { asphalt: 6, concrete: 6, paving: 7, brick: 7, plaza: 8 };
    return {
      meshes: buffers.entries().map(([key, geometry]) => ({ key, geometry, material: surfaceMaterial(key, layers[key] ?? 6) })),
      water: waterBuffer.isEmpty ? null : waterBuffer.toGeometry(),
    };
  }, []);

  const waterMaterial = useMemo(() => {
    const material = surfaceMaterial('water', 9);
    material.transparent = true;
    material.opacity = 0.86;
    material.map = material.map!.clone();
    material.map.needsUpdate = true;
    return material;
  }, []);

  // Slow drift of the ripple texture reads as flowing water.
  useFrame((_, dt) => {
    const map = waterMaterial.map;
    if (map) map.offset.y -= dt * 0.045;
  });

  return (
    <group name="plazas">
      {meshes.map(({ key, geometry, material }) => (
        <mesh key={key} geometry={geometry} material={material} receiveShadow />
      ))}
      {water && <mesh geometry={water} material={waterMaterial} receiveShadow />}
    </group>
  );
}
