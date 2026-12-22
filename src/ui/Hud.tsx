import { useEffect, useState } from 'react';
import { isTyping } from '../game/input/keyboard';
import { locationAt } from '../game/world/zones';
import { useChat } from '../state/chat';
import { useHud } from '../state/hud';
import { usePlayers } from '../state/players';
import { runtime } from '../state/runtime';
import { useSession } from '../state/session';
import { useSettings, type Quality } from '../state/settings';
import { Explore } from './Explore';
import { TouchControls } from './TouchControls';
import { playerCommands } from '../game/player/PlayerController';
import { Chat } from './Chat';
import { Minimap } from './Minimap';

function toggleFullscreen(): void {
  if (document.fullscreenElement) void document.exitFullscreen();
  else if (document.fullscreenEnabled) void document.documentElement.requestFullscreen().catch(() => {});
}

/** Keyboard shortcuts for the interface (movement keys live in game/input/keyboard.ts). */
function useHotkeys(): void {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isTyping() || e.metaKey || e.ctrlKey || e.altKey) return;
      const hud = useHud.getState();
      if (e.repeat || useChat.getState().open) return;
      if (e.code === 'Escape') {
        hud.set({ mapExpanded: false, settingsOpen: false, panel: null });
        return;
      }
      if (hud.panel || hud.settingsOpen || (hud.mapExpanded && e.code !== 'KeyM')) return;
      if (e.code === 'Enter' && document.activeElement?.tagName === 'BUTTON') return;
      switch (e.code) {
        case 'Enter':
        case 'KeyT':
        case 'Slash':
          e.preventDefault();
          useChat.getState().setOpen(true);
          break;
        case 'KeyM':
          hud.set({ mapExpanded: !hud.mapExpanded });
          break;
        case 'KeyH':
          hud.set({ controlsVisible: !hud.controlsVisible });
          break;
        case 'KeyF':
          toggleFullscreen();
          break;
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);
}

/** Works out which named place the player is standing in, a few times a second. */
function useLocationTracker(): void {
  useEffect(() => {
    const update = () => {
      const p = runtime.player;
      if (!p.active) return;
      const name = locationAt(p.x, p.z);
      if (name !== useHud.getState().location) useHud.getState().set({ location: name });
    };
    update();
    const id = window.setInterval(update, 250);
    return () => window.clearInterval(id);
  }, []);
}

/** Shows "On bike" while the player is riding. Polls the runtime, which is not React state. */
function BikeBadge() {
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    const id = window.setInterval(() => setMounted(runtime.player.mounted), 150);
    return () => window.clearInterval(id);
  }, []);
  if (!mounted) return null;
  return (
    <div className="hud-pill bike-badge" data-testid="bike-badge">
      <kbd>B</kbd> On bike
    </div>
  );
}

function LocationBadge() {
  const location = useHud((s) => s.location);
  return (
    <div className="hud-pill location" data-testid="location">
      <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
        <path fill="currentColor" d="M12 2a7 7 0 0 0-7 7c0 5.2 7 13 7 13s7-7.8 7-13a7 7 0 0 0-7-7Zm0 9.6A2.6 2.6 0 1 1 12 6.4a2.6 2.6 0 0 1 0 5.2Z" />
      </svg>
      <span key={location} className="location-name">
        {location}
      </span>
    </div>
  );
}

function OnlineCount() {
  const joined = useSession((s) => s.joined);
  const connection = useSession((s) => s.connection);
  const others = usePlayers((s) => s.roster.length);
  const state = joined ? 'online' : connection === 'offline' ? 'offline' : 'connecting';
  const label = joined ? `${others + 1} online` : state === 'offline' ? 'Offline · solo' : 'Solo · connecting…';
  return (
    <div
      className={`hud-pill online online--${state}`}
      data-testid="online-count"
      title={joined ? 'Players in this public room' : 'Not connected to the server'}
    >
      <span className="status-dot" />
      {label}
    </div>
  );
}

function FpsReadout() {
  const [text, setText] = useState('');
  useEffect(() => {
    const id = window.setInterval(() => {
      const perf = runtime.perf;
      setText(`${Math.round(perf.fps)} fps · ${perf.drawCalls} draws · ${(perf.triangles / 1000).toFixed(0)}k tris`);
    }, 500);
    return () => window.clearInterval(id);
  }, []);
  return <div className="fps">{text}</div>;
}

const QUALITY_LABELS: Array<[Quality, string]> = [
  ['low', 'Low'],
  ['medium', 'Medium'],
  ['high', 'High'],
];

function SettingsPopover() {
  const settings = useSettings();
  return (
    <div className="settings" role="dialog" aria-label="Settings">
      <button
        className="return-path"
        onClick={() => {
          playerCommands.recover = true;
          useHud.setState({ settingsOpen: false });
        }}
      >
        Return to safety
      </button>
      <div className="settings-row">
        <span className="settings-label">Graphics</span>
        <div className="segmented">
          {QUALITY_LABELS.map(([value, label]) => (
            <button key={value} type="button" className={settings.quality === value ? 'is-active' : ''} onClick={() => settings.setQuality(value)}>
              {label}
            </button>
          ))}
        </div>
      </div>
      <label className="settings-row">
        <span className="settings-label">Look sensitivity</span>
        <input
          type="range"
          min="0.3"
          max="2.5"
          step="0.05"
          value={settings.sensitivity}
          onChange={(e) => settings.setSensitivity(Number(e.target.value))}
        />
      </label>
      <label className="settings-row settings-row--check">
        <input type="checkbox" checked={settings.invertY} onChange={(e) => settings.setInvertY(e.target.checked)} />
        <span>Invert vertical look</span>
      </label>
      <label className="settings-row settings-row--check">
        <input type="checkbox" checked={settings.reducedMotion} onChange={(e) => useSettings.setState({ reducedMotion: e.target.checked })} />
        <span>Reduce camera motion</span>
      </label>
      <label className="settings-row settings-row--check">
        <input type="checkbox" checked={settings.showFps} onChange={(e) => settings.setShowFps(e.target.checked)} />
        <span>Show frame rate</span>
      </label>
    </div>
  );
}

const CONTROLS: Array<[string, string]> = [
  ['W A S D', 'Move'],
  ['Mouse', 'Look around'],
  ['Shift', 'Sprint'],
  ['Space', 'Jump'],
  ['B', 'Bike on / off'],
  ['Enter', 'Chat'],
  ['M', 'Campus map'],
  ['G / I', 'Walk / Friends'],
  ['E / V', 'Discover / Wave'],
  ['Esc', 'Release mouse'],
];

function ControlsGuide() {
  const visible = useHud((s) => s.controlsVisible);
  if (!visible) {
    return (
      <button className="hud-pill controls-toggle" type="button" onClick={() => useHud.getState().set({ controlsVisible: true })}>
        <kbd>H</kbd> Controls
      </button>
    );
  }
  return (
    <div className="controls">
      <div className="controls-head">
        <span>Controls</span>
        <button type="button" onClick={() => useHud.getState().set({ controlsVisible: false })} aria-label="Hide controls">
          <kbd>H</kbd> hide
        </button>
      </div>
      <dl>
        {CONTROLS.map(([keys, action]) => (
          <div key={action} className="controls-row">
            <dt>
              <kbd>{keys}</kbd>
            </dt>
            <dd>{action}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/** In-game interface: location, player count, minimap, chat, controls and settings. */
export function Hud() {
  const pointerLocked = useHud((s) => s.pointerLocked);
  const settingsOpen = useHud((s) => s.settingsOpen);
  const mapExpanded = useHud((s) => s.mapExpanded);
  const chatOpen = useChat((s) => s.open);
  const { panel, touch, moved } = useHud();
  const busy = panel || settingsOpen || mapExpanded || chatOpen;
  const showFps = useSettings((s) => s.showFps);
  useHotkeys();
  useLocationTracker();

  // Mobile keyboards often resize only the visual viewport. Keep the input
  // and its actions above the keyboard, including after Safari scrolls to it.
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!touch || !(chatOpen || mapExpanded) || !viewport) return;
    const root = document.documentElement.style;
    const fit = () => {
      root.setProperty('--visible-height', viewport.height + 'px');
      root.setProperty('--visible-top', viewport.offsetTop + 'px');
    };
    fit();
    viewport.addEventListener('resize', fit);
    viewport.addEventListener('scroll', fit);
    return () => {
      viewport.removeEventListener('resize', fit);
      viewport.removeEventListener('scroll', fit);
      root.removeProperty('--visible-height');
      root.removeProperty('--visible-top');
    };
  }, [touch, chatOpen, mapExpanded]);

  useEffect(() => {
    if (!panel && !mapExpanded && !settingsOpen) return;
    const dialog = document.querySelector<HTMLElement>('.hud [role="dialog"]');
    if (!dialog) return;
    const previous = document.activeElement as HTMLElement | null;
    const controls = () => Array.from(dialog.querySelectorAll<HTMLElement>('button:enabled,input:enabled,select:enabled,a[href]'));
    const initial = dialog.querySelector<HTMLElement>('.close,button') ?? dialog;
    initial.focus({ preventScroll: true });
    const trap = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        useHud.setState({ panel: null, settingsOpen: false, mapExpanded: false });
        return;
      }
      if (e.key !== 'Tab') return;
      const all = controls();
      const destination = e.shiftKey ? all.at(-1) : all[0];
      if (!dialog.contains(document.activeElement) || document.activeElement === (e.shiftKey ? all[0] : all.at(-1))) {
        e.preventDefault();
        destination?.focus();
      }
    };
    document.addEventListener('keydown', trap);
    return () => {
      document.removeEventListener('keydown', trap);
      if (previous?.isConnected) previous.focus({ preventScroll: true });
    };
  }, [panel, mapExpanded, settingsOpen]);

  return (
    <div className={touch ? 'hud touch' : 'hud'}>
      {touch && !busy && <TouchControls />}
      <Explore />
      <div className="hud-top">
        <LocationBadge />
        <BikeBadge />
        <div className="hud-top-right">
          <OnlineCount />
          <button
            className={`hud-icon${settingsOpen ? ' is-active' : ''}`}
            type="button"
            aria-label="Settings"
            title="Settings"
            onClick={() => useHud.getState().set({ settingsOpen: !settingsOpen })}
          >
            <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
              <path fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" d="M4 7h9M19 7h1M4 12h3M13 12h7M4 17h10M20 17h0" />
              <circle cx="16" cy="7" r="2.2" fill="none" stroke="currentColor" strokeWidth="2" />
              <circle cx="10" cy="12" r="2.2" fill="none" stroke="currentColor" strokeWidth="2" />
              <circle cx="17" cy="17" r="2.2" fill="none" stroke="currentColor" strokeWidth="2" />
            </svg>
          </button>
          {document.fullscreenEnabled && (
            <button className="hud-icon" type="button" aria-label="Fullscreen" title="Fullscreen (F)" onClick={toggleFullscreen}>
              <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
                <path
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"
                />
              </svg>
            </button>
          )}
        </div>
      </div>
      {settingsOpen && <SettingsPopover />}
      {showFps && <FpsReadout />}

      {!busy && !moved && (
        <div className="look-hint">
          {touch
            ? 'Drag the stick farther to sprint'
            : pointerLocked
              ? 'WASD to walk · G for the walk · I for friends · Esc for cursor'
              : 'Click to look · WASD to walk'}
        </div>
      )}

      <div className="hud-bottom-left">
        <Chat />
        <Minimap />
      </div>
      <div className="hud-bottom-right">{!touch && <ControlsGuide />}</div>
    </div>
  );
}
