import { readFileSync } from 'node:fs';
import { gzipSync, gunzipSync } from 'node:zlib';
import { expect, test } from 'vitest';
import { restoreTerrain, terrainDeltas } from '../shared/terrainCodec';
import { nx, nz } from '../src/game/world/data/terrain.json';

test('the entire shipped elevation field round trips byte for byte', () => {
  const source = readFileSync('src/game/world/data/terrain.bin');
  const input = new Int16Array(Uint8Array.from(source).buffer);
  const packed = gzipSync(terrainDeltas(input, nx), { level: 9 });
  const decoded = new Int16Array(Uint8Array.from(gunzipSync(packed)).buffer);
  expect(Buffer.from(restoreTerrain(decoded, nx, nz).buffer).equals(source)).toBe(true);
  expect(packed.length).toBeLessThan(source.length / 2);
});

test('row boundaries and signed extremes survive packing, malformed data fails', () => {
  const edge = new Int16Array([-32768, 32767, -8, 32767, -32768, 9]);
  expect(restoreTerrain(terrainDeltas(edge.slice(), 3), 3, 2)).toEqual(edge);
  expect(() => terrainDeltas(edge, 4)).toThrow();
  expect(() => restoreTerrain(edge, 3, 3)).toThrow();
});
