// One continuous, scripted walk from a normal spawn. The debug hook reads the
// current pose and turns the camera. Movement and discoveries use ordinary keys.
// A successful run checks connectivity, not whether the clues are clear to people.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { enter, openSession, option, OUT, sleep, startServers, stopServers, until } from './lib/harness.mjs';

import route from '../../src/state/walk-route.json' with { type: 'json' };

const position = (p) => [p.x, p.y, p.z].map((n) => n.toFixed(2)).join(', ');
async function follow(s, [x, z]) {
  let lastBest = Date.now(),
    best = Infinity;
  const target = async () => {
    const p = (await s.state()).player;
    const d = Math.hypot(p.x - x, p.z - z);
    if (d < 0.62) return true;
    if (d < best - 0.12) {
      best = d;
      lastBest = Date.now();
    }
    if (Date.now() - lastBest > 2800) throw Error('Stopped at ' + position(p) + ' while heading to ' + [x, z]);
    await s.setCamera(Math.atan2(p.x - x, p.z - z), 0.23, 6.5);
    return false;
  };
  if (await target()) return;
  await s.page.keyboard.down('w');
  try {
    while (!(await target())) await sleep(50);
  } finally {
    await s.page.keyboard.up('w');
  }
  await sleep(210);
}
let s;
try {
  await mkdir(OUT, { recursive: true });
  s = await openSession(option('url') ?? (await startServers()), 'walk-route');
  await enter(s, 'Walker');
  const page = s.page;
  const start = Date.now();
  console.log('Spawn', position((await s.state()).player));
  await page.keyboard.press('g');
  await page.locator('.stop').first().click();
  for (const [i, { name, points }] of route.entries()) {
    for (const point of points.slice(1)) await follow(s, point);
    const p = (await s.state()).player;
    assert.ok(await until(async () => page.locator('.interact').isVisible(), 2500), name + ' unavailable at ' + position(p));
    await page.keyboard.press('e');
    if (i === route.length - 1) {
      await page.getByRole('button', { name: 'Solo postcard' }).click();
      await page.getByRole('link', { name: 'Save PNG' }).waitFor();
      await s.shot('walk-finish');
      await page.getByRole('button', { name: 'Close', exact: true }).click();
    }
    assert.ok(await until(async () => (await page.locator('.dock').innerText()).includes(i + 1 + '/6')), name + ' not credited');
    console.log('PASS', name, position(p), Math.round((Date.now() - start) / 1000) + 's');
  }
  assert.deepEqual(s.errors, []);
  console.log('Continuous walk passed from spawn to postcard');
} catch (error) {
  await s?.shot('walk-stopped');
  throw error;
} finally {
  await s?.browser.close();
  stopServers();
}
