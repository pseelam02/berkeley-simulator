import type { Collider, KinematicCharacterController } from '@dimforge/rapier3d-compat';
import { useFrame } from '@react-three/fiber';
import { useRapier } from '@react-three/rapier';
import { useEffect, useMemo, useRef } from 'react';
import { ANIM, BIKE, insideBoundary, MOVE, WORLD } from '../../../shared/constants';
import { runtime } from '../../state/runtime';
import { useSession } from '../../state/session';
import { useSettings } from '../../state/settings';
import { useHud } from '../../state/hud';
import { net } from '../../net/NetworkClient';
import { blocked, input } from '../input/keyboard';
import { COLLIDE } from '../physics/groups';
import { QUALITY } from '../quality';
import { clamp, damp, dampAngle } from '../world/geo';
import { heightAt } from '../world/terrain/heightfield';
import { AvatarRig } from './AvatarRig';
import { createNameTag, disposeNameTag, updateNameTag } from './NameTag';
import { pickSpawn } from './spawn';

const GRAVITY = 24;
const JUMP_SPEED = 7.8; // about 1.25 m of height
const GROUND_ACCEL = 46;
const GROUND_BRAKE = 60;
const AIR_ACCEL = 14;
const AIR_DRAG = 2.5;
const COYOTE_TIME = 0.12; // still allowed to jump this long after walking off an edge
const JUMP_BUFFER_MS = 140; // a jump pressed this early before landing still happens
const TURN_RATE = 14;
/** Gap the character controller keeps between the capsule and what it touches. */
const SKIN = 0.03;
const HALF_HEIGHT = MOVE.capsuleHeight / 2;
/** Frames this short in the air (bumps, stair edges) do not count as jumping for animation. */
const AIR_GRACE = 0.09;

/** Programmatic moves (debug API, respawn) are queued here and applied inside the frame loop. */
export const playerCommands: { recover: boolean; teleport: { x: number; z: number; yaw?: number } | null; bike: boolean | null } = {
  recover: false,
  teleport: null,
  bike: null,
};

/**
 * The local player: third-person character controller built on Rapier's
 * kinematic character controller. Handles camera-relative movement, sprint,
 * jump, gravity, slopes, steps and collisions, then poses the avatar.
 */
export function PlayerController() {
  const { world, rapier } = useRapier();
  const look = useSession((s) => s.look);
  const name = useSession((s) => s.username);
  const realShadows = useSettings((s) => QUALITY[s.quality].shadowMapSize > 0);

  const rig = useMemo(() => new AvatarRig(look), [look]);
  const tag = useMemo(() => createNameTag(name || 'You', true), [name]);
  const safe = useRef<{ x: number; z: number }[]>([]);
  const body = useRef<{ collider: Collider; controller: KinematicCharacterController } | null>(null);
  const motion = useRef({ vx: 0, vy: 0, vz: 0, coyote: 0, airTime: 0, yaw: Math.PI });

  useEffect(() => {
    rig.setShadowMode(realShadows);
  }, [rig, realShadows]);

  useEffect(() => {
    tag.position.set(0, 2.02, 0);
    rig.root.add(tag);
    return () => {
      rig.root.remove(tag);
      disposeNameTag(tag);
    };
  }, [rig, tag]);

  useEffect(() => {
    const spawn = pickSpawn();
    const p = runtime.player;
    p.x = spawn.x;
    p.y = spawn.y;
    p.z = spawn.z;
    p.yaw = spawn.yaw;
    p.speed = 0;
    p.verticalSpeed = 0;
    p.grounded = true;
    p.anim = ANIM.idle;
    motion.current = { vx: 0, vy: 0, vz: 0, coyote: 0, airTime: 0, yaw: spawn.yaw };

    const collider = world.createCollider(
      rapier.ColliderDesc.capsule(HALF_HEIGHT - MOVE.capsuleRadius, MOVE.capsuleRadius)
        .setTranslation(spawn.x, spawn.y + HALF_HEIGHT + SKIN, spawn.z)
        .setCollisionGroups(COLLIDE.player),
    );
    // For the debug API: what would a ray through the collision world hit?
    runtime.probe = (x, y, z, dx, dy, dz, max) => {
      const len = Math.hypot(dx, dy, dz) || 1;
      const ray = new rapier.Ray({ x, y, z }, { x: dx / len, y: dy / len, z: dz / len });
      const hit = world.castRay(ray, max, true, undefined, undefined, collider);
      if (!hit) return null;
      const c = hit.collider;
      const t = c.translation();
      const shape = c.shape as unknown as { type: number; halfExtents?: { x: number; y: number; z: number }; radius?: number; halfHeight?: number };
      const names: Record<number, string> = { 0: 'ball', 1: 'box', 2: 'capsule', 6: 'trimesh', 7: 'heightfield', 10: 'cylinder' };
      const size = shape.halfExtents
        ? [shape.halfExtents.x, shape.halfExtents.y, shape.halfExtents.z]
        : shape.radius !== undefined
          ? [shape.radius, shape.halfHeight ?? 0]
          : [];
      return { distance: hit.timeOfImpact, shape: names[shape.type] ?? String(shape.type), at: [t.x, t.y, t.z], size };
    };
    const controller = world.createCharacterController(SKIN);
    controller.setUp({ x: 0, y: 1, z: 0 });
    controller.setSlideEnabled(true);
    controller.enableAutostep(0.42, 0.22, false);
    controller.enableSnapToGround(0.4);
    controller.setMaxSlopeClimbAngle((52 * Math.PI) / 180);
    controller.setMinSlopeSlideAngle((58 * Math.PI) / 180);
    controller.setApplyImpulsesToDynamicBodies(false);
    body.current = { collider, controller };
    performance.mark('campus:control');
    p.active = true;

    return () => {
      runtime.probe = null;
      p.active = false;
      body.current = null;
      try {
        world.removeCharacterController(controller);
        world.removeCollider(collider, false);
      } catch {
        /* the physics world was already torn down */
      }
    };
  }, [world, rapier]);

  useFrame((state, rawDt) => {
    const b = body.current;
    if (!b) return;
    const dt = Math.min(rawDt, 0.05);
    const p = runtime.player;
    const mo = motion.current;

    if (playerCommands.recover) {
      playerCommands.teleport = safe.current.shift() ?? pickSpawn();
      safe.current.length = 0;
      playerCommands.recover = false;
    }
    if (playerCommands.teleport) {
      const t = playerCommands.teleport;
      playerCommands.teleport = null;
      const x = clamp(t.x, WORLD.playable.minX + 1, WORLD.playable.maxX - 1);
      const z = clamp(t.z, WORLD.playable.minZ + 1, WORLD.playable.maxZ - 1);
      // Land on whatever is built here (a stair, a terrace, a stepped seating bank), not on the
      // ground beneath it: the highest collision surface up to 4 m above the terrain. Starting
      // inside something taller (a wall) leaves the player on the ground as before.
      const ground = heightAt(x, z);
      const reach = 4;
      const hit = world.castRay(
        new rapier.Ray({ x, y: ground + reach, z }, { x: 0, y: -1, z: 0 }),
        reach + 0.5,
        true,
        undefined,
        undefined,
        b.collider,
      );
      const floor = hit && hit.timeOfImpact > 0.01 ? Math.max(ground, ground + reach - hit.timeOfImpact) : ground;
      b.collider.setTranslation({ x, y: floor + HALF_HEIGHT + SKIN + 0.05, z });
      mo.vx = mo.vy = mo.vz = 0;
      if (t.yaw !== undefined) mo.yaw = t.yaw;
    }

    // --- bicycle on/off
    if (input.consumeBikeToggle()) p.mounted = !p.mounted;
    if (playerCommands.bike !== null) {
      p.mounted = playerCommands.bike;
      playerCommands.bike = null;
    }
    const bike = p.mounted;
    if ((net.rubs.get(useSession.getState().selfId ?? -1) ?? 0) > performance.now()) mo.yaw = p.yaw;

    // --- desired horizontal velocity, relative to where the camera is looking
    const paused = blocked();
    if (paused) mo.vx = mo.vz = 0;
    const strafe = paused ? 0 : input.strafe();
    const forward = paused ? 0 : input.forward();
    if ((forward || strafe) && !useHud.getState().moved) useHud.getState().set({ moved: true });
    const camYaw = runtime.camera.yaw;
    let wishX = -Math.sin(camYaw) * forward + Math.cos(camYaw) * strafe;
    let wishZ = -Math.cos(camYaw) * forward - Math.sin(camYaw) * strafe;
    const wishLength = Math.hypot(wishX, wishZ);
    if (wishLength > 1) {
      wishX /= wishLength;
      wishZ /= wishLength;
    }
    const moving = wishLength > 0.01;
    const topSpeed = bike ? (input.sprint() ? BIKE.boostSpeed : BIKE.speed) : input.sprint() ? MOVE.sprintSpeed : MOVE.walkSpeed;
    const targetX = wishX * topSpeed;
    const targetZ = wishZ * topSpeed;
    const accel = p.grounded ? (bike ? (moving ? BIKE.accel : BIKE.brake) : moving ? GROUND_ACCEL : GROUND_BRAKE) : moving ? AIR_ACCEL : AIR_DRAG;
    const dvx = targetX - mo.vx;
    const dvz = targetZ - mo.vz;
    const dv = Math.hypot(dvx, dvz);
    const step = accel * dt;
    if (dv <= step) {
      mo.vx = targetX;
      mo.vz = targetZ;
    } else {
      mo.vx += (dvx / dv) * step;
      mo.vz += (dvz / dv) * step;
    }

    // --- gravity and jumping
    if (p.grounded) {
      mo.coyote = COYOTE_TIME;
      if (mo.vy < 0) mo.vy = -2; // small constant push keeps the capsule pressed to the ground
    } else {
      mo.coyote -= dt;
      mo.vy = Math.max(-55, mo.vy - GRAVITY * dt);
    }
    if (mo.coyote > 0 && input.consumeJump(JUMP_BUFFER_MS)) {
      mo.vy = bike ? BIKE.jumpSpeed : JUMP_SPEED;
      mo.coyote = 0;
    }

    // --- move with collisions
    const desired = { x: mo.vx * dt, y: mo.vy * dt, z: mo.vz * dt };
    b.controller.computeColliderMovement(b.collider, desired, rapier.QueryFilterFlags.EXCLUDE_SENSORS, COLLIDE.player);
    const moved = b.controller.computedMovement();
    const grounded = b.controller.computedGrounded();
    const at = b.collider.translation();
    let x = at.x + moved.x;
    let y = at.y + moved.y;
    let z = at.z + moved.z;
    // The campus ends at the far side of its perimeter streets: slide along that edge, never cross it.
    if (!insideBoundary(x, z)) {
      if (insideBoundary(x, at.z)) z = at.z;
      else if (insideBoundary(at.x, z)) x = at.x;
      else {
        x = at.x;
        z = at.z;
      }
    }

    // Never end up under the terrain or out of the world, whatever went wrong.
    const ground = heightAt(x, z);
    if (y < ground - 3 || y < WORLD.minY) {
      const spawn = pickSpawn();
      x = spawn.x;
      z = spawn.z;
      y = spawn.y + HALF_HEIGHT + SKIN + 0.05;
      mo.vx = mo.vy = mo.vz = 0;
    }
    b.collider.setTranslation({ x, y, z });

    // Running into something: drop the blocked part of the velocity so the player does not "stick".
    const desiredHorizontal = Math.hypot(desired.x, desired.z);
    const movedHorizontal = Math.hypot(moved.x, moved.z);
    // Projection onto a steep, climbable ramp trades horizontal travel for
    // height. Braking there can bring a normal walk up the Union steps to a halt.
    const climbing = grounded && moved.y > 0.001;
    if (!climbing && desiredHorizontal > 1e-5 && movedHorizontal < desiredHorizontal * 0.6 && dt > 0) {
      mo.vx = moved.x / dt;
      mo.vz = moved.z / dt;
    }
    if (mo.vy > 0 && moved.y < desired.y * 0.5) mo.vy = 0; // bumped the head
    mo.airTime = grounded ? 0 : mo.airTime + dt;

    // --- publish state
    if (moving) mo.yaw = dampAngle(mo.yaw, Math.atan2(wishX, wishZ), bike ? BIKE.turnRate : TURN_RATE, dt);
    const airborne = mo.airTime > AIR_GRACE;
    p.x = x;
    p.y = y - HALF_HEIGHT - SKIN;
    p.z = z;
    p.yaw = mo.yaw;
    p.grounded = grounded;
    p.verticalSpeed = mo.vy;
    p.speed = damp(p.speed, dt > 0 ? movedHorizontal / dt : 0, 16, dt);
    p.anim = bike ? ANIM.bike : airborne ? ANIM.air : p.speed > MOVE.runThreshold ? ANIM.run : p.speed > 0.4 ? ANIM.walk : ANIM.idle;

    const last = safe.current.at(-1);
    if (grounded && Math.abs(p.y - ground) < 0.3 && (!last || Math.hypot(x - last.x, z - last.z) > 2)) {
      safe.current.push({ x, z });
      if (safe.current.length > 4) safe.current.shift();
    }

    // --- pose the avatar
    rig.root.visible = !runtime.photo.active;
    rig.root.position.set(p.x, p.y, p.z);
    rig.root.rotation.y = p.yaw;
    rig.update(dt, { speed: p.speed, grounded: !airborne, verticalSpeed: mo.vy, bike });
    const id = useSession.getState().selfId ?? -1;
    if ((net.rubs.get(id) ?? 0) > performance.now()) rig.rub();
    else if ((net.waves.get(id) ?? 0) > performance.now()) rig.wave();
    rig.setHeightAboveGround(p.y - ground);
    updateNameTag(tag, state.camera.position.distanceTo(rig.root.position));
  }, -40);

  return <primitive name="local-player" object={rig.root} />;
}
