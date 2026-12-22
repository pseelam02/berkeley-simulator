export default {
  name: 'Lower Sproul connections',
  async run(s, { check, fmt }) {
    for (const z of [68.1, 80.5]) {
      for (const uphill of [false, true]) {
        const r = await s.walk(uphill ? -41 : -20.5, z, uphill ? -Math.PI / 2 : Math.PI / 2, ['w', 'Shift'], 2850);
        check((uphill ? 'climb' : 'descend') + ' stair at z ' + z, r.moved > 18 && (uphill ? r.rose > 3 : r.rose < -3), fmt(r.rose) + ' m');
      }
    }
    // Follow one centreline at a time, including the return in each direction.
    for (const [label, x, z, x2, z2] of [
      ['R1', -22.5, 87.8, -25.2, 69.95],
      ['R2a', -26.8, 68.6, -29.52, 86.0],
      ['R2b', -31.65, 86.8, -33.17, 68.84],
      ['R3', -34.94, 68.48, -37.14, 85.77],
    ]) {
      const yaw = Math.atan2(x - x2, z - z2);
      for (const reverse of [false, true]) {
        const r = await s.walk(reverse ? x2 : x, reverse ? z2 : z, reverse ? yaw + Math.PI : yaw, ['w', 'Shift'], 2200);
        check(label + (reverse ? ' return' : ' outward'), r.moved > 15.3 && r.end.grounded, fmt(r.moved) + ' m');
      }
    }
    // Walk, don't sprint. The controller used to brake on the slope at z=104.5.
    const climb = await s.walk(-63.75, 102.3, Math.PI, ['w'], 8400);
    check(
      'Union west stair reaches the guarded landing',
      climb.end.z > 121 && climb.end.z < 123.3 && Math.abs(climb.end.y - 4.18) < 0.1,
      fmt(climb.end.y),
    );
    await s.hold(['s'], 5220);
    const back = (await s.state()).player;
    check('descend Union stair to plaza', back.z < 104.6 && Math.abs(back.y + 2.81) < 0.12, fmt(back.y));
    const [north, east, glazing] = await s.raycast(
      [
        [-30, 89],
        [-8.58, 109],
        [-95, 138.5],
      ],
      ['lower-sproul-facades'],
    );
    check(
      'Union trellis at surveyed height',
      [north, east].every((h) => Math.abs(h - 18.5) < 0.1),
    );
    check('Eshleman east glazing reaches roof band', Math.abs(glazing - 18.6) < 0.15, fmt(glazing));
    const landings = [
      [-26.4, 68.1, 0.18],
      [-34.4, 68.1, -1.65],
      [-29.4, 80.5, -0.49],
      [-32.2, 80.5, -0.97],
      [-36.8, 80.5, -2.33],
      [-30.3, 86.96, -0.71],
    ];
    const errors = await s.page.evaluate(
      (points) =>
        points.map(([x, z, y]) => {
          const hit = window.__berkeleySim.probe(x, y + 0.5, z, 0, -1, 0, 1);
          return hit ? Math.abs(hit.distance - 0.5) : 1;
        }),
      landings,
    );
    check('six surveyed landings within 10 cm', Math.max(...errors) < 0.1, fmt(Math.max(...errors)));
  },
};
