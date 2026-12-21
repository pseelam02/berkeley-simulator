import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type Quality = 'low' | 'medium' | 'high';

interface SettingsState {
  quality: Quality;
  /** Mouse-look multiplier; 1 is the default feel. */
  sensitivity: number;
  invertY: boolean;
  reducedMotion: boolean;
  showFps: boolean;
  setQuality: (quality: Quality) => void;
  setSensitivity: (sensitivity: number) => void;
  setInvertY: (invertY: boolean) => void;
  setShowFps: (showFps: boolean) => void;
}

function defaultQuality(): Quality {
  if (typeof navigator === 'undefined') return 'medium';
  const cores = navigator.hardwareConcurrency ?? 4;
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8;
  if (navigator.maxTouchPoints > 0 || cores <= 4 || memory <= 4) return 'low';
  return 'medium';
}

export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      quality: defaultQuality(),
      sensitivity: 1,
      invertY: false,
      reducedMotion: typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
      showFps: false,
      setQuality: (quality) => set({ quality }),
      setSensitivity: (sensitivity) => set({ sensitivity: Math.min(3, Math.max(0.2, sensitivity)) }),
      setInvertY: (invertY) => set({ invertY }),
      setShowFps: (showFps) => set({ showFps }),
    }),
    { name: 'berkeley-sim:settings', version: 1 },
  ),
);
