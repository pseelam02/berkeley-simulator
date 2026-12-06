import { useMemo } from 'react';
import * as THREE from 'three';

interface Props {
  text: string;
  /** Centre of the lettering in world space. */
  position: THREE.Vector3 | [number, number, number];
  /** Heading of the wall it sits on (the landmark's rotY). */
  rotY: number;
  /** Size of the lettering panel in metres. */
  width: number;
  height: number;
  color?: string;
  /** Extra space between letters, as a fraction of the letter height. */
  spacing?: number;
}

/** Carved or cast lettering on a facade, drawn to a transparent texture. */
export function Inscription({ text, position, rotY, width, height, color = '#5b5446', spacing = 0.22 }: Props) {
  const { geometry, material } = useMemo(() => {
    const ppm = 150;
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(width * ppm);
    canvas.height = Math.round(height * ppm);
    const g = canvas.getContext('2d')!;
    const size = canvas.height * 0.72;
    g.font = `600 ${size}px Georgia, 'Times New Roman', serif`;
    g.textBaseline = 'middle';
    g.fillStyle = color;
    const gap = size * spacing;
    const widths = Array.from(text, (ch) => g.measureText(ch).width);
    const total = widths.reduce((a, b) => a + b, 0) + gap * (text.length - 1);
    const scale = Math.min(1, (canvas.width * 0.96) / total);
    g.save();
    g.translate(canvas.width / 2, canvas.height / 2);
    g.scale(scale, 1);
    let x = -total / 2;
    Array.from(text).forEach((ch, i) => {
      g.fillText(ch, x, 2);
      x += widths[i] + gap;
    });
    g.restore();
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
    return {
      geometry: new THREE.PlaneGeometry(width, height),
      material: new THREE.MeshStandardMaterial({ map: texture, transparent: true, alphaTest: 0.35, roughness: 0.9 }),
    };
  }, [text, width, height, color, spacing]);

  return <mesh geometry={geometry} material={material} position={position} rotation={[0, rotY, 0]} />;
}
