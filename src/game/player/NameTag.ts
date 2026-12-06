import * as THREE from 'three';

const TAG_HEIGHT = 0.3; // metres, at close range
const FONT = '600 46px Inter, system-ui, -apple-system, "Segoe UI", sans-serif';

/**
 * Username label that floats above an avatar. A camera-facing sprite with the
 * name drawn to a small canvas: any character the system fonts support works,
 * and it costs one draw call.
 */
export function createNameTag(name: string, isSelf: boolean): THREE.Sprite {
  const measure = document.createElement('canvas').getContext('2d')!;
  measure.font = FONT;
  const textWidth = Math.ceil(measure.measureText(name).width);
  const padX = 26;
  const width = Math.min(1024, textWidth + padX * 2);
  const height = 80;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const g = canvas.getContext('2d')!;
  g.beginPath();
  g.roundRect(2, 8, width - 4, height - 16, 30);
  g.fillStyle = isSelf ? 'rgba(0, 50, 98, 0.78)' : 'rgba(10, 18, 32, 0.66)';
  g.fill();
  g.lineWidth = 2.5;
  g.strokeStyle = isSelf ? 'rgba(253, 181, 21, 0.95)' : 'rgba(255, 255, 255, 0.28)';
  g.stroke();
  g.font = FONT;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = isSelf ? '#FDB515' : '#ffffff';
  g.fillText(name, width / 2, height / 2 + 2, width - padX);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  const material = new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false, fog: false, toneMapped: false });
  const sprite = new THREE.Sprite(material);
  sprite.center.set(0.5, 0);
  sprite.renderOrder = 20;
  sprite.userData.aspect = width / height;
  sprite.scale.set(TAG_HEIGHT * (width / height), TAG_HEIGHT, 1);
  return sprite;
}

/**
 * Grows the tag with distance so names stay legible, and fades it out when the
 * avatar is too far away for the name to matter.
 */
export function updateNameTag(sprite: THREE.Sprite, distance: number): void {
  const scale = Math.min(3.4, Math.max(1, distance / 11));
  const h = TAG_HEIGHT * scale;
  sprite.scale.set(h * (sprite.userData.aspect as number), h, 1);
  const material = sprite.material;
  material.opacity = distance < 80 ? 1 : Math.max(0, 1 - (distance - 80) / 50);
  sprite.visible = material.opacity > 0.02;
}

export function disposeNameTag(sprite: THREE.Sprite): void {
  sprite.material.map?.dispose();
  sprite.material.dispose();
}
