/**
 * Wire protocol between the browser client and the game server (Socket.IO).
 *
 * Movement is client-authoritative: each client simulates its own avatar and
 * reports it; the server validates, stores and relays. Positions travel as
 * compact tuples, not objects, because they are sent many times per second.
 */

/** [x, y, z, yaw, anim] — position in metres, yaw in radians, anim = ANIM value. */
export type StateTuple = [x: number, y: number, z: number, yaw: number, anim: number];

/** [id, x, y, z, yaw, anim] */
export type SnapshotEntry = [id: number, x: number, y: number, z: number, yaw: number, anim: number];

export interface PlayerInfo {
  /** Short numeric id, unique for the lifetime of the server process. */
  id: number;
  name: string;
  /** Seed for the avatar's appearance (colours), derived on the server. */
  look: number;
  s: StateTuple;
}

export interface ChatMessage {
  id: number;
  /** Sender's player id. */
  from: number;
  name: string;
  text: string;
  /** Unix epoch milliseconds. */
  t: number;
}

export interface Snapshot {
  /** Server clock in milliseconds (monotonic, starts near zero). */
  t: number;
  /** Only players whose state changed since the last snapshot, plus periodic keyframes. */
  s: SnapshotEntry[];
}

export interface ServerConfig {
  snapshotHz: number;
  interestRadius: number;
  room: string;
}

export interface JoinRequest {
  name: string;
  s?: StateTuple;
  attempt?: string;
  invite?: string;
  resume?: string;
}

export interface PartyState {
  host: number;
  expires: number;
  remaining: number;
  /** Disconnected members whose private seat is still held. */
  away?: number;
  members: Array<{ id: number; x: number; z: number; found?: string }>;
  photo?: { by: number; request: string; accepted: number[] };
}

export type PartyAction =
  | { type: 'invite'; seats: number }
  | { type: 'leave' | 'wave' | 'pose' }
  | { type: 'discover'; stop: string }
  | { type: 'accept' | 'cancel' | 'capture'; request: string };
export type PartyAck = { ok: true; invite?: string; resume?: string; accepted?: number[] } | { ok: false; error: string };

export type JoinAck =
  | {
      ok: true;
      self: PlayerInfo;
      resume?: string;
      /** Everyone already in the room. */
      players: PlayerInfo[];
      /** Recent chat so late joiners have context. */
      chat: ChatMessage[];
      serverTime: number;
      config: ServerConfig;
    }
  | { ok: false; error: string };

export type ChatAck = { ok: true } | { ok: false; error: 'not-joined' | 'empty' | 'rate-limited' };

export interface Presence {
  /** Older servers ignore invitations and would silently join the public room. */
  groups?: boolean;
  /** Players currently in the world, across all rooms. */
  online: number;
}

export interface ServerToClientEvents {
  party: (party: PartyState | null) => void;
  wave: (id: number) => void;
  rub: (id: number) => void;
  /** Sent to every connected socket, including those still on the entry screen. */
  presence: (presence: Presence) => void;
  'player:join': (player: PlayerInfo) => void;
  'player:leave': (payload: { id: number }) => void;
  snapshot: (snapshot: Snapshot) => void;
  chat: (message: ChatMessage) => void;
}

export interface ClientToServerEvents {
  party: (action: PartyAction & { eventId?: number }, ack: (response: PartyAck) => void) => void;
  join: (payload: JoinRequest, ack: (result: JoinAck) => void) => void;
  state: (state: StateTuple) => void;
  chat: (payload: { text: string }, ack: (result: ChatAck) => void) => void;
}

/*
 * Extension notes
 * ---------------
 * Proximity voice: add `rtc:signal` events in both directions that relay WebRTC
 * offers/answers/ICE candidates between two player ids. The server already knows
 * who is near whom (see server/SpatialGrid.ts), which is the list a voice layer
 * needs to decide which peers to connect.
 */
