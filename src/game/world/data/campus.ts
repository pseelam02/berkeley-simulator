/**
 * Loads the generated world data. The files are fetched once, in parallel,
 * alongside the renderer after the first paint. Every module that imports it waits for
 * them (top-level await), so the rest of the world code can stay synchronous.
 *
 * App starts the import early and Game awaits the same promise.
 */
import { useSession } from '../../../state/session';
import campusUrl from './campus.json?url';
import coverUrl from './cover.png?url';
import terrainUrl from './terrain.bin?url';
import packedTerrain from './terrain.bin?packed';
import { restoreTerrain } from '../../../../shared/terrainCodec';
import terrainMetaRaw from './terrain.json?raw';
import type { CampusBuilding, CampusData, TerrainMeta } from './types';

async function dataResponse(url: string) {
  const result = await fetch(url);
  if (!result.ok) throw Error('Cannot load campus data (' + result.status + ')');
  return result;
}

async function loadCover(url: string): Promise<{ width: number; height: number; data: Uint8Array }> {
  const blob = await (await dataResponse(url)).blob();
  const bitmap = await createImageBitmap(blob, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  const { width, height } = bitmap;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const g = canvas.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(bitmap, 0, 0);
  const rgba = g.getImageData(0, 0, width, height).data;
  const data = new Uint8Array(width * height);
  for (let i = 0; i < data.length; i++) data[i] = rgba[i * 4];
  bitmap.close(); // after this the bitmap reports zero size
  return { width, height, data };
}

export const terrainMeta: TerrainMeta = JSON.parse(terrainMetaRaw);

async function loadTerrain() {
  const { nx, nz } = terrainMeta;
  if (packedTerrain && typeof DecompressionStream !== 'undefined') {
    const response = await dataResponse(packedTerrain);
    if (response.body) {
      const bytes = response.body.pipeThrough(new DecompressionStream('gzip'));
      return restoreTerrain(new Int16Array(await new Response(bytes).arrayBuffer()), nx, nz);
    }
  }
  const raw = new Int16Array(await (await dataResponse(terrainUrl)).arrayBuffer());
  if (raw.length !== nx * nz) throw Error('Invalid terrain sample count');
  return raw;
}

const [campusData, samples, coverImage] = await Promise.all([
  dataResponse(campusUrl).then((r) => r.json() as Promise<CampusData>),
  loadTerrain(),
  loadCover(coverUrl),
]);

performance.mark('campus:data');
useSession.setState({ dataReady: true });
export const campus: CampusData = campusData;

/** Raw terrain samples, row-major (index = iz * nx + ix), in units of `terrainMeta.unit` metres. */
export const terrainSamples = samples;

/** Everything that is modelled, including the non-walkable surroundings. */
export const EXTENT = campus.meta.extent;

/** Ground-cover class per cell; see COVER in types.ts. */
export const cover = {
  ...coverImage,
  /** Metres per cell. */
  res: (EXTENT.maxX - EXTENT.minX) / coverImage.width,
  at(x: number, z: number): number {
    const ix = Math.floor((x - EXTENT.minX) / this.res);
    const iz = Math.floor((z - EXTENT.minZ) / this.res);
    if (ix < 0 || iz < 0 || ix >= this.width || iz >= this.height) return 0;
    return this.data[iz * this.width + ix];
  },
  /** Overrides the class of one cell (used where hand-placed features know better than the aerial photo). */
  set(x: number, z: number, kind: number): void {
    const ix = Math.floor((x - EXTENT.minX) / this.res);
    const iz = Math.floor((z - EXTENT.minZ) / this.res);
    if (ix < 0 || iz < 0 || ix >= this.width || iz >= this.height) return;
    this.data[iz * this.width + ix] = kind;
  },
};

const buildingsById = new Map<string, CampusBuilding>(campus.buildings.map((b) => [b.id, b]));

export function buildingById(id: string): CampusBuilding | undefined {
  return buildingsById.get(id);
}

/** True north expressed in the campus frame, as a unit [x, z] vector. */
export const TRUE_NORTH: [number, number] = (() => {
  const r = (campus.meta.rotationDeg * Math.PI) / 180;
  return [Math.sin(r), -Math.cos(r)];
})();
