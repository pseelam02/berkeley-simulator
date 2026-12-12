/** The Campanile: drawn heights against the measured levels in src/game/world/sites.ts (CAMPANILE). */
export default {
  name: 'The Campanile',
  async run(s, { check, fmt }) {
    const c = { x: 178.1, z: -175.6, podiumY: 16.04, top: 92.4 };
    const [tip] = await s.raycast([[c.x, c.z]], ['campanile']);
    check('tower top is at the LiDAR height (podium + 92.4 m)', tip !== null && Math.abs(tip - (c.podiumY + c.top)) < 0.6, `drawn ${fmt(tip)} m, measured ${fmt(c.podiumY + c.top)} m`);
    const ring = [];
    for (let a = 0; a < 8; a++) ring.push([c.x + Math.cos(a) * 3.5, c.z + Math.sin(a) * 3.5]);
    const shaft = await s.raycast(ring, ['campanile']);
    check('shaft is solid at 3.5 m from the centre up to the parapet', shaft.every((h) => h !== null && h > c.podiumY + 70), shaft.map((h) => fmt(h)).join(', '));
    const climb = await s.walk(150.3, -172.7, -Math.PI / 2, ['KeyW'], 4600);
    check('west stair climbs to the podium', climb.end.y > c.podiumY - 0.5 && climb.end.x > 164, `reached x=${fmt(climb.end.x)}, y=${fmt(climb.end.y)}`);
    const state = await s.page.evaluate(() => window.__berkeleySim.state());
    check('location badge names the place', /campanile/i.test(state.location), state.location);
  },
};
