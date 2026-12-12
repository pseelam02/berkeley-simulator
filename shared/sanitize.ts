import { ANIM, CHAT, NAME, WORLD } from './constants';
import type { StateTuple } from './protocol';

// Unicode property classes are used instead of literal code points so this
// file contains only plain ASCII.
/** Anything that is not a letter, digit or one of a few safe punctuation marks. */
const NAME_DISALLOWED = /[^\p{L}\p{N} _.\-']/gu;
/** Control characters, line/paragraph separators and bidirectional overrides. */
const CHAT_DISALLOWED = /[\p{Cc}\p{Zl}\p{Zp}\p{Bidi_Control}]/gu;
/** Matches when the text contains at least one character a reader would actually see. */
const HAS_VISIBLE = /[^\p{Default_Ignorable_Code_Point}\s]/u;

/**
 * Cleans a requested username. Returns '' when nothing usable is left, so the
 * caller can substitute a generated name.
 */
export function sanitizeName(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  let name = raw.slice(0, 200).normalize('NFKC').replace(NAME_DISALLOWED, '');
  name = name.replace(/\s+/g, ' ').trim();
  name = Array.from(name).slice(0, NAME.maxLength).join('').trim();
  return Array.from(name).length >= NAME.minLength ? name : '';
}

export function fallbackName(seed: number): string {
  return `Bear${1000 + (Math.abs(Math.floor(seed)) % 9000)}`;
}

/** Cleans a chat message. Returns '' when the message is empty after cleaning. */
export function sanitizeChat(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const text = raw
    .slice(0, CHAT.maxLength * 4)
    .normalize('NFC')
    .replace(CHAT_DISALLOWED, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!HAS_VISIBLE.test(text)) return '';
  return Array.from(text).slice(0, CHAT.maxLength).join('');
}

const round2 = (v: number) => Math.round(v * 100) / 100;
const round3 = (v: number) => Math.round(v * 1000) / 1000;

/** Validates a state tuple received from the network. Returns null when it is malformed. */
export function parseState(raw: unknown): StateTuple | null {
  if (!Array.isArray(raw) || raw.length < 5) return null;
  for (let i = 0; i < 5; i++) {
    if (typeof raw[i] !== 'number' || !Number.isFinite(raw[i])) return null;
  }
  const { playable, minY, maxY } = WORLD;
  const pad = 2;
  const x = Math.min(playable.maxX + pad, Math.max(playable.minX - pad, raw[0]));
  const y = Math.min(maxY, Math.max(minY, raw[1]));
  const z = Math.min(playable.maxZ + pad, Math.max(playable.minZ - pad, raw[2]));
  let yaw = raw[3] % (Math.PI * 2);
  if (yaw > Math.PI) yaw -= Math.PI * 2;
  if (yaw < -Math.PI) yaw += Math.PI * 2;
  const anim = Math.min(ANIM.bike, Math.max(0, Math.round(raw[4])));
  return [round2(x), round2(y), round2(z), round3(yaw), anim];
}

/** FNV-1a, 32-bit. Used to derive a stable avatar appearance from a name. */
export function hashString(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}
