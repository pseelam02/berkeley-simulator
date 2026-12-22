/**
 * Photographic surface textures (CC0, from ambientCG; see
 * research/licenses/textures.json). A neutral pixel stands in for each image
 * until it arrives so the same shader can draw both loading and final states.
 */
import * as THREE from 'three';
import { useSession } from '../../state/session';
import asphaltColor from '../../assets/textures/asphalt_color.jpg';
import brickColor from '../../assets/textures/brick_color.jpg';
import concreteColor from '../../assets/textures/concrete_color.jpg';
import darkpaversColor from '../../assets/textures/darkpavers_color.jpg';
import earthColor from '../../assets/textures/earth_color.jpg';
import lawnColor from '../../assets/textures/lawn_color.jpg';
import paversColor from '../../assets/textures/pavers_color.jpg';
import paversNormal from '../../assets/textures/pavers_normal.jpg';
import rooftileColor from '../../assets/textures/rooftile_color.jpg';
import rooftileNormal from '../../assets/textures/rooftile_normal.jpg';

const URLS = {
  'lawn:color': lawnColor,
  'earth:color': earthColor,
  'asphalt:color': asphaltColor,
  'concrete:color': concreteColor,
  'pavers:color': paversColor,
  'brick:color': brickColor,
  'darkpavers:color': darkpaversColor,
  'pavers:normal': paversNormal,
  'rooftile:color': rooftileColor,
  'rooftile:normal': rooftileNormal,
} as const;

export type PhotoTextureKey = keyof typeof URLS;

const cache = new Map<PhotoTextureKey, THREE.Texture>();
const loader = new THREE.ImageLoader();
// Keep near paving, brick and lawn first. Start secondary maps after the
// collision scene has rendered. Neutral texels keep lighting stable in transit.
const secondary = new Set<PhotoTextureKey>(['asphalt:color', 'earth:color', 'concrete:color', 'rooftile:normal', 'pavers:normal', 'rooftile:color']);
const pending: Array<() => void> = [];
const unsubscribe = useSession.subscribe(({ worldReady, phase }) => {
  if (!worldReady || phase !== 'playing') return;
  unsubscribe();
  for (const start of pending.splice(0)) start();
});
function load(key: PhotoTextureKey) {
  const pixel = document.createElement('canvas');
  pixel.width = pixel.height = 1;
  const ctx = pixel.getContext('2d')!;
  const base: Partial<Record<PhotoTextureKey, string>> = {
    'asphalt:color': '#727174',
    'concrete:color': '#948e87',
    'earth:color': '#86705a',
    'rooftile:color': '#b87058',
  };
  ctx.fillStyle = key.endsWith(':normal') ? '#8080ff' : (base[key] ?? '#adaba7');
  ctx.fillRect(0, 0, 1, 1);
  const texture: THREE.Texture = new THREE.Texture(pixel);
  texture.needsUpdate = true;
  const start = () =>
    loader.load(URLS[key], (image) => {
      // WebGL allocates immutable storage for the 1×1 placeholder. Release
      // it before changing dimensions or ANGLE rejects the larger upload.
      texture.dispose();
      texture.source = new THREE.TextureSource(image);
      texture.needsUpdate = true;
    });
  if (secondary.has(key) && useSession.getState().phase !== 'playing') pending.push(start);
  else start();
  return texture;
}

export function photoTexture(key: PhotoTextureKey): THREE.Texture {
  let texture = cache.get(key);
  if (!texture) {
    texture = load(key);
    texture.colorSpace = key.endsWith(':color') ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.anisotropy = 8;
    cache.set(key, texture);
  }
  return texture;
}

/**
 * A separate copy of a photograph with its own placement (rotation, offset). The image itself
 * comes from the browser's cache; only the GPU copy is duplicated.
 */
export function photoTextureCopy(key: PhotoTextureKey, configure: (texture: THREE.Texture) => void): THREE.Texture {
  const texture = load(key);
  texture.colorSpace = key.endsWith(':color') ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 8;
  configure(texture);
  return texture;
}
