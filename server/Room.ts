import { CHAT, NET, SPAWN } from '../shared/constants';
import type { PlayerInfo, Snapshot, SnapshotEntry, StateTuple } from '../shared/protocol';
import { hashString } from '../shared/sanitize';
import { ChatLog, RateLimiter } from './chat';
import { SpatialGrid } from './SpatialGrid';

export interface ServerPlayer {
  id: number;
  name: string;
  look: number;
  state: StateTuple;
  /** True when the state changed since it was last broadcast. */
  dirty: boolean;
  /** Server time the state was last included in a snapshot. */
  lastSentAt: number;
  chatLimiter: RateLimiter;
  /** Token bucket for incoming state messages. */
  stateTokens: number;
  stateTokensAt: number;
}

let nextPlayerId = 1;

/**
 * One shared world instance ("shard"). Holds the players in it and decides what
 * each of them needs to be told every tick. It knows nothing about sockets, so
 * it can be tested and reused with any transport.
 */
export class Room {
  readonly players = new Map<number, ServerPlayer>();
  readonly chat = new ChatLog();
  private readonly grid = new SpatialGrid<ServerPlayer>(64);
  private readonly names = new Set<string>();

  constructor(
    readonly id: string,
    readonly capacity: number = NET.roomCapacity,
    private readonly interestRadius: number = NET.interestRadius,
    private readonly keyframeMs: number = NET.keyframeMs,
  ) {}

  get size(): number {
    return this.players.size;
  }

  reserved = 0;

  get isFull(): boolean {
    return this.players.size + this.reserved >= this.capacity;
  }

  /** Returns `base`, or `base 2`, `base 3`, ... if that name is already used in this room. */
  uniqueName(base: string): string {
    if (!this.names.has(base.toLowerCase())) return base;
    for (let n = 2; n < 1000; n++) {
      const suffix = ` ${n}`;
      const candidate = Array.from(base).slice(0, 16 - suffix.length).join('').trimEnd() + suffix;
      if (!this.names.has(candidate.toLowerCase())) return candidate;
    }
    return `${base.slice(0, 8)} ${Date.now() % 100000}`;
  }

  add(name: string, initial: StateTuple | null, now: number): ServerPlayer {
    const id = nextPlayerId++;
    const player: ServerPlayer = {
      id,
      name,
      // Derived from the name alone so a player looks the same every time they join.
      look: hashString(name),
      state: initial ?? [SPAWN.x, 0, SPAWN.z, SPAWN.yaw, 0],
      dirty: true,
      lastSentAt: now,
      chatLimiter: new RateLimiter(CHAT.burst, CHAT.windowMs),
      stateTokens: NET.maxStateMessagesPerSecond,
      stateTokensAt: now,
    };
    this.players.set(id, player);
    this.names.add(name.toLowerCase());
    this.grid.set(player, player.state[0], player.state[2]);
    return player;
  }

  remove(player: ServerPlayer): void {
    if (!this.players.delete(player.id)) return;
    this.names.delete(player.name.toLowerCase());
    this.grid.delete(player);
  }

  /** Applies a validated state. Returns false when the message was dropped by the rate limit. */
  updateState(player: ServerPlayer, state: StateTuple, now: number): boolean {
    const rate = NET.maxStateMessagesPerSecond;
    player.stateTokens = Math.min(rate, player.stateTokens + ((now - player.stateTokensAt) / 1000) * rate);
    player.stateTokensAt = now;
    if (player.stateTokens < 1) return false;
    player.stateTokens -= 1;

    const prev = player.state;
    if (prev[0] !== state[0] || prev[1] !== state[1] || prev[2] !== state[2] || prev[3] !== state[3] || prev[4] !== state[4]) {
      player.state = state;
      player.dirty = true;
      this.grid.set(player, state[0], state[2]);
    }
    return true;
  }

  info(player: ServerPlayer): PlayerInfo {
    return { id: player.id, name: player.name, look: player.look, s: player.state };
  }

  others(player: ServerPlayer): PlayerInfo[] {
    const out: PlayerInfo[] = [];
    for (const p of this.players.values()) if (p !== player) out.push(this.info(p));
    return out;
  }

  /** Players within `radius` metres of `player`, excluding the player. */
  near(player: ServerPlayer, radius: number): ServerPlayer[] {
    return this.grid.within(player.state[0], player.state[2], radius).filter((p) => p !== player);
  }

  /**
   * Builds this tick's snapshots: for each player, the changed (or keyframe-due)
   * states of the other players inside their interest radius. Players with
   * nothing new to hear about get no message at all.
   */
  tick(now: number): Array<[recipient: ServerPlayer, snapshot: Snapshot]> {
    const fresh = new Set<ServerPlayer>();
    for (const p of this.players.values()) {
      if (p.dirty || now - p.lastSentAt >= this.keyframeMs) {
        fresh.add(p);
        p.dirty = false;
        p.lastSentAt = now;
      }
    }
    const out: Array<[ServerPlayer, Snapshot]> = [];
    if (fresh.size === 0 || this.players.size < 2) return out;

    for (const recipient of this.players.values()) {
      const entries: SnapshotEntry[] = [];
      this.grid.forEachWithin(recipient.state[0], recipient.state[2], this.interestRadius, (p) => {
        if (p !== recipient && fresh.has(p)) {
          const s = p.state;
          entries.push([p.id, s[0], s[1], s[2], s[3], s[4]]);
        }
      });
      if (entries.length) out.push([recipient, { t: now, s: entries }]);
    }
    return out;
  }
}
