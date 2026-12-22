import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const root = fileURLToPath(new URL('../../', import.meta.url));
const hash = (data) => createHash('sha256').update(data).digest('hex');
export const fileHash = async (file) => hash(await readFile(path.resolve(root, file)));

// Vite fingerprints the module graph referenced by index.html. Check the
// response too so stale previews can't be graded against a local rebuild.
export async function evidence(response) {
  if (!process.env.SIM_REPORT_DIR) return undefined;
  const result = await inputs();
  if (!response?.ok() || hash(await response.body()) !== result.build) throw Error('Server is not serving this production build');
  return result;
}

async function inputs() {
  return {
    build: await fileHash('dist/client/index.html'),
    truth: await fileHash('research/accuracy/truth.json'),
    presets: await fileHash('scripts/capture-screenshots/presets.json'),
    fits: await fileHash('research/accuracy/camera-fits.json'),
    roster: await fileHash('src/game/world/data/campus.json'),
    heights: await fileHash('src/game/world/data/terrain.bin'),
  };
}

export async function checkEvidence(board) {
  const expected = await inputs();
  const read = async (file) => JSON.parse(await readFile(path.resolve(root, file), 'utf8'));
  const index = await read('research/comparisons/work/index.json');
  const { presets } = await read('scripts/capture-screenshots/presets.json');
  const fits = await read('research/accuracy/camera-fits.json');
  const photos = board.photo;
  const valid = (data) => data && Object.keys(expected).every((k) => expected[k] === data[k]);
  if (
    !valid(board.evidence) ||
    !valid(index.evidence) ||
    index.quality !== 'high' ||
    index.shots.length !== 19 ||
    presets.length !== 19 ||
    Object.keys(fits).length !== 10 ||
    photos?.set !== 'work' ||
    photos.presets.length !== 11 ||
    photos.capture !== index.capturedAt ||
    !Number.isFinite(Date.parse(index.capturedAt)) ||
    !Number.isFinite(Date.parse(board.measuredAt)) ||
    Date.parse(index.capturedAt) > Date.parse(board.measuredAt)
  )
    throw Error('Stale or incomplete campus evidence');
  const mean = photos.presets.reduce((total, p) => total + p.score, 0) / photos.presets.length;
  if (!Number.isFinite(photos.meanScore) || Math.abs(photos.meanScore - mean) > 0.00051) throw Error('Inconsistent photo score');
  const archived = await read('research/accuracy/photo-match.json');
  for (const p of presets) {
    const shot = index.shots.find((s) => s.id === p.id);
    if (!shot?.file || shot.hash !== (await fileHash(shot.file))) throw Error('Missing or changed capture ' + p.id);
    if (!p.reference) {
      if (!shot.unpaired) throw Error('Unexplained missing reference ' + p.id);
      continue;
    }
    const pair = photos.presets.find((s) => s.id === p.id);
    if (!Number.isFinite(pair?.score) || pair.imageHash !== shot.hash || pair.referenceHash !== (await fileHash(p.reference)))
      throw Error('Missing or stale pair ' + p.id);
    const prior = archived.presets.find((s) => s.id === p.id);
    if (prior && prior.score - pair.score > 0.02) console.warn('Review photo change', p.id, prior.score, '→', pair.score);
  }
}
