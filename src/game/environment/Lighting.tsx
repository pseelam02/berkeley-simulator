import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { QUALITY } from '../quality';
import { runtime } from '../../state/runtime';
import { useSession } from '../../state/session';
import { useSettings } from '../../state/settings';
import { ATMOSPHERE } from './atmosphere';

const SUN_DISTANCE = 320;
const _center = new THREE.Vector3();
const _right = new THREE.Vector3();
const _up = new THREE.Vector3();

/**
 * Sun and sky fill light. The sun casts one shadow map that follows the
 * player; its centre is snapped to whole shadow texels so shadows do not
 * shimmer as the player moves.
 */
export function Lighting() {
  const preset = useSettings((s) => QUALITY[s.quality]);
  const light = useRef<THREE.DirectionalLight>(null);
  const target = useMemo(() => new THREE.Object3D(), []);

  useEffect(() => {
    const sun = light.current;
    if (!sun) return;
    sun.castShadow = preset.shadowMapSize > 0;
    if (!sun.castShadow) return;
    const r = preset.shadowRadius;
    const cam = sun.shadow.camera;
    cam.left = -r;
    cam.right = r;
    cam.top = r;
    cam.bottom = -r;
    cam.near = 20;
    cam.far = SUN_DISTANCE * 2.2;
    cam.updateProjectionMatrix();
    if (sun.shadow.mapSize.x !== preset.shadowMapSize) {
      sun.shadow.mapSize.set(preset.shadowMapSize, preset.shadowMapSize);
      sun.shadow.map?.dispose();
      sun.shadow.map = null;
    }
    const texel = (2 * r) / preset.shadowMapSize;
    sun.shadow.bias = -0.0002;
    sun.shadow.normalBias = texel * 1.6;
    sun.shadow.radius = 2.2;
  }, [preset]);

  useFrame(() => {
    const sun = light.current;
    if (!sun) return;
    const playing = useSession.getState().phase === 'playing' && runtime.player.active;
    const cam = runtime.camera;
    // Bias the shadowed area towards where the camera is looking.
    const ahead = preset.shadowRadius * 0.35;
    if (playing) {
      _center.set(runtime.player.x - Math.sin(cam.yaw) * ahead, runtime.player.y, runtime.player.z - Math.cos(cam.yaw) * ahead);
    } else {
      _center.set(cam.x, 0, cam.z - ahead);
    }
    if (sun.castShadow && preset.shadowMapSize > 0) {
      const dir = ATMOSPHERE.sunDirection;
      _right.set(0, 1, 0).cross(dir).normalize();
      _up.copy(dir).cross(_right).normalize();
      const texel = (2 * preset.shadowRadius) / preset.shadowMapSize;
      const r = _center.dot(_right);
      const u = _center.dot(_up);
      _center.addScaledVector(_right, Math.round(r / texel) * texel - r);
      _center.addScaledVector(_up, Math.round(u / texel) * texel - u);
    }
    target.position.copy(_center);
    target.updateMatrixWorld();
    sun.position.copy(_center).addScaledVector(ATMOSPHERE.sunDirection, SUN_DISTANCE);
  }, -20);

  return (
    <>
      <hemisphereLight args={[ATMOSPHERE.hemisphereSky, ATMOSPHERE.hemisphereGround, ATMOSPHERE.hemisphereIntensity]} />
      <directionalLight ref={light} color={ATMOSPHERE.sunColor} intensity={ATMOSPHERE.sunIntensity} target={target} />
      {/* Cool, shadowless fill from the opposite side keeps north-facing facades readable. */}
      <directionalLight color={ATMOSPHERE.fillColor} intensity={ATMOSPHERE.fillIntensity} position={[ATMOSPHERE.fillDirection.x, ATMOSPHERE.fillDirection.y, ATMOSPHERE.fillDirection.z]} />
      <primitive object={target} />
    </>
  );
}
