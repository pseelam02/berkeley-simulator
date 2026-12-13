/**
 * Constants shared by the client and the server.
 *
 * World coordinates are metres in the campus frame defined in frame.json:
 * origin = Sather Gate, +x = campus east, -z = campus north, +y = up
 * (0 = ground level at Sather Gate).
 */

import frame from './frame.json';

/**
 * Edge of the walkable campus: the far side of the four perimeter streets
 * (Oxford/Fulton, Hearst, Gayley/Piedmont, Bancroft), traced from the map, plus the Greek Theatre
 * across Gayley Road.
 */
const BOUNDARY: [number, number][] = [
  [-532, -536], [-360, -536], [-320, -552], [340, -552], [346, -520], [362, -480], [394, -440], [408, -400],
  // East of Gayley Road the boundary takes in the Hearst Greek Theatre, its lawn and its entrances.
  [423, -360], [440, -320], [455, -352], [495, -366], [535, -364], [568, -338], [572, -296], [560, -258], [536, -236], [536, -200], [560, -168], [604, -120], [619, -70],
  [627, -20], [615, 30], [623, 80], [636, 130], [636, 186], [-617, 186], [-617, 100], [-600, 60],
  [-572, 0], [-559, -80], [-558, -160], [-547, -240], [-550, -320], [-536, -400], [-530, -480],
];

export const WORLD = {
  /** Everything that is modelled, including the non-walkable surroundings. */
  extent: frame.extent,
  /** Players are kept inside this polygon. */
  boundary: BOUNDARY,
  /** Bounding rectangle of the boundary; the server clamps positions to it. */
  playable: {
    minX: Math.min(...BOUNDARY.map((p) => p[0])),
    maxX: Math.max(...BOUNDARY.map((p) => p[0])),
    minZ: Math.min(...BOUNDARY.map((p) => p[1])),
    maxZ: Math.max(...BOUNDARY.map((p) => p[1])),
  },
  minY: -80,
  maxY: 320,
} as const;

/** True if (x, z) is inside the walkable campus. */
export function insideBoundary(x: number, z: number): boolean {
  let inside = false;
  for (let i = 0, j = BOUNDARY.length - 1; i < BOUNDARY.length; j = i++) {
    const [xi, zi] = BOUNDARY[i];
    const [xj, zj] = BOUNDARY[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

/** Players appear on Sproul Plaza, a short walk south of Sather Gate, facing it. */
export const SPAWN = {
  x: 0.5,
  z: 44,
  /** Random scatter so players who join together do not stack. */
  radius: 5,
  /** Avatar yaw facing campus north (-z). */
  yaw: Math.PI,
} as const;

export const NET = {
  /** Server snapshot broadcasts per second. */
  snapshotHz: 15,
  /** Maximum client state messages per second. */
  clientSendHz: 15,
  /** A player's state is re-sent at least this often even when idle. */
  keyframeMs: 1000,
  /** Remote players are rendered this far in the past so there are always two states to blend. */
  interpolationDelayMs: 150,
  /** Longest time a remote player is extrapolated when updates stall. */
  maxExtrapolationMs: 150,
  /** A jump larger than this between two states is shown as a teleport, not a slide. */
  teleportDistance: 12,
  /** Players further apart than this do not receive each other's movement. */
  interestRadius: 450,
  /** Players per room before a new room (shard) is opened. */
  roomCapacity: 64,
  /** Server drops state messages above this rate. */
  maxStateMessagesPerSecond: 40,
} as const;

export const MOVE = {
  walkSpeed: 4.6,
  sprintSpeed: 8.2,
  /** Speed above which the running animation is used. */
  runThreshold: 6.0,
  capsuleRadius: 0.35,
  capsuleHeight: 1.75,
} as const;

/** Bicycle mode: faster, with softer acceleration and wider turns. */
export const BIKE = {
  speed: 11,
  boostSpeed: 14,
  accel: 10,
  brake: 14,
  /** Heading follows input this fast (walking uses 14). */
  turnRate: 4.5,
  /** A small hop. */
  jumpSpeed: 5,
} as const;

export const CHAT = {
  maxLength: 200,
  /** At most `burst` messages per `windowMs`. */
  burst: 5,
  windowMs: 10_000,
  /** Messages kept for players who join later. */
  history: 30,
} as const;

export const NAME = {
  minLength: 2,
  maxLength: 16,
} as const;

/** Animation state carried in every network update. */
export const ANIM = { idle: 0, walk: 1, run: 2, air: 3, bike: 4 } as const;
export type AnimState = (typeof ANIM)[keyof typeof ANIM];
