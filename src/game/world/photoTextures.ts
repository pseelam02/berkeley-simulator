/**
 * Photographic surface textures (CC0, from ambientCG; see
 * research/licenses/textures.json). They are ordinary image files fetched
 * when first used; until one arrives, three.js draws its material untextured.
 */
import * as THREE from 'three';
import asphaltColor from '../../assets/textures/asphalt_color.jpg';
import concreteColor from '../../assets/textures/concrete_color.jpg';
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
