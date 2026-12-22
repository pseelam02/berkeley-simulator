import * as THREE from 'three';
import { groundDetailTexture } from '../terrain/groundCover';

export const rippleTime = { value: 0 };

// Two crossing bands of ripples, projected in metres. Use the existing
// sky lighting for glints without a reflection camera or a render target.
export function rippleSurface(material: THREE.MeshStandardMaterial, basin?: { x: number; z: number; radius: number }) {
  material.customProgramCacheKey = () => (basin ? 'reflecting-pool' : 'open-water');
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uWaterDetail = { value: groundDetailTexture() };
    shader.uniforms.uRippleTime = rippleTime;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWater;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWater = (modelMatrix * vec4(position,1.)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vWater;
        uniform sampler2D uWaterDetail;
        uniform float uRippleTime;
        uniform vec3 uBasin;`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        vec2 waterPos = vWater.xz;
        float a = texture2D(uWaterDetail, waterPos * vec2(.48, .92) + uRippleTime * vec2(.027, -.05)).r;
        float b = texture2D(uWaterDetail, waterPos.yx * vec2(.23, .71) + uRippleTime * vec2(.02, .035)).r;
        vec3 ripple = vec3(a - .65, 0., b - .65);
        normal = normalize(normal + mat3(viewMatrix) * ripple * .27);`,
      );
    if (basin) {
      // The pool is enclosed by a circular evergreen hedge with two gaps.
      // Intersect the reflected view direction with that circle to locate
      // the dark treeline in the water. This is a local approximation.
      shader.uniforms.uBasin = { value: new THREE.Vector3(basin.x, basin.z, basin.radius) };
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
        vec3 eye = normalize(cameraPosition - vWater);
        vec3 reflection = reflect(-eye, normalize(vec3(0., 1., 0.) + ripple * .15));
        vec2 local = waterPos - uBasin.xy;
        vec2 dir = reflection.xz / max(.001, length(reflection.xz));
        float along = dot(local, dir);
        float reach = sqrt(max(0., 49. - dot(local, local) + along * along)) - along;
        vec2 edge = local + reach * dir;
        float high = reach * reflection.y / max(.001, length(reflection.xz));
        float gap = abs(dot(edge, vec2(-.34,.94)));
        float shade = smoothstep(1.95,2.3,gap) * (1. - smoothstep(2.1,2.45,high + ripple.x * 1.2));
        float glancing = pow(1. - clamp(eye.y, 0., 1.), 3.);
        float rim = smoothstep(0., .26, uBasin.z - length(local));
        vec3 reflected = mix(vec3(.45,.61,.78), vec3(.016,.041,.026), shade);
        outgoingLight = (outgoingLight * .44 + reflected * (.055 + .53 * glancing)) * (.32 + .68 * rim);
        #include <opaque_fragment>`,
      );
    }
  };
  return material;
}
