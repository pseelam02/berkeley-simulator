/**
 * Shape of the generated world data in this folder:
 *
 *   campus.json    vector data (scripts/generate-buildings/build-campus-data.mjs)
 *   terrain.json   terrain grid description and regional backdrop heights (scripts/generate-terrain/terrain.py)
 *   terrain.bin    terrain heights
 *   cover.png      ground-cover classes
 *
 * All positions are metres in the campus frame (shared/frame.json); all
 * heights are metres above the datum, the ground at Sather Gate.
 */

/** [x, z] in metres, campus frame. */
export type Pt = [number, number];

/** One continuous roof surface of a building, measured from LiDAR. */
export interface RoofPart {
  ring: Pt[];
  holes?: Pt[][];
  /** Level of a flat roof, or the eave height of a pitched one. */
  top: number;
  /** Pitched roofs only. */
  eave?: number;
  ridge?: number;
  /** Roof slope in degrees. */
  pitch?: number;
}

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
  /** OSM `height` tag, metres. Rarely present; LiDAR values below are preferred. */
  height?: number;
  roof?: string;
  colour?: string;
  material?: string;
  amenity?: string;
  year?: number;
  /** Lowest and highest ground next to the building (LiDAR bare earth). */
  g?: [number, number];
  /** Wall-top level of the largest roof part. */
  eave?: number;
  /** Highest roof level (ridge, penthouse or tower top). */
  top?: number;
  parts?: RoofPart[];
  /** Median roof colour in the aerial photograph, excluding clay tile. */
  roofRgb?: [number, number, number];
  /** Share of the roof that is red clay tile in the aerial photograph, 0..1. */
  tile?: number;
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
  | 'secondary_link'
  | 'primary'
  | 'primary_link';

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
  /** Has a handrail. */
  rail?: 1;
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
  | 'construction'
  | 'parking'
  | 'track';

export interface CampusArea {
  id: string;
  kind: AreaKind;
  ring: Pt[];
  holes?: Pt[][];
  name?: string;
  surface?: string;
  sport?: string;
}

export interface CampusBarrier {
  kind: 'wall' | 'retaining_wall' | 'hedge' | 'fence' | 'guard_rail' | 'chain';
  pts: Pt[];
  height?: number;
  material?: string;
}

export interface CampusWaterway {
  id: string;
  name: string;
  kind: string;
  /** Snapped to the channel in the LiDAR terrain where `bed` is present. */
  pts: Pt[];
  /** Bed height at each point, never rising downstream. */
  bed?: number[];
}

export interface CampusPoi {
  kind: 'fountain' | 'gate' | 'artwork' | 'memorial' | 'viewpoint';
  sub?: string;
  name: string;
  x: number;
  z: number;
}

/** Tree kinds in `CampusData.trees`. */
export const TREE = { broadleaf: 0, conifer: 1, plane: 2, eucalyptus: 3, oak: 4 } as const;

export interface CampusData {
  meta: {
    version: number;
    generatedAt: string;
    osmBase: string | null;
    origin: { lat: number; lon: number };
    /** Campus east, degrees counter-clockwise from true east. */
    rotationDeg: number;
    extent: { minX: number; maxX: number; minZ: number; maxZ: number };
    /** Elevation of y = 0, metres NAVD88. */
    datum: number;
    attribution: { map: string; elevation: string; imagery: string };
  };
  buildings: CampusBuilding[];
  paths: CampusPath[];
  areas: CampusArea[];
  barriers: CampusBarrier[];
  waterways: CampusWaterway[];
  /** [x, z, height, crownRadius, kind] from the LiDAR canopy model; kind is a TREE value. */
  trees: [number, number, number, number, number][];
  /** [x, z, facingDegrees | -1] */
  benches: [number, number, number][];
  lamps: Pt[];
  pois: CampusPoi[];
  /** Mapped building entrances: [x, z, 1 if main]. */
  entrances: [number, number, number][];
  furniture: {
    bollards: Pt[];
    /** [x, z, capacity] */
    bikeParking: [number, number, number][];
    /** [x, z, 1 if recycling] */
    bins: [number, number, number][];
    /** Blue-light emergency phones. */
    phones: Pt[];
    busStops: Pt[];
    water: Pt[];
    flagpoles: Pt[];
    /** [x, z, 1 if map] */
    boards: [number, number, number][];
    tables: Pt[];
    hydrants: Pt[];
  };
}

export interface TerrainMeta {
  x0: number;
  z0: number;
  step: number;
  nx: number;
  nz: number;
  datum: number;
  /** Metres per stored unit in terrain.bin. */
  unit: number;
  source: string;
  /** Coarse heights (metres above the datum) for the distant backdrop: a square n x n grid. */
  regional: { x0: number; z0: number; step: number; n: number; source: string; data: number[] };
}

/** Ground-cover classes in cover.png. */
export const COVER = { asphalt: 1, concrete: 2, lawn: 3, planting: 4, earth: 5, water: 6 } as const;
