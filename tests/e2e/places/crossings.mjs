export default {
  name: 'Public paths and map',
  async run(s, { check, fmt, sleep }) {
    await s.page.setViewportSize({ width: 390, height: 844 });
    await s.page.keyboard.press('m');
    await sleep(350);
    const rect = await s.page.getByTestId('minimap').boundingBox();
    check('expanded map fills phone width', rect?.width > 320, fmt(rect?.width));
    const start = (await s.state()).player;
    await s.hold(['w'], 600);
    const end = (await s.state()).player;
    check('map suppresses movement', Math.hypot(start.x - end.x, start.z - end.z) < 0.05);
    await s.page.keyboard.press('Escape');
    await s.page.setViewportSize({ width: 1280, height: 720 });
    const roof = await s.page.evaluate(() => window.__berkeleySim.probe(-65, -2.6, 141, 0, 1, 0, 7));
    check('MLK clear headroom', roof && roof.distance > 2.5 && Math.abs(roof.distance - 2.95) < 0.1, fmt(roof?.distance));
    for (const [z, yaw] of [
      [129, Math.PI],
      [155, 0],
    ]) {
      const walk = await s.walk(-65, z, yaw, ['w', 'Shift'], 3400);
      check('MLK passage from z ' + z, walk.moved > 23, fmt(walk.moved));
    }
    // The mapped centreline ends inside the Sutardja Dai wall at x=205.06.
    // Start on the landing, one capsule clearance from the measured wall.
    for (const [x, z, yaw] of [
      [222.02, -475.74, 1.709],
      [205.85, -473.49, -1.433],
    ]) {
      const walk = await s.walk(x, z, yaw, ['w'], 4000);
      check('Newton Bridge from x ' + x, walk.moved > 15, fmt(walk.moved));
    }
  },
};
