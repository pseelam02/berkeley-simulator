import { ANIM, NET } from '../../shared/constants';

export interface NetSample {
  /** Server time in milliseconds. */
  t: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  anim: number;
}

export interface RemoteView {
  x: number;
  y: number;
  z: number;
  yaw: number;
  anim: number;
  /** Horizontal speed in metres per second, derived from the samples. */
  speed: number;
  verticalSpeed: number;
}

export function createRemoteView(): RemoteView {
  return { x: 0, y: 0, z: 0, yaw: 0, anim: ANIM.idle, speed: 0, verticalSpeed: 0 };
}

function shortestAngle(from: number, to: number): number {
  let d = (to - from) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

const MAX_SAMPLES = 40;

/**
 * Time-ordered history of one remote player's states.
 *
 * Network updates arrive a few times a second and unevenly. Rendering each one
 * as it arrives would make other players stutter, so instead they are shown a
 * fixed delay in the past and blended between the two states that surround
 * that moment. If updates stall the motion continues briefly, then holds.
 */
export class SnapshotBuffer {
  private samples: NetSample[] = [];

  get length(): number {
    return this.samples.length;
  }

  get newestTime(): number {
    return this.samples.length ? this.samples[this.samples.length - 1].t : -Infinity;
  }

  push(sample: NetSample, expectedIntervalMs: number = 1000 / NET.snapshotHz): void {
    const last = this.samples[this.samples.length - 1];
    if (last) {
      if (sample.t <= last.t) return; // late or duplicate packet
      // The server stays silent about players who are standing still. When one
      // moves again, pin the old state to just before the new one; otherwise the
      // avatar would start drifting before the player actually moved.
      if (sample.t - last.t > expectedIntervalMs * 2.5) {
        this.samples.push({ ...last, t: sample.t - expectedIntervalMs });
      }
    }
    this.samples.push(sample);
    if (this.samples.length > MAX_SAMPLES) this.samples.splice(0, this.samples.length - MAX_SAMPLES);
  }

  /** Writes the state at `renderTime` into `out`. Returns false if nothing has been received yet. */
  sample(renderTime: number, out: RemoteView): boolean {
    const s = this.samples;
    const n = s.length;
    if (n === 0) return false;

    if (n === 1 || renderTime <= s[0].t) {
      this.copy(s[0], out);
      return true;
    }

    const last = s[n - 1];
    if (renderTime >= last.t) {
      const prev = s[n - 2];
      const span = last.t - prev.t;
      const overshoot = renderTime - last.t;
      const dist = Math.hypot(last.x - prev.x, last.y - prev.y, last.z - prev.z);
      const canExtrapolate = last.anim !== ANIM.idle && span > 0 && span < 400 && dist < NET.teleportDistance;
      if (!canExtrapolate || overshoot > NET.maxExtrapolationMs * 3) {
        this.copy(last, out);
        return true;
      }
      // Keep moving along the last known velocity, fading out over the window.
      const lead = Math.min(overshoot, NET.maxExtrapolationMs) / span;
      out.x = last.x + (last.x - prev.x) * lead;
      out.y = last.y + (last.y - prev.y) * lead;
      out.z = last.z + (last.z - prev.z) * lead;
      out.yaw = last.yaw;
      out.anim = last.anim;
      const fade = overshoot <= NET.maxExtrapolationMs ? 1 : 0;
      out.speed = (Math.hypot(last.x - prev.x, last.z - prev.z) / (span / 1000)) * fade;
      out.verticalSpeed = ((last.y - prev.y) / (span / 1000)) * fade;
      return true;
    }

    // Find the pair of samples around renderTime (searching from the newest end).
    let i = n - 2;
    while (i > 0 && s[i].t > renderTime) i--;
    const a = s[i];
    const b = s[i + 1];
    const span = b.t - a.t;
    const f = span > 0 ? (renderTime - a.t) / span : 1;
    if (Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) > NET.teleportDistance) {
      this.copy(f < 0.5 ? a : b, out); // a respawn or teleport: jump, do not slide
      return true;
    }
    out.x = a.x + (b.x - a.x) * f;
    out.y = a.y + (b.y - a.y) * f;
    out.z = a.z + (b.z - a.z) * f;
    out.yaw = a.yaw + shortestAngle(a.yaw, b.yaw) * f;
    out.anim = b.anim;
    const seconds = span / 1000;
    out.speed = seconds > 0 ? Math.hypot(b.x - a.x, b.z - a.z) / seconds : 0;
    out.verticalSpeed = seconds > 0 ? (b.y - a.y) / seconds : 0;
    return true;
  }

  private copy(from: NetSample, out: RemoteView): void {
    out.x = from.x;
    out.y = from.y;
    out.z = from.z;
    out.yaw = from.yaw;
    out.anim = from.anim;
    out.speed = 0;
    out.verticalSpeed = 0;
  }
}
