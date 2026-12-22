import { useMemo } from 'react';
import { useSettings } from '../../../state/settings';
import * as THREE from 'three';
import { ramp, StaticColliders, type ColliderShape } from '../../physics/StaticColliders';
import { useTileVisibility } from './useTileVisibility';
import { InstancedProps } from '../props/InstancedProps';
import { campus } from '../data/campus';
import type { CampusPath, Pt } from '../data/types';
import { polylineLength } from '../geo';
import { MeshBuffer, MeshBufferSet } from '../meshBuffer';
import { isInsideModelledSite, isKeptClear } from '../sites';
import { addBeam, addRibbon } from '../surfaces';
import { heightAt } from '../terrain/heightfield';
import { pathLift, pathSurface, pathWidth, type Surface } from './pathStyle';
import { SURFACE_TILE, surfaceMaterial } from './surfaceTextures';

/** Bridges that a landmark builds itself. */
const LANDMARK_BRIDGES = new Set(['w188434142', 'w417682503']); // Sather Road and the elevated MLK connector

// Mapped walk and step segments superseded by Lower Sproul's measured runs.
const SPROUL_LINKS = new Set([
  'w26379541',
  'w669491513',
  'w669491515',
  'w669491519',
  'w669491522',
  'w669491531',
  'w669491537',
  'w669491540',
  'w669491542',
]);
// Main Stacks' two landings sit well above the bare-earth grid.
const STACKS_STAIRS = new Set(['w910274556', 'w910274557', 'w1011972747', 'w1011972749']);

/** Draw order of overlapping surfaces, lowest first. */
const LAYER: Record<Surface, number> = { asphalt: 0, dirt: 1, concrete: 2, paving: 3, brick: 4, crossing: 5 };

const RISER = 0.165;
const STEP_COLOR = new THREE.Color('#d2cdc0');
const BRIDGE_COLOR = new THREE.Color('#c9c2b2');
const RAIL_COLOR = new THREE.Color('#b9b2a2');

/** Point and unit direction at distance `s` along a polyline. */
function pointAlong(pts: Pt[], s: number): { x: number; z: number; tx: number; tz: number } {
  let remaining = s;
  for (let i = 0; i < pts.length - 1; i++) {
    const dx = pts[i + 1][0] - pts[i][0];
    const dz = pts[i + 1][1] - pts[i][1];
    const len = Math.hypot(dx, dz);
    if (remaining <= len || i === pts.length - 2) {
      const f = len > 0 ? Math.min(1, remaining / len) : 0;
      return { x: pts[i][0] + dx * f, z: pts[i][1] + dz * f, tx: len > 0 ? dx / len : 1, tz: len > 0 ? dz / len : 0 };
    }
    remaining -= len;
  }
  return { x: pts[0][0], z: pts[0][1], tx: 1, tz: 0 };
}

interface Tread {
  x: number;
  y: number;
  z: number;
  rotY: number;
  width: number;
  depth: number;
}

/** Turns a `steps` way into treads plus a ramp collider. Returns false if it is too shallow to be stairs. */
function buildSteps(p: CampusPath, treads: Tread[], colliders: ColliderShape[]): boolean {
  let pts = p.pts;
  const length = polylineLength(pts);
  const first = pts[0];
  const last = pts[pts.length - 1];
  let low = heightAt(first[0], first[1]);
  let high = heightAt(last[0], last[1]);
  if (low > high) {
    pts = pts.slice().reverse();
    [low, high] = [high, low];
  }
  const rise = high - low;
  if (rise < 0.45 || length < 0.9) return false;
  const count = Math.min(70, Math.max(2, Math.round(rise / RISER)));
  const depth = length / count;
  const width = pathWidth(p);
  for (let k = 0; k < count; k++) {
    const mid = pointAlong(pts, (k + 0.5) * depth);
    const upper = pointAlong(pts, (k + 1) * depth);
    // Each tread is level with the ideal flight line or the ground at its upper edge, whichever is higher.
    const line = low + ((rise + 0.06) * (k + 1)) / count;
    const y = Math.max(line, heightAt(upper.x, upper.z) + 0.04, heightAt(mid.x, mid.z) + 0.04);
    treads.push({ x: mid.x, y, z: mid.z, rotY: Math.atan2(mid.tx, mid.tz), width, depth: depth + 0.03 });
  }
  // One smooth ramp per straight run so walking the stairs does not judder.
  let travelled = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const seg = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
    if (seg < 0.05) continue;
    const y0 = low + ((rise + 0.06) * travelled) / length;
    const y1 = low + ((rise + 0.06) * (travelled + seg)) / length;
    colliders.push(ramp(pts[i][0], y0, pts[i][1], pts[i + 1][0], y1, pts[i + 1][1], width, 0.6));
    travelled += seg;
  }
  return true;
}

/** Deck, parapets and colliders for a footbridge. The deck is extended at each end until it meets the bank. */
function buildBridge(p: CampusPath, buffer: MeshBuffer, colliders: ColliderShape[]): void {
  const pts = p.pts.map((q) => [q[0], q[1]] as Pt);
  const reach = (end: Pt, toward: Pt): Pt => {
    const dx = end[0] - toward[0];
    const dz = end[1] - toward[1];
    const len = Math.hypot(dx, dz) || 1;
    let best = end;
    let bestY = heightAt(end[0], end[1]);
    for (let d = 1.5; d <= 10.5; d += 1.5) {
      const q: Pt = [end[0] + (dx / len) * d, end[1] + (dz / len) * d];
      const y = heightAt(q[0], q[1]);
      if (y > bestY + 0.08) {
        bestY = y;
        best = q;
      }
    }
    return best;
  };
  pts[0] = reach(pts[0], pts[1]);
  pts[pts.length - 1] = reach(pts[pts.length - 1], pts[pts.length - 2]);
  const total = polylineLength(pts);
  const y0 = heightAt(pts[0][0], pts[0][1]) + 0.1;
  const y1 = heightAt(pts[pts.length - 1][0], pts[pts.length - 1][1]) + 0.1;
  const width = pathWidth(p) + 1.0;
  let travelled = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const seg = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (seg < 0.05) continue;
    const ya = y0 + ((y1 - y0) * travelled) / total;
    const yb = y0 + ((y1 - y0) * (travelled + seg)) / total;
    travelled += seg;
    addBeam(buffer, [a[0], ya, a[1]], [b[0], yb, b[1]], width, 0.5, BRIDGE_COLOR);
    colliders.push(ramp(a[0], ya, a[1], b[0], yb, b[1], width, 0.5));
    // Parapets on both sides.
    const nx = -(b[1] - a[1]) / seg;
    const nz = (b[0] - a[0]) / seg;
    for (const side of [-1, 1]) {
      const o = side * (width / 2 - 0.14);
      const pa: [number, number, number] = [a[0] + nx * o, ya + 1.0, a[1] + nz * o];
      const pb: [number, number, number] = [b[0] + nx * o, yb + 1.0, b[1] + nz * o];
      addBeam(buffer, pa, pb, 0.28, 1.0, RAIL_COLOR);
      colliders.push(ramp(pa[0], pa[1], pa[2], pb[0], pb[1], pb[2], 0.28, 1.0));
    }
  }
}

/**
 * All paths, roads, crossings, stairs and footbridges from the map data.
 * Keep a whole ribbon in one spatial tile so joints and texture coordinates never split.
 */
export function Paths() {
  const { ribbons, treads, bridge, colliders } = useMemo(() => {
    const ribbons: Array<{ path: CampusPath; width: number }> = [];
    const treadList: Tread[] = [];
    const bridgeBuffer = new MeshBuffer();
    const shapes: ColliderShape[] = [];

    for (const p of campus.paths) {
      const width = pathWidth(p);
      if (width <= 0 || STACKS_STAIRS.has(p.id) || SPROUL_LINKS.has(p.id)) continue;
      if (p.bridge) {
        if (!LANDMARK_BRIDGES.has(p.id) && p.pts.length >= 2) buildBridge(p, bridgeBuffer, shapes);
        continue;
      }
      // Landmark forecourts lay their own paving and steps.
      const mid = p.pts[Math.floor(p.pts.length / 2)];
      const first = p.pts[0];
      const last = p.pts[p.pts.length - 1];
      if (isKeptClear((first[0] + last[0]) / 2, (first[1] + last[1]) / 2) || (p.kind === 'steps' && isKeptClear(mid[0], mid[1]))) continue;
      // Inside a fully modelled site (the Greek Theatre's bowl) every walk and step is part of the model.
      if (p.pts.some(([x, z]) => isInsideModelledSite(x, z))) continue;
      if (p.kind === 'steps' && buildSteps(p, treadList, shapes)) continue;
      ribbons.push({ path: p, width });
    }

    return {
      ribbons,
      treads: treadList.map((t) => ({ x: t.x, y: t.y - 0.35, z: t.z, rotY: t.rotY, sx: t.width, sy: 0.7, sz: t.depth })),
      bridge: bridgeBuffer.isEmpty ? null : bridgeBuffer.toGeometry(),
      colliders: shapes,
    };
  }, []);

  // At longer view distances nearly every path tile is in range. Batch
  // by surface there and keep fine tiles only on Low. Quality changes
  // rebuild the ribbons without replacing the bridge or stair colliders.
  const tiled = useSettings((s) => s.quality === 'low');
  const surfaces = useMemo(() => {
    const tiles = new Map<string, MeshBufferSet<Surface>>();
    const materials = new Map<Surface, THREE.Material>();
    for (const { path: p, width } of ribbons) {
      const surface = p.kind === 'steps' ? 'concrete' : pathSurface(p);
      const mid = p.pts[Math.floor(p.pts.length / 2)];
      const tile = tiled ? Math.floor(mid[0] / 280) + ',' + Math.floor(mid[1] / 280) : 'all';
      let buffers = tiles.get(tile);
      if (!buffers) tiles.set(tile, (buffers = new MeshBufferSet<Surface>()));
      addRibbon(buffers.get(surface), p.pts, width, {
        lift: pathLift(p),
        tile: SURFACE_TILE[surface],
        aligned: surface === 'crossing',
        caps: width < 7,
      });
    }

    return Array.from(tiles).flatMap(([tile, buffers]) =>
      buffers.entries().map(([key, geometry]) => {
        let material = materials.get(key);
        if (!material) materials.set(key, (material = surfaceMaterial(key, LAYER[key])));
        return { key: tile + key, geometry, material };
      }),
    );
  }, [ribbons, tiled]);

  // Flat ribbons become sub-pixel at ground level well before the skyline.
  // The terrain cover still shows paths in distant views. Keep bridge decks.
  const group = useTileVisibility(245);
  const step = useMemo(() => new THREE.BoxGeometry(), []);
  const treadMaterial = useMemo(() => new THREE.MeshStandardMaterial({ color: STEP_COLOR, roughness: 0.9 }), []);
  const bridgeMaterial = useMemo(() => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), []);

  return (
    <group name="paths">
      <group ref={group}>
        {surfaces.map(({ key, geometry, material }) => (
          <mesh key={key} geometry={geometry} material={material} receiveShadow />
        ))}
      </group>
      <InstancedProps instances={treads} material={treadMaterial} geometry={step} chunkSize={210} />
      {bridge && <mesh geometry={bridge} material={bridgeMaterial} castShadow receiveShadow />}
      <StaticColliders shapes={colliders} group="world" />
    </group>
  );
}
