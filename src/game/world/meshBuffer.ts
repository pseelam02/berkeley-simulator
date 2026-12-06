import * as THREE from 'three';

/**
 * Growable vertex buffer for building geometry by hand. Many buildings (or
 * path ribbons, or stair treads) are appended to one buffer per material and
 * turned into a single mesh, which keeps the number of draw calls small.
 */
export class MeshBuffer {
  readonly positions: number[] = [];
  readonly normals: number[] = [];
  readonly uvs: number[] = [];
  readonly colors: number[] = [];
  readonly indices: number[] = [];

  get vertexCount(): number {
    return this.positions.length / 3;
  }

  get isEmpty(): boolean {
    return this.indices.length === 0;
  }

  vertex(x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, v: number, r = 1, g = 1, b = 1): number {
    const index = this.positions.length / 3;
    this.positions.push(x, y, z);
    this.normals.push(nx, ny, nz);
    this.uvs.push(u, v);
    this.colors.push(r, g, b);
    return index;
  }

  triangle(a: number, b: number, c: number): void {
    this.indices.push(a, b, c);
  }

  /**
   * Vertical wall rectangle from (ax, az) to (bx, bz) between y0 and y1, facing
   * the given horizontal normal. Colours can differ at the bottom and top edge.
   */
  wall(
    ax: number, az: number, bx: number, bz: number,
    y0: number, y1: number,
    nx: number, nz: number,
    u0: number, u1: number, v0: number, v1: number,
    bottom: THREE.Color, top: THREE.Color,
  ): void {
    const i0 = this.vertex(ax, y0, az, nx, 0, nz, u0, v0, bottom.r, bottom.g, bottom.b);
    const i1 = this.vertex(bx, y0, bz, nx, 0, nz, u1, v0, bottom.r, bottom.g, bottom.b);
    const i2 = this.vertex(bx, y1, bz, nx, 0, nz, u1, v1, top.r, top.g, top.b);
    const i3 = this.vertex(ax, y1, az, nx, 0, nz, u0, v1, top.r, top.g, top.b);
    // Counter-clockwise when seen from the side the normal points to.
    this.indices.push(i0, i2, i1, i0, i3, i2);
  }

  /** Quad from four corners given in counter-clockwise order as seen from the front. */
  quad(
    p0: [number, number, number], p1: [number, number, number], p2: [number, number, number], p3: [number, number, number],
    uv: [number, number, number, number, number, number, number, number],
    color: THREE.Color,
  ): void {
    const ux = p1[0] - p0[0];
    const uy = p1[1] - p0[1];
    const uz = p1[2] - p0[2];
    const vx = p3[0] - p0[0];
    const vy = p3[1] - p0[1];
    const vz = p3[2] - p0[2];
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz) || 1;
    nx /= len;
    ny /= len;
    nz /= len;
    const i0 = this.vertex(p0[0], p0[1], p0[2], nx, ny, nz, uv[0], uv[1], color.r, color.g, color.b);
    const i1 = this.vertex(p1[0], p1[1], p1[2], nx, ny, nz, uv[2], uv[3], color.r, color.g, color.b);
    const i2 = this.vertex(p2[0], p2[1], p2[2], nx, ny, nz, uv[4], uv[5], color.r, color.g, color.b);
    const i3 = this.vertex(p3[0], p3[1], p3[2], nx, ny, nz, uv[6], uv[7], color.r, color.g, color.b);
    this.indices.push(i0, i1, i2, i0, i2, i3);
  }

  /** Appends another geometry (already positioned in world space), tinting it with `color`. */
  append(geometry: THREE.BufferGeometry, color: THREE.Color): void {
    const base = this.vertexCount;
    const pos = geometry.getAttribute('position');
    const nor = geometry.getAttribute('normal');
    const uv = geometry.getAttribute('uv');
    for (let i = 0; i < pos.count; i++) {
      this.positions.push(pos.getX(i), pos.getY(i), pos.getZ(i));
      this.normals.push(nor.getX(i), nor.getY(i), nor.getZ(i));
      if (uv) this.uvs.push(uv.getX(i), uv.getY(i));
      else this.uvs.push(0, 0);
      this.colors.push(color.r, color.g, color.b);
    }
    const index = geometry.getIndex();
    if (index) for (let i = 0; i < index.count; i++) this.indices.push(base + index.getX(i));
    else for (let i = 0; i < pos.count; i++) this.indices.push(base + i);
  }

  toGeometry(): THREE.BufferGeometry {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(this.normals, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(this.uvs, 2));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
    geometry.setIndex(this.vertexCount > 65535 ? new THREE.Uint32BufferAttribute(this.indices, 1) : new THREE.Uint16BufferAttribute(this.indices, 1));
    geometry.computeBoundingSphere();
    geometry.computeBoundingBox();
    return geometry;
  }
}

/** A set of MeshBuffers keyed by material name. */
export class MeshBufferSet<K extends string> {
  private readonly buffers = new Map<K, MeshBuffer>();

  get(key: K): MeshBuffer {
    let buffer = this.buffers.get(key);
    if (!buffer) this.buffers.set(key, (buffer = new MeshBuffer()));
    return buffer;
  }

  entries(): Array<[K, THREE.BufferGeometry]> {
    const out: Array<[K, THREE.BufferGeometry]> = [];
    for (const [key, buffer] of this.buffers) if (!buffer.isEmpty) out.push([key, buffer.toGeometry()]);
    return out;
  }
}
