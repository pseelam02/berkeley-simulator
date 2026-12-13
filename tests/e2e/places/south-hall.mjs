/**
 * South Hall: the roof drawn against the LiDAR levels in research/buildings/south-hall/measurements.json
 * (mansard_accuracy_sprint): wing decks 27.6, central ridge 30.5, cornice 24.7 (datum metres).
 */
const SITE = { x: 112.5, z: -107.75, rotY: Math.PI / 2 + 0.1193 };
/** Model-frame (x along the front, z into the building from the east face) to world. */
const toWorld = (lx, lz) => {
  const c = Math.cos(SITE.rotY);
  const s = Math.sin(SITE.rotY);
  return [SITE.x + lx * c + lz * s, SITE.z - lx * s + lz * c];
};

export default {
  name: 'South Hall',
  async run(s, { check, fmt }) {
    const groups = ['buildings', 'south-hall'];
    const [wingN, wingS, ridge, curbSlope] = await s.raycast(
      [toWorld(-18, -8), toWorld(18, -8), toWorld(-3, -8.7), toWorld(-3, -0.6)],
      groups,
    );
    check('north wing deck at the LiDAR level (27.6 m)', wingN !== null && Math.abs(wingN - 27.6) < 0.35, `drawn ${fmt(wingN)}`);
    check('south wing deck at the LiDAR level (27.6 m)', wingS !== null && Math.abs(wingS - 27.6) < 0.35, `drawn ${fmt(wingS)}`);
    check('central ridge at the LiDAR level (30.5 m)', ridge !== null && Math.abs(ridge - 30.5) < 0.4, `drawn ${fmt(ridge)}`);
    check('steep slate face rises from the cornice (24.7 m) near the east wall', curbSlope !== null && curbSlope > 24.7 && curbSlope < 28.4, `drawn ${fmt(curbSlope)}`);
    // Along z = -118 nothing stands on the lawn, so the first thing met is the wall (x ~ 112.5).
    const front = await s.walk(135, -118, Math.PI / 2, ['KeyW'], 5000);
    check('the east wall blocks the player at the wall line', front.end.x > 111.5 && front.end.x < 114, `stopped at x=${fmt(front.end.x)}`);
    const state = await s.page.evaluate(() => window.__berkeleySim.state());
    check('location badge names South Hall', /south hall/i.test(state.location), state.location);
  },
};
