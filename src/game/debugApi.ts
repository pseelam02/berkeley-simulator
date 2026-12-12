/**
 * Small debugging and test hook, available as `window.__berkeleySim` in
 * development builds or when the page is opened with `?debug`. The automated
 * end-to-end test drives and inspects the game through it.
 */
import { WORLD } from '../../shared/constants';
import { net } from '../net/NetworkClient';
import { useChat } from '../state/chat';
import { useHud } from '../state/hud';
import { usePlayers } from '../state/players';
import { runtime } from '../state/runtime';
import { useSession } from '../state/session';
import { useSettings, type Quality } from '../state/settings';
import { playerCommands } from './player/PlayerController';
import { heightAt } from './world/terrain/heightfield';

export const DEBUG = import.meta.env.DEV || new URLSearchParams(window.location.search).has('debug');

export function installDebugApi(): void {
  if (!DEBUG) return;
  const api = {
    /** Snapshot of the local player, camera, session and frame statistics. */
    state() {
      const session = useSession.getState();
      return {
        phase: session.phase,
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
    photo(view: { x: number; z: number; eye?: number; lookAt: { x: number; z: number; h?: number }; fov?: number; standAt?: { x: number; z: number } }) {
      const p = runtime.photo;
      p.x = view.x;
      p.z = view.z;
      p.y = heightAt(view.x, view.z) + (view.eye ?? 1.65);
      p.tx = view.lookAt.x;
      p.tz = view.lookAt.z;
      p.ty = heightAt(view.lookAt.x, view.lookAt.z) + (view.lookAt.h ?? 1.65);
      p.fov = view.fov ?? 50;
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
  };
  (window as unknown as { __berkeleySim: typeof api }).__berkeleySim = api;
}
