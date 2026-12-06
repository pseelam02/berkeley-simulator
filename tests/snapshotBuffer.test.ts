import { describe, expect, it } from 'vitest';
import { ANIM, NET } from '../shared/constants';
import { createRemoteView, SnapshotBuffer } from '../src/net/SnapshotBuffer';

const sample = (t: number, x: number, z = 0, yaw = 0, anim: number = ANIM.walk, y = 0) => ({ t, x, y, z, yaw, anim });

describe('SnapshotBuffer', () => {
  it('returns nothing until a state has arrived', () => {
    expect(new SnapshotBuffer().sample(0, createRemoteView())).toBe(false);
  });

  it('interpolates position between two states', () => {
    const buffer = new SnapshotBuffer();
    buffer.push(sample(1000, 0));
    buffer.push(sample(1066, 6.6));
    const view = createRemoteView();
    expect(buffer.sample(1033, view)).toBe(true);
    expect(view.x).toBeCloseTo(3.3, 5);
    expect(view.speed).toBeCloseTo(100, 0); // 6.6 m in 66 ms
  });

  it('turns the short way round when yaw wraps', () => {
    const buffer = new SnapshotBuffer();
    buffer.push(sample(0, 0, 0, 3.0));
    buffer.push(sample(100, 0.1, 0, -3.0));
    const view = createRemoteView();
    buffer.sample(50, view);
    // Half way between 3.0 and -3.0 through pi, not through zero.
    expect(Math.abs(view.yaw)).toBeGreaterThan(3.0);
  });

  it('ignores late and duplicate packets', () => {
    const buffer = new SnapshotBuffer();
    buffer.push(sample(100, 1));
    buffer.push(sample(200, 2));
    buffer.push(sample(150, 99));
    buffer.push(sample(200, 99));
    expect(buffer.length).toBe(2);
  });

  it('does not drift across the silence while a player stood still', () => {
    const buffer = new SnapshotBuffer();
    const interval = 1000 / NET.snapshotHz;
    buffer.push(sample(0, 5, 0, 0, ANIM.idle), interval);
    // Two seconds later the player starts walking.
    buffer.push(sample(2000, 5.4, 0, 0, ANIM.walk), interval);
    const view = createRemoteView();
    buffer.sample(1000, view);
    expect(view.x).toBeCloseTo(5, 5); // still at the old spot half way through the gap
    buffer.sample(2000 - interval / 2, view);
    expect(view.x).toBeGreaterThan(5);
    expect(view.x).toBeLessThan(5.4);
  });

  it('extrapolates briefly when updates stall, then holds', () => {
    const buffer = new SnapshotBuffer();
    buffer.push(sample(0, 0));
    buffer.push(sample(100, 1)); // 10 m/s along x
    const view = createRemoteView();
    buffer.sample(150, view);
    expect(view.x).toBeCloseTo(1.5, 5);
    buffer.sample(100 + NET.maxExtrapolationMs * 2, view);
    expect(view.x).toBeCloseTo(1 + (10 * NET.maxExtrapolationMs) / 1000, 5); // capped
    buffer.sample(100 + NET.maxExtrapolationMs * 10, view);
    expect(view.x).toBeCloseTo(1, 5); // gave up: back to the last known position
    expect(view.speed).toBe(0);
  });

  it('never extrapolates a player who was standing still', () => {
    const buffer = new SnapshotBuffer();
    buffer.push(sample(0, 0, 0, 0, ANIM.walk));
    buffer.push(sample(100, 1, 0, 0, ANIM.idle));
    const view = createRemoteView();
    buffer.sample(160, view);
    expect(view.x).toBe(1);
  });

  it('jumps instead of sliding across a teleport', () => {
    const buffer = new SnapshotBuffer();
    buffer.push(sample(0, 0));
    buffer.push(sample(66, NET.teleportDistance * 5));
    const view = createRemoteView();
    buffer.sample(20, view);
    expect(view.x).toBe(0);
    buffer.sample(50, view);
    expect(view.x).toBe(NET.teleportDistance * 5);
  });

  it('keeps a bounded history', () => {
    const buffer = new SnapshotBuffer();
    for (let i = 0; i < 500; i++) buffer.push(sample(i * 66, i));
    expect(buffer.length).toBeLessThanOrEqual(40);
    const view = createRemoteView();
    buffer.sample(499 * 66 - 33, view);
    expect(view.x).toBeCloseTo(498.5, 3);
  });
});
