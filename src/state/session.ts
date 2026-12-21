import type { PartyState } from '../../shared/protocol';
import { create } from 'zustand';

export type Phase = 'entry' | 'playing';
export type Connection = 'connecting' | 'online' | 'offline';

interface SessionState {
  phase: Phase;
  party: PartyState | null;
  inviteError: boolean;
  room: string | null;
  invitation: string | null;
  inviteLink: string;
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
  dataReady: boolean;
  loadFailed: boolean;
  set: (patch: Partial<Omit<SessionState, 'set'>>) => void;
}

export const useSession = create<SessionState>()((set) => ({
  phase: 'entry',
  party: null,
  inviteLink: '',
  room: null,
  inviteError: false,
  invitation:
    typeof location === 'undefined' || import.meta.env.VITE_FRIENDS === 'off' ? null : new URLSearchParams(location.hash.slice(1)).get('invite'),
  username: '',
  connection: 'connecting',
  joined: false,
  selfId: null,
  look: 1,
  online: null,
  worldReady: false,
  dataReady: false,
  loadFailed: false,
  set: (patch) => set(patch),
}));
