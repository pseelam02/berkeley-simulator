#!/usr/bin/env node
/**
 * Place-by-place accuracy checks, one module per place in tests/e2e/places/.
 *
 *   npm run test:places                         builds and serves the app
 *   npm run test:places -- --url URL            an already running instance
 *   npm run test:places -- --only greek-theatre run selected places
 *
 * Each module exports `{ name, run(session, t) }`, where t = { check, fmt, sleep, until }.
 * Checks compare the drawn world with measured values (research/buildings/<place>/measurements.json),
 * walk and ride every new surface, and confirm collisions and location names.
 */
import { mkdir, readdir } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT, OUT, option, sleep, results, check, fmt, startServers, stopServers, openSession, enter, until } from './lib/harness.mjs';

async function main() {
  await mkdir(OUT, { recursive: true });
  const dir = path.join(ROOT, 'tests/e2e/places');
  const only = option('only')?.split(',');
  const files = (await readdir(dir)).filter((f) => f.endsWith('.mjs') && (!only || only.includes(f.replace(/\.mjs$/, ''))));
  const baseUrl = option('url') ?? (await startServers());
  console.log(`Place checks against ${baseUrl}: ${files.length} place(s)\n`);
  const s = await openSession(baseUrl, 'places');
  await enter(s, 'Surveyor');
  for (const file of files.sort()) {
    const mod = (await import(pathToFileURL(path.join(dir, file)).href)).default;
    console.log(mod.name);
    await s.setBike(false);
    await mod.run(s, { check, fmt, sleep, until });
    console.log('');
  }
  check('no page errors', s.errors.length === 0, s.errors.slice(0, 3).join(' | '));
  await s.browser.close();
  const failed = results.filter((r) => !r.ok);
  console.log(`${results.length - failed.length}/${results.length} place checks passed.`);
  for (const f of failed) console.log(`  - ${f.name}`);
  return failed.length === 0;
}

let ok = false;
try {
  ok = await main();
} catch (err) {
  console.error('\nPlace checks crashed:', err);
} finally {
  stopServers();
  process.exit(ok ? 0 : 1);
}
