/**
 * Draws the campus as a flat map, once, into an off-screen canvas. The minimap
 * and the large map both blit from it every frame, so drawing the map costs
 * almost nothing while playing.
 */
import { campus, EXTENT } from '../game/world/data/campus';
import type { Pt } from '../game/world/data/types';
import { pathWidth } from '../game/world/campus/pathStyle';
import { BUILDING, HIDDEN_BUILDINGS, SPROUL_PLAZA_RING } from '../game/world/sites';

/** Map pixels per metre in the off-screen canvas. */
export const MAP_SCALE = 2;

export const MAP_COLORS = {
  land: '#18262f',
  city: '#1d2a35',
  lawn: '#245040',
  wood: '#1c4234',
  water: '#3a82c4',
  plaza: '#3d4c59',
  path: '#66788a',
  road: '#33424f',
  building: '#52657a',
  buildingEdge: '#7389a0',
  landmark: '#fdb515',
  landmarkEdge: '#ffe08a',
} as const;

const LANDMARKS = new Set<string>([BUILDING.sproulHall, BUILDING.campanile, BUILDING.doeLibrary]);

let cached: HTMLCanvasElement | null = null;

export function mapX(x: number): number {
  return (x - EXTENT.minX) * MAP_SCALE;
}
export function mapY(z: number): number {
  return (z - EXTENT.minZ) * MAP_SCALE;
}

export function getCampusMap(): HTMLCanvasElement {
  if (cached) return cached;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round((EXTENT.maxX - EXTENT.minX) * MAP_SCALE);
  canvas.height = Math.round((EXTENT.maxZ - EXTENT.minZ) * MAP_SCALE);
  const g = canvas.getContext('2d')!;
  const C = MAP_COLORS;

  const ring = (pts: Pt[], close = true) => {
    pts.forEach((p, i) => (i ? g.lineTo(mapX(p[0]), mapY(p[1])) : g.moveTo(mapX(p[0]), mapY(p[1]))));
    if (close) g.closePath();
  };
  const fill = (pts: Pt[], holes: Pt[][] | undefined, color: string) => {
    g.beginPath();
    ring(pts);
    for (const h of holes ?? []) ring(h);
    g.fillStyle = color;
    g.fill('evenodd');
  };

  g.fillStyle = C.land;
  g.fillRect(0, 0, canvas.width, canvas.height);
  g.fillStyle = C.city;
  g.fillRect(0, mapY(181), canvas.width, canvas.height - mapY(181));

  for (const a of campus.areas) {
    if (a.kind === 'wood' || a.kind === 'scrub') fill(a.ring, a.holes, C.wood);
  }
  for (const a of campus.areas) {
    if (a.kind === 'grass' || a.kind === 'garden' || a.kind === 'pitch') fill(a.ring, a.holes, C.lawn);
  }
  for (const a of campus.areas) {
    if (a.kind === 'plaza') fill(a.ring, a.holes, C.plaza);
  }
  fill(SPROUL_PLAZA_RING, undefined, C.plaza);

  g.lineCap = 'round';
  g.lineJoin = 'round';
  for (const pass of ['road', 'path'] as const) {
    for (const p of campus.paths) {
      const w = pathWidth(p);
      if (w <= 0) continue;
      const isRoad = w >= 4.5 && p.kind !== 'pedestrian';
      if ((pass === 'road') !== isRoad) continue;
      g.beginPath();
      ring(p.pts, false);
      g.strokeStyle = isRoad ? C.road : C.path;
      g.lineWidth = Math.max(isRoad ? 2 : 1.2, w * MAP_SCALE * (isRoad ? 1 : 0.75));
      g.stroke();
    }
  }
  for (const way of campus.waterways) {
    g.beginPath();
    ring(way.pts, false);
    g.strokeStyle = C.water;
    g.lineWidth = 3.2 * MAP_SCALE;
    g.stroke();
  }
  for (const a of campus.areas) {
    if (a.kind === 'water' || a.kind === 'pool' || a.kind === 'fountain') fill(a.ring, a.holes, C.water);
  }

  g.lineWidth = 1.2;
  for (const b of campus.buildings) {
    if (HIDDEN_BUILDINGS.has(b.id)) continue;
    const landmark = LANDMARKS.has(b.id);
    fill(b.ring, b.holes, landmark ? C.landmark : C.building);
    g.strokeStyle = landmark ? C.landmarkEdge : C.buildingEdge;
    g.stroke();
  }
  // Sather Gate: a small gold bar across the road.
  g.fillStyle = C.landmark;
  g.fillRect(mapX(-8.5), mapY(-0.9), 17 * MAP_SCALE, 1.8 * MAP_SCALE);

  cached = canvas;
  return canvas;
}
