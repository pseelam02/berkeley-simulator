import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import { Group } from 'three';
import { distantAvatar, shouldSimplifyAvatar } from './DistantAvatar';
import { ANIM } from '../../../shared/constants';
import { net } from '../../net/NetworkClient';
import { usePlayers, type RosterEntry } from '../../state/players';
import { runtime } from '../../state/runtime';
import { useSession } from '../../state/session';
import { useSettings } from '../../state/settings';
import { AvatarRig } from '../player/AvatarRig';
import { createNameTag, disposeNameTag, updateNameTag } from '../player/NameTag';
import { QUALITY } from '../quality';
import { heightAt } from '../world/terrain/heightfield';

function RemoteAvatar({ entry }: { entry: RosterEntry }) {
  const quality = useSettings((s) => s.quality);
  const realShadows = QUALITY[quality].shadowMapSize > 0;
  const { root, rig, far } = useMemo(() => {
    const rig = new AvatarRig(entry.look);
    const root = new Group();
    root.visible = false;
    root.add(rig.root);
    return { root, rig, far: distantAvatar(rig.root) };
  }, [entry.look]);
  const tag = useMemo(() => createNameTag(entry.name, false), [entry.name]);
  const pending = useRef(0);
  const lastBike = useRef(false);

  useEffect(() => {
    rig.setShadowMode(realShadows);
    far.mesh.castShadow = realShadows;
  }, [rig, far, realShadows]);

  useEffect(
    () => () => {
      far.mesh.dispose();
    },
    [far],
  );

  useEffect(() => {
    tag.position.set(0, 2.02, 0);
    root.add(tag);
    return () => {
      root.remove(tag);
      disposeNameTag(tag);
    };
  }, [root, tag]);

  useFrame(({ camera, size }, rawDt) => {
    const remote = net.remotes.get(entry.id);
    if (!remote || !remote.visible) {
      root.visible = false;
      return;
    }
    const view = remote.view;
    const appeared = !root.visible;
    if (appeared && !performance.getEntriesByName('campus:peer').length) performance.mark('campus:peer');
    root.visible = true;
    root.position.set(view.x, view.y, view.z);
    root.rotation.y = view.yaw;
    const cam = runtime.camera;
    const distance = Math.hypot(view.x - cam.x, view.y - cam.y, view.z - cam.z);
    updateNameTag(tag, distance);
    const friend = useSession.getState().party?.members.some((m) => m.id === entry.id);
    tag.material.color.set(friend ? '#55ffcd' : '#ffffff');

    const pixels = (0.9 * size.height * camera.projectionMatrix.elements[5]) / Math.max(distance, 0.1);
    const wasDistant = far.mesh.parent === root;
    const distant = shouldSimplifyAvatar(quality, pixels, distance, wasDistant);
    if (distant !== wasDistant) {
      root.remove(distant ? rig.root : far.mesh);
      root.add(distant ? far.mesh : rig.root);
    }

    // Interpolate motion every frame. Only the distant limbs can wait.
    const bike = view.anim === ANIM.bike;
    pending.current += Math.min(rawDt, 0.1);
    if (distant && wasDistant && !appeared && bike === lastBike.current && pending.current < (pixels < 18 ? 0.1 : 0.05)) return;
    rig.update(pending.current, { speed: view.speed, grounded: view.anim !== ANIM.air, verticalSpeed: view.verticalSpeed, bike });
    pending.current = 0;
    lastBike.current = bike;
    const now = performance.now();
    if ((net.rubs.get(entry.id) ?? 0) > now) rig.rub();
    else if ((net.waves.get(entry.id) ?? 0) > now) rig.wave();
    if (distant) far.update(bike);
    else if (!realShadows) rig.setHeightAboveGround(view.y - heightAt(view.x, view.z));
  }, -35);

  return <primitive object={root} />;
}

/**
 * Draws every other player in the room and keeps the server informed about the
 * local one. Positions come from the network interpolation buffers each frame;
 * React only re-renders when someone joins or leaves.
 */
export function RemotePlayers() {
  const roster = usePlayers((s) => s.roster);

  useFrame(() => {
    net.update();
    const p = runtime.player;
    if (p.active && useSession.getState().phase === 'playing') net.sendState(p.x, p.y, p.z, p.yaw, p.anim);
  }, -36);

  return (
    <group name="remote-players">
      {roster.map((entry) => (
        <RemoteAvatar key={entry.id} entry={entry} />
      ))}
    </group>
  );
}
