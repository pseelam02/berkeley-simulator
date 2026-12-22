export default {
  name: 'Memorial Glade and Main Stacks',
  async run(s, { check, fmt }) {
    const [apex, terrace, water] = await s.raycast(
      [
        [84.1, -272.6],
        [92, -271],
        [-10.95, -319.7],
      ],
      ['main-stacks-terrace', 'memorial-pool'],
    );
    check('glass apex above drum', Math.abs(apex - 16) < 0.08, fmt(apex));
    check('terrace surface', Math.abs(terrace - 12.55) < 0.1, fmt(terrace));
    check('pool surface', Math.abs(water - 3.26) < 0.08, fmt(water));
    const approach = await s.walk(-4.6, -317.38, 1.22, ['w'], 1800);
    const r = Math.hypot(approach.end.x + 10.95, approach.end.z + 319.7);
    check('walk through hedge gap stops at coping', approach.moved > 2 && r >= 3.05 && r < 3.89, fmt(r));
    const landing = await s.walk(110.166, -287.717, Math.PI + 0.122, ['w'], 1750);
    check('east stair reaches turn', Math.abs(landing.end.y - 11.3) < 0.15, fmt(landing.end.y));
    const east = await s.walk(111.085, -280.223, Math.PI / 2 + 0.122, ['w'], 1850);
    check('east stair reaches terrace', Math.abs(east.end.y - 12.55) < 0.1 && east.moved > 5, fmt(east.end.y));
    const west = await s.walk(80.358, -264.265, Math.PI + 0.122, ['w'], 2200);
    check('west stair reaches terrace', Math.abs(west.end.y - 12.55) < 0.1 && west.moved > 7, fmt(west.end.y));
  },
};
