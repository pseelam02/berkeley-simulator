import { create } from 'zustand';

export interface Target {
  x: number;
  z: number;
  name: string;
  friend?: number;
}
interface HudState {
  panel: 'friends' | 'walk' | 'photo' | null;
  target: Target | null;
  touch: boolean;
  moved: boolean;
  /** Name of the place the player is standing in. */
  location: string;
  pointerLocked: boolean;
  mapExpanded: boolean;
  controlsVisible: boolean;
  settingsOpen: boolean;
  set: (patch: Partial<Omit<HudState, 'set'>>) => void;
}

export const useHud = create<HudState>()((set) => ({
  panel: null,
  target: null,
  moved: false,
  touch: typeof window !== 'undefined' && (navigator.maxTouchPoints > 0 || window.matchMedia('(pointer:coarse)').matches),
  location: 'Sproul Plaza',
  pointerLocked: false,
  mapExpanded: false,
  controlsVisible: false,
  settingsOpen: false,
  set: (patch) => set(patch),
}));
