import { mkdir } from 'node:fs/promises';
import { OUT, check, debugQuery, drawFrame, enter, screenshot, openSession, option, results, sleep, startServers, stopServers, until } from './lib/harness.mjs';

const read = (page) => page.evaluate(() => window.__berkeleySim.state());
const button = (page, name) => page.getByRole('button', { name, exact: true });
const gate = [0.25, 1],
  glade = [7.7, -314.57];
async function touchWalk(page, message) {
  const cdp = await page.context().newCDPSession(page);
  const before = await read(page);
  const r = await page.locator('.stick').boundingBox();
  const x = r.x + r.width / 2,
    y = r.y + r.height / 2;
  const touch = (type, ...touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
  await touch('touchStart', { x, y, id: 1 });
  await touch('touchStart', { x, y, id: 1 }, { x: 250, y: 280, id: 2 });
  await touch('touchMove', { x, y: y - 43, id: 1 }, { x: 338, y: 265, id: 2 });
  await sleep(950);
  await touch('touchCancel');
  await sleep(450);
  const after = await read(page);
  check(
    'walk and turn with two thumbs',
    Math.abs(after.camera.yaw - before.camera.yaw) > 0.1 && Math.hypot(after.player.x - before.player.x, after.player.z - before.player.z) > 1,
  );
  check('cancelled pointer stops walking', after.player.speed < 0.1);
  await button(page, 'Jump').tap();
  check('touch jump', await until(async () => !(await read(page)).player.grounded));
  await sleep(900);
  await button(page, 'Bike').tap();
  check('touch bike', await until(async () => (await read(page)).player.mounted));
  await button(page, 'Bike').tap();
  await button(page, 'Open campus map').tap();
  await screenshot(page, 'touch-map');
  await button(page, '+').tap();
  await page.getByLabel('Find a building').fill('Wheeler');
  await page.locator('.map-results button').first().tap();
  check(
    'search sets a destination',
    await page
      .locator('.guide')
      .innerText()
      .then((t) => /Wheeler/i.test(t)),
  );
  await page.locator('.chat-prompt').tap();
  await page.getByTestId('chat-input').fill(message);
  await page.keyboard.press('Enter');
  await page.setViewportSize({ width: 844, height: 390 });
  await screenshot(page, 'touch-wide');
  check('controls survive rotation', await page.locator('.stick').isVisible());
  await page.setViewportSize({ width: 390, height: 844 });
  await cdp.detach();
}
async function run(host, base) {
  const p = host.page;
  await enter(host, 'Walker');
  // Early plaza maps and delayed ground maps must both upload successfully.
  await p.waitForFunction(() => ['brick_color', 'earth_color'].every((name) =>
    performance.getEntriesByType('resource').some((r) => r.name.includes(name) && r.responseEnd > 0)
  ));
  await p.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
  await drawFrame(p);
  check('no GPU errors after texture replacement', await p.evaluate(() => {
    const gl = document.querySelector('.game-canvas canvas').getContext('webgl2');
    return gl && !gl.isContextLost() && gl.getError() === gl.NO_ERROR;
  }));
  await p.keyboard.press('i');
  await button(p, 'Invite friends').click();
  const invite = new URL(await p.getByLabel('Invitation link').inputValue());
  check('share only invite in fragment', invite.hash.startsWith('#invite=') && !invite.search);
  invite.search = debugQuery;
  await button(p, 'Close').click();
  const phone = await host.browser.newPage({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });
  phone.on('pageerror', (e) => host.errors.push(String(e)));
  // Force the transport fallback and simulate a sleeping server without real hosting.
  await phone.addInitScript(() => {
    window.WebSocket = class extends WebSocket {
      constructor() {
        super('ws://127.0.0.1:1');
      }
    };
  });
  let asleep = true,
    polls = 0;
  await phone.route('**/socket.io/**', (route) => {
    polls++;
    return asleep ? route.abort() : route.continue();
  });
  await phone.goto(invite.href, { waitUntil: 'domcontentloaded' });
  await phone.waitForFunction(() => window.__berkeleySim?.state().worldReady, null, { timeout: 90000 });
  // Previous polling connections can outlive a closed browser briefly.
  // Identify this run's friend and chat message even in a reused room.
  const guest = 'Pal' + Date.now().toString(36);
  const message = 'Walking together ' + guest;
  await phone.fill('#username', guest);
  await screenshot(phone, 'touch-entry');
  await phone.locator('.entry-button').tap();
  await phone.locator('.stick').waitFor();
  check('can enter while offline', !(await read(phone)).joined);
  await screenshot(phone, 'touch-playing');
  asleep = false;
  // The server publishes the group roster before acknowledging join. Wait
  // for the acknowledgement before checking the room and consumed fragment.
  const rejoined = async () => {
    const state = await read(phone);
    return state.joined && state.partySize === 2;
  };
  check('polling fallback rejoins reserved room', await until(async () => polls > 0 && (await rejoined()), 15000));
  check('same room and link consumed', (await read(phone)).room === (await host.state()).room && !new URL(phone.url()).hash);
  await touchWalk(phone, message);
  check('public room chat works on touch', await until(async () => (await host.chat()).some((l) => l.name === guest && l.text === message)));
  await p.keyboard.press('i');
  const guestRow = p.locator('.roster').filter({ hasText: guest });
  await button(guestRow, 'Mute').click();
  await button(p, 'Close').click();
  await p.keyboard.press('t');
  await p.getByTestId('chat-input').waitFor();
  check('mute hides room messages while chat is open', (await p.locator('.chat-text').filter({ hasText: message }).count()) === 0);
  await p.keyboard.press('Escape');
  await p.keyboard.press('g');
  await p.locator('.stop').first().click();
  const stops = [[3, 87.9], gate, [53, -77], [113.8, -107.9], [171, -220.86], glade];
  for (const [i, [x, z]] of stops.entries()) {
    await host.teleport(x, z, 0);
    await sleep(450);
    check('near stop ' + (i + 1), await p.locator('.interact').isVisible());
    await p.keyboard.press('e');
    if (i < 5) check('credit ' + (i + 1), await until(async () => (await p.locator('.dock').innerText()).includes(i + 1 + '/6')));
  }
  await phone.evaluate(([x, z]) => window.__berkeleySim.teleport(x, z, 0), glade);
  await sleep(1100);
  await button(p, 'Invite group to pose').click();
  check('requires guest consent', await button(p, 'Group postcard').isDisabled());
  await button(phone, 'Pose').tap();
  await button(p, 'Group postcard').click();
  const image = p.locator('.sheet img');
  await image.waitFor();
  check('1280 × 800 PNG', await image.evaluate((el) => el.naturalWidth === 1280 && el.naturalHeight === 800 && el.src.startsWith('data:image/png')));
  await host.shot('postcard-pair');
  await button(p, 'Close').click();
  check('all six credited', (await p.locator('.dock').innerText()).includes('6/6'));
  const before = await read(phone);
  await phone.context().setOffline(true);
  check('disconnect detected', await until(async () => !(await read(phone)).joined, 10000));
  await phone.context().setOffline(false);
  const start = Date.now();
  const restored = await until(rejoined, 14000);
  check('resume seat after interruption', restored, Date.now() - start + ' ms');
  if (!restored) console.log(await read(phone), await phone.locator('.hud').innerText());
  const after = await read(phone);
  check(
    'no duplicate or teleport on resume',
    after.username === guest &&
      (await until(async () => {
        const samePeer = (await host.roster()).filter((peer) => peer.id === before.selfId || peer.id === after.selfId || peer.name === guest);
        return samePeer.length === 1 && samePeer[0].id === after.selfId;
      })) &&
      Math.hypot(after.player.x - before.player.x, after.player.z - before.player.z) < 0.2,
  );
  await p.keyboard.press('i');
  check('mute survives a peer reconnect', await until(async () => button(guestRow, 'Unmute').isVisible()));
  await button(p, 'Leave group').click();
  await phone.close();
  await p.goto(base + '/' + debugQuery, { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__berkeleySim?.state().worldReady, null, { timeout: 90000 });
  await enter(host, 'Walker');
  check('route saved after reload', (await p.locator('.dock').innerText()).includes('6/6'));
  // Force a new document. Changing only the hash leaves the prior game running.
  await p.goto(base + '/' + debugQuery + '&visit=2#invite=expired', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__berkeleySim?.state().worldReady, null, { timeout: 90000 });
  await enter(host, 'Solo');
  await button(p, 'Stay solo').click();
  check(
    'invalid invite can stay solo with saved progress',
    !(await read(p)).joined && !new URL(p.url()).hash && (await p.locator('.dock').innerText()).includes('6/6'),
  );
  await p.keyboard.press('i');
  await button(p, 'Retry').click();
  check('can rejoin public campus from solo', await until(async () => (await read(p)).joined));
  // Check the Low shaders even on a workstation that defaults to High.
  // Keep this angle alongside the six standard ground views for review.
  await p.setViewportSize({ width: 960, height: 540 });
  await p.evaluate(() => {
    window.__berkeleySim.setQuality('low');
    window.__berkeleySim.photo({ x: 0, z: 64, eye: 1.6, lookAt: { x: 0, z: 55, h: 0.96 }, fov: 54 });
  });
  await sleep(950);
  await host.shot('sproul-tree-shade-low');
  const low = await p.evaluate(() => {
    const gl = document.querySelector('.game-canvas canvas').getContext('webgl2');
    const { drawCalls, triangles } = window.__berkeleySim.state().perf;
    return { ok: gl && !gl.isContextLost() && gl.getError() === gl.NO_ERROR, drawCalls, triangles };
  });
  check('Low renders after switching quality', low.ok && low.drawCalls > 0 && low.triangles > 0, JSON.stringify(low));
  check('no page errors', !host.errors.length, host.errors.join(' | '));
}
let host;
try {
  await mkdir(OUT, { recursive: true });
  const base = option('url') ?? (await startServers());
  host = await openSession(base, 'host');
  await run(host, base);
  const passed = results.filter((r) => r.ok).length;
  console.log(passed + '/' + results.length + ' release checks passed.');
  if (passed !== results.length) process.exitCode = 1;
} catch (error) {
  console.error(error);
  process.exitCode = 1;
  if (host)
    for (const [i, ctx] of host.browser.contexts().entries())
      await ctx
        .pages()[0]
        ?.screenshot({ path: OUT + '/release-error-' + i + '.png' })
        .catch(() => {});
} finally {
  await host?.browser.close();
  stopServers();
}
