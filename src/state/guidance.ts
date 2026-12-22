import route from './walk-route.json';

// The same six legs are walked end to end in test:route. In particular, the
// east approach to South Hall goes around two benches and up the porch stair.
// These are directions for a specific walk, not general-purpose pathfinding.
const legs = route.map(({ points }) => {
  const remaining = new Array<number>(points.length).fill(0);
  for (let i = points.length - 2; i >= 0; i--) {
    remaining[i] = remaining[i + 1] + Math.hypot(points[i][0] - points[i + 1][0], points[i][1] - points[i + 1][1]);
  }
  return { points, remaining };
});

/** Aim at the next bend along the nearest segment. Away from the walk
 * keep the direct compass bearing and avoid claiming a known route. */
export function guidance(index: number, player: { x: number; z: number }) {
  const leg = legs[index];
  if (!leg) return null;
  const { points, remaining } = leg;
  let nearest = 12;
  let next = -1;
  for (let i = 1; i < points.length; i++) {
    const [x, z] = points[i - 1];
    const dx = points[i][0] - x;
    const dz = points[i][1] - z;
    const t = Math.max(0, Math.min(1, ((player.x - x) * dx + (player.z - z) * dz) / (dx * dx + dz * dz)));
    const d = Math.hypot(player.x - x - t * dx, player.z - z - t * dz);
    if (d <= nearest) {
      nearest = d;
      next = i;
    }
  }
  if (next < 0) return null;
  const distanceTo = (i: number) => Math.hypot(points[i][0] - player.x, points[i][1] - player.z);
  if (next < points.length - 1 && distanceTo(next) < 1) next++;
  const [x, z] = points[next];
  return { x, z, distance: distanceTo(next) + remaining[next], points, next };
}
