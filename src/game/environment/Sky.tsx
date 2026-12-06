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
  uniform float uTime;
  uniform float uCloudCover;
  varying vec3 vDirection;

  float hash(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }
  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
  }
  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 5; i++) {
      v += a * noise(p);
      p = p * 2.03 + vec2(17.1, 9.2);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec3 dir = normalize(vDirection);
    float h = clamp(dir.y, 0.0, 1.0);
    vec3 color = mix(uHorizon, uMid, smoothstep(0.0, 0.22, h));
    color = mix(color, uZenith, smoothstep(0.18, 0.85, h));
    // Warm glow and disc around the sun.
    float s = max(dot(dir, uSunDirection), 0.0);
    // Fair-weather cloud: a thin broken layer, drifting slowly, thinning to haze at the horizon.
    if (uCloudCover > 0.0 && dir.y > 0.015) {
      vec2 cp = dir.xz / (dir.y + 0.22) * 1.35 + vec2(uTime * 0.004, uTime * 0.0015);
      float body = fbm(cp);
      float wisps = fbm(cp * 3.1 + 7.0);
      float density = smoothstep(1.0 - uCloudCover, 1.0 - uCloudCover + 0.34, body * 0.78 + wisps * 0.22);
      // Lit side towards the sun, grey-blue underside.
      float lit = 0.72 + 0.28 * smoothstep(-0.2, 0.9, fbm(cp + uSunDirection.xz * 0.12) - body + 0.5);
      vec3 cloud = mix(vec3(0.74, 0.79, 0.86), vec3(1.0, 0.99, 0.97), lit);
      color = mix(color, cloud, density * 0.9 * smoothstep(0.015, 0.2, dir.y));
    }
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
          uTime: { value: 0 },
          uCloudCover: { value: ATMOSPHERE.cloudCover },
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
    skyMaterial.uniforms.uCloudCover.value = 0; // cloud is too fine to matter as a light source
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
  useFrame(({ camera }, dt) => {
    mesh.current?.position.copy(camera.position);
    material.uniforms.uTime.value += dt;
  });

  return (
    <mesh ref={mesh} material={material} frustumCulled={false} renderOrder={-10}>
      <sphereGeometry args={[100, 32, 16]} />
    </mesh>
  );
}
