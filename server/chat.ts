import { CHAT } from '../shared/constants';
import type { ChatMessage } from '../shared/protocol';

/** Sliding-window limiter: at most `burst` events per `windowMs`. */
export class RateLimiter {
  private stamps: number[] = [];

  constructor(
    private readonly burst: number,
    private readonly windowMs: number,
  ) {}

  allow(now: number): boolean {
    const cutoff = now - this.windowMs;
    while (this.stamps.length && this.stamps[0] <= cutoff) this.stamps.shift();
    if (this.stamps.length >= this.burst) return false;
    this.stamps.push(now);
    return true;
  }
}

/** Keeps the most recent messages so players who join later see context. */
export class ChatLog {
  private messages: ChatMessage[] = [];
  private nextId = 1;

  add(from: number, name: string, text: string, t = Date.now()): ChatMessage {
    const message: ChatMessage = { id: this.nextId++, from, name, text, t };
    this.messages.push(message);
    if (this.messages.length > CHAT.history) this.messages.shift();
    return message;
  }

  recent(): ChatMessage[] {
    return this.messages.slice();
  }
}
