/**
 * Hand-authored layout for the vertical slice: which OpenStreetMap buildings
 * are landmarks, and the ground "pads" (flattened areas) that plazas, terraces
 * and stairs need. Everything else in the world is generated from campus.json.
 *
 * Coordinates: metres, origin at Sather Gate, +x campus east, -z campus north.
 */
import { buildingById } from './data/campus';
import type { Pt } from './data/types';
import { circleRing, pointInRing, rectRing, ringCentroid } from './geo';
import { footprintSite, siteRect } from './site';

/** OSM ids of buildings that get special treatment. Ids are stable across renames. */
export const BUILDING = {
  sproulHall: 'w24025028',
  mlkStudentUnion: 'w24025428',
  chavezCenter: 'w24025426',
  campanile: 'w24024507',
  doeLibrary: 'r21101411',
  bancroftLibrary: 'w24024508',
  wheelerHall: 'w1410826203',
  southHall: 'w24024509',
  dwinelleHall: 'r18934',
  durantHall: 'w24025026',
  californiaHall: 'w24024512',
  moffittLibrary: 'w24025027',
  evansHall: 'r6411209',
  socialSciences: 'r11307389',
  zellerbachHall: 'w24025430',
  eshlemanHall: 'w417682513',
} as const;

/** Display names where the map data is out of date or too terse. */
export const BUILDING_NAME_OVERRIDES: Record<string, string> = {
  [BUILDING.campanile]: 'The Campanile',
  w24025422: 'Philosophy Hall',
  [BUILDING.mlkStudentUnion]: 'MLK Jr. Student Union',
  [BUILDING.chavezCenter]: 'Cesar Chavez Student Center',
  [BUILDING.moffittLibrary]: 'Moffitt Library',
  w24024500: 'Physics North & South',
};

/**
 * Buildings modelled entirely by hand in landmarks/, so the generic generator
 * skips them. (Sproul Hall and Doe keep their generated walls and roof; their
 * landmark components add porticos, colonnades and steps on top.)
 */
export const LANDMARK_BUILDINGS = new Set<string>([BUILDING.campanile]);

/** Buildings that exist in the data but should not be drawn (underground or replaced). */
export const HIDDEN_BUILDINGS = new Set<string>([
  'r21101300', // Main Stacks: underground library beneath the lawn north of Doe
  'r21101303',
]);

// ---------------------------------------------------------------------------
// Key levels (y, metres above the Sather Gate datum)
// ---------------------------------------------------------------------------
export const LEVEL = {
  sproulPlaza: 0,
  /** Sproul Hall's entrance terrace, reached by the Savio Steps. */
  sproulHallTerrace: 2.0,
} as const;

// ---------------------------------------------------------------------------
// Sproul Plaza
// ---------------------------------------------------------------------------
/** Paved extent of Upper Sproul Plaza, from Bancroft Way to Sather Gate. */
export const SPROUL_PLAZA_RING: Pt[] = [
  [-9, 1],
  [9, 1],
  [14, 20],
  [14, 167.5],
  [-10.5, 167.5],
  [-10.5, 92],
  [-20, 92],
  [-20, 64],
  [-14, 64],
  [-14, 20],
];

/** The Savio Steps run east from the plaza up to Sproul Hall's terrace. */
export const SAVIO_STEPS = {
  /** x where the bottom step starts and where the top landing begins. */
  x0: 17.5,
  x1: 25.5,
  minZ: 66,
  maxZ: 94,
} as const;

export const SPROUL_TERRACE_RING: Pt[] = rectRing(SAVIO_STEPS.x1, 58.5, 39.5, 101.5);
const SPROUL_FORECOURT_RING: Pt[] = rectRing(12, 56, 42, 104);

/**
 * The map has several small paved polygons in front of Sproul Hall. They are
 * replaced by the hand-built terrace and Savio Steps, so they are skipped.
 */
export function isAuthoredForecourt(area: { ring: Pt[] }): boolean {
  const [cx, cz] = ringCentroid(area.ring);
  return pointInRing(cx, cz, SPROUL_FORECOURT_RING);
}

export const LUDWIGS_FOUNTAIN = { x: -10, z: 74, radius: 5.2 } as const;

// ---------------------------------------------------------------------------
// Sather Gate and the bridge over Strawberry Creek behind it
// ---------------------------------------------------------------------------
export const SATHER_GATE = { x: 0, z: 0 } as const;
export const SATHER_BRIDGE = { zSouth: -0.9, zNorth: -28.6, width: 15 } as const;

// ---------------------------------------------------------------------------
// The Campanile and its esplanade
// ---------------------------------------------------------------------------
/** Front = the side facing west down Campanile Way. */
export const CAMPANILE_SITE = footprintSite(buildingById(BUILDING.campanile)!.ring, [-1, 0]);
/** Extent of the paved terrace around the tower, in the tower's own frame. */
export const CAMPANILE_TERRACE = { x0: -17, x1: 18, z0: -20, z1: 20 } as const;
export const CAMPANILE_TERRACE_RING = siteRect(CAMPANILE_SITE, CAMPANILE_TERRACE.x0, CAMPANILE_TERRACE.z0, CAMPANILE_TERRACE.x1, CAMPANILE_TERRACE.z1);

// ---------------------------------------------------------------------------
// Doe Memorial Library
// ---------------------------------------------------------------------------
/** Front = the north facade, facing Memorial Glade. */
export const DOE_SITE = footprintSite(buildingById(BUILDING.doeLibrary)!.ring, [0, -1]);
/** Paved forecourt in front of the north entrance: half-width and depth in metres. */
export const DOE_FORECOURT = { halfWidth: 34, depth: 17 } as const;
export const DOE_FORECOURT_RING = siteRect(DOE_SITE, -DOE_FORECOURT.halfWidth, DOE_SITE.depth / 2 - 1, DOE_FORECOURT.halfWidth, DOE_SITE.depth / 2 + DOE_FORECOURT.depth);

// ---------------------------------------------------------------------------
// Keep-clear zones and ground pads
// ---------------------------------------------------------------------------
/** Areas where scattered trees, furniture and generic paths are suppressed (landmark forecourts). */
export const KEEP_CLEAR: Pt[][] = [
  SPROUL_FORECOURT_RING,
  rectRing(-9, -32, 9, 6), // Sather Gate and its bridge
  CAMPANILE_TERRACE_RING,
  DOE_FORECOURT_RING,
];

export function isKeptClear(x: number, z: number): boolean {
  return KEEP_CLEAR.some((ring) => pointInRing(x, z, ring));
}

export interface GroundPad {
  id: string;
  ring: Pt[];
  /**
   * Target height: a number, 'auto' for the average natural ground height under
   * the ring, or `{ like }` to copy the height of another pad or building.
   */
  y: number | 'auto' | { like: string };
  /** Distance outside the ring that is still completely flat. */
  flat: number;
  /** Distance over which the pad blends back into natural terrain. */
  falloff: number;
}

/** Height each building's ground floor sits at, where the natural terrain is not good enough. */
export const BUILDING_PAD_Y: Record<string, number> = {
  [BUILDING.sproulHall]: LEVEL.sproulHallTerrace,
};

/**
 * Applied in order after the automatic per-building pads; later pads win where
 * they overlap earlier ones.
 */
export const GROUND_PADS: GroundPad[] = [
  { id: 'sproul-plaza', ring: SPROUL_PLAZA_RING, y: LEVEL.sproulPlaza, flat: 4.5, falloff: 9 },
  { id: 'sproul-terrace', ring: SPROUL_TERRACE_RING, y: LEVEL.sproulHallTerrace, flat: 0.4, falloff: 3 },
  { id: 'ludwigs-fountain', ring: circleRing(LUDWIGS_FOUNTAIN.x, LUDWIGS_FOUNTAIN.z, LUDWIGS_FOUNTAIN.radius + 1.5), y: LEVEL.sproulPlaza, flat: 3, falloff: 5 },
  { id: 'campanile-terrace', ring: CAMPANILE_TERRACE_RING, y: 'auto', flat: 1, falloff: 7 },
  { id: 'doe-forecourt', ring: DOE_FORECOURT_RING, y: { like: BUILDING.doeLibrary }, flat: 1, falloff: 7 },
];
