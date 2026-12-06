import type { Quality } from '../state/settings';

export interface QualityPreset {
  /** Upper bound for the canvas pixel ratio. */
  maxDpr: number;
  /** Shadow map resolution in pixels; 0 disables real-time shadows. */
  shadowMapSize: number;
  /** Half-width of the area around the player that receives shadows, metres. */
  shadowRadius: number;
  /** Distance at which haze has all but hidden the world, metres; nothing is drawn beyond it. */
  viewDistance: number;
  /** Fraction of scattered vegetation that is created. */
  vegetation: number;
  /** Distance beyond which props switch to their simplified form. */
  lodDistance: number;
  /** Distance beyond which small props are not drawn at all. */
  propDistance: number;
}

export const QUALITY: Record<Quality, QualityPreset> = {
  low: {
    maxDpr: 1,
    shadowMapSize: 0,
    shadowRadius: 0,
    viewDistance: 720,
    vegetation: 0.5,
    lodDistance: 70,
    propDistance: 110,
  },
  medium: {
    maxDpr: 1.5,
    shadowMapSize: 2048,
    shadowRadius: 95,
    viewDistance: 1300,
    vegetation: 0.8,
    lodDistance: 120,
    propDistance: 190,
  },
  high: {
    maxDpr: 2,
    shadowMapSize: 4096,
    shadowRadius: 140,
    viewDistance: 1900,
    vegetation: 1,
    lodDistance: 190,
    propDistance: 300,
  },
};
