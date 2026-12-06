/**
 * Uniform grid over the XZ plane for "who is near this point" queries.
 *
 * Used for interest management (only send a player the movement of players
 * near them). The same query is what a proximity voice layer would use to
 * choose which peers to connect.
 */
export class SpatialGrid<T> {
  private readonly cells = new Map<number, Set<T>>();
  private readonly where = new Map<T, { key: number; x: number; z: number }>();

  constructor(private readonly cellSize = 64) {}

  private key(x: number, z: number): number {
    const cx = Math.floor(x / this.cellSize) + 0x8000;
    const cz = Math.floor(z / this.cellSize) + 0x8000;
    return cx * 0x10000 + cz;
  }

  get size(): number {
    return this.where.size;
  }

  /** Inserts the item, or moves it if it is already present. */
  set(item: T, x: number, z: number): void {
    const key = this.key(x, z);
    const current = this.where.get(item);
    if (current) {
      current.x = x;
      current.z = z;
      if (current.key === key) return;
      this.removeFromCell(item, current.key);
      current.key = key;
    } else {
      this.where.set(item, { key, x, z });
    }
    let cell = this.cells.get(key);
    if (!cell) this.cells.set(key, (cell = new Set()));
    cell.add(item);
  }

  delete(item: T): void {
    const current = this.where.get(item);
    if (!current) return;
    this.removeFromCell(item, current.key);
    this.where.delete(item);
  }

  private removeFromCell(item: T, key: number): void {
    const cell = this.cells.get(key);
    if (!cell) return;
    cell.delete(item);
    if (cell.size === 0) this.cells.delete(key);
  }

  /** Calls `visit` for every item within `radius` of (x, z), including an item at that exact point. */
  forEachWithin(x: number, z: number, radius: number, visit: (item: T) => void): void {
    const r2 = radius * radius;
    const minCx = Math.floor((x - radius) / this.cellSize);
    const maxCx = Math.floor((x + radius) / this.cellSize);
    const minCz = Math.floor((z - radius) / this.cellSize);
    const maxCz = Math.floor((z + radius) / this.cellSize);
    for (let cx = minCx; cx <= maxCx; cx++) {
      for (let cz = minCz; cz <= maxCz; cz++) {
        const cell = this.cells.get((cx + 0x8000) * 0x10000 + (cz + 0x8000));
        if (!cell) continue;
        for (const item of cell) {
          const pos = this.where.get(item)!;
          const dx = pos.x - x;
          const dz = pos.z - z;
          if (dx * dx + dz * dz <= r2) visit(item);
        }
      }
    }
  }

  within(x: number, z: number, radius: number): T[] {
    const out: T[] = [];
    this.forEachWithin(x, z, radius, (item) => out.push(item));
    return out;
  }
}
