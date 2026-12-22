import * as THREE from 'three';
import type { Quality } from '../../state/settings';

// Approximate a 1.8 m avatar in CSS pixels. Don't trade away face and
// clothing detail at conversational distances, even on a short viewport.
const threshold: Record<Quality, number> = { low: 40, medium: 28, high: 20 };

export function shouldSimplifyAvatar(quality: Quality, pixels: number, distance: number, wasDistant: boolean): boolean {
  return distance > 12 && pixels < threshold[quality] * (wasDistant ? 1.2 : 1);
}

// All peers share the same geometry and shader. Only their transforms
// and colors differ. Neither the avatar palette nor the poses are copied.
const cube = new THREE.BoxGeometry();
const material = new THREE.MeshStandardMaterial({ roughness: 0.85 });
const templates = new WeakMap<THREE.BufferGeometry, THREE.Matrix4[]>();

function boxes(geometry: THREE.BufferGeometry) {
  const existing = templates.get(geometry);
  if (existing) return existing;
  const parts: THREE.Matrix4[] = [];
  if (geometry instanceof THREE.BoxGeometry) {
    // RoundedBoxGeometry also carries the original dimensions. Eyes and
    // spokes are below a pixel at the switch distance.
    const { width, height, depth } = geometry.parameters;
    if (Math.max(width, height, depth) > 0.06 && Math.min(width, height, depth) > 0.015) {
      parts.push(new THREE.Matrix4().makeScale(width, height, depth));
    }
  } else if (geometry instanceof THREE.TorusGeometry) {
    // Ten short tangent segments make a recognizable tyre without a
    // separate mesh or draw for either wheel. The wheel rotates about X.
    const { radius, tube } = geometry.parameters;
    const step = (2 * Math.PI) / 10;
    const size = new THREE.Vector3(tube * 2, tube * 2, radius * 2 * Math.tan(step / 2));
    for (let i = 0; i < 10; i++) {
      parts.push(
        new THREE.Matrix4()
          .makeRotationX(i * step)
          .multiply(new THREE.Matrix4().makeTranslation(0, radius, 0))
          .scale(size),
      );
    }
  }
  templates.set(geometry, parts);
  return parts;
}

/** Draw the posed rig as one instanced mesh, including the bike when mounted.
 * The source rig stays detached while distant so it only needs to update
 * its matrices on pose frames. Name tags are siblings of both models. */
export function distantAvatar(rig: THREE.Group) {
  let capacity = 0;
  rig.traverse((part) => {
    if (part instanceof THREE.Mesh) capacity += boxes(part.geometry).length;
  });
  const mesh = new THREE.InstancedMesh(cube, material, capacity);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.count = 0;
  // A fixed conservative bound covers all poses, even a wave on a bike.
  mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 1.65);
  const matrix = new THREE.Matrix4();
  let recolor = true;
  const append = (part: THREE.Object3D) => {
    if (!(part instanceof THREE.Mesh)) return;
    for (const local of boxes(part.geometry)) {
      mesh.setMatrixAt(mesh.count, matrix.multiplyMatrices(part.matrixWorld, local));
      if (recolor) mesh.setColorAt(mesh.count, part.material.color);
      mesh.count++;
    }
  };
  let mounted: boolean | undefined;
  return {
    mesh,
    update(bike: boolean) {
      recolor = bike !== mounted;
      mounted = bike;
      rig.updateMatrixWorld(true);
      mesh.count = 0;
      rig.traverseVisible(append);
      mesh.instanceMatrix.needsUpdate = true;
      if (recolor && mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    },
  };
}
