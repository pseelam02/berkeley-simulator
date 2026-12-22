import { useSettings } from '../../../state/settings';
import { rippleSurface, rippleTime } from './water';
import { useFrame } from '@react-three/fiber';
import { useMemo } from 'react';
import * as THREE from 'three';
import { campus } from '../data/campus';
import type { CampusArea } from '../data/types';
import { ringCentroid } from '../geo';
import { MeshBuffer, MeshBufferSet } from '../meshBuffer';
import { isAuthoredForecourt, LUDWIGS_FOUNTAIN, MEMORIAL_POOL } from '../sites';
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
  const { meshes, water, creek } = useMemo(() => {
    const buffers = new MeshBufferSet<SurfaceKey>();
    for (const area of campus.areas) {
      if (area.kind !== 'plaza' || isAuthoredForecourt(area)) continue;
      const key = plazaSurface(area);
      addDrapedPolygon(buffers.get(key), area.ring, area.holes, 0.03, SURFACE_TILE[key]);
    }

    const waterBuffer = new MeshBuffer();
    const creekBuffer = new MeshBuffer();
    for (const creek of creekProfiles) {
      addRibbon(creekBuffer, creek.pts, 2.4, { lift: 0, tile: SURFACE_TILE.water, aligned: true, heights: creek.waterY, caps: false });
    }
    for (const area of campus.areas) {
      if (area.kind !== 'water' && area.kind !== 'pool' && area.kind !== 'fountain') continue;
      const [cx, cz] = ringCentroid(area.ring);
      if(Math.hypot(cx-MEMORIAL_POOL.x,cz-MEMORIAL_POOL.z)<4) continue;
      // Ludwig's Fountain is modelled by hand, basin and water included.
      if (Math.hypot(cx - LUDWIGS_FOUNTAIN.x, cz - LUDWIGS_FOUNTAIN.z) < 8) continue;
      addFlatPolygon(waterBuffer, area.ring, area.holes, heightAt(cx, cz) + 0.18, SURFACE_TILE.water);
    }

    const layers: Partial<Record<SurfaceKey, number>> = { asphalt: 6, concrete: 6, paving: 7, brick: 7, plaza: 8 };
    return {
      meshes: buffers.entries().map(([key, geometry]) => ({ key, geometry, material: surfaceMaterial(key, layers[key] ?? 6) })),
      water: waterBuffer.isEmpty ? null : waterBuffer.toGeometry(),
      creek: creekBuffer.isEmpty ? null : creekBuffer.toGeometry(),
    };
  }, []);

  const waterMaterial = useMemo(() => {
    const material = rippleSurface(surfaceMaterial('water', 9));
    material.transparent = true;
    material.opacity = 0.86;
    material.map = material.map!.clone();
    material.map.needsUpdate = true;
    return material;
  }, []);

  // A shaded stream over a dark bed reads brown-green and glints with the sky; it is not pool blue.
  const creekMaterial = useMemo(() => {
    const material = rippleSurface(surfaceMaterial('water', 9));
    material.transparent = true;
    material.opacity = 0.9;
    material.color = new THREE.Color('#3d4a3a');
    material.roughness = 0.12;
    material.map = material.map!.clone();
    material.map.needsUpdate = true;
    return material;
  }, []);

  const still = useSettings((s) => s.reducedMotion);
  useFrame((_, dt) => {
    if (still) return;
    rippleTime.value += Math.min(dt, 0.1);
    const map = waterMaterial.map;
    if (map) map.offset.y -= dt * 0.045;
    if (creekMaterial.map) creekMaterial.map.offset.y -= dt * 0.11;
  });

  return (
    <group name="plazas">
      {meshes.map(({ key, geometry, material }) => (
        <mesh key={key} geometry={geometry} material={material} receiveShadow />
      ))}
      {water && <mesh geometry={water} material={waterMaterial} receiveShadow />}
      {creek && <mesh geometry={creek} material={creekMaterial} receiveShadow />}
    </group>
  );
}
