/**
 * Photographic surface textures (CC0, from ambientCG; see
 * research/licenses/textures.json). They are ordinary image files fetched
 * when first used; until one arrives, three.js draws its material untextured.
 */
import * as THREE from 'three';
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
const loader = new THREE.TextureLoader();

export function photoTexture(key: PhotoTextureKey): THREE.Texture {
  let texture = cache.get(key);
  if (!texture) {
    texture = loader.load(URLS[key]);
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
  const texture = loader.load(URLS[key]);
  texture.colorSpace = key.endsWith(':color') ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 8;
  configure(texture);
  return texture;
}
