import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import * as THREE from 'three';
import { useSettings } from '../../../state/settings';
import { QUALITY } from '../../quality';

// Direct children are static meshes with coordinates baked in world space.
// Use horizontal distance so an aerial camera never loses the ground beneath it.
export function useTileVisibility(lowRange?: number) {
  const group = useRef<THREE.Group>(null);
  const next = useRef(0);
  const distance = useSettings((s) => (s.quality === 'low' && lowRange ? lowRange : QUALITY[s.quality].viewDistance * 1.16));
  useFrame(({ camera }, dt) => {
    next.current -= dt;
    if (!group.current || next.current > 0) return;
    next.current = 0.15;
    const { x, z } = camera.position;
    for (const child of group.current.children) {
      if (!(child instanceof THREE.Mesh)) continue;
      const box = child.geometry.boundingBox;
      if (!box) continue;
      const dx = Math.max(0, box.min.x - x, x - box.max.x);
      const dz = Math.max(0, box.min.z - z, z - box.max.z);
      child.visible = dx * dx + dz * dz < (distance + (child.visible ? 12 : 0)) ** 2;
    }
  });
  return group;
}
