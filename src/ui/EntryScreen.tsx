import { useEffect, useRef, useState, type FormEvent } from 'react';
import { NAME } from '../../shared/constants';
import { requestPointerLock } from '../game/input/mouse';
import { net } from '../net/NetworkClient';
import { useSession } from '../state/session';

const NAME_KEY = 'berkeley-sim:name';

function statusText(connection: string, online: number | null): string {
  if (connection === 'online') {
    if (online === null) return 'Connected';
    if (online === 0) return 'No one else is here yet. Be the first on campus';
    return `${online} ${online === 1 ? 'Bear' : 'Bears'} on campus right now`;
  }
  if (connection === 'connecting') return 'Connecting to the campus server…';
  return 'Server unreachable. You can still explore on your own';
}

/** Title screen shown over the live 3D campus. */
export function EntryScreen() {
  const connection = useSession((s) => s.connection);
  const online = useSession((s) => s.online);
  const worldReady = useSession((s) => s.worldReady);
  const [name, setName] = useState(() => {
    try {
      return localStorage.getItem(NAME_KEY) ?? '';
    } catch {
      return '';
    }
  });
  const [entering, setEntering] = useState(false);
  const [touchOnly] = useState(() => window.matchMedia?.('(hover: none) and (pointer: coarse)').matches ?? false);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    input.current?.focus();
  }, []);

  const enter = async (e: FormEvent) => {
    e.preventDefault();
    if (entering || !worldReady) return;
    setEntering(true);
    // Pointer lock must be requested while handling the click itself.
    requestPointerLock();
    input.current?.blur();
    try {
      localStorage.setItem(NAME_KEY, name.trim());
    } catch {
      /* private browsing: the name just is not remembered */
    }
    await net.enter(name, null);
    useSession.getState().set({ phase: 'playing' });
  };

  return (
    <div className="entry">
      <div className="entry-panel">
        <p className="entry-eyebrow">An unofficial virtual campus</p>
        <h1 className="entry-title">
          Berkeley
          <span>Simulator</span>
        </h1>
        <p className="entry-tagline">
          Walk Sproul Plaza, pass through Sather Gate, climb to the Campanile and meet other Bears in real time.
        </p>

        <form className="entry-form" onSubmit={enter}>
          <label className="entry-label" htmlFor="username">
            Username
          </label>
          <div className="entry-row">
            <input
              id="username"
              ref={input}
              className="entry-input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Oski"
              maxLength={NAME.maxLength}
              autoComplete="off"
              spellCheck={false}
            />
            <button className="entry-button" type="submit" disabled={!worldReady || entering}>
              {!worldReady ? 'Building campus…' : entering ? 'Entering…' : 'Enter Campus'}
            </button>
          </div>
        </form>

        <p className={`entry-status entry-status--${connection}`}>
          <span className="status-dot" />
          {statusText(connection, online)}
        </p>
        {touchOnly && <p className="entry-note">Berkeley Simulator needs a keyboard and mouse. Touch controls are not available yet.</p>}
      </div>

      <p className="entry-disclaimer">
        Unofficial fan project. Not affiliated with, sponsored by or endorsed by the University of California, Berkeley.
        Map data © OpenStreetMap contributors.
      </p>
    </div>
  );
}
