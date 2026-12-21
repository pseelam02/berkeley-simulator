import { NET } from '../shared/constants';
import { Room } from './Room';

/**
 * Splits players across rooms ("shards") so no single world gets overcrowded.
 * New players go to the first room with space; empty overflow rooms are closed.
 *
 * To scale beyond one process, run several server instances behind a load
 * balancer with the Socket.IO Redis adapter and keep this assignment logic in
 * a shared store. Nothing else in the room code depends on a single process.
 */
export class RoomManager {
  private readonly rooms: Room[] = [];
  private counter = 0;

  constructor(
    private readonly capacity: number = NET.roomCapacity,
    private readonly interestRadius: number = NET.interestRadius,
  ) {
    this.open();
  }

  private open(): Room {
    const room = new Room(`campus-${++this.counter}`, this.capacity, this.interestRadius);
    this.rooms.push(room);
    return room;
  }

  /** The room a newly joining player should enter. */
  assign(): Room {
    return this.rooms.find((room) => !room.isFull) ?? this.open();
  }

  /** Closes empty rooms, always keeping at least one. */
  prune(): void {
    for (let i = this.rooms.length - 1; i >= 0 && this.rooms.length > 1; i--) {
      if (this.rooms[i].size === 0 && !this.rooms[i].reserved) this.rooms.splice(i, 1);
    }
  }

  all(): readonly Room[] {
    return this.rooms;
  }

  get online(): number {
    let total = 0;
    for (const room of this.rooms) total += room.size;
    return total;
  }
}
