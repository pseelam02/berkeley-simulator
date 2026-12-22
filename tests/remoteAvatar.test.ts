import { describe, expect, it, vi } from 'vitest';
import { Color, Matrix4, Vector3 } from 'three';
import { AvatarRig } from '../src/game/player/AvatarRig';
import { distantAvatar, shouldSimplifyAvatar } from '../src/game/remote/DistantAvatar';

describe('distant players', () => {
  it('keeps near detail and uses a hysteresis band in screen space', () => {
    expect(shouldSimplifyAvatar('low', 39, 40, false)).toBe(true);
    expect(shouldSimplifyAvatar('low', 42, 40, true)).toBe(true);
    expect(shouldSimplifyAvatar('low', 42, 40, false)).toBe(false);
    expect(shouldSimplifyAvatar('low', 49, 40, true)).toBe(false);
    expect(shouldSimplifyAvatar('high', 30, 40, false)).toBe(false);
    expect(shouldSimplifyAvatar('high', 10, 10, true)).toBe(false);
  });

  it('uses the real rig colors, animation and bicycle in one bounded draw', () => {
    // The emblem and blob only need a canvas in the detailed model.
    vi.stubGlobal('document', {
      createElement: () => ({
        getContext: () => ({ fillText() {}, fillRect() {}, createRadialGradient: () => ({ addColorStop() {} }) }),
      }),
    });
    try {
      const rig = new AvatarRig(471);
      const model = distantAvatar(rig.root);
      const { mesh } = model;
      const pose = (bike: boolean) => {
        rig.update(0.1, { speed: 4, grounded: true, verticalSpeed: 0, bike });
        model.update(bike);
        return (mesh.count * mesh.geometry.index!.count) / 3;
      };
      const pedestrian = pose(false);
      expect(pedestrian).toBeGreaterThan(100);
      expect(pedestrian).toBeLessThan(300);
      const before = mesh.instanceMatrix.array.slice();
      pose(false);
      expect(mesh.instanceMatrix.array).not.toEqual(before);
      const color = new Color();
      const palette = new Set<number>();
      for (let i = 0; i < mesh.count; i++) {
        mesh.getColorAt(i, color);
        palette.add(color.getHex());
      }
      expect(palette.size).toBeGreaterThanOrEqual(5);
      const rider = pose(true);
      expect(rider).toBeGreaterThan(pedestrian);
      expect(rider).toBeLessThan(650);
      const matrix = new Matrix4();
      const point = new Vector3();
      for (let i = 0; i < mesh.count; i++) {
        mesh.getMatrixAt(i, matrix);
        expect(mesh.boundingSphere!.containsPoint(point.setFromMatrixPosition(matrix))).toBe(true);
      }
      expect(pose(false)).toBe(pedestrian);
      mesh.dispose();
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
