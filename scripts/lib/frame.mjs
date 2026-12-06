/**
 * The campus frame (JavaScript side). The definition lives in shared/frame.json
 * so the game, the server and the Python raster scripts all agree.
 *
 *   +x = campus east  (true east rotated rotationDeg counter-clockwise)
 *   -z = campus north
 *   origin = Sather Gate
 *
 * The projection is a local tangent plane: metres per degree of latitude and
 * longitude are evaluated on the GRS80 ellipsoid at the origin. Over the
 * 1.5 km campus this agrees with a rigorous UTM-based conversion to within a
 * few centimetres (measured in scripts/process-elevation/check_frame.py).
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const FRAME = JSON.parse(readFileSync(path.join(ROOT, 'shared/frame.json'), 'utf8'));
export const ORIGIN = FRAME.origin;
export const EXTENT = FRAME.extent;

const PHI = (ORIGIN.lat * Math.PI) / 180;
export const M_PER_DEG_LAT = 111132.92 - 559.82 * Math.cos(2 * PHI) + 1.175 * Math.cos(4 * PHI);
export const M_PER_DEG_LON = 111412.84 * Math.cos(PHI) - 93.5 * Math.cos(3 * PHI);
const ROT = (FRAME.rotationDeg * Math.PI) / 180;
const COS_R = Math.cos(ROT);
const SIN_R = Math.sin(ROT);

/** {lat, lon} -> [x, z] */
export function toLocal(p) {
  const e = (p.lon - ORIGIN.lon) * M_PER_DEG_LON;
  const n = (p.lat - ORIGIN.lat) * M_PER_DEG_LAT;
  return [e * COS_R + n * SIN_R, -(-e * SIN_R + n * COS_R)];
}

/** (x, z) -> {lat, lon} */
export function toLatLon(x, z) {
  const n = -z;
  const e = x * COS_R - n * SIN_R;
  const nn = x * SIN_R + n * COS_R;
  return { lat: ORIGIN.lat + nn / M_PER_DEG_LAT, lon: ORIGIN.lon + e / M_PER_DEG_LON };
}

/** Latitude/longitude box that contains a rectangle of the campus frame. */
export function latLonBounds(ext, pad = 0) {
  const corners = [
    toLatLon(ext.minX - pad, ext.minZ - pad),
    toLatLon(ext.maxX + pad, ext.minZ - pad),
    toLatLon(ext.minX - pad, ext.maxZ + pad),
    toLatLon(ext.maxX + pad, ext.maxZ + pad),
  ];
  return {
    south: Math.min(...corners.map((c) => c.lat)),
    north: Math.max(...corners.map((c) => c.lat)),
    west: Math.min(...corners.map((c) => c.lon)),
    east: Math.max(...corners.map((c) => c.lon)),
  };
}
