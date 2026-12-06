/**
 * Small debugging and test hook, available as `window.__berkeleySim` in
 * development builds or when the page is opened with `?debug`. The automated
 * end-to-end test drives and inspects the game through it.
 */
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
    teleport(x: number, z: number, yaw?: number) {
      playerCommands.teleport = { x, z, yaw };
    },
    setCamera(yaw: number, pitch?: number, distance?: number) {
      runtime.camera.yaw = yaw;
      if (pitch !== undefined) runtime.camera.pitch = pitch;
      if (distance !== undefined) runtime.camera.distance = distance;
    },
    setQuality(quality: Quality) {
      useSettings.getState().setQuality(quality);
    },
    heightAt,
  };
  (window as unknown as { __berkeleySim: typeof api }).__berkeleySim = api;
}
