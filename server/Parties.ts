import { randomUUID } from 'node:crypto';
import type { PartyAction, PartyState } from '../shared/protocol';
import type { Room, ServerPlayer } from './Room';

interface Seat {
  player: ServerPlayer;
  resume: string;
  awayUntil?: number;
  found?: string;
}

interface Group {
  room: Room;
  token: string;
  expires: number;
  remaining: number;
  seats: Seat[];
  photo?: PartyState['photo'];
  photoUntil?: number;
  lastPublished?: string;
}

export class Parties {
  private readonly groups = new Set<Group>();
  private readonly members = new Map<number, Group>();
  private readonly invites = new Map<string, Group>();
  private readonly returning = new Map<string, Group>();

  constructor(private send: (id: number, data: PartyState | null) => void) {}

  private add(group: Group, player: ServerPlayer) {
    const seat = { player, resume: randomUUID() };
    group.seats.push(seat);
    this.members.set(player.id, group);
    this.returning.set(seat.resume, group);
    return seat;
  }

  invite(room: Room, player: ServerPlayer, seats: number, now: number) {
    if (!Number.isInteger(seats) || seats < 1 || seats > 3) return;
    let group = this.members.get(player.id);
    if (group && group.seats[0].player !== player) return;
    const delta = seats - (group?.remaining ?? 0);
    if (room.size + room.reserved + delta > room.capacity || (group?.seats.length ?? 1) + seats > 4) return;
    if (!group) {
      group = { room, token: '', expires: 0, remaining: 0, seats: [] };
      this.add(group, player);
      this.groups.add(group);
    }
    this.invites.delete(group.token);
    room.reserved += delta;
    group.token = randomUUID();
    group.remaining = seats;
    group.expires = now + 600_000;
    this.invites.set(group.token, group);
    this.publish(group);
    return { invite: group.token, resume: group.seats[0].resume };
  }

  // Check and claim in the same synchronous server turn as Room.add.
  find(invite: string | undefined, resume: string | undefined, now: number) {
    if (resume) {
      const group = this.returning.get(resume);
      const seat = group?.seats.find((s) => s.resume === resume);
      if (!group || !seat?.awayUntil || now >= seat.awayUntil) return;
      return { group, seat };
    }
    const group = invite && this.invites.get(invite);
    if (group && group.expires > now && group.remaining > 0) {
      // A host's grace period may end just before the next maintenance tick.
      const hostAway = group.seats[0].awayUntil;
      if (hostAway === undefined || hostAway > now) return { group };
    }
  }

  claim({ group, seat }: { group: Group; seat?: Seat }, player: ServerPlayer) {
    group.room.reserved--;
    if (seat) {
      seat.player = player;
      seat.awayUntil = undefined;
      this.members.set(player.id, group);
    } else {
      group.remaining--;
      seat = this.add(group, player);
    }
    this.publish(group);
    return seat.resume;
  }

  leave(player: ServerPlayer, now?: number) {
    const group = this.members.get(player.id);
    if (!group) return;
    this.members.delete(player.id);
    const seat = group.seats.find((s) => s.player === player)!;
    group.photo = undefined;
    if (now !== undefined) {
      seat.awayUntil = now + 90_000;
      group.room.reserved++;
    } else {
      this.send(player.id, null);
      this.remove(group, seat);
    }
    this.publish(group);
  }

  private remove(group: Group, seat: Seat) {
    if (seat.awayUntil) group.room.reserved--;
    this.returning.delete(seat.resume);
    if (group.seats[0] === seat) this.expire(group);
    group.seats.splice(group.seats.indexOf(seat), 1);
    if (!group.seats.length) this.groups.delete(group);
  }

  private expire(group: Group) {
    this.invites.delete(group.token);
    group.room.reserved -= group.remaining;
    group.remaining = 0;
  }

  private expirePhoto(group: Group, now: number): void {
    const { photo } = group;
    if (!photo) return;
    if (now >= group.photoUntil! || group.seats.some((s) => photo.accepted.includes(s.player.id) && !atGlade(s.player))) {
      group.photo = undefined;
    }
  }

  // The browser's last roster can already be stale. Only the requester may
  // consume an active pose and only the confirmed IDs can appear on a card.
  capture(player: ServerPlayer, request: string, now: number): number[] | undefined {
    const group = this.members.get(player.id);
    if (!group || group.photo?.by !== player.id || group.photo.request !== request) return;
    this.expirePhoto(group, now);
    const accepted = group.photo?.accepted;
    group.photo = undefined;
    this.publish(group);
    return accepted && accepted.length > 1 ? accepted : undefined;
  }

  act(player: ServerPlayer, action: Exclude<PartyAction, { type: 'invite' }>, now: number) {
    const group = this.members.get(player.id);
    if (!group) return false;
    this.expirePhoto(group, now);
    if (action.type === 'discover' && ['speech', 'gate', 'wheeler', 'south', 'ball', 'glade'].includes(action.stop)) {
      group.seats.find((s) => s.player === player)!.found = action.stop;
    } else if (action.type === 'pose' && !group.photo && atGlade(player)) {
      group.photo = { by: player.id, request: randomUUID(), accepted: [player.id] };
      group.photoUntil = now + 45_000;
    } else if ('request' in action && group.photo && group.photo.request === action.request) {
      const photo = group.photo;
      if (action.type === 'accept' && atGlade(player)) {
        if (!photo.accepted.includes(player.id)) photo.accepted.push(player.id);
      } else if (action.type === 'cancel' && photo.accepted.includes(player.id)) {
        if (photo.by === player.id) group.photo = undefined;
        else photo.accepted = photo.accepted.filter((id) => id !== player.id);
      } else return false;
    } else return false;
    this.publish(group);
    return true;
  }

  tick(now: number) {
    for (const group of this.groups) {
      if (now >= group.expires && group.remaining) this.expire(group);
      for (const seat of [...group.seats]) {
        if (seat.awayUntil && now >= seat.awayUntil) this.remove(group, seat);
      }
      this.expirePhoto(group, now);
      this.publish(group, true);
    }
  }

  private publish(group: Group, onlyChanges = false) {
    if (!group.seats.length) return;
    const members = group.seats
      .filter((s) => !s.awayUntil)
      .map(({ player, found }) => ({
        id: player.id,
        x: Math.round(player.state[0]),
        z: Math.round(player.state[2]),
        found,
      }));
    const state = {
      host: group.seats[0].player.id,
      expires: group.expires,
      remaining: group.remaining,
      away: group.seats.length - members.length,
      members,
      photo: group.photo,
    };
    // Socket.IO delivers these reliably. A stationary group shouldn't
    // wake every member's HUD each second. Joins and actions still always
    // publish, including when a replacement socket needs its first roster.
    const signature = JSON.stringify(state);
    if (onlyChanges && signature === group.lastPublished) return;
    group.lastPublished = signature;
    for (const member of members) this.send(member.id, state);
  }
}

function atGlade({ state: [x, y, z] }: ServerPlayer) {
  return Math.hypot(x - 7.7, z + 314.57) < 12 && Math.abs(y - 3.6) < 3;
}
