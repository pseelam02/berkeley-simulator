import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { QUALITY } from '../quality';
import { useSettings } from '../../state/settings';
import { ATMOSPHERE } from './atmosphere';

const vertexShader = /* glsl */ `
  varying vec3 vDirection;
  void main() {
    vDirection = position;
    vec4 clip = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    // Pin the dome to the far plane so it is always behind everything else.
    gl_Position = clip.xyww;
  }
`;

const fragmentShader = /* glsl */ `
  uniform vec3 uZenith;
  uniform vec3 uMid;
  uniform vec3 uHorizon;
  uniform vec3 uSunDirection;
  uniform vec3 uSunColor;
  varying vec3 vDirection;
  void main() {
    vec3 dir = normalize(vDirection);
    float h = clamp(dir.y, 0.0, 1.0);
    vec3 color = mix(uHorizon, uMid, smoothstep(0.0, 0.22, h));
    color = mix(color, uZenith, smoothstep(0.18, 0.85, h));
    // Warm glow and disc around the sun.
    float s = max(dot(dir, uSunDirection), 0.0);
    color += uSunColor * (pow(s, 900.0) * 3.0 + pow(s, 48.0) * 0.22 + pow(s, 6.0) * 0.07);
    gl_FragColor = vec4(color, 1.0);
    #include <colorspace_fragment>
  }
`;

/** Gradient sky dome plus matching distance fog. */
export function Sky() {
  const mesh = useRef<THREE.Mesh>(null);
  const scene = useThree((s) => s.scene);
  const viewDistance = useSettings((s) => QUALITY[s.quality].viewDistance);

  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader,
        fragmentShader,
        uniforms: {
          uZenith: { value: new THREE.Color(ATMOSPHERE.skyZenith) },
          uMid: { value: new THREE.Color(ATMOSPHERE.skyMid) },
          uHorizon: { value: new THREE.Color(ATMOSPHERE.horizon) },
          uSunDirection: { value: ATMOSPHERE.sunDirection.clone() },
          uSunColor: { value: new THREE.Color(ATMOSPHERE.sunColor) },
        },
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        toneMapped: false,
      }),
    [],
  );

  useEffect(() => {
    scene.fog = new THREE.Fog(ATMOSPHERE.horizon, Math.min(90, viewDistance * 0.2), viewDistance);
    scene.background = new THREE.Color(ATMOSPHERE.horizon);
    return () => {
      scene.fog = null;
    };
  }, [scene, viewDistance]);

  // Keep the dome centred on the viewer so it can never be clipped or reached.
  useFrame(({ camera }) => {
    mesh.current?.position.copy(camera.position);
  });

  return (
    <mesh ref={mesh} material={material} frustumCulled={false} renderOrder={-10}>
      <sphereGeometry args={[100, 32, 16]} />
    </mesh>
  );
}
