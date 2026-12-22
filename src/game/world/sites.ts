/**
 * Hand-authored layout for the vertical slice: which OpenStreetMap buildings
 * are landmarks, and the ground "pads" (flattened areas) that plazas, terraces
 * and stairs need. Everything else in the world is generated from campus.json.
 *
 * Coordinates: metres, origin at Sather Gate, +x campus east, -z campus north.
 */
import type { Pt } from './data/types';
import { circleRing, pointInRing, rectRing, ringCentroid } from './geo';
import { siteRect, siteToWorld, type Site } from './site';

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
  greekTheatre: 'w24025050',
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
export const LANDMARK_BUILDINGS = new Set<string>([BUILDING.campanile, BUILDING.sproulHall, BUILDING.greekTheatre]);

/**
 * Buildings whose generic LiDAR roof is replaced by an authored one: the generator stops the
 * walls at `wallTop` (metres above the datum) under a flat roof with no parapet, and the
 * landmark module draws the real roof on top.
 */
export const ROOF_OVERRIDES = new Map<string, { wallTop: number }>([
  // South Hall: cornice at 24.7 (LiDAR, research/buildings/south-hall/measurements.json); SouthHall.tsx draws the mansard.
  [BUILDING.southHall, { wallTop: 24.7 }],
]);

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
/**
 * Upper Sproul Plaza. Lawrence Halprin's 1962 design alternates light and dark along the walk:
 * brick at the gate, dark paving under the plane trees, the open brick square in front of
 * Sproul Hall, dark paving again, and a brick forecourt on Bancroft Way. The boundaries are
 * read from LiDAR return intensity and the aerial photograph (research/buildings/sproul-plaza).
 */
export const SPROUL = {
  /** West and east edges of the paving between the trees. */
  west: -9.2,
  east: 14.1,
  /** Where the bands change, going south from the gate. */
  northGrove: [5.5, 65.2],
  centre: [65.2, 95.6],
  southGrove: [95.6, 151.4],
  forecourt: [151.4, 165.5],
  /** Pale concrete bands divide the brick square on a 7.25 m grid. */
  bandX: [-19.0, -11.75, -4.5, 3.0, 10.0],
  bandZ: [66.0, 73.25, 80.5, 87.75, 95.0],
  /** West edge of the brick square, at the head of the stairs down to Lower Sproul. */
  centreWest: -22,
  /** North-east corner of the student union, which cuts into the square. */
  unionCorner: [-9.2, 88.6],
} as const;

export const SPROUL_ZONES: Record<'northGrove' | 'centre' | 'southGrove' | 'forecourt' | 'cafeTerrace', Pt[]> = {
  northGrove: rectRing(SPROUL.west, SPROUL.northGrove[0], SPROUL.east, SPROUL.northGrove[1]),
  centre: [
    [SPROUL.centreWest, SPROUL.centre[0]],
    [13.3, SPROUL.centre[0]],
    [13.3, SPROUL.centre[1]],
    [SPROUL.unionCorner[0], SPROUL.centre[1]],
    [SPROUL.unionCorner[0], SPROUL.unionCorner[1]],
    [SPROUL.centreWest, SPROUL.unionCorner[1]],
  ],
  southGrove: rectRing(SPROUL.west, SPROUL.southGrove[0], SPROUL.east, SPROUL.southGrove[1]),
  forecourt: [
    [-9.5, SPROUL.forecourt[0]],
    [23, SPROUL.forecourt[0]],
    [23, 157.5],
    [28, 159],
    [28, SPROUL.forecourt[1]],
    [-12, SPROUL.forecourt[1]],
    [-12, 158.5],
    [-9.5, 158.5],
  ],
  /** Raised terrace of the Golden Bear Cafe, west of the north grove. */
  cafeTerrace: rectRing(-14.5, 22, SPROUL.west, SPROUL.northGrove[1]),
};

/** Paved extent of Upper Sproul Plaza, from Bancroft Way to Sather Gate (for the map and place names). */
export const SPROUL_PLAZA_RING: Pt[] = [
  [-9, 1],
  [9, 1],
  [SPROUL.east, 20],
  [SPROUL.east, SPROUL.forecourt[1]],
  [-12, SPROUL.forecourt[1]],
  [SPROUL.west, SPROUL.centre[1]],
  [SPROUL.west, SPROUL.unionCorner[1]],
  [SPROUL.centreWest, SPROUL.unionCorner[1]],
  [SPROUL.centreWest, SPROUL.centre[0]],
  [-14.5, SPROUL.centre[0]],
  [-14.5, 22],
  [SPROUL.west, 22],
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
 * raised lawns either side of the narrower upper flights keep their surveyed height. The ground
 * is sampled every 2 m, so a pit must begin more than that inside the foot of a flight, or the
 * walker meets a dip in front of the first step and cannot get onto it.
 */
const SAVIO_PADS: Pt[][] = [rectRing(14.7, 61.6, 20.3, 101.0), rectRing(20.3, 66.8, 29.2, 95.9), rectRing(29.2, 68.4, 38.6, 94.2)];

/**
 * The map has several small paved polygons in front of Sproul Hall. They are
 * replaced by the hand-built terraces and steps, so they are skipped.
 */
export function isAuthoredForecourt(area: { ring: Pt[] }): boolean {
  const [cx, cz] = ringCentroid(area.ring);
  return pointInRing(cx, cz, SPROUL_FORECOURT_RING);
}

/**
 * Ludwig's Fountain: a plain low concrete ring on a grid intersection of the brick square,
 * 12 m west of the plaza's centre line. Position and size from LiDAR and the aerial photograph.
 */
export const LUDWIGS_FOUNTAIN = { x: -11.8, z: 73.3, radius: 3.6, rimHeight: 0.42, darkRing: 4.9 } as const;

// Memorial Glade measurements and reference images 06, 09–14.
// Terrace frame starts at the north-west corner of OSM relation 21101300.
export const MEMORIAL_POOL = {x:-10.95,z:-319.7,y:3.1,radius:3.05};
export const STACKS = {cx:76.61,cz:-277.91,rotY:.122,width:31.9,depth:37.5,y:12.55};
/**
 * The Free Speech Monument, a flush granite disc at a grid intersection of the brick square.
 * Position from the aerial photograph and LiDAR intensity (a pale disc about 2 m across at
 * 0.5 m resolution). The diameter is an estimate.
 */
export const FREE_SPEECH_MONUMENT = { x: 3.0, z: 87.9, radius: 0.9 } as const;

/**
 * Low concrete kerb walls hold the raised lawns along the east side of the plaza:
 * [z from, z to] at x = SPROUL.east (LiDAR cross-sections at seven stations).
 */
export const SPROUL_KERBS: Array<[number, number]> = [
  [13, 29.4],
  [32.6, 61.2],
  [101.4, 147],
];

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
/**
 * Sather Tower. Position and rotation from the map footprint (checked against LiDAR); sizes and
 * levels as documented in research/buildings/campanile: the 1914 engineering description, LiDAR
 * (cornice, parapet, drum, obelisk tips, top) and a telephoto photograph scaled to those levels.
 * Heights are above the podium paving, which is 16.04 m above the Sather Gate datum (LiDAR).
 */
export const CAMPANILE = {
  x: 178.1,
  z: -175.6,
  /** The tower and its esplanade are turned 6 degrees from the Sproul Plaza axis. */
  rotY: 0.105,
  podiumY: 16.04,
  /** 33 ft square at the base, 30 ft 6 in at the top of the shaft. */
  baseWidth: 10.06,
  topWidth: 9.3,
  drumWidth: 7.4,
  pyramidBase: 6.8,
  pyramidTop: 1.4,
  levels: {
    /** Centres of the seven slit windows (estimated from photographs: even spacing of about 7.5 m). */
    slits: [2.7, 10, 17.5, 25, 32.5, 40, 47.5],
    clock: 54,
    /** 189 ft 6 in. */
    shaftTop: 57.8,
    belfryFloor: 59.5,
    sill: 61,
    archSpring: 66.55,
    archCrown: 67.4,
    /** 224 ft 2 in. */
    friezeFoot: 68.3,
    cornice: 70.2,
    parapet: 72.7,
    pyramidFoot: 76,
    obeliskTip: 77.4,
    lanternFoot: 87.6,
    /** Highest LiDAR return; equals the 303 ft of the 1914 description. (The university quotes 307 ft.) */
    top: 92.4,
  },
  /** The podium, in the tower's own frame: x = its east, z = its south. From the map and LiDAR profiles. */
  podium: {
    /** Half-size of the pale paving round the tower. */
    paved: 12,
    /** Corner walls carrying the balustrades (map), each an L. */
    walls: [
      [[-17.6, -3.7], [-17.8, -17.0], [-12.9, -17.1]],
      [[11.6, -18.3], [17.4, -18.4], [17.6, -4.6]],
      [[17.9, 4.1], [18.1, 16.6], [12.7, 16.7]],
      [[-12.1, 17.7], [-17.5, 17.7], [-17.5, 4.1]],
    ] as Pt[][],
    /** 22 brick steps, 7.7 m wide, climbing 3.1 m (map: step count and width; LiDAR: levels). */
    westStair: { foot: -22.6, top: -12.2, footY: -3.26, topY: -0.2, width: 7.3 },
    /** Two flights side by side on the south (map), dropping 1.4 m (LiDAR). Their width is estimated. */
    southStairs: { x: [-3.0, 4.1], top: 15.8, foot: 21.2, topY: -0.3, footY: -1.72, width: 2.4 },
    /** Steps down to the road at the north end of the esplanade (map; LiDAR: 1.67 m). Width estimated. */
    northSteps: { x: -1.65, foot: -83.0, top: -78.0, footY: -2.18, topY: -0.51, width: 5.2 },
    /** Entrance canopy on the north face: plan from the map, 3.0 m high (LiDAR). */
    canopy: { x0: -2.8, x1: 2.5, z0: -10.3, z1: -5.3, height: 3.0 },
    lincoln: [1.3, 5.75] as Pt,
    howard: [0.05, -15.0] as Pt,
    /** The "4.0 Ball" at the crossing of the esplanade's walks: x, z and height relative to the podium. */
    ball: [-0.9, -45.6, -0.42] as [number, number, number],
    /** Brick walks of the esplanade as rectangles [x0, z0, x1, z1] (map centre lines; widths from the aerial photograph). */
    walks: [
      [-2.9, -78, 2.3, -12],
      [-14.2, -25.0, 13.1, -22.0],
      [-14.4, -48.0, 13.0, -43.2],
      [-14.2, -68.3, 12.4, -65.3],
      [-14.0, -66.8, -11.0, -23.5],
      [9.8, -66.8, 12.8, -23.5],
    ] as Array<[number, number, number, number]>,
  },
} as const;

/** The tower's own frame: +x = its east, +z = its south. */
export const CAMPANILE_SITE: Site = { cx: CAMPANILE.x, cz: CAMPANILE.z, rotY: CAMPANILE.rotY, width: CAMPANILE.baseWidth, depth: CAMPANILE.baseWidth };
/** The level paved square the tower stands on. */
export const CAMPANILE_TERRACE_RING = siteRect(CAMPANILE_SITE, -12.5, -12.5, 12.5, 12.5);
/** The whole composition: podium, stairs and the esplanade of plane trees running north. */
export const CAMPANILE_ESPLANADE_RING = siteRect(CAMPANILE_SITE, -19, -84, 16.5, 22);

// ---------------------------------------------------------------------------
// Doe Memorial Library
// ---------------------------------------------------------------------------
/**
 * Doe Library's north front (John Galen Howard, 1911). Frame: origin at the middle of the north
 * wall (map footprint), +z out of the front towards Memorial Glade, +x to the right as you face
 * it (west). The entrance terrace is level for 22.5 m out from the wall; on the axis two short
 * curved flights of steps descend from it in a recess of the terrace front (LiDAR profile).
 */
export const DOE = {
  x: 30.95,
  z: -252.5,
  rotY: Math.PI + 0.1246,
  /** Length of the north bar (map; Howard gives 224 ft 6 in). */
  front: 69.2,
  /** Terrace level above the datum (LiDAR). */
  terraceY: 7.44,
  /** The terrace is level for 22.5 m out from the wall, except on the axis, where the steps start 16 m out (LiDAR). */
  terraceDepth: 22.5,
  /** Half-width and inner depth of the recess in the terrace front that holds the steps (aerial photograph; estimated). */
  recess: { half: 13, depth: 12 },
  /** Two short curved flights drop 1.74 m to the walk in front (LiDAR profile on the axis: 16-19 m and 21-24 m out). */
  drop: 1.74,
} as const;
export const DOE_SITE: Site = { cx: DOE.x, cz: DOE.z, rotY: DOE.rotY, width: DOE.front, depth: 0 };
/** The entrance terrace: a rectangle with the stair recess cut out of the middle of its front. */
export const DOE_FORECOURT_RING: Pt[] = [
  siteToWorld(DOE_SITE, -36, -0.5),
  siteToWorld(DOE_SITE, 36, -0.5),
  siteToWorld(DOE_SITE, 36, DOE.terraceDepth),
  siteToWorld(DOE_SITE, DOE.recess.half, DOE.terraceDepth),
  siteToWorld(DOE_SITE, DOE.recess.half, DOE.recess.depth),
  siteToWorld(DOE_SITE, -DOE.recess.half, DOE.recess.depth),
  siteToWorld(DOE_SITE, -DOE.recess.half, DOE.terraceDepth),
  siteToWorld(DOE_SITE, -36, DOE.terraceDepth),
];

/**
 * Wheeler Hall's south (main) front. Frame: origin at the middle of the south wall (map), at the
 * level of the doors (LiDAR: 7.10 m above datum), +x east along the front, +z out of it.
 */
export const WHEELER = {
  x: 52.65,
  z: -84.2,
  rotY: 0.1186,
  doorY: 7.1,
  /** Middle of the colonnade: the plain blocks either side are 14.5 m and 13.3 m long. */
  axis: 0.55,
  /** Six columns making seven bays (verified count); the spacing is estimated from photographs. */
  columnSpacing: 3.5,
  pavilionWidth: 5.8,
} as const;

/**
 * South Hall's east (entrance) front. Frame: origin at the middle of the east wall (map) on the
 * lawn (LiDAR: 10.05 m above datum), +z out of the front (east), +x to the right as you face it (north).
 */
export const SOUTH_HALL = { x: 112.5, z: -107.75, rotY: Math.PI / 2 + 0.1193, groundY: 10.05, front: 45.4 } as const;

// ---------------------------------------------------------------------------
// Hearst Greek Theatre
// ---------------------------------------------------------------------------
/**
 * Hearst Greek Theatre (John Galen Howard, 1903). An open bowl and a stage building, measured
 * from the 2021 LiDAR and checked against Armes, *The Greek Theater at Berkeley* (1905); see
 * research/buildings/greek-theatre/. Frame: origin at the centre of the orchestra circle, +z from
 * the stage into the bowl (the axis of symmetry), y in metres above the datum (not the ground).
 * Bowl angles are measured from +z; the seating spans +-95.5 degrees.
 */
export const GREEK = {
  x: 509.5,
  z: -300.6,
  rotY: Math.atan2(0.874, -0.485),
  /** Orchestra floor (LiDAR 38.29-38.33). */
  orchestraY: 38.31,
  orchestraR: 9.5,
  /** Half-angle of the seating, radians. */
  span: (95.5 * Math.PI) / 180,
  /** Lower cavea: 12 broad steps for chairs (Armes), r 9.5-20, up to the diazoma. */
  lower: { r0: 9.5, r1: 20.0, steps: 12 },
  /** The walkway between the two tiers, level with the stage (LiDAR 40.33-40.37). */
  diazomaY: 40.35,
  /** Parapet on the inner edge of the diazoma: r 20.5-20.95, top 41.2 (LiDAR peak at r 20.75). */
  parapet: { r0: 20.5, r1: 20.95, top: 41.2 },
  /** The 6 ft wall in front of the upper tier (Armes): r 23.5-24.18, top 42.15 (LiDAR 42.1). */
  frontWall: { r0: 23.5, r1: 24.18, top: 42.15 },
  /**
   * Upper cavea: 19 concrete rows 0.778 m deep rising 0.4585 m from r 24.18 (least-squares step fit
   * to 1,165 LiDAR points between the aisles, median error 0.04 m; Armes: 16 in x 30 in, ~30 deg).
   */
  upper: { r0: 24.18, rows: 19, depth: 0.778, rise: 0.4585, firstTop: 41.9 },
  /** Parapet behind the last row (LiDAR: r 38.6-39.4, top 50.9). */
  backWall: { r0: 38.6, r1: 39.4, top: 50.9 },
  /** Walk round the top of the bowl (LiDAR 50.14-50.15) and the curb of the lawn above (51.74). */
  topWalk: { r0: 39.4, r1: 43.5, y: 50.15 },
  curb: { r0: 43.5, r1: 44.1, top: 51.8 },
  /** Aisles: 5 in the lower tier (six sections, Armes), 11 in the upper (ten wedges, 9 open at the top). */
  lowerAisles: [-76.4, -38.2, 0, 38.2, 76.4],
  upperAisles: Array.from({ length: 11 }, (_, i) => -95.5 + i * 19.1),
  aisleWidth: 1.2,
  /** Stage: floor 40.18 (LiDAR), front edge 9.3 m from the centre, back wall face 17.2 m. */
  stageY: 40.18,
  stageFront: -9.3,
  wallFace: -17.2,
  wallBack: -20.5,
  /** Inner faces of the side walls (|x| = 19.2) and the outer faces of the pylons (|x| = 24.6). */
  wingIn: 19.9,
  wingOut: 24.6,
  wingFront: -8.1,
  /** Cornice top (LiDAR 53.05; Armes "forty-two feet high" above the stage). */
  wallTop: 53.05,
  /** Ground under the hand-built seating is dropped to this level, out of the way. */
  baseY: 37.4,
} as const;
export const GREEK_SITE: Site = { cx: GREEK.x, cz: GREEK.z, rotY: GREEK.rotY, width: 2 * GREEK.wingOut, depth: 64 };

/** Point at radius r and bowl angle a (radians from +z) in the theatre frame, as world [x, z]. */
function greekPolar(r: number, a: number): Pt {
  return siteToWorld(GREEK_SITE, r * Math.sin(a), r * Math.cos(a));
}
/** Sector of the bowl between radii r0 and r1, as a world ring (r0 = 0 gives a pie). */
function greekSector(r0: number, r1: number, extra = 0): Pt[] {
  const a = GREEK.span + extra;
  const n = 48;
  const outer = Array.from({ length: n + 1 }, (_, i) => greekPolar(r1, -a + (2 * a * i) / n));
  const inner = r0 > 0 ? Array.from({ length: n + 1 }, (_, i) => greekPolar(r0, a - (2 * a * i) / n)) : [greekPolar(0, 0)];
  return [...outer, ...inner];
}
/**
 * Half-width of the orchestra floor: it runs out past the ends of the seating as the paved side
 * passages (parodoi) to the outer faces of the pylons. The radius at which the end ray of the
 * seating (bowl angle +-span) reaches that width bounds it.
 */
const GREEK_FLOOR_X = GREEK.wingOut + 0.4;
const GREEK_FLOOR_RAY_R = GREEK_FLOOR_X / Math.sin(GREEK.span);
/**
 * The orchestra floor in the theatre frame: from the stage front out to the foot of the seating
 * (radius 9.5), bounded at the sides by the end rays of the seating and |x| = 21.5.
 */
export function greekFloorOutline(): Array<[number, number]> {
  const a = GREEK.span;
  const r = GREEK.orchestraR;
  const arc = Array.from({ length: 33 }, (_, i) => -a + (2 * a * i) / 32).map((t) => [r * Math.sin(t), r * Math.cos(t)] as [number, number]);
  const ray = (sign: number, rr: number): [number, number] => [sign * rr * Math.sin(a), rr * Math.cos(a)];
  return [[-GREEK_FLOOR_X, GREEK.stageFront], [GREEK_FLOOR_X, GREEK.stageFront], ray(1, GREEK_FLOOR_RAY_R), ...arc.reverse(), ray(-1, GREEK_FLOOR_RAY_R)];
}
/** The bowl out to the back parapet, plus the orchestra floor: where the ground is dropped under the seating. */
export const GREEK_BOWL_RING: Pt[] = [
  // Carried in under the stage and side walls, whose solids hide it.
  siteToWorld(GREEK_SITE, -GREEK.wingOut, GREEK.wallFace),
  siteToWorld(GREEK_SITE, GREEK.wingOut, GREEK.wallFace),
  greekPolar(GREEK_FLOOR_RAY_R, GREEK.span),
  ...greekSector(0, GREEK.curb.r1).slice(0, 49).reverse(),
  greekPolar(GREEK_FLOOR_RAY_R, -GREEK.span),
];
/**
 * Ground under the theatre, just below every surface of the model: a line through the front foot
 * of each step and row, so even the coarse distant terrain (which skips samples) stays hidden.
 */
export function greekGroundAt(x: number, z: number): number {
  // Distant terrain is drawn from every 2nd or 4th sample (up to 8 m apart). The model's surface
  // only rises outwards, so following it 8 m further in keeps any such interpolation under it.
  const G = GREEK;
  const c0 = Math.cos(G.rotY);
  const s0 = Math.sin(G.rotY);
  const lx0 = (x - G.x) * c0 - (z - G.z) * s0;
  const lz0 = (x - G.x) * s0 + (z - G.z) * c0;
  const r0 = Math.hypot(lx0, lz0);
  if (r0 <= 8 || Math.atan2(Math.abs(lx0), lz0) > G.span || (lz0 < G.stageFront + 0.3 && Math.abs(lx0) < G.wingOut + 0.5)) return G.orchestraY - 0.2;
  const k = (r0 - 8) / r0;
  return greekSurfaceAt(G.x + (x - G.x) * k, G.z + (z - G.z) * k);
}

/** The model's own walking surface along the bowl radius through (x, z), less a small margin. */
function greekSurfaceAt(x: number, z: number): number {
  const G = GREEK;
  const c = Math.cos(G.rotY);
  const s = Math.sin(G.rotY);
  const lx = (x - G.x) * c - (z - G.z) * s;
  const lz = (x - G.x) * s + (z - G.z) * c;
  const r = Math.hypot(lx, lz);
  const margin = 0.2;
  if (lz < G.stageFront + 0.3 && Math.abs(lx) < G.wingOut + 0.5) return G.orchestraY - margin; // under the stage
  if (Math.atan2(Math.abs(lx), lz) > G.span) return G.orchestraY - margin; // the side passages
  if (r < G.lower.r0) return G.orchestraY - margin;
  const lowerRise = (G.diazomaY - G.orchestraY) / G.lower.steps;
  const tread = (G.lower.r1 - G.lower.r0) / G.lower.steps;
  if (r < G.lower.r1) return G.orchestraY + ((r - G.lower.r0) / tread) * lowerRise - margin;
  if (r < G.frontWall.r1) return G.diazomaY - margin;
  const U = G.upper;
  if (r < G.backWall.r0) return U.firstTop - U.rise + ((r - U.r0) / U.depth) * U.rise - margin;
  return G.topWalk.y - margin;
}

/** Everything the theatre covers: bowl, top walk and stage building. */
export const GREEK_RING: Pt[] = [
  siteToWorld(GREEK_SITE, -GREEK.wingOut - 1, -23),
  siteToWorld(GREEK_SITE, GREEK.wingOut + 1, -23),
  ...greekSector(0, GREEK.curb.r1 + 0.5).slice(0, 49).reverse(),
];

// ---------------------------------------------------------------------------
// Keep-clear zones and ground pads
// ---------------------------------------------------------------------------
/** Areas where scattered trees, furniture and generic paths are suppressed (landmark forecourts). */
export const KEEP_CLEAR: Pt[][] = [
  SPROUL_FORECOURT_RING,
  rectRing(-16, -33, 16.5, 7), // Sather Gate, its balustrades and its bridge
  CAMPANILE_ESPLANADE_RING,
  DOE_FORECOURT_RING,
  siteRect(DOE_SITE, -DOE.recess.half - 1, DOE.recess.depth - 1, DOE.recess.half + 1, DOE.terraceDepth + 4.5), // Doe's curved steps
  GREEK_RING, // the Greek Theatre: no generic paths, trees or furniture in the bowl
];

/** Structures the map does not record as buildings; LiDAR "trees" found on them are their own tops. */
const NO_TREES: Pt[][] = [
  CAMPANILE_TERRACE_RING,
  rectRing(SATHER_GATE.x - 10.5, SATHER_GATE.z - 1.8, SATHER_GATE.x + 10.5, SATHER_GATE.z + 1.8),
  rectRing(SATHER_GATE.x - 8.6, SATHER_GATE.z - SATHER_BRIDGE.length, SATHER_GATE.x + 8.6, SATHER_GATE.z - 1),
];

export function isTreeless(x: number, z: number): boolean {
  if(Math.hypot(x-MEMORIAL_POOL.x,z-MEMORIAL_POOL.z)<6.8) return true;
  return NO_TREES.some((ring) => pointInRing(x, z, ring));
}

/** True inside a site whose every surface is modelled by hand (no map paths are drawn there). */
export function isInsideModelledSite(x: number, z: number): boolean {
  return pointInRing(x, z, GREEK_RING);
}

export function isKeptClear(x: number, z: number): boolean {
  return KEEP_CLEAR.some((ring) => pointInRing(x, z, ring));
}

/**
 * Places where paving runs level right up to a wall or kerb. The surveyed ground is a smooth
 * surface, so the foot of a bank creeps out over the paving; every ground sample inside the
 * rectangle instead takes the height of the paving just outside it, on the side named.
 */
export interface GroundEdge {
  minX: number;
  minZ: number;
  maxX: number;
  maxZ: number;
  from: 'west' | 'east' | 'north' | 'south';
}

export const GROUND_EDGES: GroundEdge[] = SPROUL_KERBS.map(([z0, z1]) => ({ minX: SPROUL.east - 1.6, minZ: z0, maxX: SPROUL.east + 0.2, maxZ: z1, from: 'west' as const }));

export interface GroundPad {
  id: string;
  ring: Pt[];
  /**
   * Target height: a number, 'auto' for the mean surveyed ground height inside
   * the ring, or `{ like }` to copy the height of an earlier pad.
   */
  y: number | 'auto' | { like: string } | ((x: number, z: number) => number);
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
  {id:'memorial-pool',ring:circleRing(MEMORIAL_POOL.x,MEMORIAL_POOL.z,6.8),y:3.04,flat:.3,falloff:2.4},
  // M3 drainage gradient. Stop before the Zellerbach and Eshleman walls.
  { id: 'lower-sproul-square', ring: rectRing(-98, 83, -62, 134), y: (_, z) => -2.73 - (z - 85) * 0.22 / 45, flat: 0, falloff: 2 },
  // Clear the soil under the independently modelled stairs and ramp decks.
  // The two adjacent legs of R2 have different levels over the same grid cell.
  {id:'lower-sproul-ramp',ring:rectRing(-39,66.6,-23,88),y:x=>Math.max(-2.92,Math.min(.46,(x+24)*.235-.14)),flat:0,falloff:1.5},
  ...SAVIO_PADS.map((ring, i) => ({ id: `savio-steps-${i}`, ring, y: LEVEL.sproulPlaza - 0.35, flat: 0, falloff: 0.5 })),
  { id: 'ludwigs-fountain', ring: circleRing(LUDWIGS_FOUNTAIN.x, LUDWIGS_FOUNTAIN.z, LUDWIGS_FOUNTAIN.radius + 0.6), y: 'auto', flat: 0.5, falloff: 3 },
  { id: 'campanile-terrace', ring: CAMPANILE_TERRACE_RING, y: CAMPANILE.podiumY, flat: 0.5, falloff: 4.5 },
  // The ground under the modelled stairs is dropped out of their way.
  { id: 'campanile-west-stair', ring: siteRect(CAMPANILE_SITE, -19.6, -3.5, -12.6, 3.5), y: CAMPANILE.podiumY - 3.7, flat: 0, falloff: 0.4 },
  { id: 'campanile-south-stairs', ring: siteRect(CAMPANILE_SITE, -4.1, 16.2, 5.2, 18.4), y: CAMPANILE.podiumY - 2.1, flat: 0, falloff: 0.4 },
  // Grade the 2 m terrain samples immediately beneath the flight. A flat
  // excavation here left a waist-high lip between the path and the top tread.
  {
    id: 'campanile-north-steps',
    ring: siteRect(CAMPANILE_SITE, -4.1, -83, 0.8, -77.5),
    y: (x, z) => {
      const { x: cx, z: cz, rotY, podiumY, podium } = CAMPANILE;
      const localZ = (x - cx) * Math.sin(rotY) + (z - cz) * Math.cos(rotY);
      const stair = podium.northSteps;
      const t = Math.max(0, Math.min(1, (localZ - stair.foot) / (stair.top - stair.foot)));
      return podiumY + stair.footY + (stair.topY - stair.footY) * t - 0.04;
    },
    flat: 0,
    falloff: 0.6,
  },
  { id: 'doe-forecourt', ring: DOE_FORECOURT_RING, y: DOE.terraceY, flat: 0.3, falloff: 2.5 },
  // The ground under the curved steps is dropped out of their way (well inside the foot of the lower flight).
  // Greek Theatre: the ground is shaped to lie just under the hand-built bowl and stage (sites.ts GREEK, GreekTheatre.tsx).
  { id: 'greek-theatre', ring: GREEK_BOWL_RING, y: greekGroundAt, flat: 0, falloff: 0.6 },
  { id: 'doe-steps', ring: siteRect(DOE_SITE, -8, DOE.recess.depth + 0.5, 8, DOE.recess.depth + 8.5), y: DOE.terraceY - DOE.drop - 0.5, flat: 0, falloff: 0.5 },
];
