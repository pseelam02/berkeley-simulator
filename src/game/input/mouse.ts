/**
 * Mouse look. While the pointer is locked to the canvas every mouse movement
 * orbits the camera. If pointer lock is unavailable (or was released with Esc),
 * dragging on the canvas does the same thing.
 */
import { blocked } from './keyboard';
import { useHud } from '../../state/hud';
import { runtime } from '../../state/runtime';
import { useSession } from '../../state/session';
import { useSettings } from '../../state/settings';
import { clamp } from '../world/geo';

export const CAMERA_LIMITS = {
  /** Negative pitch puts the camera below shoulder height, looking up (for towers). */
  minPitch: -0.55,
  maxPitch: 1.25,
  minDistance: 2.4,
  maxDistance: 14,
} as const;

const RADIANS_PER_PIXEL = 0.0024;
let canvasEl: HTMLElement | null = null;

export function rotateCamera(dx: number, dy: number): void {
  const { sensitivity, invertY } = useSettings.getState();
  const k = RADIANS_PER_PIXEL * sensitivity;
  const cam = runtime.camera;
  cam.yaw -= dx * k;
  cam.pitch = clamp(cam.pitch + (invertY ? -dy : dy) * k, CAMERA_LIMITS.minPitch, CAMERA_LIMITS.maxPitch);
}

export function zoomCamera(wheelDelta: number): void {
  const cam = runtime.camera;
  cam.distance = clamp(cam.distance * Math.exp(wheelDelta * 0.0012), CAMERA_LIMITS.minDistance, CAMERA_LIMITS.maxDistance);
}

export function isPointerLocked(): boolean {
  return canvasEl !== null && document.pointerLockElement === canvasEl;
}

/** Must be called from a user gesture (click or key press). Failure is silent: drag-to-look still works. */
export function requestPointerLock(): void {
  if (!canvasEl || document.pointerLockElement === canvasEl) return;
  try {
    const result = canvasEl.requestPointerLock() as unknown;
    if (result && typeof (result as Promise<void>).catch === 'function') (result as Promise<void>).catch(() => {});
  } catch {
    /* ignored */
  }
}

export function releasePointerLock(): void {
  if (document.pointerLockElement) document.exitPointerLock();
}

/** Starts mouse handling on the game canvas. Returns a function that stops it. */
export function attachMouse(canvas: HTMLElement): () => void {
  canvasEl = canvas;
  let dragging = false;
  const playing = () => !blocked() && useSession.getState().phase === 'playing';

  const onMove = (e: MouseEvent) => {
    if (!playing()) return;
    if (document.pointerLockElement !== canvas && !dragging) return;
    // Browsers occasionally report one huge delta right after locking; clamp it.
    rotateCamera(clamp(e.movementX, -180, 180), clamp(e.movementY, -180, 180));
  };
  const onDown = (e: MouseEvent) => {
    if (!playing() || (e as MouseEvent & {sourceCapabilities?: {firesTouchEvents:boolean}}).sourceCapabilities?.firesTouchEvents) return;
    dragging = true;
    if (e.button === 0) requestPointerLock();
  };
  const onUp = () => {
    dragging = false;
  };
  const onWheel = (e: WheelEvent) => {
    if (!playing()) return;
    e.preventDefault();
    zoomCamera(e.deltaY);
  };
  const onLockChange = () => {
    useHud.getState().set({ pointerLocked: document.pointerLockElement === canvas });
  };
  const onContextMenu = (e: Event) => e.preventDefault();

  document.addEventListener('mousemove', onMove);
  canvas.addEventListener('mousedown', onDown);
  window.addEventListener('mouseup', onUp);
  canvas.addEventListener('wheel', onWheel, { passive: false });
  canvas.addEventListener('contextmenu', onContextMenu);
  document.addEventListener('pointerlockchange', onLockChange);
  return () => {
    document.removeEventListener('mousemove', onMove);
    canvas.removeEventListener('mousedown', onDown);
    window.removeEventListener('mouseup', onUp);
    canvas.removeEventListener('wheel', onWheel);
    canvas.removeEventListener('contextmenu', onContextMenu);
    document.removeEventListener('pointerlockchange', onLockChange);
    if (canvasEl === canvas) canvasEl = null;
  };
}
