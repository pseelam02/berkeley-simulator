/**
 * Loads the running game and prints any page or console errors: the first thing to run when a
 * capture or test times out waiting for the world.
 *
 *   node scripts/capture-screenshots/errors.mjs [seconds]
 */
import { chromium } from 'playwright';

const url = process.env.SIM_URL ?? 'http://localhost:5173';
const args = ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-webgl'];
const browser = await chromium.launch({ channel: 'chrome', headless: true, args }).catch(() => chromium.launch({ headless: true, args }));
const page = await browser.newPage();
let count = 0;
page.on('pageerror', (e) => console.log(`page error ${++count}: ${(e.stack ?? String(e)).slice(0, 900)}`));
page.on('console', (m) => {
  if (m.type() === 'error') console.log(`console error ${++count}: ${m.text().slice(0, 600)}`);
});
await page.goto(`${url}/?debug=1`, { waitUntil: 'domcontentloaded' });
await new Promise((r) => setTimeout(r, Number(process.argv[2] ?? 10) * 1000));
const ready = await page.evaluate(() => window.__berkeleySim?.state().worldReady ?? false);
console.log(count ? `${count} error(s); world ready: ${ready}` : `no errors; world ready: ${ready}`);
await browser.close();
