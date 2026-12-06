/**
 * Walks the player along a straight line in the running game and prints where they get to:
 * a quick way to check that stairs, ramps and openings can really be walked.
 *
 *   node scripts/capture-screenshots/walk.mjs "x,z,yawDegrees,seconds" ["x,z,yawDegrees,seconds" ...]
 *
 * Yaw 0 faces campus south (+z), 90 faces east, 180 north, -90 west. Needs the dev server running.
 */
import { chromium } from 'playwright';

const url = process.env.SIM_URL ?? 'http://localhost:5173';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const args = ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-webgl'];
const browser = await chromium.launch({ channel: 'chrome', headless: true, args }).catch(() => chromium.launch({ headless: true, args }));
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
await page.goto(`${url}/?debug=1`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.__berkeleySim?.state().worldReady, null, { timeout: 90000 });
await page.fill('#username', 'Walker');
await page.click('.entry-button');
await page.waitForFunction(() => window.__berkeleySim.state().player.active, null, { timeout: 20000 });
await sleep(1500);
const pos = async () => page.evaluate(() => {
  const p = window.__berkeleySim.state().player;
  return { x: +p.x.toFixed(2), y: +p.y.toFixed(2), z: +p.z.toFixed(2), grounded: p.grounded };
});
for (const leg of process.argv.slice(2)) {
  const [x, z, yawDeg, seconds] = leg.split(',').map(Number);
  // The debug API's yaw: -90 degrees there is "facing east" here; convert from compass-like degrees.
  const yaw = ((yawDeg - 180) * Math.PI) / 180;
  await page.evaluate(([x, z, yaw]) => { window.__berkeleySim.teleport(x, z, yaw); window.__berkeleySim.setCamera(yaw, 0.2, 6); }, [x, z, yaw]);
  await sleep(500);
  const start = await pos();
  const trail = [];
  await page.keyboard.down('KeyW');
  for (let t = 0; t < seconds * 2; t++) {
    await sleep(500);
    const p = await pos();
    trail.push(`(${p.x}, ${p.z}) y ${p.y}`);
  }
  await page.keyboard.up('KeyW');
  const end = await pos();
  console.log(`from (${start.x}, ${start.z}) y ${start.y} heading ${yawDeg} for ${seconds}s -> (${end.x}, ${end.z}) y ${end.y}; moved ${Math.hypot(end.x - start.x, end.z - start.z).toFixed(1)} m, rose ${(end.y - start.y).toFixed(2)} m`);
  console.log('   ' + trail.join('  '));
}
await browser.close();
