import { interactionGroups } from '@react-three/rapier';

/**
 * Collision groups.
 *   world    - terrain, buildings, landmark masonry: blocks the player and the camera
 *   prop     - trees, benches, lamp posts: blocks the player only (the camera ignores
 *              thin props so it does not pop in and out while walking past them)
 *   boundary - invisible walls around the playable area
 *   player   - the local avatar's capsule
 */
export const GROUP = { world: 0, prop: 1, player: 2, boundary: 3 } as const;

export type StaticGroup = 'world' | 'prop' | 'boundary';

export const COLLIDE = {
  world: interactionGroups(GROUP.world, [GROUP.player]),
  prop: interactionGroups(GROUP.prop, [GROUP.player]),
  boundary: interactionGroups(GROUP.boundary, [GROUP.player]),
  player: interactionGroups(GROUP.player, [GROUP.world, GROUP.prop, GROUP.boundary]),
  /** Used for camera queries: sees only `world` colliders. */
  cameraQuery: interactionGroups(GROUP.player, [GROUP.world]),
} as const;
