#!/usr/bin/env node
/**
 * End-to-end check of the acceptance criteria, in two real browser sessions.
 *
 *   npm run test:e2e                 builds the app and serves it on a spare port
 *   npm run test:e2e -- --url URL    tests an already running instance
 *   npm run test:e2e -- --headed     shows the browser windows
 *
 * It drives the game with real key and mouse events and inspects it through
 * the `window.__berkeleySim` debug hook (enabled by `?debug`). Screenshots are
 * written to tests/e2e/output/.
 */
import { spawn, spawnSync } from 'node:child_process';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const OUT = path.join(ROOT, 'tests/e2e/output');
const argv = process.argv.slice(2);
const option = (name) => {
  const i = argv.indexOf(`--${name}`);
  return i >= 0 ? argv[i + 1] : undefined;
};
const HEADED = argv.includes('--headed');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------------------------------------------------------------------------
// Tiny test harness
// ---------------------------------------------------------------------------
const results = [];
function check(name, ok, detail = '') {
  results.push({ name, ok: !!ok });
  console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
}
const fmt = (n) => (typeof n === 'number' ? n.toFixed(2) : String(n));

// ---------------------------------------------------------------------------
// Servers
// ---------------------------------------------------------------------------
const children = [];
function run(command, args, env) {
  const child = spawn(command, args, { cwd: ROOT, env: { ...process.env, ...env }, stdio: ['ignore', 'pipe', 'pipe'] });
  child.stderr.on('data', (d) => {
    const text = String(d);
    if (/error/i.test(text)) process.stderr.write(`[${path.basename(args[0] ?? command)}] ${text}`);
  });
  children.push(child);
  return child;
}
async function waitFor(url, timeoutMs = 40000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      /* not up yet */
    }
    await sleep(250);
  }
  throw new Error(`Timed out waiting for ${url}`);
}
async function startServers() {
  // Build and serve the production bundle: it is what ships, and it does not
  // clash with a dev server that may already be running.
  console.log('Building the production bundle...');
  const build = spawnSync('npm', ['run', 'build'], { cwd: ROOT, encoding: 'utf8' });
  if (build.status !== 0) throw new Error(`Build failed:\n${build.stdout}\n${build.stderr}`);
  const port = 3900 + Math.floor(Math.random() * 90);
  run(process.execPath, ['dist/server/index.js'], { PORT: String(port) });
  await waitFor(`http://localhost:${port}/api/health`);
  return `http://localhost:${port}`;
}
function stopServers() {
  for (const child of children) child.kill('SIGTERM');
}

// ---------------------------------------------------------------------------
// Browser helpers
// ---------------------------------------------------------------------------
const LAUNCH_ARGS = ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-webgl', '--enable-unsafe-swiftshader'];
async function launch() {
  try {
    return await chromium.launch({ channel: 'chrome', headless: !HEADED, args: LAUNCH_ARGS });
  } catch {
    return await chromium.launch({ headless: !HEADED, args: LAUNCH_ARGS });
  }
}

async function openSession(baseUrl, label) {
  const browser = await launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => {
    if (m.type() === 'error' && !/WebSocket|favicon/i.test(m.text())) errors.push(m.text());
  });
  await page.goto(`${baseUrl}/?debug=1`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__berkeleySim?.state().worldReady, null, { timeout: 60000 });
  const sim = (fn, arg) => page.evaluate(fn, arg);
  return {
    label,
    browser,
    page,
    errors,
    state: () => sim(() => window.__berkeleySim.state()),
    remotes: () => sim(() => window.__berkeleySim.remotes()),
    roster: () => sim(() => window.__berkeleySim.roster()),
    chat: () => sim(() => window.__berkeleySim.chat()),
    teleport: async (x, z, yaw) => {
      await sim(([x, z, yaw]) => window.__berkeleySim.teleport(x, z, yaw), [x, z, yaw]);
      await sleep(350);
    },
    setCamera: (yaw, pitch, distance) => sim(([yaw, pitch, distance]) => window.__berkeleySim.setCamera(yaw, pitch, distance), [yaw, pitch, distance]),
    hold: async (keys, ms) => {
      for (const k of keys) await page.keyboard.down(k);
      await sleep(ms);
      for (const k of keys.slice().reverse()) await page.keyboard.up(k);
    },
    shot: (name) => page.screenshot({ path: path.join(OUT, `${name}.png`) }),
  };
}

async function enter(session, name) {
  await session.page.fill('#username', name);
  await session.page.click('.entry-button');
  await session.page.waitForFunction(() => {
    const s = window.__berkeleySim.state();
    return s.phase === 'playing' && s.player.active;
  }, null, { timeout: 20000 });
  await sleep(1800); // let the camera finish blending in
}

const until = async (predicate, timeoutMs = 5000, step = 100) => {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const value = await predicate();
    if (value) return value;
    await sleep(step);
  }
  return null;
};

// ---------------------------------------------------------------------------
// The test
// ---------------------------------------------------------------------------
async function main() {
  await mkdir(OUT, { recursive: true });
  const external = option('url');
  const baseUrl = external ?? (await startServers());
  console.log(`Berkeley Simulator end-to-end test against ${baseUrl}\n`);

  const a = await openSession(baseUrl, 'A');
  console.log('Entry screen');
  check('website loads and the 3D world becomes ready', true);
  check('title is shown', (await a.page.locator('.entry-title').innerText()).replace(/\s+/g, ' ').toUpperCase().includes('BERKELEY SIMULATOR'));
  check('username field and Enter Campus button exist', (await a.page.locator('#username').count()) === 1 && /enter campus/i.test(await a.page.locator('.entry-button').innerText()));
  check('unofficial-project disclaimer is shown', /not affiliated/i.test(await a.page.locator('.entry-disclaimer').innerText()));
  const lobby = await until(async () => {
    const s = await a.state();
    return s.connection === 'online' && s.online !== null ? s : null;
  }, 8000);
  check('entry screen shows the live player count', !!lobby && /on campus|first on campus/i.test(await a.page.locator('.entry-status').innerText()), lobby ? `online=${lobby.online}` : 'no presence');
  await a.shot('01-entry-screen');

  console.log('\nJoining and spawning');
  await enter(a, 'Oski');
  let s = await a.state();
  check('player joins the world with their username', s.joined && s.username === 'Oski', `joined=${s.joined} name=${s.username}`);
  const spawnDistance = Math.hypot(s.player.x, s.player.z);
  check('spawns on Sproul Plaza near Sather Gate', spawnDistance < 60 && Math.abs(s.player.x) < 15 && s.player.z > 1, `${fmt(spawnDistance)} m from the gate`);
  check('location badge names the place', /sproul/i.test(await a.page.locator('[data-testid=location]').innerText()));
  check('player counter shows 1 online', /1 online/i.test(await a.page.locator('[data-testid=online-count]').innerText()));
  console.log(`  info  mouse capture (pointer lock) ${s.pointerLocked ? 'engaged on entering' : 'not granted by this browser; drag-to-look is used instead'}`);
  await a.shot('02-spawn');

  console.log('\nMovement');
  await a.setCamera(0, 0.2, 6.5); // look north along the plaza
  await a.teleport(0.5, 60, Math.PI);
  let before = (await a.state()).player;
  await a.hold(['KeyW'], 1200);
  let after = (await a.state()).player;
  const walked = before.z - after.z;
  check('W walks forward', walked > 3, `${fmt(walked)} m in 1.2 s`);
  await sleep(300);
  before = (await a.state()).player;
  await a.hold(['ShiftLeft', 'KeyW'], 1200);
  after = (await a.state()).player;
  const sprinted = before.z - after.z;
  check('Shift sprints', sprinted > walked * 1.35, `${fmt(sprinted)} m in 1.2 s`);
  await sleep(300);
  before = (await a.state()).player;
  await a.hold(['KeyD'], 800);
  after = (await a.state()).player;
  check('A/D strafe sideways', after.x - before.x > 2, `${fmt(after.x - before.x)} m`);
  await a.hold(['KeyS'], 800);
  const back = (await a.state()).player;
  check('S walks backward', back.z - after.z > 2, `${fmt(back.z - after.z)} m`);

  await sleep(400);
  const groundY = (await a.state()).player.y;
  await a.page.keyboard.press('Space');
  let peak = groundY;
  let leftGround = false;
  for (let i = 0; i < 12; i++) {
    await sleep(50);
    const p = (await a.state()).player;
    peak = Math.max(peak, p.y);
    if (!p.grounded) leftGround = true;
  }
  await sleep(900);
  const landed = (await a.state()).player;
  check('Space jumps', leftGround && peak - groundY > 0.6, `rose ${fmt(peak - groundY)} m`);
  check('gravity brings the player back to the ground', landed.grounded && Math.abs(landed.y - groundY) < 0.15, `y=${fmt(landed.y)}`);

  const yawBefore = (await a.state()).camera.yaw;
  await a.page.mouse.move(640, 300);
  await a.page.mouse.down();
  await a.page.mouse.move(840, 320, { steps: 12 });
  await a.page.mouse.up();
  await sleep(150);
  const yawAfter = (await a.state()).camera.yaw;
  check('mouse rotates the camera', Math.abs(yawAfter - yawBefore) > 0.15, `${fmt(Math.abs(yawAfter - yawBefore))} rad`);

  console.log('\nBicycle');
  await a.setCamera(0, 0.2, 6.5);
  await a.teleport(0.5, 70, Math.PI);
  before = (await a.state()).player;
  await a.hold(['KeyW'], 3000);
  after = (await a.state()).player;
  const walked3 = before.z - after.z;
  check('B is off by default', !before.mounted);
  await a.page.keyboard.press('KeyB');
  await sleep(200);
  check('B gets on the bike', (await a.state()).player.mounted === true);
  check('"On bike" badge is shown', (await a.page.locator('[data-testid=bike-badge]').count()) === 1);
  await a.teleport(0.5, 70, Math.PI);
  before = (await a.state()).player;
  await a.hold(['KeyW'], 3000);
  after = (await a.state()).player;
  const rode = before.z - after.z;
  check('riding covers much more ground than walking', rode > walked3 * 1.8, `${fmt(rode)} m vs ${fmt(walked3)} m walking in 3 s`);
  check('riding publishes the bike animation', after.anim === 4);
  await a.shot('03a-bike');
  await a.setCamera(-Math.PI / 2, 0.2, 6.5);
  await a.teleport(33, 62, -Math.PI / 2);
  await a.hold(['KeyW'], 2500);
  const bikeWall = (await a.state()).player;
  check('Sproul Hall wall still blocks a bike', bikeWall.x > 35.5 && bikeWall.x < 38.9, `stopped at x=${fmt(bikeWall.x)}`);
  await a.page.keyboard.press('KeyB');
  await sleep(200);
  const off = (await a.state()).player;
  check('B again gets off the bike', off.mounted === false && (await a.page.locator('[data-testid=bike-badge]').count()) === 0);

  console.log('\nCollision');
  await a.setCamera(0, 0.2, 6.5);
  await a.teleport(5.25, 7, Math.PI); // directly south of the east inner pier of Sather Gate
  await a.hold(['KeyW'], 1800);
  const blocked = (await a.state()).player;
  check('a Sather Gate pier blocks the player', blocked.z > 0.2, `stopped at z=${fmt(blocked.z)}`);
  await a.shot('03-sather-gate');
  await a.teleport(0, 7, Math.PI); // lined up with the central opening
  await a.hold(['KeyW'], 2600);
  const through = (await a.state()).player;
  check('the gate opening can be walked through', through.z < -3, `reached z=${fmt(through.z)}`);
  check('the bridge deck holds the player above the creek', through.y > -0.6 && through.grounded, `y=${fmt(through.y)}`);

  await a.setCamera(-Math.PI / 2, 0.2, 6.5); // look east at Sproul Hall
  await a.teleport(33, 62, -Math.PI / 2);
  const terraceY = (await a.state()).player.y;
  await a.hold(['KeyW'], 2200);
  const wall = (await a.state()).player;
  check('Sproul Hall wall blocks the player', wall.x > 35.5 && wall.x < 38.9, `stopped at x=${fmt(wall.x)}`);
  check('terrace is above plaza level', terraceY > 1.5, `y=${fmt(terraceY)}`);
  await a.teleport(11, 83.4, -Math.PI / 2); // on the plaza, in front of the Mario Savio Steps
  const plazaY = (await a.state()).player.y;
  await a.hold(['KeyW'], 6200); // three flights and two terraces, 24 m in all
  const climbed = (await a.state()).player;
  check('the Savio Steps can be climbed to the portico', climbed.y - plazaY > 3.0 && climbed.x > 33, `x=${fmt(climbed.x)} rose ${fmt(climbed.y - plazaY)} m`);

  await a.teleport(150.3, -172.7, -Math.PI / 2); // on Campanile Way, below the tower's west stair
  const wayY = (await a.state()).player.y;
  await a.hold(['KeyW'], 4600);
  const podium = (await a.state()).player;
  check('the Campanile stair climbs to the podium', podium.y - wayY > 2.6 && podium.x > 164 && podium.x < 173.5, `x=${fmt(podium.x)} rose ${fmt(podium.y - wayY)} m`);
  await a.shot('04b-campanile');
  await a.setCamera(-Math.PI / 2, 0.12, 12);
  await sleep(500);
  await a.shot('04-sproul-hall');

  console.log('\nSecond player');
  const b = await openSession(baseUrl, 'B');
  await enter(b, 'Bear Two');
  const rosterB = await until(async () => {
    const r = await b.roster();
    return r.some((p) => p.name === 'Oski') ? r : null;
  });
  const rosterA = await until(async () => {
    const r = await a.roster();
    return r.some((p) => p.name === 'Bear Two') ? r : null;
  });
  check('second session sees the first player', !!rosterB);
  check('first session is told the second player joined', !!rosterA);
  const counts = await until(async () => {
    const [ta, tb] = await Promise.all([
      a.page.locator('[data-testid=online-count]').innerText(),
      b.page.locator('[data-testid=online-count]').innerText(),
    ]);
    return /2 online/i.test(ta) && /2 online/i.test(tb);
  });
  check('both player counters show 2 online', !!counts);

  console.log('\nLive movement sync');
  await a.setCamera(0, 0.2, 6.5);
  await a.teleport(2, 30, Math.PI);
  await b.setCamera(0, 0.25, 9);
  await b.teleport(2, 40, Math.PI);
  const placed = await until(async () => {
    const r = (await b.remotes()).find((p) => p.name === 'Oski');
    return r && r.visible && Math.hypot(r.x - 2, r.z - 30) < 0.6 ? r : null;
  }, 4000);
  check('remote avatar appears where the other player is', !!placed, placed ? `at ${fmt(placed.x)}, ${fmt(placed.z)}` : 'not found');
  await b.shot('05-two-players');

  // A walks north while B samples what it displays.
  const samples = [];
  const walking = a.hold(['KeyW'], 2000);
  for (let i = 0; i < 22; i++) {
    const r = (await b.remotes()).find((p) => p.name === 'Oski');
    if (r) samples.push({ z: r.z, anim: r.anim, speed: r.speed });
    await sleep(90);
  }
  await walking;
  await sleep(700);
  const finalA = (await a.state()).player;
  const finalB = (await b.remotes()).find((p) => p.name === 'Oski');
  const travelled = samples.length ? samples[0].z - samples[samples.length - 1].z : 0;
  let largestStep = 0;
  let backwards = 0;
  for (let i = 1; i < samples.length; i++) {
    const step = samples[i - 1].z - samples[i].z;
    largestStep = Math.max(largestStep, Math.abs(step));
    if (step < -0.05) backwards++;
  }
  check('remote avatar moves while the other player walks', travelled > 5, `${fmt(travelled)} m observed`);
  check('remote motion is smooth (interpolated, no jumps)', largestStep < 1.3 && backwards === 0, `largest step ${fmt(largestStep)} m per 90 ms, ${backwards} reversals`);
  check('remote avatar plays the walking animation', samples.some((x) => x.anim === 1 && x.speed > 2));
  check('remote avatar ends where the player stopped', !!finalB && Math.hypot(finalB.x - finalA.x, finalB.z - finalA.z) < 0.3, finalB ? `${fmt(Math.hypot(finalB.x - finalA.x, finalB.z - finalA.z))} m apart` : 'missing');
  check('rotation is synchronised', !!finalB && Math.abs(Math.atan2(Math.sin(finalB.yaw - finalA.yaw), Math.cos(finalB.yaw - finalA.yaw))) < 0.1);
  await sleep(1300);
  const idle = (await b.remotes()).find((p) => p.name === 'Oski');
  check('remote avatar stays visible while standing still', !!idle && idle.visible);

  // A rides a bike; B should see the bike state.
  await a.page.keyboard.press('KeyB');
  await a.teleport(2, 30, Math.PI);
  const riding = a.hold(['KeyW'], 1500);
  const bikeSeen = await until(async () => (await b.remotes()).find((p) => p.name === 'Oski' && p.anim === 4), 3000);
  await riding;
  check('other players see the rider on a bike', !!bikeSeen);
  await b.shot('05b-remote-bike');
  await a.page.keyboard.press('KeyB');
  const walkingAgain = await until(async () => (await b.remotes()).find((p) => p.name === 'Oski' && p.anim !== 4), 3000);
  check('other players see the rider get off', !!walkingAgain);

  console.log('\nChat');
  await a.page.keyboard.press('Enter');
  await a.page.waitForSelector('[data-testid=chat-input]');
  await a.page.keyboard.type('Go Bears!');
  await a.page.keyboard.press('Enter');
  const heard = await until(async () => (await b.chat()).find((l) => l.kind === 'user' && l.name === 'Oski' && l.text === 'Go Bears!'));
  check('chat message reaches the other player', !!heard);
  check('message is shown on screen', await until(async () => /Go Bears!/.test(await b.page.locator('.chat-lines').innerText())));
  await b.page.keyboard.press('Enter');
  await b.page.waitForSelector('[data-testid=chat-input]');
  await b.page.keyboard.type('Fiat Lux');
  await b.page.keyboard.press('Enter');
  const reply = await until(async () => (await a.chat()).find((l) => l.kind === 'user' && l.name === 'Bear Two' && l.text === 'Fiat Lux'));
  check('reply comes back', !!reply);
  const typed = (await a.state()).player;
  await sleep(200);
  check('typing "B" in chat does not toggle the bike', (await a.state()).player.mounted === false);
  check('typing in chat does not move the player', Math.hypot((await a.state()).player.x - typed.x, (await a.state()).player.z - typed.z) < 0.05);
  await b.shot('06-chat');

  console.log('\nMinimap');
  const mini = await b.page.evaluate(() => {
    const canvas = document.querySelector('[data-testid=minimap]');
    if (!canvas) return null;
    const g = canvas.getContext('2d');
    const { data, width, height } = g.getImageData(0, 0, canvas.width, canvas.height);
    const colors = new Set();
    let gold = 0;
    let white = 0;
    for (let i = 0; i < data.length; i += 4) {
      const [r, gr, bl] = [data[i], data[i + 1], data[i + 2]];
      colors.add((r >> 4) * 256 + (gr >> 4) * 16 + (bl >> 4));
      if (r > 235 && gr > 160 && gr < 200 && bl < 60) gold++;
      if (r > 245 && gr > 245 && bl > 245) white++;
    }
    return { width, height, colors: colors.size, gold, white };
  });
  check('minimap is drawn', !!mini && mini.width > 100 && mini.colors > 6, mini ? `${mini.width}px, ${mini.colors} colour groups` : 'missing');
  check('minimap shows the player arrow and gold markers', !!mini && mini.white > 20 && mini.gold > 20, mini ? `white=${mini.white} gold=${mini.gold}` : '');
  await b.page.keyboard.press('KeyM');
  await sleep(400);
  check('M opens the campus map', (await b.page.locator('.minimap--expanded').count()) === 1);
  await b.shot('07-campus-map');
  await b.page.keyboard.press('KeyM');

  console.log('\nLeaving');
  await a.browser.close();
  const gone = await until(async () => ((await b.roster()).length === 0 ? true : null), 6000);
  check('other players see a player leave', !!gone);
  check('player counter drops back to 1', await until(async () => /1 online/i.test(await b.page.locator('[data-testid=online-count]').innerText()), 4000));
  check('a leave notice appears in chat', (await b.chat()).some((l) => l.kind === 'system' && /Oski left/.test(l.text)));

  console.log('\nHealth');
  const perf = (await b.state()).perf;
  check('no page errors in either session', a.errors.length === 0 && b.errors.length === 0, [...a.errors, ...b.errors].slice(0, 3).join(' | '));
  console.log(`  info  ${Math.round(perf.fps)} fps, ${perf.drawCalls} draw calls, ${Math.round(perf.triangles / 1000)}k triangles (session B)`);
  await b.browser.close();

  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length}/${results.length} checks passed. Screenshots: ${path.relative(ROOT, OUT)}/`);
  if (failed.length) {
    console.log('Failed:');
    for (const f of failed) console.log(`  - ${f.name}`);
  }
  return failed.length === 0;
}

let ok = false;
try {
  ok = await main();
} catch (err) {
  console.error('\nEnd-to-end test crashed:', err);
} finally {
  stopServers();
}
process.exit(ok ? 0 : 1);
