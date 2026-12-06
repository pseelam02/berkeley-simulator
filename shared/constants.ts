/**
 * Constants shared by the client and the server.
 *
 * World coordinates are metres in the campus frame produced by
 * scripts/build-campus-data.mjs: origin = Sather Gate, +x = campus east,
 * -z = campus north, +y = up (0 = ground level at Sather Gate).
 */

/** Keep in sync with PLAYABLE / MARGIN in scripts/build-campus-data.mjs. */
export const WORLD = {
  /** Area players can walk in. Invisible walls sit on this rectangle. */
  playable: { minX: -150, maxX: 235, minZ: -385, maxZ: 192 },
  /** Extra band rendered beyond the playable area so the edge is never bare. */
  margin: 70,
  minY: -60,
  maxY: 250,
} as const;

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
export const ANIM = { idle: 0, walk: 1, run: 2, air: 3 } as const;
export type AnimState = (typeof ANIM)[keyof typeof ANIM];
