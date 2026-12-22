import { WORLD } from '../../shared/constants';

const bounds = WORLD.playable;
export const FULL_SPAN = Math.max(bounds.maxX - bounds.minX, bounds.maxZ - bounds.minZ) + 90;
export const initial = { x: (bounds.maxX + bounds.minX) / 2, z: (bounds.maxZ + bounds.minZ) / 2, zoom: 1 };

export function mapView(x: number, z: number, size: number, span: number) {
  const scale = size / span,
    half = size / 2;
  return {
    scale,
    project: (east: number, south: number): [number, number] => [(east - x) * scale + half, (south - z) * scale + half],
    unproject: (u: number, v: number): [number, number] => [x + (u - half) / scale, z + (v - half) / scale],
  };
}
