import { describe, expect, it } from 'vitest';
import { guidance } from '../src/state/guidance';
import route from '../src/state/walk-route.json';
import { insideBoundary, WORLD } from '../shared/constants';
import { FULL_SPAN, initial, mapView } from '../src/ui/mapView';
import { stops, withinReach } from '../src/state/walk';
import { runtime } from '../src/state/runtime';

describe('campus walk', () => {
  it('connects each leg to the right discovery and stays inside campus', () => {
    expect(route.map((leg) => leg.name)).toEqual(stops.map((s) => s.name));
    for (const [i, { points }] of route.entries()) {
      const stop = stops[i];
      const [x, z] = points.at(-1)!;
      expect(Math.hypot(x - stop.x, z - stop.z)).toBeLessThan(stop.r);
      if (i) expect(points[0]).toEqual(route[i - 1].points.at(-1));
      for (const [j, [x, z]] of points.entries()) {
        expect(insideBoundary(x, z)).toBe(true);
        const g = guidance(i, { x, z })!;
        expect(g.next).toBe(Math.min(j + 1, points.length - 1));
        expect(g.distance).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it('guides around South Hall instead of pointing through the wall', () => {
    const turn = guidance(3, { x: 91, z: -70 })!;
    expect(turn.x).toBe(121);
    expect(turn.distance).toBeGreaterThan(55);
    expect(guidance(3, { x: -150, z: 100 })).toBeNull();
  });

  it('fits the entire boundary and round-trips zoomed map taps', () => {
    for (const size of [362, 390, 540, 720])
      for (const zoom of [1, 1.4, 6]) {
        const view = mapView(initial.x, initial.z, size, FULL_SPAN / zoom);
        for (const [x, z] of WORLD.boundary) {
          const [u, v] = view.project(x, z);
          if (zoom === 1) expect(Math.min(u, v, size - u, size - v)).toBeGreaterThan(8);
          const [east, south] = view.unproject(u, v);
          expect(Math.hypot(x - east, z - south)).toBeLessThan(0.001);
        }
      }
  });
  it('requires a stopped, grounded player on the correct floor with line of sight', () => {
    const stop = stops[3];
    const player = { x: stop.x + 1, y: stop.y, z: stop.z, speed: 0, grounded: true };
    expect(withinReach(stop, player)).toBe(true);
    for (const change of [{ speed: 5 }, { grounded: false }, { y: stop.y - 3 }, { x: stop.x + 4 }])
      expect(withinReach(stop, { ...player, ...change })).toBe(false);
    try {
      runtime.probe = () => ({ distance: 0.3, shape: 'box', at: [0, 0, 0], size: [] });
      expect(withinReach(stop, player)).toBe(false);
    } finally {
      runtime.probe = null;
    }
  });
});
