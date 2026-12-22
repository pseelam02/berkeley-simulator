import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { QUALITY } from '../../quality';
import { runtime } from '../../../state/runtime';
import { useSettings } from '../../../state/settings';

export interface PropInstance {
  x: number;
  y: number;
  z: number;
  rotY: number;
  sx: number;
  sy: number;
  sz: number;
  /** Multiplied with the geometry's vertex colours. */
  color?: THREE.Color;
}

interface Props {
  instances: PropInstance[];
  geometry: THREE.BufferGeometry;
  /** Cheaper stand-in used beyond the quality preset's LOD distance. */
  farGeometry?: THREE.BufferGeometry;
  material: THREE.Material;
  /** Material for the far stand-in, if it differs. */
  farMaterial?: THREE.Material;
  castShadow?: boolean;
  /** 'far' props (trees) are drawn out to the fog limit; 'near' props (benches, shrubs) only close by. */
  range?: 'far' | 'near';
  chunkSize?: number;
}

interface Chunk {
  bounds: THREE.Box3;
  near: THREE.InstancedMesh;
  far: THREE.InstancedMesh | null;
}

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);
const WHITE = new THREE.Color(1, 1, 1);

/**
 * Draws many copies of one object efficiently. Instances are grouped into
 * square chunks; each chunk is one instanced draw call that the renderer can
 * frustum-cull, and that switches to a simpler mesh (or disappears) with
 * distance.
 */
export function InstancedProps({ instances, geometry, farGeometry, material, farMaterial, castShadow = true, range = 'far', chunkSize = 96 }: Props) {
  const preset = useSettings((s) => QUALITY[s.quality]);
  const timer = useRef(0);

  const { group, chunks } = useMemo(() => {
    const root = new THREE.Group();
    const buckets = new Map<string, PropInstance[]>();
    for (const inst of instances) {
      const key = `${Math.floor(inst.x / chunkSize)}:${Math.floor(inst.z / chunkSize)}`;
      let bucket = buckets.get(key);
      if (!bucket) buckets.set(key, (bucket = []));
      bucket.push(inst);
    }
    const list: Chunk[] = [];
    const build = (geo: THREE.BufferGeometry, items: PropInstance[], mat: THREE.Material = material) => {
      const mesh = new THREE.InstancedMesh(geo, mat, items.length);
      items.forEach((it, i) => {
        _q.setFromAxisAngle(UP, it.rotY);
        mesh.setMatrixAt(i, _m.compose(_p.set(it.x, it.y, it.z), _q, _s.set(it.sx, it.sy, it.sz)));
        mesh.setColorAt(i, it.color ?? WHITE);
      });
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.computeBoundingSphere();
      mesh.receiveShadow = true;
      root.add(mesh);
      return mesh;
    };
    for (const items of buckets.values()) {
      const near = build(geometry, items);
      near.castShadow = castShadow;
      const far = farGeometry ? build(farGeometry, items, farMaterial ?? material) : null;
      if (far) far.visible = false;
      near.computeBoundingBox();
      list.push({ bounds: near.boundingBox!, near, far });
    }
    return { group: root, chunks: list };
  }, [instances, geometry, farGeometry, material, farMaterial, castShadow, chunkSize]);

  useEffect(
    () => () => {
      for (const c of chunks) {
        c.near.dispose();
        c.far?.dispose();
      }
    },
    [chunks],
  );

  useFrame((_, dt) => {
    timer.current -= dt;
    if (timer.current > 0) return;
    timer.current = 0.2;
    const cam = runtime.camera;
    const maxDistance = range === 'far' ? preset.viewDistance : preset.propDistance;
    for (const c of chunks) {
      const { min, max } = c.bounds;
      const d = Math.hypot(
        Math.max(0, min.x - cam.x, cam.x - max.x),
        Math.max(0, min.y - cam.y, cam.y - max.y),
        Math.max(0, min.z - cam.z, cam.z - max.z),
      );
      const visible = d < maxDistance + (c.near.visible || c.far?.visible ? 8 : 0);
      if (c.far) {
        c.near.visible = d < preset.lodDistance + (c.near.visible ? 5 : 0);
        c.far.visible = !c.near.visible && visible;
      } else {
        c.near.visible = visible;
      }
    }
  });

  return <primitive object={group} />;
}
