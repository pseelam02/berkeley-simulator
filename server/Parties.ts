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
    if (group && group.expires > now && group.remaining > 0) return { group };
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

  act(player: ServerPlayer, action: Exclude<PartyAction, { type: 'invite' }>, now: number) {
    const group = this.members.get(player.id);
    if (!group) return false;
    if (action.type === 'discover' && ['speech', 'gate', 'wheeler', 'south', 'ball', 'glade'].includes(action.stop)) {
      group.seats.find((s) => s.player === player)!.found = action.stop;
    } else if (action.type === 'pose' && !group.photo && atGlade(player)) {
      group.photo = { by: player.id, request: randomUUID(), accepted: [player.id] };
      group.photoUntil = now + 45_000;
    } else if ('request' in action && group.photo && group.photo.request === action.request) {
      const photo = group.photo;
      if (action.type === 'accept' && atGlade(player)) {
        if (!photo.accepted.includes(player.id)) photo.accepted.push(player.id);
      } else if (action.type === 'cancel') {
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
      if (group.photo && (now >= group.photoUntil! || group.seats.some((s) => group.photo?.accepted.includes(s.player.id) && !atGlade(s.player))))
        group.photo = undefined;
      this.publish(group);
    }
  }

  private publish(group: Group) {
    if (!group.seats.length) return;
    const members = group.seats
      .filter((s) => !s.awayUntil)
      .map(({ player, found }) => ({
        id: player.id,
        x: Math.round(player.state[0]),
        z: Math.round(player.state[2]),
        found,
      }));
    const state = { host: group.seats[0].player.id, expires: group.expires, remaining: group.remaining, members, photo: group.photo };
    for (const member of members) this.send(member.id, state);
  }
}

function atGlade({ state: [x, y, z] }: ServerPlayer) {
  return Math.hypot(x - 7.7, z + 314.57) < 12 && Math.abs(y - 3.6) < 3;
}
