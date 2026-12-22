import { io, type Socket } from 'socket.io-client';
import { NET } from '../../shared/constants';
import type {
  ChatAck,
  ChatMessage,
  ClientToServerEvents,
  JoinAck,
  PartyAction,
  PartyAck,
  PlayerInfo,
  ServerToClientEvents,
  StateTuple,
} from '../../shared/protocol';
import { fallbackName, hashString, sanitizeName } from '../../shared/sanitize';
import { useChat } from '../state/chat';
import { usePlayers } from '../state/players';
import { useSession } from '../state/session';
import { createRemoteView, SnapshotBuffer, type RemoteView } from './SnapshotBuffer';

type GameSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

export interface RemotePlayer {
  id: number;
  name: string;
  look: number;
  buffer: SnapshotBuffer;
  /** Interpolated state for the current frame; refreshed by `update()`. */
  view: RemoteView;
  /** False until at least one state has been received. */
  visible: boolean;
  /** Local time (performance.now) of the last update from the server. */
  lastUpdate: number;
}

/** No movement updates for this long means the player is out of range; hide them. */
const STALE_MS = 3500;

/**
 * Client side of the multiplayer protocol.
 *
 * Owns the socket, the list of remote players and their interpolation buffers.
 * It is deliberately independent of React and of the renderer: rarely-changing
 * facts (who is here, chat, connection state) are pushed into the stores, and
 * per-frame positions are read straight from `remotes` by the render loop.
 */
export class NetworkClient {
  readonly rubs = new Map<number, number>();
  private solo = false;
  private groupsSupported?: boolean;
  readonly remotes = new Map<number, RemotePlayer>();
  private socket: GameSocket | null = null;
  /** Name to (re)join with. Set once the player has entered the campus. */
  private pendingName: string | null = null;
  private currentState: StateTuple | null = null;
  private lastSent: StateTuple | null = null;
  private lastSentAt = -Infinity;
  private clockOffset = 0;
  private hasClock = false;
  private snapshotIntervalMs = 1000 / NET.snapshotHz;
  private joining = false;
  private failures = 0;
  private eventId = 0;
  private generation = 0;
  private attempt = '';
  private resume?: string;
  private retry?: ReturnType<typeof setTimeout>;
  readonly waves = new Map<number, number>();
  /** True when the next successful join should be announced in chat (after an outage). */
  private announceReconnect = false;

  /** Opens the connection. Safe to call more than once. */
  connect(): void {
    if (this.socket) return;
    const url = (import.meta.env.VITE_SERVER_URL as string | undefined) || undefined;
    const options = {
      transports: ['websocket', 'polling'],
      tryAllTransports: true,
      reconnectionDelay: 800,
      reconnectionDelayMax: 4000,
      timeout: 6000,
    };
    const socket: GameSocket = url ? io(url, options) : io(options);
    this.socket = socket;
    const session = () => useSession.getState();

    socket.on('connect', () => {
      this.failures = 0;
      session().set({ connection: this.solo ? 'offline' : 'online' });
      if (this.pendingName) void this.join();
    });
    socket.on('disconnect', () => {
      this.groupsSupported = undefined;
      this.generation++;
      this.joining = false;
      clearTimeout(this.retry);
      session().set({ party: null });
      const wasJoined = session().joined;
      session().set({ connection: 'offline', joined: false, selfId: null, online: null });
      this.clearRemotes();
      this.hasClock = false;
      if (wasJoined) {
        this.announceReconnect = true;
        useChat.getState().push({ kind: 'system', text: 'Connection lost. Reconnecting…' });
      }
    });
    socket.on('connect_error', () => {
      if (!socket.active) return;
      session().set({ connection: 'offline' });
    });

    socket.on('party', (party) => session().set({ party }));
    socket.on('rub', (id) => {
      if (this.remotes.has(id)) this.rubs.set(id, performance.now() + 1400);
    });
    socket.on('wave', (id) => this.waves.set(id, performance.now() + 2000));
    socket.on('presence', ({ online, groups }) => {
      const first = this.groupsSupported === undefined;
      this.groupsSupported = groups === true;
      session().set({ online });
      if (first && this.pendingName && (session().invitation || this.resume)) void this.join();
    });

    socket.on('player:join', (info) => {
      this.addRemote(info, this.serverNow());
      useChat.getState().push({ kind: 'system', text: `${info.name} joined the campus` });
    });

    socket.on('player:leave', ({ id }) => {
      const remote = this.remotes.get(id);
      if (!remote) return;
      this.remotes.delete(id);
      this.rubs.delete(id);
      this.waves.delete(id);
      usePlayers.getState().remove(id);
      useChat.getState().push({ kind: 'system', text: `${remote.name} left` });
    });

    socket.on('snapshot', (snapshot) => {
      const now = performance.now();
      this.syncClock(snapshot.t, now);
      for (const e of snapshot.s) {
        const remote = this.remotes.get(e[0]);
        if (!remote) continue;
        remote.buffer.push({ t: snapshot.t, x: e[1], y: e[2], z: e[3], yaw: e[4], anim: e[5] }, this.snapshotIntervalMs);
        remote.lastUpdate = now;
      }
    });

    socket.on('chat', (message) => this.showChat(message));
  }

  /**
   * Called when the player presses "Enter Campus". Resolves with the name the
   * player ended up with. If the server cannot be reached the player still
   * enters, alone, and is joined automatically once the connection comes back.
   */
  async enter(requestedName: string, initial: StateTuple | null): Promise<{ online: boolean; name: string }> {
    const name = sanitizeName(requestedName) || fallbackName(Math.random() * 9000);
    this.pendingName = name;
    this.currentState = initial;
    useSession.getState().set({ username: name, look: hashString(name) });
    this.connect();
    if (this.socket?.connected) {
      const ok = await this.join();
      if (!ok) this.announceReconnect = true;
      return { online: ok, name: useSession.getState().username };
    }
    this.announceReconnect = true;
    return { online: false, name };
  }

  private join(): Promise<boolean> {
    const socket = this.socket;
    const name = this.pendingName;
    if (!socket || !name || this.joining || this.solo) return Promise.resolve(false);
    if (useSession.getState().inviteError || useSession.getState().joined) return Promise.resolve(false);
    // A previous server version accepts every join as a public one. Wait
    // for its initial presence before sending any private link or seat.
    if ((useSession.getState().invitation || this.resume) && !this.groupsSupported) {
      if (this.groupsSupported === false) useSession.getState().set({ inviteError: true });
      return Promise.resolve(false);
    }
    const generation = this.generation;
    this.attempt ||= Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-');
    this.joining = true;
    return new Promise((resolve) => {
      const invite = useSession.getState().invitation ?? undefined;
      const payload = { name, s: this.currentState ?? undefined, attempt: this.attempt, invite, resume: this.resume };
      socket.timeout(5000).emit('join', payload, (err: Error | null, ack: JoinAck) => {
        if (generation !== this.generation) return resolve(false);
        this.joining = false;
        if (err || !ack || !ack.ok) {
          if (ack && !ack.ok && ack.error === 'invitation-unavailable') {
            useSession.getState().set({ inviteError: true });
          } else if (++this.failures < 5) {
            this.retry = setTimeout(() => void this.join(), 800 * this.failures + Math.random() * 400);
          } else {
            useSession.getState().set({ connection: 'offline' });
          }
          resolve(false);
          return;
        }
        const now = performance.now();
        this.failures = 0;
        performance.mark('campus:joined');
        this.resume = ack.resume;
        if (invite) history.replaceState(null, '', location.pathname + location.search);
        const prevRoom = useSession.getState().room;
        if (prevRoom && prevRoom !== ack.config.room) useChat.getState().clear();
        useSession.getState().set({ room: ack.config.room, invitation: null, selfId: ack.self.id });
        this.clockOffset = ack.serverTime - now;
        this.hasClock = true;
        this.snapshotIntervalMs = 1000 / (ack.config.snapshotHz || NET.snapshotHz);
        this.lastSent = null;
        this.clearRemotes();
        for (const info of ack.players) this.addRemote(info, ack.serverTime);
        for (const message of ack.chat) this.showChat(message);
        useSession.getState().set({ joined: true, selfId: ack.self.id, username: ack.self.name, look: ack.self.look, connection: 'online' });
        if (this.announceReconnect) useChat.getState().push({ kind: 'system', text: 'Connected. Other players can see you now.' });
        this.announceReconnect = false;
        resolve(true);
      });
    });
  }

  staySolo() {
    this.solo = true;
    this.resume = undefined;
    history.replaceState(null, '', location.pathname + location.search);
    useSession.getState().set({ invitation: null, inviteLink: '', inviteError: false, connection: 'offline' });
  }

  retryConnection() {
    this.solo = false;
    this.failures = 0;
    clearTimeout(this.retry);
    if (this.socket?.connected) void this.join();
    else this.socket?.connect();
  }

  joinPublic() {
    this.solo = false;
    this.resume = undefined;
    this.attempt = '';
    history.replaceState(null, '', location.pathname + location.search);
    useSession.getState().set({ inviteError: false, invitation: null, inviteLink: '' });
    void this.join();
  }

  async party(action: PartyAction): Promise<PartyAck> {
    const socket = this.socket;
    if (!socket?.connected || !useSession.getState().joined) return { ok: false, error: 'Waiting for multiplayer…' };
    if (this.groupsSupported === false) return { ok: false, error: 'The campus server is updating. Try again later.' };
    const generation = this.generation;
    const message = { ...action, eventId: ++this.eventId };
    return new Promise((resolve) => {
      const send = (retry: boolean) =>
        socket.timeout(2500).emit('party', message, (err: Error | null, ack: PartyAck) => {
          if (err && retry && generation === this.generation && socket.connected) {
            send(false);
            return;
          }
          if (err || !ack || this.generation !== generation) return resolve({ ok: false, error: 'Connection changed. Try again.' });
          if (ack.ok && action.type === 'invite') this.resume = ack.resume;
          if (ack.ok && action.type === 'leave') {
            this.resume = undefined;
            useSession.getState().set({ inviteLink: '' });
          }
          resolve(ack);
        });
      send(true);
    });
  }

  private addRemote(info: PlayerInfo, serverTime: number): void {
    if (info.id === useSession.getState().selfId) return;
    const buffer = new SnapshotBuffer();
    buffer.push({ t: serverTime, x: info.s[0], y: info.s[1], z: info.s[2], yaw: info.s[3], anim: info.s[4] });
    this.remotes.set(info.id, {
      id: info.id,
      name: info.name,
      look: info.look,
      buffer,
      view: createRemoteView(),
      visible: false,
      lastUpdate: performance.now(),
    });
    usePlayers.getState().add({ id: info.id, name: info.name, look: info.look });
  }

  private clearRemotes(): void {
    this.rubs.clear();
    this.waves.clear();
    this.remotes.clear();
    usePlayers.getState().setRoster([]);
  }

  private showChat(message: ChatMessage): void {
    useChat.getState().push({
      key: `m-${message.id}-${message.t}`,
      kind: 'user',
      from: message.from,
      name: message.name,
      text: message.text,
      self: message.from === useSession.getState().selfId,
    });
  }

  /**
   * Estimates (server clock - local clock) from snapshot arrival times. The
   * estimate is smoothed so one late packet does not shift every avatar.
   */
  private syncClock(serverTime: number, now: number): void {
    const sample = serverTime - now;
    if (!this.hasClock || Math.abs(sample - this.clockOffset) > 400) {
      this.clockOffset = sample;
      this.hasClock = true;
    } else {
      this.clockOffset += (sample - this.clockOffset) * 0.08;
    }
  }

  /** Current server time as best known locally. */
  serverNow(): number {
    return performance.now() + this.clockOffset;
  }

  /** Reports the local player's state. Throttled, and skipped when nothing changed. */
  sendState(x: number, y: number, z: number, yaw: number, anim: number): void {
    const state: StateTuple = [Math.round(x * 100) / 100, Math.round(y * 100) / 100, Math.round(z * 100) / 100, Math.round(yaw * 1000) / 1000, anim];
    this.currentState = state;
    const socket = this.socket;
    if (!socket?.connected || !useSession.getState().joined) return;
    const now = performance.now();
    if (now - this.lastSentAt < 1000 / NET.clientSendHz) return;
    const prev = this.lastSent;
    const changed =
      !prev || prev[0] !== state[0] || prev[1] !== state[1] || prev[2] !== state[2] || prev[4] !== state[4] || Math.abs(prev[3] - state[3]) > 0.01;
    if (!changed && now - this.lastSentAt < NET.keyframeMs) return;
    socket.volatile.emit('state', state);
    this.lastSent = state;
    this.lastSentAt = now;
  }

  sendChat(text: string): Promise<ChatAck> {
    const socket = this.socket;
    if (!socket?.connected || !useSession.getState().joined) return Promise.resolve({ ok: false, error: 'not-joined' });
    return new Promise((resolve) => {
      socket.timeout(4000).emit('chat', { text }, (err: Error | null, ack: ChatAck) => {
        resolve(err || !ack ? { ok: false, error: 'not-joined' } : ack);
      });
    });
  }

  /** Advances every remote player's interpolated view. Call once per frame. */
  update(now: number = performance.now()): void {
    const renderTime = now + this.clockOffset - NET.interpolationDelayMs;
    for (const remote of this.remotes.values()) {
      const has = remote.buffer.sample(renderTime, remote.view);
      remote.visible = has && now - remote.lastUpdate < STALE_MS;
    }
  }

  /** Plain snapshot of displayed remote players, for the debug API and tests. */
  remoteStates(): Array<{ id: number; name: string; visible: boolean } & RemoteView> {
    return Array.from(this.remotes.values(), (r) => ({ id: r.id, name: r.name, visible: r.visible, ...r.view }));
  }

  dispose(): void {
    clearTimeout(this.retry);
    this.socket?.disconnect();
    this.socket = null;
    this.clearRemotes();
  }
}

export const net = new NetworkClient();

if (import.meta.hot) {
  import.meta.hot.dispose(() => net.dispose());
}
