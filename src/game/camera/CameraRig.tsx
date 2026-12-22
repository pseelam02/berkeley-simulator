import { useFrame, useThree } from '@react-three/fiber';
import { useRapier } from '@react-three/rapier';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { runtime } from '../../state/runtime';
import { useSettings } from '../../state/settings';
import { useSession } from '../../state/session';
import { COLLIDE } from '../physics/groups';
import { damp, smoothstep } from '../world/geo';
import { heightAt } from '../world/terrain/heightfield';

const GAME_FOV = 58;
const CINEMATIC_FOV = 46;
/** Seconds to blend from the entry-screen camera to the gameplay camera. */
const BLEND_TIME = 1.6;
const SHOULDER_HEIGHT = 1.5;
const PROBE_RADIUS = 0.28;

const _target = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _gamePos = new THREE.Vector3();
const _gameLook = new THREE.Vector3();
const _cinePos = new THREE.Vector3();
const _cineLook = new THREE.Vector3();
const _look = new THREE.Vector3();
const IDENTITY = { x: 0, y: 0, z: 0, w: 1 };

/**
 * Slow dolly shot up the Sproul Plaza tree allée towards Sather Gate, used
 * behind the entry screen.
 */
function cinematicPose(time: number, pos: THREE.Vector3, look: THREE.Vector3): void {
  const t = time * 0.05;
  const x = 0.6 + Math.sin(t * 0.8) * 1.3;
  const z = 31 + Math.cos(t) * 13;
  pos.set(x, heightAt(x, z) + 2.5 + (0.5 + 0.5 * Math.sin(t * 0.6)) * 1.4, z);
  look.set(4 + Math.sin(t * 0.5) * 2.5, 5.4, -22);
}

/**
 * Third-person orbit camera. Follows the player with a little smoothing, and
 * pulls in when terrain or a building is between it and the player so the view
 * never cuts through walls.
 */
export function CameraRig() {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const { world, rapier } = useRapier();
  const probe = useMemo(() => new rapier.Ball(PROBE_RADIUS), [rapier]);
  const state = useRef({ follow: new THREE.Vector3(), distance: 6.5, blend: 0, started: false });

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const s = state.current;
    const cam = runtime.camera;
    const playing = useSession.getState().phase === 'playing' && runtime.player.active;

    const photo = runtime.photo;
    if (photo.active) {
      camera.position.set(photo.x, photo.y, photo.z);
      camera.lookAt(photo.tx, photo.ty, photo.tz);
      if (photo.roll) camera.rotateZ(photo.roll);
      if (Math.abs(camera.fov - photo.fov) > 0.01) {
        camera.fov = photo.fov;
        camera.updateProjectionMatrix();
      }
      cam.x = photo.x;
      cam.y = photo.y;
      cam.z = photo.z;
      s.blend = 1;
      return;
    }

    const reduced=useSettings.getState().reducedMotion;
    cinematicPose(reduced ? 0 : runtime.time, _cinePos, _cineLook);

    if (playing) {
      const p = runtime.player;
      _target.set(p.x, p.y + SHOULDER_HEIGHT, p.z);
      if (!s.started || s.follow.distanceToSquared(_target)>100) {
        s.follow.copy(_target);
        s.distance = cam.distance;
        s.started = true;
      } else {
        const k = 1 - Math.exp(-dt * 22);
        s.follow.x += (_target.x - s.follow.x) * k;
        s.follow.z += (_target.z - s.follow.z) * k;
        // Vertical follow is softer so steps and jumps do not shake the view.
        s.follow.y = damp(s.follow.y, _target.y, 11, dt);
      }

      const cosPitch = Math.cos(cam.pitch);
      _dir.set(Math.sin(cam.yaw) * cosPitch, Math.sin(cam.pitch), Math.cos(cam.yaw) * cosPitch);
      let allowed = cam.distance;
      const hit = world.castShape(
        s.follow,
        IDENTITY,
        _dir,
        probe,
        0,
        cam.distance,
        true,
        rapier.QueryFilterFlags.EXCLUDE_SENSORS,
        COLLIDE.cameraQuery,
      );
      if (hit) allowed = Math.max(0.5, hit.time_of_impact - 0.05);
      // Pull in immediately, ease back out.
      s.distance = allowed < s.distance ? allowed : damp(s.distance, allowed, 6, dt);
      _gamePos.copy(s.follow).addScaledVector(_dir, s.distance);
      _gameLook.copy(s.follow);
      s.blend = reduced ? 1 : Math.min(1, s.blend + dt / BLEND_TIME);
    } else {
      s.started = false;
      s.blend = Math.max(0, s.blend - dt / BLEND_TIME);
      _gamePos.copy(_cinePos);
      _gameLook.copy(_cineLook);
    }

    const w = smoothstep(0, 1, s.blend);
    camera.position.lerpVectors(_cinePos, _gamePos, w);
    _look.lerpVectors(_cineLook, _gameLook, w);
    camera.lookAt(_look);
    const fov = CINEMATIC_FOV + (GAME_FOV - CINEMATIC_FOV) * w;
    if (Math.abs(camera.fov - fov) > 0.01) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
    cam.x = camera.position.x;
    cam.y = camera.position.y;
    cam.z = camera.position.z;
  }, -30);

  return null;
}
