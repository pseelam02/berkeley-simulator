import { create } from 'zustand';

export interface RosterEntry {
  id: number;
  name: string;
  look: number;
}

interface PlayersState {
  /** Other players in this room. Positions are not stored here; see net/NetworkClient. */
  roster: RosterEntry[];
  setRoster: (roster: RosterEntry[]) => void;
  add: (entry: RosterEntry) => void;
  remove: (id: number) => void;
}

export const usePlayers = create<PlayersState>()((set) => ({
  roster: [],
  setRoster: (roster) => set({ roster }),
  add: (entry) => set((s) => ({ roster: [...s.roster.filter((p) => p.id !== entry.id), entry] })),
  remove: (id) => set((s) => ({ roster: s.roster.filter((p) => p.id !== id) })),
}));
