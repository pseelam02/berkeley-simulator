/**
 * Small debugging and test hook, available as `window.__berkeleySim` in
 * development builds or when the page is opened with `?debug`. The automated
 * end-to-end test drives and inspects the game through it.
 */
import * as THREE from 'three';
import { WORLD, insideBoundary } from '../../shared/constants';
import { net } from '../net/NetworkClient';
import { useChat } from '../state/chat';
import { useHud } from '../state/hud';
import { usePlayers } from '../state/players';
import { runtime } from '../state/runtime';
import { useSession } from '../state/session';
import { useSettings, type Quality } from '../state/settings';
import { playerCommands } from './player/PlayerController';
import { isInsideModelledSite } from './world/sites';
import { heightAt } from './world/terrain/heightfield';

export const DEBUG = import.meta.env.DEV || new URLSearchParams(window.location.search).has('debug');

/**
 * Where a photographer stands: the ground, or inside a modelled site (the Greek Theatre) the top of
 * the seat row or stage drawn there, which the terrain under the model does not follow.
 */
function standingHeight(x: number, z: number): number {
  const ground = heightAt(x, z);
  const site = isInsideModelledSite(x, z) ? runtime.scene?.getObjectByName('greek-theatre') : undefined;
  if (!site) return ground;
  site.updateMatrixWorld(true);
  const hit = new THREE.Raycaster(new THREE.Vector3(x, 400, z), new THREE.Vector3(0, -1, 0)).intersectObject(site, true)[0];
  return hit ? Math.max(ground, hit.point.y) : ground;
}

export function installDebugApi(): void {
  if (!DEBUG) return;
  const api = {
    /** Snapshot of the local player, camera, session and frame statistics. */
    state() {
      const session = useSession.getState();
      return {
        phase: session.phase,
        room: session.room,
        partySize: session.party?.members.length ?? 0,
        connection: session.connection,
        joined: session.joined,
        selfId: session.selfId,
        username: session.username,
        online: session.online,
        worldReady: session.worldReady,
        location: useHud.getState().location,
        pointerLocked: useHud.getState().pointerLocked,
        player: { ...runtime.player },
        camera: { ...runtime.camera },
        perf: { ...runtime.perf },
      };
    },
    /** Approximate the main visible pass only. Excludes shadow maps and extra material passes. */
    sceneCosts() {
      const camera = runtime.view;
      if (!camera || !runtime.scene) return {};
      const frustum = new THREE.Frustum().setFromProjectionMatrix(
        new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
      );
      const costs: Record<string, number> = {};
      runtime.scene.traverseVisible((object) => {
        if (!(object instanceof THREE.Mesh) || (object.frustumCulled && !frustum.intersectsObject(object))) return;
        let parent: THREE.Object3D = object;
        while (parent.parent && parent.parent.name !== 'world' && parent.parent !== runtime.scene) parent = parent.parent;
        const key = parent.name || 'other';
        const count = object.geometry.index?.count ?? object.geometry.attributes.position.count;
        costs[key] = (costs[key] ?? 0) + (count / 3) * (object instanceof THREE.InstancedMesh ? object.count : 1);
      });
      return costs;
    },
    /** Other players as currently displayed (interpolated positions). */
    remotes() {
      return net.remoteStates();
    },
    roster() {
      return usePlayers.getState().roster;
    },
    chat() {
      return useChat.getState().lines.map((l) => ({ kind: l.kind, name: l.name, text: l.text }));
    },
    /**
     * Holds keys (event codes such as 'KeyW', 'ShiftLeft') for `ms` milliseconds by sending real
     * keydown/keyup events through the normal keyboard listener. Browser-automation tools that can
     * only tap keys use this to walk and ride. Resolves with where the player started and ended.
     */
    async hold(codes: string[], ms: number) {
      const start = { x: runtime.player.x, y: runtime.player.y, z: runtime.player.z };
      const fire = (type: 'keydown' | 'keyup') =>
        codes.forEach((code) => document.body.dispatchEvent(new KeyboardEvent(type, { code, key: code, bubbles: true })));
      fire('keydown');
      await new Promise((r) => setTimeout(r, ms));
      fire('keyup');
      const end = { x: runtime.player.x, y: runtime.player.y, z: runtime.player.z };
      return { start, end, moved: Math.hypot(end.x - start.x, end.z - start.z) };
    },
    /** Gets on (true) or off (false) the bicycle. */
    setBike(on: boolean) {
      playerCommands.bike = on;
    },
    teleport(x: number, z: number, yaw?: number) {
      playerCommands.teleport = { x, z, yaw };
    },
    setCamera(yaw: number, pitch?: number, distance?: number) {
      runtime.camera.yaw = yaw;
      if (pitch !== undefined) runtime.camera.pitch = pitch;
      if (distance !== undefined) runtime.camera.distance = distance;
    },
    /**
     * Photo mode. Puts the camera `eye` metres above the ground at (x, z), looking at a point
     * `h` metres above the ground at (lookAt.x, lookAt.z), hides the interface and the local
     * avatar, and moves the player underneath so detail levels and shadows follow the view.
     */
    photo(view: {
      x: number;
      z: number;
      eye?: number;
      lookAt: { x: number; z: number; h?: number; y?: number };
      fov?: number;
      roll?: number;
      standAt?: { x: number; z: number };
    }) {
      const p = runtime.photo;
      p.x = view.x;
      p.z = view.z;
      p.y = standingHeight(view.x, view.z) + (view.eye ?? 1.65);
      p.tx = view.lookAt.x;
      p.tz = view.lookAt.z;
      p.ty = view.lookAt.y ?? standingHeight(view.lookAt.x, view.lookAt.z) + (view.lookAt.h ?? 1.65);
      p.fov = view.fov ?? 50;
      p.roll = ((view.roll ?? 0) * Math.PI) / 180;
      p.active = true;
      document.body.classList.add('photo-mode');
      const stand = view.standAt ?? view;
      playerCommands.teleport = { x: stand.x, z: stand.z };
      return { x: p.x, y: p.y, z: p.z };
    },
    /** What a ray from (x, y, z) towards (dx, dy, dz) hits in the collision world, within `max` metres. */
    probe(x: number, y: number, z: number, dx: number, dy: number, dz: number, max = 50) {
      return runtime.probe ? runtime.probe(x, y, z, dx, dy, dz, max) : null;
    },
    photoOff() {
      runtime.photo.active = false;
      document.body.classList.remove('photo-mode');
    },
    /** Extent of the walkable world, so tools can tell whether a point exists in this build. */
    bounds() {
      return { ...WORLD.playable };
    },
    setQuality(quality: Quality) {
      useSettings.getState().setQuality(quality);
    },
    heightAt,
    insideBoundary,
    /**
     * Top of what is drawn at each (x, z): casts a ray straight down through the rendered
     * meshes of the named scene groups (e.g. 'buildings', 'campanile') and returns the
     * highest hit height, or null. Used by scripts/accuracy to compare the model with LiDAR.
     */
    /**
     * What is drawn under a point of the picture: u, v in 0-1 from the top left. Returns the world
     * point and the name of the group it belongs to, or null (sky). For matching photographs.
     */
    pick(u: number, v: number) {
      const scene = runtime.scene;
      const cam = runtime.view;
      if (!scene || !cam) return null;
      scene.updateMatrixWorld(true);
      const ray = new THREE.Raycaster();
      ray.setFromCamera(new THREE.Vector2(u * 2 - 1, 1 - v * 2), cam);
      const shown = (o: THREE.Object3D | null): boolean => !o || (o.visible && shown(o.parent));
      const opaque = (h: THREE.Intersection) => {
        const m = (h.object as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
        const mats = Array.isArray(m) ? m : m ? [m] : [];
        return mats.some((x) => x.visible && x.opacity > 0.05 && x.colorWrite !== false);
      };
      // Skip the insides of enclosing domes (sky, haze): faces that point away from the camera.
      const facing = (h: THREE.Intersection) => !h.face || h.face.normal.clone().transformDirection(h.object.matrixWorld).dot(ray.ray.direction) < 0;
      const hits = ray
        .intersectObjects(scene.children, true)
        .filter((h) => (h.object as THREE.Mesh).isMesh && shown(h.object) && opaque(h) && facing(h));
      const hit = hits[0];
      if (!hit) return null;
      let o: THREE.Object3D | null = hit.object;
      while (o && o.parent && o.parent !== scene) o = o.parent;
      return {
        x: +hit.point.x.toFixed(2),
        y: +hit.point.y.toFixed(2),
        z: +hit.point.z.toFixed(2),
        group: o?.name ?? '',
        object: hit.object.name || hit.object.type,
        distance: +hit.distance.toFixed(1),
      };
    },
    /** Height a photographer stands at (x, z): the ground, or a built surface inside a modelled site. */
    standingHeight(x: number, z: number) {
      return standingHeight(x, z);
    },
    raycastDown(points: Array<[number, number]>, groups: string[], fromY = 400) {
      const scene = runtime.scene;
      if (!scene) return points.map(() => null);
      scene.updateMatrixWorld(true);
      const targets = groups.map((g) => scene.getObjectByName(g)).filter((o): o is THREE.Object3D => !!o);
      const ray = new THREE.Raycaster();
      const down = new THREE.Vector3(0, -1, 0);
      const origin = new THREE.Vector3();
      return points.map(([x, z]) => {
        origin.set(x, fromY, z);
        ray.set(origin, down);
        const hit = ray.intersectObjects(targets, true).find((h) => (h.object as THREE.Mesh).isMesh && h.object.visible);
        return hit ? Math.round(hit.point.y * 1000) / 1000 : null;
      });
    },
    /** Names of the top-level groups under the world, for choosing raycast targets. */
    worldGroups() {
      const world = runtime.scene?.getObjectByName('world');
      return world ? world.children.map((c) => c.name).filter(Boolean) : [];
    },
  };
  (window as unknown as { __berkeleySim: typeof api }).__berkeleySim = api;
}
