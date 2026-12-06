/** Overpass API access with mirrors, backoff and an on-disk cache. */
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { ROOT } from './frame.mjs';

export const CACHE_DIR = path.join(ROOT, 'scripts/.cache');
const MIRRORS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
];
const UA = 'campus-data-builder/1.0 (build-time map data fetch)';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function cachedJson(name, producer, refresh = false) {
  const file = path.join(CACHE_DIR, name);
  if (!refresh && existsSync(file)) {
    console.log(`  cache hit  ${path.relative(ROOT, file)}`);
    return JSON.parse(await readFile(file, 'utf8'));
  }
  const data = await producer();
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, JSON.stringify(data));
  return data;
}

export async function fetchOverpass(query, { minElements = 1 } = {}) {
  let lastError = null;
  for (let attempt = 0; attempt < 5; attempt++) {
    for (const url of MIRRORS) {
      try {
        process.stdout.write(`  overpass   ${new URL(url).host} ... `);
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': UA },
          body: 'data=' + encodeURIComponent(query),
          signal: AbortSignal.timeout(200_000),
        });
        const text = await res.text();
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = JSON.parse(text);
        if (!Array.isArray(json.elements) || json.elements.length < minElements) throw new Error('empty result');
        if (json.remark && /error|timed out/i.test(json.remark)) throw new Error(json.remark.slice(0, 80));
        console.log(`ok (${json.elements.length} elements, data as of ${json.osm3s?.timestamp_osm_base ?? '?'})`);
        json.fetchedFrom = new URL(url).host;
        return json;
      } catch (err) {
        lastError = err;
        console.log(`failed: ${err.message}`);
      }
    }
    const wait = 4000 * 2 ** attempt;
    console.log(`  all mirrors busy, retrying in ${wait / 1000}s`);
    await sleep(wait);
  }
  throw new Error(`Overpass unavailable: ${lastError?.message}`);
}
