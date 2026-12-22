import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { AvatarRig } from '../game/player/AvatarRig';
import { CAMPANILE } from '../game/world/sites';
import { heightAt } from '../game/world/terrain/heightfield';
import { net } from '../net/NetworkClient';
import { usePlayers } from '../state/players';
import { runtime } from '../state/runtime';
import { useSession } from '../state/session';
import { stops } from '../state/walk';

// Render the scenery and staged, consenting avatars in one synchronous pass.
// The browser never uploads a photo or composites a screen capture of chat.
function renderCard(looks: number[]) {
  const { renderer, scene } = runtime;
  const local = scene?.getObjectByName('local-player');
  if (!scene || !renderer || !local) throw new Error('Scene unavailable');
  const crowd = scene.getObjectByName('remote-players');
  const size = renderer.getSize(new THREE.Vector2());
  const dpr = renderer.getPixelRatio();
  const hidden = (crowd ? [local, crowd] : [local]).map((object) => ({ object, visible: object.visible }));
  const stage = new THREE.Group();
  const glade = stops[5];
  const dir = new THREE.Vector3(CAMPANILE.x - glade.x, 0, CAMPANILE.z - glade.z).normalize();
  const across = new THREE.Vector3(-dir.z, 0, dir.x);
  const base = new THREE.Vector3(glade.x, heightAt(glade.x, glade.z), glade.z).addScaledVector(across, -4);
  for (const [i, seed] of looks.entries()) {
    const rig = new AvatarRig(seed);
    const pos = base.clone().addScaledVector(across, (i - (looks.length - 1) / 2) * 1.12 - 1.75);
    pos.y = heightAt(pos.x, pos.z);
    rig.root.position.copy(pos);
    rig.root.rotation.y = Math.atan2(-dir.x, -dir.z);
    rig.update(0.016, { speed: 0, grounded: true, verticalSpeed: 0, bike: false });
    rig.wave();
    stage.add(rig.root);
  }
  const camera = new THREE.PerspectiveCamera(52, 1280 / 696, 0.3, 6000);
  camera.position.copy(base).addScaledVector(dir, -5.4);
  camera.position.y += 1.26;
  camera.lookAt(
    base
      .clone()
      .addScaledVector(across, -1.15)
      .add(new THREE.Vector3(0, 2.34, 0)),
  );
  const card = document.createElement('canvas');
  card.width = 1280;
  card.height = 800;
  const ctx = card.getContext('2d')!;
  try {
    hidden.forEach(({ object }) => (object.visible = false));
    scene.add(stage);
    renderer.setDrawingBufferSize(1280, 696, 1);
    renderer.render(scene, camera);
    ctx.drawImage(renderer.domElement, 0, 0);
  } finally {
    stage.removeFromParent();
    hidden.forEach(({ object, visible }) => (object.visible = visible));
    renderer.setDrawingBufferSize(size.x, size.y, dpr);
    if (runtime.view) renderer.render(scene, runtime.view);
  }
  ctx.fillStyle = '#fff7e6';
  ctx.fillRect(0, 696, 1280, 104);
  ctx.fillStyle = '#003262';
  ctx.font = 'italic 44px Georgia, serif';
  ctx.fillText('Greetings from Memorial Glade', 38, 763);
  ctx.textAlign = 'right';
  ctx.font = '600 23px Inter, sans-serif';
  ctx.fillText('Berkeley Simulator  ·  Unofficial', 1240, 743);
  ctx.font = '17px Inter, sans-serif';
  ctx.fillText('© OpenStreetMap contributors · openstreetmap.org/copyright', 1240, 775);
  return card.toDataURL('image/png');
}

export function Postcard() {
  const { party, selfId, look } = useSession();
  const [png, setPng] = useState('');
  const [error, setError] = useState('');
  const [capturing, setCapturing] = useState(false);
  const open = useRef(false);
  useEffect(() => {
    open.current = true;
    return () => {
      open.current = false;
    };
  }, []);
  const photo = party?.photo;
  const request = photo?.by === selfId ? photo?.request : undefined;
  useEffect(
    () => () => {
      if (request && useSession.getState().party?.photo?.request === request) void net.party({ type: 'cancel', request });
    },
    [request],
  );
  async function capture(group: boolean) {
    if (capturing) return;
    setCapturing(true);
    try {
      const looks = [look];
      if (group) {
        if (!request || !selfId) throw new Error();
        const result = await net.party({ type: 'capture', request });
        if (!open.current) return;
        if (!result.ok) return setError(result.error);
        if (!result.accepted?.includes(selfId) || result.accepted.length < 2 || useSession.getState().selfId !== selfId) throw new Error();
        for (const id of result.accepted) {
          if (id === selfId) continue;
          const member = usePlayers.getState().roster.find((p) => p.id === id);
          if (!member) throw new Error();
          looks.push(member.look);
        }
      }
      setPng(renderCard(looks));
      if (!group && request) void net.party({ type: 'cancel', request });
      setError('');
    } catch {
      setError('Couldn’t make this postcard. Try again at the Glade.');
    } finally {
      setCapturing(false);
    }
  }
  return (
    <>
      <small>Memorial Glade · Unofficial</small>
      <h2>Wish you were here</h2>
      {png ? (
        <>
          <img alt="Postcard from Memorial Glade" src={png} />
          <div className="row">
            <a className="primary" href={png} download="memorial-glade.png">
              Save PNG
            </a>
            <button onClick={() => setPng('')}>Retake</button>
          </div>
        </>
      ) : (
        <>
          <p>Save a picture on this device. Only avatars who agree to pose will appear. Names and chat stay out of the picture.</p>
          <button className="primary" disabled={capturing} onClick={() => void capture(false)}>
            Solo postcard
          </button>
          {capturing && <p role="status">Confirming who’s posing…</p>}
          {party && !photo && !capturing && (
            <button
              onClick={async () => {
                const result = await net.party({ type: 'pose' });
                setError(result.ok ? '' : result.error);
              }}
            >
              Invite group to pose
            </button>
          )}
          {request && photo && (
            <>
              <p>Posing together for up to 45 seconds. Ready · {photo.accepted.length}</p>
              <button disabled={capturing || photo.accepted.length < 2} onClick={() => void capture(true)}>
                Group postcard
              </button>
            </>
          )}
          {photo && !request && <p>Close to respond to the group invitation.</p>}
        </>
      )}
      {error && <p role="alert">{error}</p>}
    </>
  );
}
