// Run against a private local production instance. No external wake requests.
import assert from 'node:assert/strict';
import { launch, option, sleep } from './lib/harness.mjs';

const url = new URL(option('url') || 'http://localhost:3983');
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(url.hostname));
url.search = '?debug=1';
const browser = await launch();
try {
  for (const delay of [0, 15000, 60000]) {
    const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
    let asleep = true;
    // Force HTTP fallback, hold off the server until after the player has entered.
    await page.addInitScript(() => {
      window.WebSocket = class extends WebSocket {
        constructor() {
          super('ws://127.0.0.1:1');
        }
      };
    });
    await page.route('**/socket.io/**', (route) => (asleep ? route.abort() : route.continue()));
    await page.goto(url.href, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.__berkeleySim?.state().worldReady, null, { timeout: 120000 });
    await page.fill('#username', 'Walker');
    const start = Date.now();
    await page.click('.entry-button');
    await page.waitForFunction(() => window.__berkeleySim.state().player.active);
    const control = Date.now() - start;
    assert.ok(control < 500, 'Slow handoff to solo controls: ' + control);
    assert.equal(await page.evaluate(() => window.__berkeleySim.state().joined), false);
    const before = await page.evaluate(() => window.__berkeleySim.state().player);
    let stationary;
    if (delay) {
      await page.keyboard.down('w');
      await sleep(1800);
      await page.keyboard.up('w');
      await sleep(500);
      stationary = await page.evaluate(() => window.__berkeleySim.state().player);
      assert.ok(Math.hypot(stationary.x - before.x, stationary.z - before.z) > 5, 'Walking blocked offline');
      await sleep(Math.max(0, delay - (Date.now() - start)));
    }
    asleep = false;
    const wake = Date.now();
    await page.waitForFunction(() => window.__berkeleySim.state().joined, null, { timeout: 15000 });
    const recovery = Date.now() - wake;
    const after = await page.evaluate(() => window.__berkeleySim.state().player);
    const drift = stationary ? Math.hypot(after.x - stationary.x, after.z - stationary.z) : 0;
    assert.ok(drift < 0.25, 'Player moved at join: ' + drift);
    console.log('PASS', delay / 1000, 's delay, control', control, 'ms, online after wake', recovery, 'ms, drift', drift.toFixed(2), 'm');
    await page.close();
  }
} finally {
  await browser.close();
}
