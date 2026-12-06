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
 * skips them. (Doe keeps its generated walls and roof; its landmark component
 * adds the colonnade and steps on top.)
 */
export const LANDMARK_BUILDINGS = new Set<string>([BUILDING.campanile, BUILDING.sproulHall]);

/** Buildings that exist in the data but should not be drawn (underground or replaced). */
export const HIDDEN_BUILDINGS = new Set<string>([
  'r21101300', // Main Stacks: underground library beneath the lawn north of Doe
  'r21101303',
]);

// ---------------------------------------------------------------------------
// Key levels (y, metres above the Sather Gate datum)
// ---------------------------------------------------------------------------
export const LEVEL = {
  /** Paving at the foot of the Savio Steps (LiDAR: 0.58 m above the Sather Gate datum). */
  sproulPlaza: 0.58,
  /** Sproul Hall's entrance terrace at the top of the Savio Steps (LiDAR: 3.93 m). */
  sproulHallTerrace: 3.93,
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

/**
 * Sproul Hall's forecourt: the Mario Savio Steps climb 3.35 m in three flights
 * from x = 12.7 (plaza) to x = 34.9 (portico), centred on z = 81.3 (LiDAR section).
 */
const SPROUL_FORECOURT_RING: Pt[] = rectRing(12.2, 60.5, 39.5, 102);
/** Extent of the steps and terraces (the lowest flight is the widest). */
export const SAVIO_STEPS_RING: Pt[] = rectRing(12.9, 61.2, 38.6, 101.4);
/**
 * Ground under the modelled steps is dropped out of the way (they are solid down to it); the
 * raised lawns either side of the narrower upper flights keep their surveyed height.
 */
const SAVIO_PADS: Pt[][] = [rectRing(12.9, 61.6, 20.3, 101.0), rectRing(20.3, 66.8, 29.2, 95.9), rectRing(29.2, 68.4, 38.6, 94.2)];

/**
 * The map has several small paved polygons in front of Sproul Hall. They are
 * replaced by the hand-built terraces and steps, so they are skipped.
 */
export function isAuthoredForecourt(area: { ring: Pt[] }): boolean {
  const [cx, cz] = ringCentroid(area.ring);
  return pointInRing(cx, cz, SPROUL_FORECOURT_RING);
}

export const LUDWIGS_FOUNTAIN = { x: -10, z: 74, radius: 5.2 } as const;

// ---------------------------------------------------------------------------
// Sather Gate and the bridge over Strawberry Creek behind it
// ---------------------------------------------------------------------------
/** Centre of the gate line, measured from LiDAR (the map's "Sather Gate" node is the frame origin). */
export const SATHER_GATE = { x: 0.25, z: -0.75 } as const;
/**
 * The bridge behind the gate, as distances north of the gate line: the deck starts just
 * behind the piers, is about 28 m long, as wide as the gate, and rises 1.5 m (LiDAR).
 */
export const SATHER_BRIDGE = { start: 0.7, length: 28.9, width: 17.9, rise: 1.5 } as const;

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
  rectRing(-16, -33, 16.5, 7), // Sather Gate, its balustrades and its bridge
  CAMPANILE_TERRACE_RING,
  DOE_FORECOURT_RING,
];

/** Structures the map does not record as buildings; LiDAR "trees" found on them are their own tops. */
const NO_TREES: Pt[][] = [
  rectRing(SATHER_GATE.x - 10.5, SATHER_GATE.z - 1.8, SATHER_GATE.x + 10.5, SATHER_GATE.z + 1.8),
  rectRing(SATHER_GATE.x - 8.6, SATHER_GATE.z - SATHER_BRIDGE.length, SATHER_GATE.x + 8.6, SATHER_GATE.z - 1),
];

export function isTreeless(x: number, z: number): boolean {
  return NO_TREES.some((ring) => pointInRing(x, z, ring));
}

export function isKeptClear(x: number, z: number): boolean {
  return KEEP_CLEAR.some((ring) => pointInRing(x, z, ring));
}

export interface GroundPad {
  id: string;
  ring: Pt[];
  /**
   * Target height: a number, 'auto' for the mean surveyed ground height inside
   * the ring, or `{ like }` to copy the height of an earlier pad.
   */
  y: number | 'auto' | { like: string };
  /** Added to the target height. */
  offset?: number;
  /** Distance outside the ring that is still completely flat. */
  flat: number;
  /** Distance over which the pad blends back into the surveyed terrain. */
  falloff: number;
}

/**
 * Places where the surveyed ground is levelled so hand-built surfaces meet it
 * exactly. Applied in order; later pads win where they overlap earlier ones.
 * Sproul Plaza itself is not a pad: its paving is draped over the real ground,
 * which rises about 0.6 m towards Sproul Hall and falls again to Bancroft Way.
 */
export const GROUND_PADS: GroundPad[] = [
  ...SAVIO_PADS.map((ring, i) => ({ id: `savio-steps-${i}`, ring, y: LEVEL.sproulPlaza - 0.35, flat: 0, falloff: 0.7 })),
  { id: 'ludwigs-fountain', ring: circleRing(LUDWIGS_FOUNTAIN.x, LUDWIGS_FOUNTAIN.z, LUDWIGS_FOUNTAIN.radius + 1.5), y: 'auto', flat: 1, falloff: 3 },
  { id: 'campanile-terrace', ring: CAMPANILE_TERRACE_RING, y: 'auto', flat: 1, falloff: 5 },
  { id: 'doe-forecourt', ring: DOE_FORECOURT_RING, y: 'auto', flat: 1, falloff: 5 },
];
