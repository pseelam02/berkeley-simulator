import { chromium } from 'playwright';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const args = ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-webgl'];
const browser = await chromium.launch({ channel: 'chrome', headless: true, args });
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
await page.goto('http://localhost:5173/?debug=1', { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.__berkeleySim?.state().worldReady, null, { timeout: 90000 });
await page.fill('#username', 'Probe');
await page.click('.entry-button');
await page.waitForFunction(() => window.__berkeleySim.state().player.active, null, { timeout: 20000 });
await sleep(1500);
const rays = JSON.parse(process.argv[2]);
for (const r of rays) {
  const hit = await page.evaluate((r) => window.__berkeleySim.probe(...r), r);
  console.log(JSON.stringify(r), '->', hit ? `${hit.distance.toFixed(2)} m, ${hit.shape} at (${hit.at.map((v) => v.toFixed(2)).join(', ')}) size [${hit.size.map((v) => v.toFixed(2)).join(', ')}]` : 'nothing');
}
await browser.close();
