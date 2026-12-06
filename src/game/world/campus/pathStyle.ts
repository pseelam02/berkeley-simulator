import type { CampusPath } from '../data/types';

/** Default widths in metres for each kind of path. */
export const PATH_WIDTH = {
  path: 1.6,
  footway: 2.6,
  sidewalk: 2.4,
  crossing: 3.4,
  steps: 2.6,
  cycleway: 2.6,
  pedestrian: 6,
  service: 4.8,
  minor: 7,
  tertiary: 10,
  secondary: 13.5,
} as const;

/** Named promenades that are wider than a generic pedestrian street. */
const NAMED_WIDTH: Record<string, number> = {
  'Sather Road': 9,
  'Campanile Way': 8.5,
  'South Drive': 7,
  'Spieker Plaza': 8,
};

/** Paths that are drawn by a landmark instead of the generic generator. */
const SKIPPED_NAMES = new Set(['Sproul Plaza']);

export type Surface = 'asphalt' | 'concrete' | 'paving' | 'brick' | 'dirt' | 'crossing';

/** Width used to draw a path; 0 means "do not draw". */
export function pathWidth(p: CampusPath): number {
  if (p.name && SKIPPED_NAMES.has(p.name) && p.kind === 'pedestrian') return 0;
  if (p.covered) return 0; // passages through buildings
  if (p.width && p.width > 0.5 && p.width < 30) return p.width;
  switch (p.kind) {
    case 'path':
      return PATH_WIDTH.path;
    case 'footway':
      if (p.sub === 'sidewalk') return PATH_WIDTH.sidewalk;
      if (p.sub === 'crossing') return PATH_WIDTH.crossing;
      return PATH_WIDTH.footway;
    case 'steps':
      return PATH_WIDTH.steps;
    case 'cycleway':
      return PATH_WIDTH.cycleway;
    case 'pedestrian':
      return (p.name && NAMED_WIDTH[p.name]) || PATH_WIDTH.pedestrian;
    case 'service':
      return p.sub === 'parking_aisle' || p.sub === 'driveway' ? 4 : PATH_WIDTH.service;
    case 'unclassified':
    case 'residential':
    case 'living_street':
    case 'tertiary_link':
    case 'secondary_link':
      return PATH_WIDTH.minor;
    case 'tertiary':
      return PATH_WIDTH.tertiary;
    case 'secondary':
      return PATH_WIDTH.secondary;
    default:
      return PATH_WIDTH.footway;
  }
}

export function pathSurface(p: CampusPath): Surface {
  if (p.kind === 'footway' && p.sub === 'crossing') return 'crossing';
  const s = p.surface;
  if (s === 'paving_stones' || s === 'sett' || s === 'cobblestone') return 'paving';
  if (s === 'bricks' || s === 'brick') return 'brick';
  if (s === 'dirt' || s === 'ground' || s === 'unpaved' || s === 'gravel' || s === 'fine_gravel' || s === 'compacted' || s === 'earth' || s === 'woodchips') {
    return 'dirt';
  }
  if (s === 'asphalt') return 'asphalt';
  if (s === 'concrete' || s === 'concrete:plates') return 'concrete';
  switch (p.kind) {
    case 'path':
      return 'dirt';
    case 'service':
    case 'unclassified':
    case 'residential':
    case 'living_street':
    case 'tertiary':
    case 'tertiary_link':
    case 'secondary':
    case 'secondary_link':
    case 'cycleway':
      return 'asphalt';
    default:
      return 'concrete';
  }
}

/**
 * Height of a path above the ground, in metres. Kept small so feet do not
 * visibly sink into paving; draw order between overlapping surfaces is handled
 * by polygon offset in surfaceTextures.ts.
 */
export function pathLift(p: CampusPath): number {
  switch (p.kind) {
    case 'secondary':
    case 'tertiary':
    case 'unclassified':
    case 'residential':
      return 0.02;
    case 'service':
      return 0.03;
    case 'pedestrian':
      return 0.04;
    default:
      // Crossings sit highest so their stripes always win over the road and kerb ramps beneath.
      return p.sub === 'crossing' ? 0.055 : 0.042;
  }
}
