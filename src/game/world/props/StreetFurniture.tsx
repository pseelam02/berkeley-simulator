import { useMemo } from 'react';
import * as THREE from 'three';
import { boxOnGround, StaticColliders, type ColliderShape } from '../../physics/StaticColliders';
import { campus, TRUE_NORTH } from '../data/campus';
import type { Pt } from '../data/types';
import { hash2, polylineLength } from '../geo';
import { OCC, occupancyAt } from '../occupancy';
import { pathWidth } from '../campus/pathStyle';
import { STACKS } from '../sites';
import { heightAt } from '../terrain/heightfield';
import { InstancedProps, type PropInstance } from './InstancedProps';
import { bannerGeometry, benchGeometry, lampGlobeGeometry, lampPostGeometry } from './propGeometry';

// Lamps and their colliders stand on the terrace deck, above the soil.
function surfaceHeight(x: number, z: number) {
  const c = Math.cos(STACKS.rotY),
    s = Math.sin(STACKS.rotY);
  const dx = x - STACKS.cx,
    dz = z - STACKS.cz;
  const u = dx * c - dz * s,
    v = dx * s + dz * c;
  return u > 3.2 && u < STACKS.width && v > 3.2 && v < STACKS.depth ? STACKS.y : heightAt(x, z);
}
const BLUE = new THREE.Color('#003262');
const GOLD = new THREE.Color('#FDB515');

/** Promenades that get a regular row of lamps in addition to the ones in the map data. */
const LIT_PROMENADES = new Set(['Sather Road', 'Campanile Way', 'South Drive']);

interface Lamp {
  x: number;
  z: number;
  /** Direction the banner pair is perpendicular to, radians; undefined = no banners. */
  bannerYaw?: number;
}

function nearestPathDirection(x: number, z: number): number | null {
  let best = 9;
  let yaw: number | null = null;
  for (const p of campus.paths) {
    for (let i = 0; i < p.pts.length - 1; i++) {
      const [ax, az] = p.pts[i];
      const [bx, bz] = p.pts[i + 1];
      // Reject distant path segments before projecting a point or taking
      // a square root. Only a segment within the current radius can win.
      if ((ax < x - best && bx < x - best) || (ax > x + best && bx > x + best)) continue;
      if ((az < z - best && bz < z - best) || (az > z + best && bz > z + best)) continue;
      const dx = bx - ax;
      const dz = bz - az;
      const len2 = dx * dx + dz * dz;
      if (len2 < 0.01) continue;
      const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / len2));
      const px = ax + dx * t;
      const pz = az + dz * t;
      const d = Math.hypot(px - x, pz - z);
      if (d < best && d > 0.2) {
        best = d;
        yaw = Math.atan2(px - x, pz - z);
      }
    }
  }
  return yaw;
}

function layout(): { benches: PropInstance[]; lamps: Lamp[]; colliders: ColliderShape[] } {
  const colliders: ColliderShape[] = [];

  const benches: PropInstance[] = [];
  for (const [x, z, direction] of campus.benches) {
    // The mapped seat intersects the eastern approach to Newton Bridge.
    if (Math.hypot(x - 221.39, z + 475.42) < 0.5) continue;
    if (occupancyAt(x, z) & OCC.building) continue;
    let yaw: number;
    if (direction >= 0) {
      // Compass bearing the bench faces -> campus frame.
      const b = (direction * Math.PI) / 180;
      const fx = TRUE_NORTH[0] * Math.cos(b) - TRUE_NORTH[1] * Math.sin(b);
      const fz = TRUE_NORTH[1] * Math.cos(b) + TRUE_NORTH[0] * Math.sin(b);
      yaw = Math.atan2(fx, fz);
    } else {
      yaw = nearestPathDirection(x, z) ?? hash2(x, z) * Math.PI * 2;
    }
    const y = surfaceHeight(x, z);
    benches.push({ x, y, z, rotY: yaw, sx: 1, sy: 1, sz: 1 });
    colliders.push(boxOnGround(x, y, z, 1.7, 0.9, 0.55, yaw));
  }

  const lamps: Lamp[] = [];
  const addLamp = (x: number, z: number, bannerYaw?: number) => {
    if (occupancyAt(x, z) & (OCC.building | OCC.water)) return;
    if (lamps.some((l) => Math.hypot(l.x - x, l.z - z) < 6)) return;
    lamps.push({ x, z, bannerYaw });
  };
  // Sproul Plaza: lamps with blue and gold banners down both edges.
  for (let z = 16, i = 0; z <= 160; z += 24, i++) {
    addLamp(13.2, z, 0);
    if (z < 60 || z > 96) addLamp(z < 60 ? -13.2 : -9.6, z + 12, 0);
  }
  for (const [x, z] of campus.lamps) addLamp(x, z);
  for (const p of campus.paths) {
    if (!p.name || !LIT_PROMENADES.has(p.name) || p.bridge) continue;
    const pts: Pt[] = p.pts;
    const length = polylineLength(pts);
    const offset = pathWidth(p) / 2 + 0.9;
    let side = 1;
    for (let s = 10; s < length - 6; s += 27, side = -side) {
      let remaining = s;
      for (let i = 0; i < pts.length - 1; i++) {
        const dx = pts[i + 1][0] - pts[i][0];
        const dz = pts[i + 1][1] - pts[i][1];
        const len = Math.hypot(dx, dz);
        if (remaining <= len) {
          const f = remaining / len;
          addLamp(pts[i][0] + dx * f - (dz / len) * offset * side, pts[i][1] + dz * f + (dx / len) * offset * side, Math.atan2(dx, dz));
          break;
        }
        remaining -= len;
      }
    }
  }
  for (const l of lamps) colliders.push({ type: 'cylinder', x: l.x, y: surfaceHeight(l.x, l.z) + 1.9, z: l.z, halfHeight: 1.9, radius: 0.14 });
  return { benches, lamps, colliders };
}

/** Benches, lamp posts and their banners. */
export function StreetFurniture() {
  const { benches, posts, banners, colliders } = useMemo(() => {
    const l = layout();
    const postInstances: PropInstance[] = l.lamps.map((lamp) => ({
      x: lamp.x,
      y: surfaceHeight(lamp.x, lamp.z),
      z: lamp.z,
      rotY: 0,
      sx: 1,
      sy: 1.12,
      sz: 1,
    }));
    const bannerInstances: PropInstance[] = [];
    l.lamps.forEach((lamp, i) => {
      if (lamp.bannerYaw === undefined) return;
      const y = surfaceHeight(lamp.x, lamp.z);
      // Two banners, one each side of the post, hanging across the direction of travel.
      bannerInstances.push({ x: lamp.x, y, z: lamp.z, rotY: lamp.bannerYaw, sx: 1, sy: 1.12, sz: 1, color: i % 2 ? GOLD : BLUE });
      bannerInstances.push({ x: lamp.x, y, z: lamp.z, rotY: lamp.bannerYaw + Math.PI, sx: 1, sy: 1.12, sz: 1, color: i % 2 ? BLUE : GOLD });
    });
    return { benches: l.benches, posts: postInstances, banners: bannerInstances, colliders: l.colliders };
  }, []);

  const geometry = useMemo(
    () => ({ bench: benchGeometry().near, post: lampPostGeometry().near, globe: lampGlobeGeometry(), banner: bannerGeometry() }),
    [],
  );
  const materials = useMemo(
    () => ({
      painted: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }),
      globe: new THREE.MeshStandardMaterial({ color: '#fffaf0', emissive: '#fff3d0', emissiveIntensity: 0.55, roughness: 0.35 }),
      banner: new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.85, side: THREE.DoubleSide }),
    }),
    [],
  );

  return (
    <group name="street-furniture">
      <InstancedProps instances={benches} geometry={geometry.bench} material={materials.painted} range="near" />
      <InstancedProps instances={posts} geometry={geometry.post} material={materials.painted} range="near" />
      <InstancedProps instances={posts} geometry={geometry.globe} material={materials.globe} range="near" castShadow={false} />
      <InstancedProps instances={banners} geometry={geometry.banner} material={materials.banner} range="near" />
      <StaticColliders shapes={colliders} group="prop" />
    </group>
  );
}
