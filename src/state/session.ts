import { create } from 'zustand';

export type Phase = 'entry' | 'playing';
export type Connection = 'connecting' | 'online' | 'offline';

interface SessionState {
  phase: Phase;
  /** Name shown above the local avatar (as accepted by the server once joined). */
  username: string;
  connection: Connection;
  /** True once the server has accepted this client into a room. */
  joined: boolean;
  selfId: number | null;
  /** Appearance seed for the local avatar. */
  look: number;
  /** Players in the world across all rooms, as last reported by the server. */
  online: number | null;
  /** True once the 3D world has finished building and rendered a frame. */
  worldReady: boolean;
  set: (patch: Partial<Omit<SessionState, 'set'>>) => void;
}

export const useSession = create<SessionState>()((set) => ({
  phase: 'entry',
  username: '',
  connection: 'connecting',
  joined: false,
  selfId: null,
  look: 1,
  online: null,
  worldReady: false,
  set: (patch) => set(patch),
}));
