/**
 * Procedural low-poly student avatar with procedural animation.
 *
 * The rig is a small tree of groups (hips, spine, head, two-segment arms and
 * legs). `update()` poses it every frame from just three inputs — horizontal
 * speed, whether it is on the ground, and vertical speed — so the local player
 * and remote players animate through exactly the same code. Idle, walk, run,
 * jump and landing are blended continuously; there are no hard cuts.
 *
 * Model space: feet at y = 0, facing +z, left side at +x.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { MOVE } from '../../../shared/constants';
import { clamp, damp, lerp } from '../world/geo';

const SKIN = ['#f3cfae', '#e6b58a', '#cf9760', '#a86f42', '#7c4d2c', '#f7dcc4'];
const HAIR = ['#1b1512', '#3a2416', '#6a4425', '#c7a25f', '#8b3320', '#2b2b30', '#d9d3c6'];
// Weighted towards Berkeley blue and California gold.
const HOODIE = ['#003262', '#003262', '#FDB515', '#FDB515', '#f2efe8', '#8b9099', '#0e5a9c', '#1f6f54', '#a8372c', '#473a80'];
const PANTS = ['#2f4468', '#1f2937', '#6b6f76', '#b9a37e', '#3a3d45', '#27364f'];
const SHOES = ['#f3f3f3', '#23262c', '#c7473b', '#e9e2d0'];
const PACK = ['#23262c', '#0b3f73', '#7a2e2e', '#2f5d50', '#d99a12', '#55585f'];

const geometryCache = new Map<string, THREE.BufferGeometry>();
function boxGeometry(w: number, h: number, d: number, radius = 0.035): THREE.BufferGeometry {
  const key = `${w}|${h}|${d}|${radius}`;
  let geometry = geometryCache.get(key);
  if (!geometry) {
    geometry = new RoundedBoxGeometry(w, h, d, 2, Math.min(radius, w / 2.01, h / 2.01, d / 2.01));
    geometryCache.set(key, geometry);
  }
  return geometry;
}

const materialCache = new Map<string, THREE.MeshStandardMaterial>();
function material(color: string, roughness = 0.82): THREE.MeshStandardMaterial {
  const key = `${color}|${roughness}`;
  let mat = materialCache.get(key);
  if (!mat) {
    mat = new THREE.MeshStandardMaterial({ color, roughness, metalness: 0 });
    materialCache.set(key, mat);
  }
  return mat;
}

const emblemCache = new Map<string, THREE.MeshBasicMaterial>();
/** A small "Cal" script mark for the chest. */
function emblemMaterial(color: string): THREE.MeshBasicMaterial {
  let mat = emblemCache.get(color);
  if (!mat) {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 64;
    const g = canvas.getContext('2d')!;
    g.fillStyle = color;
    g.font = 'italic 700 50px Georgia, "Times New Roman", serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('Cal', 64, 34);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    mat = new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, toneMapped: false });
    emblemCache.set(color, mat);
  }
  return mat;
}

let blobMaterial: THREE.MeshBasicMaterial | null = null;
function getBlobMaterial(): THREE.MeshBasicMaterial {
  if (!blobMaterial) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 64;
    const g = canvas.getContext('2d')!;
    const grad = g.createRadialGradient(32, 32, 2, 32, 32, 31);
    grad.addColorStop(0, 'rgba(0,0,0,0.55)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);
    blobMaterial = new THREE.MeshBasicMaterial({
      map: new THREE.CanvasTexture(canvas),
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -8,
    });
  }
  return blobMaterial;
}
const blobGeometry = new THREE.PlaneGeometry(1.25, 1.25).rotateX(-Math.PI / 2);
const emblemGeometry = new THREE.PlaneGeometry(0.2, 0.1);

export interface AvatarPose {
  /** Horizontal speed, metres per second. */
  speed: number;
  grounded: boolean;
  /** Vertical speed, metres per second (positive = rising). */
  verticalSpeed: number;
  /** Riding a bicycle. */
  bike?: boolean;
}

const WHEEL_RADIUS = 0.34;
const WHEEL_BASE = 0.52;
const wheelGeometry = new THREE.TorusGeometry(WHEEL_RADIUS, 0.035, 6, 20).rotateY(Math.PI / 2);
const spokeGeometry = new THREE.BoxGeometry(0.012, WHEEL_RADIUS * 2, 0.012);

/** Low-poly bicycle in model space (facing +z, ground at y = 0). Returns the group and its two wheels. */
function buildBicycle(frameColor: string): { group: THREE.Group; wheels: THREE.Group[]; meshes: THREE.Mesh[] } {
  const group = new THREE.Group();
  const meshes: THREE.Mesh[] = [];
  const frame = material(frameColor, 0.45);
  const tyre = material('#18181b', 0.9);
  const steel = material('#b8bcc4', 0.35);
  const part = (geometry: THREE.BufferGeometry, mat: THREE.Material, parent: THREE.Object3D = group) => {
    const mesh = new THREE.Mesh(geometry, mat);
    mesh.castShadow = true;
    parent.add(mesh);
    meshes.push(mesh);
    return mesh;
  };
  /** A thin tube between two points. */
  const tube = (a: [number, number, number], b: [number, number, number], mat = frame, thick = 0.045) => {
    const from = new THREE.Vector3(...a);
    const to = new THREE.Vector3(...b);
    const length = from.distanceTo(to);
    const mesh = part(boxGeometry(thick, length, thick, 0.01), mat);
    mesh.position.copy(from).add(to).multiplyScalar(0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.sub(from).normalize());
  };
  const wheels: THREE.Group[] = [];
  for (const z of [-WHEEL_BASE, WHEEL_BASE]) {
    const wheel = new THREE.Group();
    wheel.position.set(0, WHEEL_RADIUS, z);
    part(wheelGeometry, tyre, wheel);
    for (let i = 0; i < 3; i++) part(spokeGeometry, steel, wheel).rotation.x = (i * Math.PI) / 3;
    group.add(wheel);
    wheels.push(wheel);
  }
  const bottom: [number, number, number] = [0, 0.3, -0.02];
  const seat: [number, number, number] = [0, 0.86, -0.2];
  const head: [number, number, number] = [0, 0.86, 0.38];
  tube(bottom, seat);
  tube(bottom, head);
  tube(seat, head);
  tube(bottom, [0, WHEEL_RADIUS, -WHEEL_BASE]);
  tube(seat, [0, WHEEL_RADIUS, -WHEEL_BASE]);
  tube(head, [0, WHEEL_RADIUS, WHEEL_BASE], steel, 0.035);
  tube(head, [0, 1.02, 0.34], steel, 0.035);
  tube([-0.25, 1.02, 0.34], [0.25, 1.02, 0.34], steel, 0.03);
  part(boxGeometry(0.14, 0.05, 0.24, 0.02), material('#1c1c22', 0.7)).position.set(0, 0.9, -0.22);
  return { group, wheels, meshes };
}

const HIP_HEIGHT = 0.93;

export class AvatarRig {
  readonly root = new THREE.Group();
  private readonly hips = new THREE.Group();
  private readonly spine = new THREE.Group();
  private readonly head = new THREE.Group();
  private readonly shoulderL = new THREE.Group();
  private readonly shoulderR = new THREE.Group();
  private readonly elbowL = new THREE.Group();
  private readonly elbowR = new THREE.Group();
  private readonly hipL = new THREE.Group();
  private readonly hipR = new THREE.Group();
  private readonly kneeL = new THREE.Group();
  private readonly kneeR = new THREE.Group();
  private readonly blob: THREE.Mesh;
  private readonly meshes: THREE.Mesh[] = [];

  private phase: number;
  private clock: number;
  private move = 0;
  private run = 0;
  private air = 0;
  private landing = 0;
  private wasGrounded = true;
  private lastVerticalSpeed = 0;
  private readonly bicycle: THREE.Group;
  private readonly wheels: THREE.Group[];

  constructor(look: number) {
    // Each trait reads a different slice of the seed so they vary independently.
    const pick = <T>(list: T[], shift: number) => list[(((look >>> shift) ^ (look >>> (shift + 11))) >>> 0) % list.length];
    const skin = material(pick(SKIN, 0));
    const hair = material(pick(HAIR, 3), 0.95);
    const hoodieColor = pick(HOODIE, 7);
    const hoodie = material(hoodieColor);
    const pants = material(pick(PANTS, 12));
    const shoes = material(pick(SHOES, 16), 0.7);
    const pack = material(pick(PACK, 20), 0.9);
    const dark = material('#1c1c22', 0.6);

    const add = (parent: THREE.Object3D, geometry: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number) => {
      const mesh = new THREE.Mesh(geometry, mat);
      mesh.position.set(x, y, z);
      mesh.castShadow = true;
      parent.add(mesh);
      this.meshes.push(mesh);
      return mesh;
    };

    this.root.add(this.hips);
    this.hips.position.y = HIP_HEIGHT;
    add(this.hips, boxGeometry(0.36, 0.18, 0.22), pants, 0, -0.02, 0);

    // Torso, pack and head hang off the spine so they lean and twist together.
    this.hips.add(this.spine);
    this.spine.position.y = 0.06;
    add(this.spine, boxGeometry(0.44, 0.5, 0.25, 0.05), hoodie, 0, 0.25, 0);
    add(this.spine, boxGeometry(0.3, 0.36, 0.13, 0.04), pack, 0, 0.27, -0.185);
    const light = ['#f2efe8', '#FDB515', '#8b9099'].includes(hoodieColor);
    const emblem = new THREE.Mesh(emblemGeometry, emblemMaterial(light ? '#003262' : '#FDB515'));
    emblem.position.set(0, 0.34, 0.1265);
    this.spine.add(emblem);

    this.spine.add(this.head);
    this.head.position.y = 0.51;
    add(this.head, boxGeometry(0.27, 0.27, 0.26, 0.07), skin, 0, 0.15, 0);
    add(this.head, boxGeometry(0.29, 0.11, 0.28, 0.05), hair, 0, 0.26, -0.005);
    add(this.head, boxGeometry(0.29, 0.2, 0.07, 0.03), hair, 0, 0.17, -0.125);
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(boxGeometry(0.036, 0.05, 0.02, 0.008), dark);
      eye.position.set(side * 0.065, 0.16, 0.128);
      this.head.add(eye);
    }

    const buildArm = (shoulder: THREE.Group, elbow: THREE.Group, side: number) => {
      this.spine.add(shoulder);
      shoulder.position.set(side * 0.275, 0.44, 0);
      add(shoulder, boxGeometry(0.12, 0.3, 0.12), hoodie, 0, -0.13, 0);
      shoulder.add(elbow);
      elbow.position.y = -0.28;
      add(elbow, boxGeometry(0.11, 0.26, 0.11), hoodie, 0, -0.12, 0);
      add(elbow, boxGeometry(0.1, 0.1, 0.1, 0.03), skin, 0, -0.29, 0);
    };
    buildArm(this.shoulderL, this.elbowL, 1);
    buildArm(this.shoulderR, this.elbowR, -1);

    const buildLeg = (hip: THREE.Group, knee: THREE.Group, side: number) => {
      this.hips.add(hip);
      hip.position.set(side * 0.105, -0.06, 0);
      add(hip, boxGeometry(0.16, 0.42, 0.17), pants, 0, -0.21, 0);
      hip.add(knee);
      knee.position.y = -0.42;
      add(knee, boxGeometry(0.14, 0.4, 0.15), pants, 0, -0.2, 0);
      add(knee, boxGeometry(0.15, 0.1, 0.27, 0.03), shoes, 0, -0.4, 0.045);
    };
    buildLeg(this.hipL, this.kneeL, 1);
    buildLeg(this.hipR, this.kneeR, -1);

    const bicycle = buildBicycle(pick(['#003262', '#FDB515', '#a8372c', '#1f6f54', '#e9e2d0'], 24));
    this.bicycle = bicycle.group;
    this.wheels = bicycle.wheels;
    this.meshes.push(...bicycle.meshes);
    this.bicycle.visible = false;
    this.root.add(this.bicycle);

    this.blob = new THREE.Mesh(blobGeometry, getBlobMaterial());
    this.blob.position.y = 0.07;
    this.blob.visible = false;
    this.blob.renderOrder = 1;
    this.root.add(this.blob);

    // Desynchronise identical avatars standing next to each other.
    this.phase = ((look >>> 5) % 628) / 100;
    this.clock = ((look >>> 9) % 1000) / 37;
  }

  /** Real shadows on: avatar meshes cast them. Off: a soft blob under the feet instead. */
  setShadowMode(realShadows: boolean): void {
    for (const mesh of this.meshes) mesh.castShadow = realShadows;
    this.blob.visible = !realShadows;
  }

  /** Keeps the blob shadow on the ground while the avatar is in the air. */
  setHeightAboveGround(height: number): void {
    if (!this.blob.visible) return;
    const h = Math.max(0, height);
    this.blob.position.y = 0.07 - h;
    const s = clamp(1 - h * 0.18, 0.35, 1);
    this.blob.scale.set(s, 1, s);
  }

  rub(){
    const phase=performance.now()*.016;
    this.shoulderR.rotation.set(-1.22,0,.24+Math.sin(phase)*.17);
    this.elbowR.rotation.x=-.24+Math.cos(phase)*.08;
  }

  wave() {
    this.shoulderR.rotation.set(-.3,0,-2.45 + Math.sin(performance.now()*.012)*.3);
    this.elbowR.rotation.x = -.45;
  }

  update(dt: number, pose: AvatarPose): void {
    const speed = pose.speed;
    this.move = damp(this.move, pose.grounded ? clamp(speed / 1.3, 0, 1) : 0, 12, dt);
    this.run = damp(this.run, clamp((speed - MOVE.walkSpeed) / (MOVE.sprintSpeed - MOVE.walkSpeed), 0, 1), 8, dt);
    this.air = damp(this.air, pose.grounded ? 0 : 1, pose.grounded ? 18 : 11, dt);
    if (pose.grounded && !this.wasGrounded) this.landing = clamp(0.3 + Math.abs(this.lastVerticalSpeed) * 0.07, 0, 1);
    this.landing = damp(this.landing, 0, 8, dt);
    this.wasGrounded = pose.grounded;
    this.lastVerticalSpeed = pose.verticalSpeed;
    this.clock += dt;

    const m = this.move;
    const r = this.run;
    const a = this.air;

    // One full phase = two steps. Stride lengthens with speed so feet do not slide.
    const stride = pose.bike ? 5.5 : lerp(2.25, 3.35, r);
    this.phase += (speed / stride) * Math.PI * 2 * dt * (pose.grounded ? 1 : 0.3);
    const s = Math.sin(this.phase);
    const c = Math.cos(this.phase);

    const hipSwing = lerp(0.5, 0.95, r) * m;
    const kneeBend = lerp(0.7, 1.55, r) * m;
    const armSwing = lerp(0.42, 1.0, r) * m;
    const elbowBase = 0.1 + lerp(0.1, 1.2, r) * m;
    const breath = Math.sin(this.clock * 1.7);
    const idle = 1 - m;

    // Ground locomotion. Negative x-rotation swings a limb forward.
    let thighL = -hipSwing * s;
    let thighR = hipSwing * s;
    let kneeL = kneeBend * Math.max(0, c) + 0.05 * m;
    let kneeR = kneeBend * Math.max(0, -c) + 0.05 * m;
    let armL = armSwing * s;
    let armR = -armSwing * s;
    let elbowL = -(elbowBase + 0.35 * armSwing * Math.max(0, -s));
    let elbowR = -(elbowBase + 0.35 * armSwing * Math.max(0, s));
    let armSpreadL = 0.07 + 0.015 * breath * idle;
    let armSpreadR = -armSpreadL;
    let lean = lerp(0.03, 0.23, r) * m;
    const twist = 0.16 * m * (0.6 + 0.5 * r) * s;
    let bob = lerp(0.02, 0.055, r) * m * Math.cos(this.phase * 2) + 0.006 * breath * idle;

    // Airborne pose: one knee up, arms out for balance. Blended in by `a`.
    if (a > 0.001) {
      const rising = clamp(pose.verticalSpeed / 7, -1, 1);
      thighL = lerp(thighL, -0.85, a);
      kneeL = lerp(kneeL, 1.25, a);
      thighR = lerp(thighR, 0.32, a);
      kneeR = lerp(kneeR, 0.7, a);
      armL = lerp(armL, -0.55 - rising * 0.5, a);
      armR = lerp(armR, -0.35 - rising * 0.5, a);
      elbowL = lerp(elbowL, -0.55, a);
      elbowR = lerp(elbowR, -0.55, a);
      armSpreadL = lerp(armSpreadL, 0.75, a);
      armSpreadR = lerp(armSpreadR, -0.75, a);
      lean = lerp(lean, 0.12 - rising * 0.1, a);
      bob = lerp(bob, 0, a);
    }

    // Landing: a quick crouch that springs back.
    const land = this.landing;
    thighL -= land * 0.35;
    thighR -= land * 0.35;
    kneeL += land * 0.7;
    kneeR += land * 0.7;
    lean += land * 0.12;

    // Riding: seated, hands on the bars, feet turning the cranks.
    const riding = !!pose.bike;
    this.bicycle.visible = riding;
    let hipsZ = 0;
    if (riding) {
      for (const wheel of this.wheels) wheel.rotation.x += (speed / WHEEL_RADIUS) * dt;
      const crank = this.phase;
      thighL = -1.05 + 0.4 * Math.sin(crank);
      thighR = -1.05 - 0.4 * Math.sin(crank);
      kneeL = 1.3 + 0.35 * Math.cos(crank);
      kneeR = 1.3 - 0.35 * Math.cos(crank);
      armL = armR = -1.05;
      elbowL = elbowR = -0.25;
      armSpreadL = 0.12;
      armSpreadR = -0.12;
      lean = 0.38;
      bob = 0.07;
      hipsZ = -0.2;
    }

    this.hips.position.set(0, HIP_HEIGHT + bob - land * 0.1, hipsZ);
    this.spine.rotation.set(lean, riding ? 0 : twist, 0);
    this.head.rotation.set(-lean * 0.6, -twist * 0.7 + 0.2 * Math.sin(this.clock * 0.37) * idle * (1 - a), 0);
    this.hipL.rotation.x = thighL;
    this.hipR.rotation.x = thighR;
    this.kneeL.rotation.x = kneeL;
    this.kneeR.rotation.x = kneeR;
    this.shoulderL.rotation.set(armL, 0, armSpreadL);
    this.shoulderR.rotation.set(armR, 0, armSpreadR);
    this.elbowL.rotation.x = elbowL;
    this.elbowR.rotation.x = elbowR;
  }
}
