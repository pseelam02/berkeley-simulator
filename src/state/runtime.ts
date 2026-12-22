import { ANIM, SPAWN, type AnimState } from '../../shared/constants';

/**
 * Per-frame game state that changes 60+ times a second.
 *
 * It lives in a plain mutable object, not in React state, so the render loop,
 * the network layer, the minimap and the HUD can all read it without causing
 * React re-renders. React state (src/state/*.ts stores) is used only for
 * things that change rarely.
 */
export const runtime = {
  player: {
    /** False until the local avatar has been placed in the world. */
    active: false,
    x: SPAWN.x as number,
    y: 0,
    z: SPAWN.z as number,
    /** Facing direction: 0 looks towards +z (south), pi towards -z (north). */
    yaw: SPAWN.yaw as number,
    anim: ANIM.idle as AnimState,
    /** Horizontal speed in metres per second. */
    speed: 0,
    verticalSpeed: 0,
    grounded: true,
    /** Riding a bicycle. */
    mounted: false,
  },
  camera: {
    /** Orbit angle around the player. 0 puts the camera south of the player, looking north. */
    yaw: 0,
    /** Elevation of the camera above the player's shoulder line, radians. */
    pitch: 0.2,
    distance: 6.5,
    /** Current world position, for systems that need to know where the viewer is. */
    x: 0,
    y: 10,
    z: 60,
  },
  perf: {
    fps: 60,
    frameMs: 16.7,
    drawCalls: 0,
    triangles: 0,
    /** Objects held on the graphics card. */
    geometries: 0,
    textures: 0,
  },
  /**
   * Photo mode: a fixed camera used to compare the game with reference
   * photographs. Driven by the debug API and scripts/capture-screenshots.
   */
  photo: {
    active: false,
    x: 0,
    y: 0,
    z: 0,
    tx: 0,
    ty: 0,
    tz: 0,
    fov: 50,
    /** Camera roll, radians (positive turns the picture anticlockwise). */
    roll: 0,
  },
  /** Seconds since the render loop started. */
  time: 0,
  /**
   * Casts a ray through the collision world (set by the player controller once physics is up).
   * Returns the distance to the first solid thing and what it is, or null.
   */
  /** The rendered scene, for debug measurements (raycasts against what is drawn). */
  renderer: null as null | import('three').WebGLRenderer,
  scene: null as null | import('three').Scene,
  /** The rendering camera, for debug picks (what is under a pixel). */
  view: null as null | import('three').Camera,
  probe: null as null | ((x: number, y: number, z: number, dx: number, dy: number, dz: number, max: number) => { distance: number; shape: string; at: [number, number, number]; size: number[] } | null),
};

export type Runtime = typeof runtime;
