import { useEffect, useState } from 'react';
import { Game } from './game/Game';
import { net } from './net/NetworkClient';
import { useSession } from './state/session';
import { EntryScreen } from './ui/EntryScreen';
import { Hud } from './ui/Hud';

export function App() {
  const phase = useSession((s) => s.phase);
  // Paint the entry screen first, then start building the 3D world behind it.
  const [mountGame, setMountGame] = useState(false);

  useEffect(() => {
    net.connect(); // connect early so the entry screen can show who is online
    const id = requestAnimationFrame(() => setMountGame(true));
    return () => cancelAnimationFrame(id);
  }, []);

  return (
    <div className="app">
      <div className="game-layer">{mountGame && <Game />}</div>
      {phase === 'entry' ? <EntryScreen /> : <Hud />}
    </div>
  );
}
