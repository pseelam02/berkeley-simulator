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
  uniform float uSunDisc;
  varying vec3 vDirection;
  void main() {
    vec3 dir = normalize(vDirection);
    float h = clamp(dir.y, 0.0, 1.0);
    vec3 color = mix(uHorizon, uMid, smoothstep(0.0, 0.22, h));
    color = mix(color, uZenith, smoothstep(0.18, 0.85, h));
    // Warm glow and disc around the sun.
    float s = max(dot(dir, uSunDirection), 0.0);
    color += uSunColor * (pow(s, 900.0) * 3.0 * uSunDisc + pow(s, 48.0) * 0.22 + pow(s, 6.0) * 0.07);
    gl_FragColor = vec4(color, 1.0);
    #include <colorspace_fragment>
  }
`;

/** Gradient sky dome plus matching distance fog. */
export function Sky() {
  const mesh = useRef<THREE.Mesh>(null);
  const scene = useThree((s) => s.scene);
  const gl = useThree((s) => s.gl);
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
          uSunDisc: { value: 1 },
        },
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        toneMapped: false,
      }),
    [],
  );

  useEffect(() => {
    // Haze thickens with the square of distance: near things stay clear, the far campus pales into the sky.
    scene.fog = new THREE.FogExp2(ATMOSPHERE.horizon, 1.45 / viewDistance);
    scene.background = new THREE.Color(ATMOSPHERE.horizon);
    return () => {
      scene.fog = null;
    };
  }, [scene, viewDistance]);

  // The same sky lights the world: it is rendered once into an environment map, so surfaces
  // facing away from the sun are filled with blue sky light and glossy ones reflect it.
  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const env = new THREE.Scene();
    const skyMaterial = material.clone();
    skyMaterial.uniforms.uSunDisc.value = 0; // the sun itself is a separate light
    // Light from the sky is far less blue than the sky looks: thin cloud, haze and everything
    // the sun is shining on all add white light. Shadows are cool, not blue.
    skyMaterial.uniforms.uZenith.value = new THREE.Color(ATMOSPHERE.skyLightZenith);
    skyMaterial.uniforms.uMid.value = new THREE.Color(ATMOSPHERE.skyLightMid);
    skyMaterial.uniforms.uHorizon.value = new THREE.Color(ATMOSPHERE.skyLightHorizon);
    env.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), skyMaterial));
    // Below the horizon: light bounced off sunlit ground.
    env.add(new THREE.Mesh(new THREE.SphereGeometry(49, 32, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), new THREE.MeshBasicMaterial({ color: ATMOSPHERE.groundBounce, side: THREE.BackSide, fog: false })));
    const target = pmrem.fromScene(env, 0.02);
    scene.environment = target.texture;
    scene.environmentIntensity = ATMOSPHERE.environmentIntensity;
    return () => {
      scene.environment = null;
      target.dispose();
      pmrem.dispose();
      skyMaterial.dispose();
    };
  }, [gl, scene, material]);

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
