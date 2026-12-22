import { FULL_SPAN, initial, mapView } from './mapView';
import { useEffect, useRef, useState } from 'react';
import { WORLD, insideBoundary } from '../../shared/constants';
import { useSession } from '../state/session';
import { campus, EXTENT, TRUE_NORTH } from '../game/world/data/campus';
import { MAP_LABELS, buildingDisplayName } from '../game/world/zones';
import { net } from '../net/NetworkClient';
import { guidance } from '../state/guidance';
import { stops, useWalk } from '../state/walk';
import { useHud } from '../state/hud';
import { runtime } from '../state/runtime';
import { getCampusMap, MAP_COLORS, MAP_SCALE } from './mapRenderer';

/** Metres shown across the small map. */
const MINI_SPAN = 150;
const destinations = stops.map(({ name, x, z }) => ({ name, x, z }));
for (const [name, x, z] of MAP_LABELS) if (!destinations.some((d) => d.name === name)) destinations.push({ name, x, z });
for (const building of campus.buildings) {
  const name = buildingDisplayName(building.id, building.name);
  if (!name || destinations.some((d) => d.name === name)) continue;
  const [x, z] = building.ring[0];
  if (insideBoundary(x, z)) destinations.push({ name, x, z });
}
const GOLD = '#fdb515';

/**
 * Bottom-left minimap. Shows the campus around the player, other players as
 * gold dots (pinned to the edge when out of view) and which way is true north.
 * Pressing M or clicking it opens a map of the whole campus.
 */
export function Minimap() {
  const expanded = useHud((s) => s.mapExpanded);
  const view = useRef({ ...initial });
  const drag = useRef<{ x: number; y: number; startX: number; startY: number } | null>(null);
  const [query, setQuery] = useState('');
  const term = query.trim().toLowerCase();
  const matches = term ? destinations.filter((d) => d.name.toLowerCase().includes(term)).slice(0, 8) : [];
  const select = (target: { name: string; x: number; z: number }) => {
    setQuery('');
    useHud.getState().set({ target, mapExpanded: false });
  };
  const zoom = (factor: number) => {
    view.current.zoom = Math.min(6, Math.max(1, view.current.zoom * factor));
  };
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    view.current = { ...initial };
    const canvas = canvasRef.current;
    if (!canvas) return;
    const g = canvas.getContext('2d')!;
    const map = getCampusMap();
    let raf = 0;
    let last = 0;

    const draw = (time: number) => {
      raf = requestAnimationFrame(draw);
      if (time - last < 50) return; // 20 fps is plenty for a map
      last = time;

      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const size = Math.round(canvas.clientWidth * dpr);
      if (size === 0) return;
      if (canvas.width !== size || canvas.height !== size) {
        canvas.width = size;
        canvas.height = size;
      }
      const p = runtime.player;
      const span = expanded ? FULL_SPAN / view.current.zoom : MINI_SPAN;
      const centerX = expanded ? view.current.x : p.x;
      const centerZ = expanded ? view.current.z : p.z;
      const { scale: k, project } = mapView(centerX, centerZ, size, span);
      const half = size / 2;
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.fillStyle = MAP_COLORS.land;
      g.fillRect(0, 0, size, size);
      g.setTransform(k / MAP_SCALE, 0, 0, k / MAP_SCALE, half - (centerX - EXTENT.minX) * k, half - (centerZ - EXTENT.minZ) * k);
      g.drawImage(map, 0, 0);
      g.setTransform(1, 0, 0, 1, 0, 0);

      const walk = useWalk.getState();
      const pin = useHud.getState().target;
      const guiding = !pin && walk.active && import.meta.env.VITE_DISCOVERIES !== 'off';
      const target = pin ?? (guiding ? stops[walk.next] : null);
      const route = guiding ? guidance(walk.next, p) : null;
      if (route) {
        g.save();
        g.beginPath();
        const [px, py] = project(p.x, p.z);
        g.moveTo(px, py);
        for (let i = route.next; i < route.points.length; i++) {
          const [x, z] = route.points[i];
          const [u, v] = project(x, z);
          g.lineTo(u, v);
        }
        g.lineJoin = 'round';
        g.lineCap = 'round';
        g.strokeStyle = '#092034';
        g.lineWidth = 5 * dpr;
        g.stroke();
        g.strokeStyle = '#ffce5c';
        g.lineWidth = 2.5 * dpr;
        g.stroke();
        g.restore();
      }

      if (expanded) {
        g.beginPath();
        g.rect(0, 0, size, size);
        WORLD.boundary.forEach(([x, z], i) => {
          const [u, v] = project(x, z);
          if (i === 0) g.moveTo(u, v);
          else g.lineTo(u, v);
        });
        g.closePath();
        g.fillStyle = 'rgba(5,18,32,.54)';
        g.fill('evenodd');
        g.strokeStyle = '#ffe6ac';
        g.lineWidth = dpr;
        g.stroke();
        const occupied: [number, number, number][] = [];
        g.font = `600 ${11 * dpr}px Inter, system-ui, sans-serif`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.lineWidth = 3 * dpr;
        g.strokeStyle = 'rgba(8, 16, 26, 0.85)';
        g.fillStyle = '#eef2f6';
        for (const [label, x, z] of MAP_LABELS) {
          const [lx, ly] = project(x, z);
          const w = g.measureText(label).width / 2 + 4 * dpr;
          if (lx < w || lx > size - w || occupied.some(([x, y, r]) => Math.abs(x - lx) < w + r && Math.abs(y - ly) < 14 * dpr)) continue;
          occupied.push([lx, ly, w]);
          g.strokeText(label, lx, ly);
          g.fillText(label, lx, ly);
        }
      }

      const session = useSession.getState();
      const friends = session.party?.members.filter((m) => m.id !== session.selfId) ?? [];
      // Other players.
      const margin = 8 * dpr;
      for (const remote of net.remotes.values()) {
        if (!remote.visible || friends.some((m) => m.id === remote.id)) continue;
        let [x, y] = project(remote.view.x, remote.view.z);
        const outside = x < margin || x > size - margin || y < margin || y > size - margin;
        x = Math.min(size - margin, Math.max(margin, x));
        y = Math.min(size - margin, Math.max(margin, y));
        g.beginPath();
        g.arc(x, y, (outside ? 3 : 4.5) * dpr, 0, Math.PI * 2);
        g.fillStyle = GOLD;
        g.globalAlpha = outside ? 0.75 : 1;
        g.fill();
        g.globalAlpha = 1;
        g.lineWidth = 1.5 * dpr;
        g.strokeStyle = '#0b1826';
        g.stroke();
        if (expanded) {
          g.font = `600 ${10.5 * dpr}px Inter, system-ui, sans-serif`;
          g.textAlign = 'center';
          g.textBaseline = 'bottom';
          g.lineWidth = 3 * dpr;
          g.strokeStyle = 'rgba(8, 16, 26, 0.9)';
          g.strokeText(remote.name, x, y - 7 * dpr);
          g.fillStyle = GOLD;
          g.fillText(remote.name, x, y - 7 * dpr);
        }
      }

      for (const pin of [...friends, ...(target ? [target] : [])]) {
        const [x, y] = project(pin.x, pin.z);
        g.beginPath();
        g.arc(Math.max(margin, Math.min(size - margin, x)), Math.max(margin, Math.min(size - margin, y)), 6 * dpr, 0, Math.PI * 2);
        g.fillStyle = pin !== target ? '#55ffcd' : '#ff7848';
        g.fill();
        g.lineWidth = 2 * dpr;
        g.strokeStyle = '#fff';
        g.stroke();
      }

      // The local player: view cone, then an arrow showing which way they face.
      const [px, py] = project(p.x, p.z);
      const cam = runtime.camera;
      const look = Math.atan2(-Math.cos(cam.yaw), -Math.sin(cam.yaw));
      g.beginPath();
      g.moveTo(px, py);
      g.arc(px, py, 30 * dpr, look - 0.5, look + 0.5);
      g.closePath();
      g.fillStyle = 'rgba(255, 255, 255, 0.16)';
      g.fill();
      g.save();
      g.translate(px, py);
      g.rotate(Math.atan2(Math.cos(p.yaw), Math.sin(p.yaw)));
      g.beginPath();
      // Keep the white centre legible after the outline at 1× DPR.
      g.moveTo(10.5 * dpr, 0);
      g.lineTo(-7.5 * dpr, 7.5 * dpr);
      g.lineTo(-3.5 * dpr, 0);
      g.lineTo(-7.5 * dpr, -7.5 * dpr);
      g.closePath();
      g.fillStyle = '#ffffff';
      g.fill();
      g.lineWidth = 1.6 * dpr;
      g.strokeStyle = '#003262';
      g.stroke();
      g.restore();

      // True north marker on the rim.
      const r = half - 13 * dpr;
      const nx = half + TRUE_NORTH[0] * r;
      const ny = half + TRUE_NORTH[1] * r;
      g.beginPath();
      g.arc(nx, ny, 8.5 * dpr, 0, Math.PI * 2);
      g.fillStyle = 'rgba(6, 18, 36, 0.85)';
      g.fill();
      g.font = `700 ${10 * dpr}px Inter, system-ui, sans-serif`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillStyle = GOLD;
      g.fillText('N', nx, ny + 0.5 * dpr);
    };

    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [expanded]);

  const canvas = (
    <canvas
      ref={canvasRef}
      className="minimap-canvas"
      data-testid="minimap"
      onWheel={(e) => {
        if (expanded) zoom(e.deltaY > 0 ? 0.8 : 1.25);
      }}
      onPointerDown={(e) => {
        if (!expanded) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = { x: e.clientX, y: e.clientY, startX: e.clientX, startY: e.clientY };
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (!d || !expanded) return;
        const k = FULL_SPAN / view.current.zoom / e.currentTarget.clientWidth;
        const { minX, maxX, minZ, maxZ } = WORLD.playable;
        view.current.x = Math.min(maxX, Math.max(minX, view.current.x - (e.clientX - d.x) * k));
        view.current.z = Math.min(maxZ, Math.max(minZ, view.current.z - (e.clientY - d.y) * k));
        d.x = e.clientX;
        d.y = e.clientY;
      }}
      onPointerCancel={() => (drag.current = null)}
      onPointerUp={(e) => {
        const d = drag.current;
        drag.current = null;
        if (!d || !expanded || Math.hypot(e.clientX - d.startX, e.clientY - d.startY) > 6) return;
        const r = e.currentTarget.getBoundingClientRect();
        const span = FULL_SPAN / view.current.zoom;
        const [x, z] = mapView(view.current.x, view.current.z, r.width, span).unproject(e.clientX - r.left, e.clientY - r.top);
        if (insideBoundary(x, z)) select({ name: 'Map pin', x, z });
      }}
    />
  );
  if (!expanded)
    return (
      <button className="minimap" aria-label="Open campus map" onClick={() => useHud.getState().set({ mapExpanded: true })}>
        {canvas}
        <span className="minimap-key">M</span>
      </button>
    );
  return (
    <div className="map-modal" role="dialog" aria-modal="true" aria-label="Campus map">
      <div className="minimap minimap--expanded">{canvas}</div>
      <div className="map-tools">
        <div className="row">
          <input
            autoComplete="off"
            value={query}
            placeholder="Find a building"
            enterKeyHint="search"
            aria-label="Find a building"
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.nativeEvent.isComposing && matches.length) {
                e.preventDefault();
                e.stopPropagation();
                select(matches[0]);
              }
              if (e.key === 'Escape') useHud.getState().set({ mapExpanded: false });
            }}
          />
          <button onClick={() => useHud.getState().set({ mapExpanded: false })}>Close</button>
        </div>
        {term && (
          <div className="map-results">
            {!matches.length && <p role="status">No places found. Try another name.</p>}
            {matches.map((d) => (
              <button key={d.name} onClick={() => select(d)}>
                {d.name}
              </button>
            ))}
          </div>
        )}
        <div className="row">
          <button onClick={() => zoom(0.7)}>−</button>
          <button onClick={() => (view.current = { ...initial })}>Fit</button>
          <button onClick={() => zoom(1.4)}>+</button>
          <span>Drag to pan · Tap to pin</span>
        </div>
      </div>
    </div>
  );
}
