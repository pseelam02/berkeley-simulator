import type { Pt } from './data/types';
import { normalizeRing, orientedBox } from './geo';

/**
 * Where and how a landmark sits, derived from its real footprint.
 *
 * The landmark frame has its origin at the footprint's centre, +z pointing
 * out of the front facade and +x to the right when you face the front.
 */
export interface Site {
  cx: number;
  cz: number;
  /** Rotation about the vertical axis that turns the landmark frame into the world frame. */
  rotY: number;
  /** Footprint size across the front. */
  width: number;
  /** Footprint size front to back. */
  depth: number;
}

/**
 * Fits a rectangle to a footprint and picks the side closest to `towards` as
 * the front.
 */
export function footprintSite(ring: Pt[], towards: Pt): Site {
  const box = orientedBox(ring);
  const ux = Math.cos(box.angle);
  const uz = Math.sin(box.angle);
  const candidates: Array<{ fx: number; fz: number; width: number; depth: number }> = [
    { fx: ux, fz: uz, width: box.d, depth: box.w },
    { fx: -ux, fz: -uz, width: box.d, depth: box.w },
    { fx: -uz, fz: ux, width: box.w, depth: box.d },
    { fx: uz, fz: -ux, width: box.w, depth: box.d },
  ];
  let best = candidates[0];
  for (const c of candidates) {
    if (c.fx * towards[0] + c.fz * towards[1] > best.fx * towards[0] + best.fz * towards[1]) best = c;
  }
  return { cx: box.cx, cz: box.cz, rotY: Math.atan2(best.fx, best.fz), width: best.width, depth: best.depth };
}

/** Converts a point in the landmark frame to world [x, z]. */
export function siteToWorld(site: Site, x: number, z: number): Pt {
  const cos = Math.cos(site.rotY);
  const sin = Math.sin(site.rotY);
  return [site.cx + x * cos + z * sin, site.cz - x * sin + z * cos];
}

/** A rectangle given in the landmark frame, as a world-space ring. */
export function siteRect(site: Site, x0: number, z0: number, x1: number, z1: number): Pt[] {
  return normalizeRing([siteToWorld(site, x0, z0), siteToWorld(site, x1, z0), siteToWorld(site, x1, z1), siteToWorld(site, x0, z1)]);
}
