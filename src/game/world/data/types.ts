/** Shape of src/game/world/data/campus.json (written by scripts/build-campus-data.mjs). */

/** [x, z] in metres, campus frame. */
export type Pt = [number, number];

export interface CampusBuilding {
  /** OSM element id, e.g. "w24025028" (way) or "r21101411" (relation). */
  id: string;
  /** OSM `building=*` value. */
  type: string;
  /** Outer footprint, positive signed area in (x, z), last point not repeated. */
  ring: Pt[];
  holes?: Pt[][];
  name?: string;
  levels?: number;
  height?: number;
  roof?: string;
  colour?: string;
  material?: string;
  amenity?: string;
}

export type PathKind =
  | 'footway'
  | 'path'
  | 'pedestrian'
  | 'steps'
  | 'cycleway'
  | 'service'
  | 'unclassified'
  | 'residential'
  | 'living_street'
  | 'tertiary'
  | 'tertiary_link'
  | 'secondary'
  | 'secondary_link';

export interface CampusPath {
  id: string;
  kind: PathKind;
  pts: Pt[];
  name?: string;
  surface?: string;
  /** footway=* or service=* subtype (sidewalk, crossing, parking_aisle, ...). */
  sub?: string;
  bridge?: 1;
  covered?: 1;
  width?: number;
  steps?: number;
  lanes?: number;
  oneway?: 1;
}

export type AreaKind =
  | 'grass'
  | 'garden'
  | 'pitch'
  | 'wood'
  | 'scrub'
  | 'water'
  | 'pool'
  | 'fountain'
  | 'plaza'
  | 'planter'
  | 'construction';

export interface CampusArea {
  id: string;
  kind: AreaKind;
  ring: Pt[];
  holes?: Pt[][];
  name?: string;
  surface?: string;
}

export interface CampusBarrier {
  kind: 'wall' | 'retaining_wall' | 'hedge' | 'fence';
  pts: Pt[];
  height?: number;
}

export interface CampusWaterway {
  id: string;
  name: string;
  kind: string;
  pts: Pt[];
}

export interface CampusPoi {
  kind: 'fountain' | 'gate' | 'artwork' | 'info' | 'viewpoint';
  sub?: string;
  name: string;
  x: number;
  z: number;
}

export interface ElevationGrid {
  x0: number;
  z0: number;
  step: number;
  nx: number;
  nz: number;
  /** Real elevation (metres above sea level) of y = 0. */
  datum: number;
  source: string;
  /** Row-major, index = iz * nx + ix, metres relative to `datum`. */
  data: number[];
}

export interface CampusData {
  meta: {
    generatedAt: string;
    osmBase: string | null;
    origin: { lat: number; lon: number };
    /** Campus east, degrees counter-clockwise from true east. */
    rotationDeg: number;
    playable: { minX: number; maxX: number; minZ: number; maxZ: number };
    margin: number;
    attribution: { map: string; elevation: string };
  };
  buildings: CampusBuilding[];
  paths: CampusPath[];
  areas: CampusArea[];
  barriers: CampusBarrier[];
  waterways: CampusWaterway[];
  /** [x, z, kind] — kind 0 broadleaf, 1 conifer, 2 plane tree. */
  trees: [number, number, number][];
  /** [x, z, facingDegrees | -1] */
  benches: [number, number, number][];
  lamps: Pt[];
  pois: CampusPoi[];
  elevation: ElevationGrid;
}
