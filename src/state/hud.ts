import { create } from 'zustand';

interface HudState {
  /** Name of the place the player is standing in. */
  location: string;
  pointerLocked: boolean;
  mapExpanded: boolean;
  controlsVisible: boolean;
  settingsOpen: boolean;
  set: (patch: Partial<Omit<HudState, 'set'>>) => void;
}

export const useHud = create<HudState>()((set) => ({
  location: 'Sproul Plaza',
  pointerLocked: false,
  mapExpanded: false,
  controlsVisible: true,
  settingsOpen: false,
  set: (patch) => set(patch),
}));
