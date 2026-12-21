/**
 * Toolkit for modelling landmarks out of simple solids.
 *
 * A builder is created with the landmark's position and heading. Parts are
 * described in the landmark's own frame (x = to the right when you look at the
 * front, y = up, z = out of the front) and are baked straight into world space,
 * merged into one mesh per material. Colours are per vertex, so a detailed
 * landmark still costs only a handful of draw calls.
 */
import * as THREE from 'three';
import { facadeTexture, tileNormalMap, tileTexture } from '../campus/facadeTextures';
import { surfaceTexture } from '../campus/surfaceTextures';
import { boxOnGround, placeShapes, ramp, type ColliderShape } from '../../physics/StaticColliders';
import { MeshBufferSet } from '../meshBuffer';

export type PartMaterial = 'stone' | 'metal' | 'glass' | 'tile' | 'facade' | 'paving' | 'glow';

let materials: Record<PartMaterial, THREE.Material> | null = null;

/** Materials shared by every landmark. */
export function landmarkMaterials(): Record<PartMaterial, THREE.Material> {
  if (!materials) {
    materials = {
      stone: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0 }),
      metal: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.2 }),
      glass: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.2, metalness: 0.25 }),
      tile: new THREE.MeshStandardMaterial({ map: tileTexture(), normalMap: tileNormalMap(), vertexColors: true, roughness: 0.78, metalness: 0 }),
      facade: new THREE.MeshStandardMaterial({ map: facadeTexture('classical'), vertexColors: true, roughness: 0.9, metalness: 0 }),
      paving: new THREE.MeshStandardMaterial({
        map: surfaceTexture('plaza'),
        vertexColors: true,
        roughness: 0.95,
        polygonOffset: true,
        polygonOffsetFactor: -5,
        polygonOffsetUnits: -40,
      }),
      glow: new THREE.MeshStandardMaterial({ vertexColors: true, emissive: '#fff2cf', emissiveIntensity: 0.65, roughness: 0.4 }),
    };
  }
  return materials;
}

const colorCache = new Map<string, THREE.Color>();
function toColor(c: string | THREE.Color): THREE.Color {
  if (typeof c !== 'string') return c;
  let color = colorCache.get(c);
  if (!color) colorCache.set(c, (color = new THREE.Color(c)));
  return color;
}

export interface Placement {
  /** Rotation about the vertical axis, radians. */
  rotY?: number;
  rotX?: number;
  rotZ?: number;
}

const _local = new THREE.Matrix4();
const _euler = new THREE.Euler();
const _quat = new THREE.Quaternion();
const _pos = new THREE.Vector3();
const _one = new THREE.Vector3(1, 1, 1);

export class ModelBuilder {
  private readonly set = new MeshBufferSet<string>();
  private readonly custom = new Map<string, THREE.Material>();
  private readonly world = new THREE.Matrix4();
  private readonly shapes: ColliderShape[] = [];

  constructor(
    readonly originX: number,
    readonly originY: number,
    readonly originZ: number,
    readonly rotY = 0,
  ) {
    this.world.makeRotationY(rotY).setPosition(originX, originY, originZ);
  }

  /**
   * Makes a material of the landmark's own (a facade texture, say) available to
   * `add` and `wall` under the returned key.
   */
  use(material: THREE.Material): string {
    const key = `custom:${material.uuid}`;
    this.custom.set(key, material);
    return key;
  }

  /**
   * Upright rectangle from (x0, z0) to (x1, z1) between heights y0 and y1. Walking from the
   * first point to the second, the wall faces your right (so a front wall is listed left to
   * right as you look at it). Texture coordinates run u0..u1 along it and v0..v1 up it.
   */
  wall(material: PartMaterial | string, x0: number, z0: number, x1: number, z1: number, y0: number, y1: number, u0 = 0, u1 = 1, v0 = 0, v1 = 1, color: string | THREE.Color = '#ffffff'): this {
    const dx = x1 - x0;
    const dz = z1 - z0;
    const len = Math.hypot(dx, dz) || 1;
    const nx = -dz / len;
    const nz = dx / len;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute([x0, y0, z0, x1, y0, z1, x1, y1, z1, x0, y1, z0], 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute([nx, 0, nz, nx, 0, nz, nx, 0, nz, nx, 0, nz], 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute([u0, v0, u1, v0, u1, v1, u0, v1], 2));
    geometry.setIndex([0, 1, 2, 0, 2, 3]);
    return this.add(material, geometry, color);
  }

  /**
   * Level rectangle facing up, from (x0, z0) to (x1, z1) at height y, textured in metres:
   * the texture repeats every `tile` metres.
   */
  floor(material: PartMaterial | string, x0: number, z0: number, x1: number, z1: number, y: number, tile = 1, color: string | THREE.Color = '#ffffff'): this {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute([x0, y, z0, x0, y, z1, x1, y, z1, x1, y, z0], 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute([x0 / tile, z0 / tile, x0 / tile, z1 / tile, x1 / tile, z1 / tile, x1 / tile, z0 / tile], 2));
    geometry.setIndex(x1 > x0 === z1 > z0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]);
    return this.add(material, geometry, color);
  }

  /** Adds any geometry, positioned at (x, y, z) in the landmark frame. The geometry is consumed. */
  add(material: PartMaterial | string, geometry: THREE.BufferGeometry, color: string | THREE.Color, x = 0, y = 0, z = 0, placement?: Placement): this {
    _euler.set(placement?.rotX ?? 0, placement?.rotY ?? 0, placement?.rotZ ?? 0, 'YXZ');
    _local.compose(_pos.set(x, y, z), _quat.setFromEuler(_euler), _one).premultiply(this.world);
    geometry.applyMatrix4(_local);
    this.set.get(material).append(geometry, toColor(color));
    geometry.dispose();
    return this;
  }

  /** Box whose base is at height y. */
  box(material: PartMaterial | string, w: number, h: number, d: number, x: number, y: number, z: number, color: string | THREE.Color, placement?: Placement): this {
    return this.add(material, new THREE.BoxGeometry(w, h, d), color, x, y + h / 2, z, placement);
  }

  /** Vertical cylinder (or cone frustum) whose base is at height y. */
  cylinder(material: PartMaterial, rTop: number, rBottom: number, h: number, x: number, y: number, z: number, color: string | THREE.Color, segments = 12): this {
    return this.add(material, new THREE.CylinderGeometry(rTop, rBottom, h, segments), color, x, y + h / 2, z);
  }

  /** Four-sided pyramid or frustum aligned with the landmark axes; `top` is the width at the top (0 = pointed). */
  pyramid(material: PartMaterial, base: number, h: number, x: number, y: number, z: number, color: string | THREE.Color, top = 0): this {
    const k = Math.SQRT1_2; // CylinderGeometry radii are corner distances
    return this.add(material, new THREE.CylinderGeometry(top * k, base * k, h, 4, 1).rotateY(Math.PI / 4), color, x, y + h / 2, z);
  }

  sphere(material: PartMaterial, radius: number, x: number, y: number, z: number, color: string | THREE.Color, segments = 12): this {
    return this.add(material, new THREE.SphereGeometry(radius, segments, Math.max(6, Math.round(segments * 0.7))), color, x, y, z);
  }

  /**
   * Classical column standing at height y: square plinth, base ring, tapered
   * shaft and a capital. `capital` picks the silhouette.
   */
  column(x: number, y: number, z: number, height: number, radius: number, color: string, capital: 'ionic' | 'corinthian' | 'doric' = 'ionic', segments = 14): this {
    const baseH = radius * 0.55;
    const capH = radius * (capital === 'corinthian' ? 1.5 : 0.75);
    const shaftH = height - baseH - capH;
    this.box('stone', radius * 2.7, baseH * 0.45, radius * 2.7, x, y, z, color);
    this.cylinder('stone', radius * 1.12, radius * 1.26, baseH * 0.55, x, y + baseH * 0.45, z, color, segments);
    this.cylinder('stone', radius * 0.86, radius, shaftH, x, y + baseH, z, color, segments);
    const capY = y + baseH + shaftH;
    if (capital === 'corinthian') {
      this.cylinder('stone', radius * 1.3, radius * 0.88, capH * 0.82, x, capY, z, color, segments);
      this.box('stone', radius * 2.7, capH * 0.18, radius * 2.7, x, capY + capH * 0.82, z, color);
    } else if (capital === 'ionic') {
      this.cylinder('stone', radius * 0.98, radius * 0.88, capH * 0.35, x, capY, z, color, segments);
      // Volutes: a scroll on each side, seen as a small horizontal drum.
      for (const side of [-1, 1]) {
        this.add('stone', new THREE.CylinderGeometry(radius * 0.36, radius * 0.36, radius * 2.1, 10).rotateX(Math.PI / 2), color, x + side * radius * 1.02, capY + capH * 0.52, z);
      }
      this.box('stone', radius * 2.75, capH * 0.3, radius * 2.3, x, capY + capH * 0.7, z, color);
    } else {
      this.cylinder('stone', radius * 1.2, radius * 0.88, capH * 0.6, x, capY, z, color, segments);
      this.box('stone', radius * 2.6, capH * 0.4, radius * 2.6, x, capY + capH * 0.6, z, color);
    }
    return this;
  }

  /**
   * Flight of steps rising along +dir from (x, z). `dir` is 'x+', 'x-', 'z+' or 'z-'
   * in the landmark frame; `width` is measured across the flight. Also registers a
   * smooth ramp collider.
   */
  stairs(x: number, y: number, z: number, dir: 'x+' | 'x-' | 'z+' | 'z-', run: number, rise: number, width: number, color: string | THREE.Color, risers?: number): this {
    const count = risers ?? Math.max(1, Math.round(rise / 0.155));
    const tread = run / count;
    const dx = dir === 'x+' ? 1 : dir === 'x-' ? -1 : 0;
    const dz = dir === 'z+' ? 1 : dir === 'z-' ? -1 : 0;
    for (let i = 0; i < count; i++) {
      const h = (rise * (i + 1)) / count;
      const along = (i + 0.5) * tread;
      // Each step is a block from the base up to its tread, so the flight is solid.
      const tone = i % 2 ? color : typeof color === 'string' ? shade(color, 0.97) : color.clone().multiplyScalar(0.97);
      if (dx !== 0) this.box('stone', tread + 0.02, h + 0.6, width, x + dx * along, y - 0.6, z, tone);
      else this.box('stone', width, h + 0.6, tread + 0.02, x, y - 0.6, z + dz * along, tone);
    }
    // The ramp passes half a riser above the foot so feet stay close to the treads all the way. It is
    // carried on down below the foot: the walker can only get onto a ramp whose leading edge is within
    // a few centimetres of the ground, and the real ground is seldom exactly where the model assumes.
    const y0 = y + (rise / count) * 0.5;
    const ext = (0.4 * run) / (y + rise - y0);
    this.collide(ramp(x - dx * ext, y0 - 0.4, z - dz * ext, x + dx * run, y + rise, z + dz * run, width, 0.7));
    return this;
  }

  /**
   * Upright panel with a round-arched head (a window, a door, a niche). Its foot
   * is at height y; `rectHeight` is the height of the straight part below the arch.
   */
  arch(material: PartMaterial, width: number, rectHeight: number, thickness: number, x: number, y: number, z: number, color: string | THREE.Color, placement?: Placement): this {
    const shape = new THREE.Shape();
    shape.moveTo(-width / 2, 0);
    shape.lineTo(width / 2, 0);
    shape.lineTo(width / 2, rectHeight);
    shape.absarc(0, rectHeight, width / 2, 0, Math.PI, false);
    shape.lineTo(-width / 2, 0);
    const geometry = new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false, curveSegments: 10 }).translate(0, 0, -thickness / 2);
    return this.add(material, geometry, color, x, y, z, placement);
  }

  /**
   * Wall pierced by round-arched openings (an arcade or a belfry face). The wall
   * is `width` x `height`, centred on x with its foot at y. Each opening is given
   * by its centre, width, sill height and the height where its arch springs.
   */
  arcade(
    material: PartMaterial,
    width: number,
    height: number,
    thickness: number,
    openings: Array<{ x: number; width: number; sill: number; spring: number }>,
    x: number,
    y: number,
    z: number,
    color: string | THREE.Color,
    placement?: Placement,
  ): this {
    const shape = new THREE.Shape();
    shape.moveTo(-width / 2, 0);
    shape.lineTo(width / 2, 0);
    shape.lineTo(width / 2, height);
    shape.lineTo(-width / 2, height);
    shape.lineTo(-width / 2, 0);
    for (const o of openings) {
      const hole = new THREE.Path();
      hole.moveTo(o.x - o.width / 2, o.sill);
      hole.lineTo(o.x + o.width / 2, o.sill);
      hole.lineTo(o.x + o.width / 2, o.spring);
      hole.absarc(o.x, o.spring, o.width / 2, 0, Math.PI, false);
      hole.lineTo(o.x - o.width / 2, o.sill);
      shape.holes.push(hole);
    }
    const geometry = new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false, curveSegments: 10 }).translate(0, 0, -thickness / 2);
    return this.add(material, geometry, color, x, y, z, placement);
  }

  /**
   * Tiled hip roof over a `width` x `depth` rectangle centred on (x, z), eaves at
   * height y. The ridge runs along the longer side.
   */
  /**
   * A mansard (or any truncated-pyramid roof face): the four sloping faces between the outer
   * rectangle [x0, x1] x [z0, z1] at height y0 and the same rectangle inset by `run` at y1,
   * optionally closed with a flat deck. Model space, as for `box`.
   */
  mansard(material: PartMaterial | string, x0: number, z0: number, x1: number, z1: number, y0: number, y1: number, run: number, color: string | THREE.Color, deck = false): this {
    type V = [number, number, number];
    const a: V[] = [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]];
    const b: V[] = [[x0 + run, y1, z0 + run], [x1 - run, y1, z0 + run], [x1 - run, y1, z1 - run], [x0 + run, y1, z1 - run]];
    const positions: number[] = [];
    const uvs: number[] = [];
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      const len = Math.hypot(a[j][0] - a[i][0], a[j][2] - a[i][2]);
      const h = Math.hypot(run, y1 - y0);
      // Outward-facing winding: bottom edge i -> j, then up to the inset edge.
      positions.push(...a[j], ...a[i], ...b[i], ...a[j], ...b[i], ...b[j]);
      uvs.push(len, 0, 0, 0, run, h, len, 0, run, h, len - run, h);
    }
    if (deck) {
      positions.push(...b[0], ...b[2], ...b[1], ...b[0], ...b[3], ...b[2]);
      uvs.push(0, 0, 1, 1, 1, 0, 0, 0, 0, 1, 1, 1);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geometry.computeVertexNormals();
    return this.add(material, geometry, color);
  }

  hipRoof(width: number, depth: number, rise: number, x: number, y: number, z: number, color: string | THREE.Color, placement?: Placement): this {
    const alongX = width >= depth;
    const hl = (alongX ? width : depth) / 2;
    const hs = (alongX ? depth : width) / 2;
    const ridge = Math.max(0, hl - hs);
    const T = 1.7; // metres per repeat of the tile texture
    const positions: number[] = [];
    const uvs: number[] = [];
    type V = [number, number, number];
    const face = (p0: V, p1: V, p2: V, p3: V | null) => {
      const eave = Math.hypot(p1[0] - p0[0], p1[2] - p0[2]) / T;
      const run = Math.hypot(p2[0] - p1[0], p2[1] - p1[1], p2[2] - p1[2]) / T;
      const upper = p3 ? Math.hypot(p2[0] - p3[0], p2[2] - p3[2]) / T : 0;
      const inset = (eave - upper) / 2;
      positions.push(...p0, ...p1, ...p2);
      uvs.push(0, 0, eave, 0, eave - inset, run);
      if (p3) {
        positions.push(...p0, ...p2, ...p3);
        uvs.push(0, 0, eave - inset, run, inset, run);
      }
    };
    const c0: V = [-hl, 0, -hs];
    const c1: V = [hl, 0, -hs];
    const c2: V = [hl, 0, hs];
    const c3: V = [-hl, 0, hs];
    const r0: V = [-ridge, rise, 0];
    const r1: V = [ridge, rise, 0];
    face(c1, c0, r0, r1);
    face(c3, c2, r1, r0);
    face(c2, c1, r1, null);
    face(c0, c3, r0, null);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geometry.computeVertexNormals();
    if (!alongX) geometry.rotateY(Math.PI / 2);
    return this.add('tile', geometry, color, x, y, z, placement);
  }

  /** Registers collision shapes given in the landmark frame. */
  collide(...shapes: ColliderShape[]): this {
    this.shapes.push(...shapes);
    return this;
  }

  /** Uses a geometry's own triangles as a collision shape (curved steps and the like). The geometry is not consumed. */
  collideMesh(geometry: THREE.BufferGeometry, x = 0, y = 0, z = 0): this {
    const p = geometry.getAttribute('position');
    const vertices = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      vertices[i * 3] = p.getX(i) + x;
      vertices[i * 3 + 1] = p.getY(i) + y;
      vertices[i * 3 + 2] = p.getZ(i) + z;
    }
    const index = geometry.getIndex();
    const indices = index ? Uint32Array.from(index.array as ArrayLike<number>) : Uint32Array.from({ length: p.count }, (_, i) => i);
    this.shapes.push({ type: 'trimesh', vertices, indices });
    return this;
  }

  /** Collision box whose base is at height y (landmark frame). */
  collideBox(x: number, y: number, z: number, w: number, h: number, d: number, rotY = 0): this {
    this.shapes.push(boxOnGround(x, y, z, w, h, d, rotY));
    return this;
  }

  /** Visible box plus a matching collision box. */
  solidBox(material: PartMaterial, w: number, h: number, d: number, x: number, y: number, z: number, color: string | THREE.Color): this {
    return this.box(material, w, h, d, x, y, z, color).collideBox(x, y, z, w, h, d);
  }

  /** World-space position of a point given in the landmark frame. */
  toWorld(x: number, y: number, z: number): THREE.Vector3 {
    return new THREE.Vector3(x, y, z).applyMatrix4(this.world);
  }

  meshes(): Array<{ key: string; geometry: THREE.BufferGeometry; material: THREE.Material }> {
    const mats = landmarkMaterials() as Record<string, THREE.Material>;
    return this.set.entries().map(([key, geometry]) => ({ key, geometry, material: mats[key] ?? this.custom.get(key)! }));
  }

  /** All collision shapes, converted to world space. */
  colliders(): ColliderShape[] {
    return placeShapes(this.shapes, this.originX, this.originY, this.originZ, this.rotY);
  }
}

const shadeCache = new Map<string, THREE.Color>();
/** A lighter (factor > 1) or darker (factor < 1) version of a colour. */
export function shade(color: string, factor: number): THREE.Color {
  const key = `${color}*${factor}`;
  let c = shadeCache.get(key);
  if (!c) shadeCache.set(key, (c = new THREE.Color(color).multiplyScalar(factor)));
  return c;
}
