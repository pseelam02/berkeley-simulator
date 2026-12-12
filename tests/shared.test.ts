import { describe, expect, it } from 'vitest';
import { SpatialGrid } from '../server/SpatialGrid';
import { RateLimiter } from '../server/chat';
import { Room } from '../server/Room';
import { CHAT, NAME, WORLD } from '../shared/constants';
import { fallbackName, hashString, parseState, sanitizeChat, sanitizeName } from '../shared/sanitize';

describe('sanitizeName', () => {
  it('keeps ordinary names, including non-Latin ones', () => {
    expect(sanitizeName('Oski')).toBe('Oski');
    expect(sanitizeName('José María')).toBe('José María');
    expect(sanitizeName('小熊')).toBe('小熊');
    expect(sanitizeName("O'Brien-Smith_2")).toBe("O'Brien-Smith_2");
  });

  it('strips markup, control characters and extra spaces', () => {
    expect(sanitizeName('<script>alert(1)</script>')).toBe('scriptalert1scri');
    expect(sanitizeName(`a${String.fromCharCode(0)}b${String.fromCharCode(0x200b)}c`)).toBe('abc');
    expect(sanitizeName('   Go    Bears   ')).toBe('Go Bears');
  });

  it('limits length and rejects names that are too short', () => {
    expect(Array.from(sanitizeName('x'.repeat(80)))).toHaveLength(NAME.maxLength);
    expect(sanitizeName('a')).toBe('');
    expect(sanitizeName('')).toBe('');
    expect(sanitizeName(undefined)).toBe('');
    expect(sanitizeName(42)).toBe('');
    expect(fallbackName(7)).toBe('Bear1007');
  });
});

describe('sanitizeChat', () => {
  it('collapses whitespace and removes control characters', () => {
    expect(sanitizeChat('  hi \n\t there  ')).toBe('hi there');
    expect(sanitizeChat(`a${String.fromCharCode(7)}b`)).toBe('a b');
  });

  it('removes text-direction overrides that could spoof other players', () => {
    const rtlOverride = String.fromCharCode(0x202e);
    expect(sanitizeChat(`safe${rtlOverride}evil`)).toBe('safe evil');
  });

  it('treats invisible-only messages as empty and caps length', () => {
    expect(sanitizeChat(String.fromCharCode(0x200b, 0x200b))).toBe('');
    expect(sanitizeChat('   ')).toBe('');
    expect(sanitizeChat(null)).toBe('');
    expect(Array.from(sanitizeChat('y'.repeat(999)))).toHaveLength(CHAT.maxLength);
  });

  it('keeps emoji and punctuation', () => {
    expect(sanitizeChat('Go Bears! 🐻💛')).toBe('Go Bears! 🐻💛');
  });
});

describe('parseState', () => {
  it('rounds and passes through valid states', () => {
    expect(parseState([1.23456, 2, -3.999, 0.12345, 1])).toEqual([1.23, 2, -4, 0.123, 1]);
  });

  it('rejects malformed input', () => {
    expect(parseState(null)).toBeNull();
    expect(parseState([1, 2, 3, 4])).toBeNull();
    expect(parseState([1, 2, '3', 4, 5])).toBeNull();
    expect(parseState([1, NaN, 3, 4, 0])).toBeNull();
  });

  it('clamps to the world and normalises yaw and animation', () => {
    const s = parseState([1e9, 1e9, -1e9, Math.PI * 3, 99])!;
    expect(s[0]).toBeLessThanOrEqual(WORLD.playable.maxX + 2);
    expect(s[1]).toBe(WORLD.maxY);
    expect(s[2]).toBeGreaterThanOrEqual(WORLD.playable.minZ - 2);
    expect(Math.abs(s[3])).toBeLessThanOrEqual(Math.PI + 0.001);
    expect(s[4]).toBe(4);
  });
  it('accepts the bike animation state', () => {
    expect(parseState([0, 0, 0, 0, 4])![4]).toBe(4);
    expect(parseState([0, 0, 0, 0, -2])![4]).toBe(0);
  });
});

describe('hashString', () => {
  it('is stable and spreads similar names apart', () => {
    expect(hashString('Oski')).toBe(hashString('Oski'));
    expect(hashString('Oski')).not.toBe(hashString('Oskj'));
    expect(hashString('Oski')).toBeGreaterThanOrEqual(0);
  });
});

describe('SpatialGrid', () => {
  it('finds items by distance and follows them when they move', () => {
    const grid = new SpatialGrid<string>(64);
    grid.set('a', 0, 0);
    grid.set('b', 30, 0);
    grid.set('c', 500, 500);
    expect(grid.within(0, 0, 40).sort()).toEqual(['a', 'b']);
    expect(grid.within(0, 0, 10)).toEqual(['a']);
    grid.set('c', 5, 5);
    expect(grid.within(0, 0, 10).sort()).toEqual(['a', 'c']);
    grid.delete('a');
    expect(grid.within(0, 0, 10)).toEqual(['c']);
    expect(grid.size).toBe(2);
  });

  it('works across cell boundaries and negative coordinates', () => {
    const grid = new SpatialGrid<number>(64);
    grid.set(1, -63, -63);
    grid.set(2, -65, -65);
    expect(grid.within(-64, -64, 3).sort()).toEqual([1, 2]);
  });
});

describe('RateLimiter', () => {
  it('allows a burst, then recovers after the window', () => {
    const limiter = new RateLimiter(3, 1000);
    expect([limiter.allow(0), limiter.allow(10), limiter.allow(20), limiter.allow(30)]).toEqual([true, true, true, false]);
    expect(limiter.allow(1001)).toBe(true);
  });
});

describe('Room', () => {
  it('sends only changed players, then keyframes', () => {
    const room = new Room('test', 8, 1000, 1000);
    const a = room.add('A', [0, 0, 0, 0, 0], 0);
    const b = room.add('B', [5, 0, 5, 0, 0], 0);

    const first = room.tick(10);
    expect(first).toHaveLength(2); // both are new, so each hears about the other
    expect(room.tick(50)).toHaveLength(0); // nobody moved

    room.updateState(a, [1, 0, 0, 0, 1], 60);
    const moved = room.tick(70);
    expect(moved).toHaveLength(1);
    expect(moved[0][0]).toBe(b);
    expect(moved[0][1].s).toEqual([[a.id, 1, 0, 0, 0, 1]]);

    const keyframes = room.tick(1200);
    expect(keyframes.length).toBe(2);
  });

  it('drops state floods', () => {
    const room = new Room('flood', 8, 1000, 1000);
    const a = room.add('A', null, 0);
    let accepted = 0;
    for (let i = 0; i < 500; i++) if (room.updateState(a, [i * 0.01, 0, 0, 0, 1], 1)) accepted++;
    expect(accepted).toBeLessThan(60);
  });

  it('reports who is nearby', () => {
    const room = new Room('near', 8, 1000, 1000);
    const a = room.add('A', [0, 0, 0, 0, 0], 0);
    const b = room.add('B', [10, 0, 0, 0, 0], 0);
    room.add('C', [300, 0, 0, 0, 0], 0);
    expect(room.near(a, 25)).toEqual([b]);
  });
});
