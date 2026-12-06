import { WORLD } from '../../../../shared/constants';
import raw from './campus.json?raw';
import type { CampusBuilding, CampusData } from './types';

// Imported as text and parsed once: a 200 KB JSON literal would otherwise be
// type-inferred by the compiler for no benefit.
export const campus: CampusData = JSON.parse(raw);

const p = campus.meta.playable;
if (
  p.minX !== WORLD.playable.minX ||
  p.maxX !== WORLD.playable.maxX ||
  p.minZ !== WORLD.playable.minZ ||
  p.maxZ !== WORLD.playable.maxZ
) {
  console.warn('[campus] campus.json was generated with different world bounds than shared/constants.ts');
}

/** The rendered rectangle: the playable area plus the backdrop margin. */
export const EXTENT = {
  minX: WORLD.playable.minX - WORLD.margin,
  maxX: WORLD.playable.maxX + WORLD.margin,
  minZ: WORLD.playable.minZ - WORLD.margin,
  maxZ: WORLD.playable.maxZ + WORLD.margin,
} as const;

const buildingsById = new Map<string, CampusBuilding>(campus.buildings.map((b) => [b.id, b]));

export function buildingById(id: string): CampusBuilding | undefined {
  return buildingsById.get(id);
}

/** True north expressed in the campus frame, as a unit [x, z] vector. */
export const TRUE_NORTH: [number, number] = (() => {
  const r = (campus.meta.rotationDeg * Math.PI) / 180;
  return [Math.sin(r), -Math.cos(r)];
})();
