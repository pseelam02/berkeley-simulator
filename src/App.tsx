import { lazy, Suspense, useEffect, useState } from 'react';
import { net } from './net/NetworkClient';
import { useSession } from './state/session';
import { EntryScreen } from './ui/EntryScreen';

// The 3D world and its data are a separate download, fetched after the entry
// screen has painted. Everything that touches world data lives behind these.
const Game = lazy(() =>
  import('./game/Game')
    .then((m) => ({ default: m.Game }))
    .catch(() => {
      useSession.setState({ loadFailed: true });
      return { default: () => <></> };
    }),
);
const Hud = lazy(() => import('./ui/Hud').then((m) => ({ default: m.Hud })));

export function App() {
  const phase = useSession((s) => s.phase);
  // Paint the entry screen first, then start building the 3D world behind it.
  const [mountGame, setMountGame] = useState(false);

  useEffect(() => {
    net.connect(); // connect early so the entry screen can show who is online
    const id = requestAnimationFrame(() => {
      performance.mark('campus:entry');
      // Fetch the three world files alongside the renderer and physics chunks.
      // Game imports this same module, so both paths share one load.
      void import('./game/world/data/campus').catch(() => useSession.setState({ loadFailed: true }));
      setMountGame(true);
    });
    return () => cancelAnimationFrame(id);
  }, []);

  return (
    <div className="app">
      <div className="game-layer">
        <Suspense fallback={null}>{mountGame && <Game />}</Suspense>
      </div>
      {phase === 'entry' ? (
        <EntryScreen />
      ) : (
        <Suspense fallback={null}>
          <Hud />
        </Suspense>
      )}
    </div>
  );
}
