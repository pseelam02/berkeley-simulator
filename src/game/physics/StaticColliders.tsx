import { useRapier } from '@react-three/rapier';
import { useEffect } from 'react';
import * as THREE from 'three';
import { COLLIDE, type StaticGroup } from './groups';

/**
 * A static collision shape in world space. Plain data, so thousands of them
 * (every tree trunk, bench and wall) can be created in one pass without a
 * React component each.
 */
export type ColliderShape =
  | {
      type: 'box';
      /** Centre. */
      x: number;
      y: number;
      z: number;
      /** Half extents. */
      hx: number;
      hy: number;
      hz: number;
      /** Rotation about the vertical axis, radians. */
      rotY?: number;
      /** Full rotation, overrides rotY (used for ramps). */
      quat?: [number, number, number, number];
    }
  | { type: 'cylinder'; x: number; y: number; z: number; halfHeight: number; radius: number }
  | { type: 'trimesh'; vertices: Float32Array; indices: Uint32Array }
  | {
      /** A regular grid of heights: `heights[iz * nx + ix]` at (minX + ix * step, minZ + iz * step). */
      type: 'heightfield';
      nx: number;
      nz: number;
      heights: Float32Array;
      minX: number;
      minZ: number;
      step: number;
    };

/** A box whose `y` is its base rather than its centre. */
export function boxOnGround(x: number, baseY: number, z: number, w: number, h: number, d: number, rotY = 0): ColliderShape {
  return { type: 'box', x, y: baseY + h / 2, z, hx: w / 2, hy: h / 2, hz: d / 2, rotY };
}

const _q = new THREE.Quaternion();
const _qy = new THREE.Quaternion();
const _qx = new THREE.Quaternion();
const X_AXIS = new THREE.Vector3(1, 0, 0);
const Y_AXIS = new THREE.Vector3(0, 1, 0);

/**
 * A sloped slab that stands in for a flight of stairs, so walking up them is
 * smooth. `(x0, z0)` is the middle of the bottom edge and `(x1, z1)` the middle
 * of the top edge; the slab's upper surface runs from y0 to y1.
 */
export function ramp(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, width: number, thickness = 0.5): ColliderShape {
  const dx = x1 - x0;
  const dz = z1 - z0;
  const run = Math.hypot(dx, dz);
  const rise = y1 - y0;
  const length = Math.hypot(run, rise);
  const heading = Math.atan2(dx, dz); // rotation about Y that turns +z towards the ramp direction
  const pitch = -Math.atan2(rise, run); // tilt +z upwards
  _qy.setFromAxisAngle(Y_AXIS, heading);
  _qx.setFromAxisAngle(X_AXIS, pitch);
  _q.copy(_qy).multiply(_qx);
  // Centre of the slab: midpoint of the surface, pushed down along the slab's normal by half its thickness.
  const nx = (-Math.sin(heading) * rise) / length;
  const ny = run / length;
  const nz = (-Math.cos(heading) * rise) / length;
  return {
    type: 'box',
    x: (x0 + x1) / 2 - (nx * thickness) / 2,
    y: (y0 + y1) / 2 - (ny * thickness) / 2,
    z: (z0 + z1) / 2 - (nz * thickness) / 2,
    hx: width / 2,
    hy: thickness / 2,
    hz: length / 2,
    quat: [_q.x, _q.y, _q.z, _q.w],
  };
}

/** Moves shapes authored in a landmark's local frame into world space. */
export function placeShapes(shapes: ColliderShape[], originX: number, originY: number, originZ: number, rotY: number): ColliderShape[] {
  const cos = Math.cos(rotY);
  const sin = Math.sin(rotY);
  _qy.setFromAxisAngle(Y_AXIS, rotY);
  return shapes.map((s) => {
    if (s.type === 'heightfield') return s;
    if (s.type === 'trimesh') {
      const v = new Float32Array(s.vertices.length);
      for (let i = 0; i < v.length; i += 3) {
        const x = s.vertices[i];
        const z = s.vertices[i + 2];
        v[i] = originX + x * cos + z * sin;
        v[i + 1] = originY + s.vertices[i + 1];
        v[i + 2] = originZ - x * sin + z * cos;
      }
      return { type: 'trimesh', vertices: v, indices: s.indices };
    }
    const x = originX + s.x * cos + s.z * sin;
    const z = originZ - s.x * sin + s.z * cos;
    const y = originY + s.y;
    if (s.type === 'cylinder') return { ...s, x, y, z };
    if (s.quat) {
      _q.set(s.quat[0], s.quat[1], s.quat[2], s.quat[3]).premultiply(_qy);
      return { ...s, x, y, z, quat: [_q.x, _q.y, _q.z, _q.w] as [number, number, number, number] };
    }
    return { ...s, x, y, z, rotY: (s.rotY ?? 0) + rotY };
  });
}

interface Props {
  shapes: ColliderShape[];
  group?: StaticGroup;
}

/** Creates fixed colliders for `shapes` and removes them again on unmount. */
export function StaticColliders({ shapes, group = 'world' }: Props) {
  const { world, rapier } = useRapier();

  useEffect(() => {
    const created = shapes.map((s) => {
      let desc;
      if (s.type === 'box') {
        desc = rapier.ColliderDesc.cuboid(s.hx, s.hy, s.hz).setTranslation(s.x, s.y, s.z);
        if (s.quat) desc.setRotation({ x: s.quat[0], y: s.quat[1], z: s.quat[2], w: s.quat[3] });
        else if (s.rotY) desc.setRotation({ x: 0, y: Math.sin(s.rotY / 2), z: 0, w: Math.cos(s.rotY / 2) });
      } else if (s.type === 'cylinder') {
        desc = rapier.ColliderDesc.cylinder(s.halfHeight, s.radius).setTranslation(s.x, s.y, s.z);
      } else if (s.type === 'heightfield') {
        // Rapier wants (rows + 1) x (cols + 1) heights in column-major order, rows along z and
        // columns along x, on a field centred on the collider's position.
        const rows = s.nz - 1;
        const cols = s.nx - 1;
        const h = new Float32Array(s.nx * s.nz);
        for (let ix = 0; ix < s.nx; ix++) {
          for (let iz = 0; iz < s.nz; iz++) h[ix * s.nz + iz] = s.heights[iz * s.nx + ix];
        }
        desc = rapier.ColliderDesc.heightfield(rows, cols, h, { x: cols * s.step, y: 1, z: rows * s.step }).setTranslation(
          s.minX + (cols * s.step) / 2,
          0,
          s.minZ + (rows * s.step) / 2,
        );
      } else {
        desc = rapier.ColliderDesc.trimesh(s.vertices, s.indices);
      }
      desc.setCollisionGroups(COLLIDE[group]);
      return world.createCollider(desc);
    });
    return () => {
      for (const collider of created) {
        try {
          world.removeCollider(collider, false);
        } catch {
          /* the physics world was already torn down */
        }
      }
    };
  }, [world, rapier, shapes, group]);

  return null;
}
