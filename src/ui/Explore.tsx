import { useEffect, useState } from 'react';
import { playerCommands } from '../game/player/PlayerController';
import { net } from '../net/NetworkClient';
import { useSession } from '../state/session';
import { useHud, type Target } from '../state/hud';
import { usePlayers } from '../state/players';
import { runtime } from '../state/runtime';
import { guidance } from '../state/guidance';
import { stops, useWalk, withinReach } from '../state/walk';
import { useChat } from '../state/chat';
import { Postcard } from './Postcard';

const flags = {
  friends: import.meta.env.VITE_FRIENDS !== 'off',
  walk: import.meta.env.VITE_DISCOVERIES !== 'off',
  photo: import.meta.env.VITE_POSTCARDS !== 'off',
};

const close = () => useHud.getState().set({ panel: null });
function follow(target: Target) {
  useHud.getState().set({ target, panel: null });
}

function Friends() {
  const { party, selfId, joined, room, online, inviteError } = useSession();
  const [seats, setSeats] = useState(3);
  const link = useSession((s) => s.inviteLink);
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const roster = usePlayers((s) => s.roster);
  const muted = useChat((s) => s.muted);
  const hidden = useChat((s) => s.hidden);
  const invite = async () => {
    setBusy(true);
    const result = await net.party({ type: 'invite', seats: Math.min(seats, available) });
    setBusy(false);
    if (!result.ok) return setNote(result.error);
    if (!result.invite) return setNote('Invite unavailable. Try again.');
    const url = new URL(location.href);
    url.search = '';
    url.hash = 'invite=' + result.invite;
    useSession.setState({ inviteLink: url.href });
    setNote('');
  };
  const available = 4 - (party?.members.length ?? 1) - (party?.away ?? 0);
  return (
    <>
      <small>{joined ? room + ' · ' + (roster.length + 1) + ' here · ' + (online ?? '…') + ' campus-wide' : 'Playing solo'}</small>
      <h2>Meet at Sather Gate</h2>
      <p>Anyone in this room can see public chat. Your group also shares map markers and discoveries.</p>
      {!joined ? (
        <p>
          Explore while multiplayer connects. Invitations will be available here.{' '}
          <button onClick={() => (inviteError ? net.joinPublic() : net.retryConnection())}>{inviteError ? 'Join public campus' : 'Retry'}</button>
        </p>
      ) : (
        <>
          {(!party || party.host === selfId) && available > 0 && (
            <>
              <div className="row">
                <select aria-label="Friends to invite" value={Math.min(seats, available)} onChange={(e) => setSeats(+e.target.value)}>
                  {Array.from({ length: available }, (_, i) => (
                    <option value={i + 1} key={i}>
                      {i + 1} friend{i ? 's' : ''}
                    </option>
                  ))}
                </select>
                <button className="primary" disabled={busy} onClick={invite}>
                  {link ? 'New link' : 'Invite friends'}
                </button>
              </div>
              {link && !!party?.remaining && (
                <>
                  <p>
                    {party.remaining} reserved · {Math.max(0, Math.ceil((party.expires - now) / 60000))} min left
                  </p>
                  <input aria-label="Invitation link" readOnly value={link} onFocus={(e) => e.target.select()} />
                  <div className="row">
                    <button
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(link);
                          setNote('Link copied');
                        } catch {
                          setNote('Select the link above to copy it.');
                        }
                      }}
                    >
                      Copy link
                    </button>
                    {typeof navigator.share === 'function' && (
                      <button onClick={() => void navigator.share({ title: 'Berkeley Simulator · Unofficial', url: link }).catch(() => {})}>
                        Share
                      </button>
                    )}
                  </div>
                </>
              )}
            </>
          )}
          {note && <p role="status">{note}</p>}
          {party && (
            <>
              <button onClick={() => follow(stops[1])}>Pin Sather Gate</button>
              <button
                onClick={() => {
                  playerCommands.teleport = { x: 0.25, z: 8, yaw: Math.PI };
                  runtime.camera.yaw = 0;
                  close();
                }}
              >
                Go to Gate
              </button>
              <button
                onClick={async () => {
                  const r = await net.party({ type: 'leave' });
                  if (r.ok) {
                    useHud.getState().set({ target: null });
                    close();
                  } else setNote(r.error);
                }}
              >
                Leave group
              </button>
            </>
          )}
          <h3>In this room</h3>
          {roster.map((player) => {
            const friend = party?.members.find((m) => m.id === player.id);
            const last = stops.find((s) => s.id === friend?.found);
            return (
              <div className="row roster" key={player.id}>
                {friend ? (
                  <button className="friend" onClick={() => follow({ name: player.name, friend: player.id, x: friend.x, z: friend.z })}>
                    ◎ {player.name}
                    {last ? ' · ' + last.name : ''}
                  </button>
                ) : (
                  <span>{player.name}</span>
                )}
                <button
                  onClick={() =>
                    useChat.setState({ muted: muted.includes(player.name) ? muted.filter((n) => n !== player.name) : [...muted, player.name] })
                  }
                >
                  {muted.includes(player.name) ? 'Unmute' : 'Mute'}
                </button>
              </div>
            );
          })}
          <button onClick={() => useChat.setState({ hidden: !hidden })}>{hidden ? 'Show chat' : 'Hide chat'}</button>
        </>
      )}
    </>
  );
}

function WalkMenu() {
  const walk = useWalk();
  return (
    <>
      <small>Campus walk · 5–10 min</small>
      <h2>A little Berkeley luck</h2>
      <p>Six places, in any order. Stop nearby to discover each one. Progress stays on this device.</p>
      {stops.map((stop, i) => (
        <button
          key={stop.id}
          className="stop"
          onClick={() => {
            walk.start(i);
            useHud.getState().set({ target: null });
            close();
          }}
        >
          <span>{walk.found.includes(stop.id) ? '✓' : '0' + (i + 1)}</span>
          {stop.name}
          <b>→</b>
        </button>
      ))}
      <div className="row">
        {walk.active && (
          <button
            onClick={() => {
              useWalk.setState({ active: false });
              close();
            }}
          >
            Pause walk
          </button>
        )}
        {!!walk.found.length && <button onClick={() => walk.reset()}>Reset</button>}
      </div>
    </>
  );
}

function Navigation({ target, leg }: { target: Target; leg?: number }) {
  const [, render] = useState(0);
  useEffect(() => {
    const id = setInterval(() => render((i) => i + 1), 120);
    return () => clearInterval(id);
  }, []);
  const route = leg === undefined ? null : guidance(leg, runtime.player);
  const dx = (route ?? target).x - runtime.player.x;
  const dz = (route ?? target).z - runtime.player.z;
  const distance = route?.distance ?? Math.hypot(dx, dz);
  const angle = Math.atan2(dx, -dz) + runtime.camera.yaw;
  return (
    <button className="guide" onClick={() => useHud.setState({ mapExpanded: true })}>
      <b style={{ transform: 'rotate(' + angle + 'rad)' }}>↑</b>
      <span>{target.name} · {Math.round(distance)}&nbsp;m</span>
    </button>
  );
}

export function Explore() {
  const { panel, target, mapExpanded, settingsOpen } = useHud();
  const { party, selfId, inviteError } = useSession();
  const chatOpen = useChat((s) => s.open);
  const atEdge = useHud((s) => s.location === 'Edge of the simulated campus');
  const walk = useWalk();
  const [near, setNear] = useState(-1);
  const [story, setStory] = useState('');
  const [hint, setHint] = useState(false);
  const [dismissed, setDismissed] = useState('');
  const busy = mapExpanded || settingsOpen || chatOpen;
  const photo = party?.photo;
  const me = selfId ?? -1;
  const accepted = photo?.accepted.includes(me);
  useEffect(() => {
    if ((photo || inviteError) && document.pointerLockElement) document.exitPointerLock();
  }, [photo?.request, inviteError]);
  useEffect(() => {
    const t = setInterval(() => setNear(stops.findIndex((s) => withinReach(s, runtime.player))), 180);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    if (!story) return;
    const t = setTimeout(() => setStory(''), 6500);
    return () => clearTimeout(t);
  }, [story]);
  useEffect(() => {
    if (!party) return;
    if (target?.friend) {
      const friend = party.members.find((m) => m.id === target.friend);
      useHud.setState({ target: friend ? { ...target, x: friend.x, z: friend.z } : null });
    }
  }, [party]);
  const grouped = !!party;
  useEffect(() => {
    if (grouped && !useHud.getState().target && !useWalk.getState().active) useHud.setState({ target: stops[1] });
    if (!grouped && useHud.getState().target?.friend) useHud.setState({ target: null });
  }, [grouped]);
  const current = walk.active && flags.walk ? stops[walk.next] : null;
  const nearby = stops[near];
  const discover = () => {
    if (!nearby || !withinReach(nearby, runtime.player)) return;
    if (nearby.id === 'gate') wave();
    if (nearby.id === 'ball') {
      net.rubs.set(me, performance.now() + 1400);
      runtime.player.yaw = Math.atan2(nearby.x - runtime.player.x, nearby.z - runtime.player.z);
    }
    walk.discover(nearby.id);
    if (party)
      void net.party({ type: 'discover', stop: nearby.id }).then((result) => {
        if (!result.ok) setStory('Saved on this device. Couldn’t share this stop with the group.');
      });
    setHint(false);
    setStory((useWalk.getState().found.length === 6 ? 'All six discovered! ' : '') + nearby.story);
    useHud.setState({ target: null, panel: nearby.id === 'glade' && flags.photo ? 'photo' : null });
  };
  function wave() {
    net.waves.set(me, performance.now() + 1900);
    if (selfId) void net.party({ type: 'wave' });
  }
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.repeat || busy || panel || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.code === 'KeyE' && flags.walk) discover();
      if (e.code === 'KeyV') wave();
      if (e.code === 'KeyI' && flags.friends) useHud.setState({ panel: 'friends' });
      if (e.code === 'KeyG' && flags.walk) useHud.setState({ panel: 'walk' });
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  });
  if (busy) return null;
  if (panel)
    return (
      <div
        className="overlay"
        onClick={(e) => {
          if (e.target === e.currentTarget) close();
        }}
      >
        <div className="sheet" role="dialog" aria-modal="true" aria-label={panel}>
          <button className="close" aria-label="Close" onClick={close}>
            ×
          </button>
          {panel === 'friends' ? <Friends /> : panel === 'walk' ? <WalkMenu /> : <Postcard />}
        </div>
      </div>
    );
  const pin = target ?? current;
  return (
    <>
      <div className="trip">
        {atEdge && !pin && (
          <div className="hint">
            Campus ends here. <button onClick={() => follow(stops[1])}>Guide me back</button>
          </div>
        )}
        {inviteError && (
          <div className="hint">
            Group unavailable or expired.
            <button onClick={() => net.joinPublic()}>Join public campus</button>
            <button onClick={() => net.staySolo()}>Stay solo</button>
          </div>
        )}
        {photo && flags.photo && photo.request !== dismissed && (
          <div className="hint">
            {accepted ? 'You’re in the group photo.' : 'Join the group postcard at the Glade?'}
            {accepted ? (
              <button onClick={() => void net.party({ type: 'cancel', request: photo.request })}>Withdraw</button>
            ) : (
              <>
                <button
                  onClick={() =>
                    void net.party({ type: 'accept', request: photo.request }).then((r) => {
                      if (!r.ok) setStory('Meet at Memorial Glade to join the photo.');
                    })
                  }
                >
                  Pose
                </button>
                <button onClick={() => setDismissed(photo.request)}>Decline</button>
              </>
            )}
          </div>
        )}
        {pin && (
          <div className="row">
            <Navigation target={pin} leg={target ? undefined : walk.next} />
            {target ? (
              <button aria-label="Clear pin" onClick={() => useHud.setState({ target: null })}>
                ×
              </button>
            ) : (
              <>
                <button aria-pressed={hint} onClick={() => setHint(!hint)}>Hint</button>
                <button
                  onClick={() => {
                    walk.skip();
                    setHint(false);
                  }}
                >
                  Skip
                </button>
              </>
            )}
          </div>
        )}
        {hint && current && !target && <div className="hint">{current.clue}</div>}
        {story && (
          <div className="hint" role="status">
            {story}
          </div>
        )}
      </div>
      <div className="dock">
        {nearby && flags.walk && (
          <button className="interact" onClick={discover}>
            {nearby.action} <kbd>E</kbd>
          </button>
        )}
        {flags.walk && (
          <button onClick={() => useHud.setState({ panel: 'walk' })}>
            Walk <span>{walk.found.length}/6</span>
          </button>
        )}
        {flags.friends && (
          <button onClick={() => useHud.setState({ panel: 'friends' })}>Friends {party && <span>{party.members.length}</span>}</button>
        )}
        <button onClick={wave}>Wave</button>
      </div>
    </>
  );
}
