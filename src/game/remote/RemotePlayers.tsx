import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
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

/** Beyond this distance a remote avatar's limbs are animated only every few frames. */
const ANIMATION_LOD_DISTANCE = 70;

function RemoteAvatar({ entry }: { entry: RosterEntry }) {
  const realShadows = useSettings((s) => QUALITY[s.quality].shadowMapSize > 0);
  const rig = useMemo(() => new AvatarRig(entry.look), [entry.look]);
  const tag = useMemo(() => createNameTag(entry.name, false), [entry.name]);
  const frame = useRef(0);
  const pending = useRef(0);

  useEffect(() => {
    rig.setShadowMode(realShadows);
  }, [rig, realShadows]);

  useEffect(() => {
    tag.position.set(0, 2.02, 0);
    rig.root.add(tag);
    rig.root.visible = false;
    return () => {
      rig.root.remove(tag);
      disposeNameTag(tag);
    };
  }, [rig, tag]);

  useFrame((_, rawDt) => {
    const remote = net.remotes.get(entry.id);
    if (!remote || !remote.visible) {
      rig.root.visible = false;
      return;
    }
    const view = remote.view;
    if (!rig.root.visible && !performance.getEntriesByName('campus:peer').length) performance.mark('campus:peer');
    rig.root.visible = true;
    rig.root.position.set(view.x, view.y, view.z);
    rig.root.rotation.y = view.yaw;

    const cam = runtime.camera;
    const distance = Math.hypot(view.x - cam.x, view.y - cam.y, view.z - cam.z);
    updateNameTag(tag, distance);
    const friend = useSession.getState().party?.members.some(m=>m.id===entry.id);
    tag.material.color.set(friend ? '#55ffcd' : '#ffffff');

    // Far avatars are small on screen: pose them less often.
    pending.current += Math.min(rawDt, 0.1);
    const every = distance > ANIMATION_LOD_DISTANCE * 2 ? 4 : distance > ANIMATION_LOD_DISTANCE ? 2 : 1;
    if (++frame.current % every === 0) {
      rig.update(pending.current, { speed: view.speed, grounded: view.anim !== ANIM.air, verticalSpeed: view.verticalSpeed, bike: view.anim === ANIM.bike });
      pending.current = 0;
    }
    if ((net.rubs.get(entry.id)??0)>performance.now()) rig.rub();
    else if ((net.waves.get(entry.id) ?? 0)>performance.now()) rig.wave();
    rig.setHeightAboveGround(view.y - heightAt(view.x, view.z));
  }, -35);

  return <primitive object={rig.root} />;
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
