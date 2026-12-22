// Run with node tests/e2e/mobile.e2e.mjs against a local production build.
// Touch emulation covers layout and hit testing. It cannot model phone thermals.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { launch, option, OUT, startServers, stopServers } from './lib/harness.mjs';

const sizes = [
  [320, 568],
  [360, 640],
  [390, 844],
  [480, 320],
  [568, 320],
  [667, 375],
  [844, 390],
  [768, 1024],
  [1024, 768],
];
const browser = await launch();
const page = await browser.newPage({ hasTouch: true, isMobile: true, viewport: { width: 320, height: 568 } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
const button = (name) => page.getByRole('button', { name, exact: true });

async function checkLayout(selector) {
  const problems = await page.locator(selector).evaluateAll((elements) => {
    const visible = elements.filter((el) => el.getClientRects().length);
    const problems = [];
    for (const [index, el] of visible.entries()) {
      const r = el.getBoundingClientRect();
      const label = el.className || el.innerText;
      if (r.top < -1 || r.left < -1 || r.bottom > innerHeight + 1 || r.right > innerWidth + 1) problems.push(label + ' offscreen');
      if (el.matches('button, .stick')) {
        const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
        if (!el.contains(hit)) problems.push(label + ' blocked');
        if (r.width < 44 || r.height < 44) problems.push(label + ' too small');
      }
      for (const other of visible.slice(0, index)) {
        const b = other.getBoundingClientRect();
        if (r.left < b.right && r.right > b.left && r.top < b.bottom && r.bottom > b.top) {
          problems.push(label + ' overlaps ' + (other.className || other.innerText));
        }
      }
    }
    return problems;
  });
  assert.deepEqual(problems, [], JSON.stringify(page.viewportSize()) + ' ' + problems.join(', '));
}

try {
  await mkdir(OUT, { recursive: true });
  const url = new URL(option('url') ?? (await startServers()));
  assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(url.hostname));
  url.search = '?debug=1';
  await page.goto(url.href);
  await page.waitForFunction(() => window.__berkeleySim?.state().worldReady, null, { timeout: 120000 });
  await page.evaluate(() => document.fonts.ready);
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height });
    await checkLayout('.entry-input, .entry-button, .entry-note, .entry-disclaimer');
  }
  await page.locator('.entry-button').tap();
  await page.locator('.dock button').first().tap();
  await page.locator('.stop').first().tap();
  await page.evaluate(() => window.__berkeleySim.teleport(3, 87.9, 0));
  await page.locator('.interact').waitFor();
  await button('Hint').tap();
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height });
    await checkLayout('.stick, .touch-actions button, .dock button, .trip button, .hint, .chat-prompt, button.minimap, .look-hint');
    console.log('PASS touch layout', width, height);
  }
  await page.setViewportSize({ width: 320, height: 568 });
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  await page.screenshot({ path: OUT + '/mobile-walk.png' });
  await page.locator('.interact').tap();
  await page.getByText('1/6', { exact: true }).waitFor();
  await button('Open campus map').tap();
  const find = page.getByLabel('Find a building');
  assert.ok((await find.evaluate((el) => parseFloat(getComputedStyle(el).fontSize))) >= 16, 'avoid autozoom on iOS');
  await find.fill('zzzzzz');
  await page.getByText(/No places found/).waitFor();
  await find.fill('  wheeler ');
  await find.press('Enter');
  await page
    .locator('.guide')
    .filter({ hasText: /Wheeler/ })
    .waitFor();
  await page.locator('.chat-prompt').tap();
  await page.getByTestId('chat-input').fill('At the ring');
  await button('Send').tap();
  await page.locator('.stick').waitFor();
  await page.setViewportSize({ width: 568, height: 320 });
  await button('Friends').tap();
  await button('Invite friends').tap();
  await page.getByLabel('Invitation link').waitFor();
  await button('Leave group').tap();
  await page.locator('.stick').waitFor();
  assert.deepEqual(errors, []);
  console.log('PASS discovery, map search, chat and group controls');
} catch (error) {
  await page.screenshot({ path: OUT + '/mobile-error.png' }).catch(() => {});
  throw error;
} finally {
  await browser.close();
  stopServers();
}
