import { useEffect, useRef } from 'react';
import { WORLD } from '../../shared/constants';
import { EXTENT, TRUE_NORTH } from '../game/world/data/campus';
import { MAP_LABELS } from '../game/world/zones';
import { net } from '../net/NetworkClient';
import { useHud } from '../state/hud';
import { runtime } from '../state/runtime';
import { getCampusMap, MAP_COLORS, MAP_SCALE } from './mapRenderer';

/** Metres shown across the small map. */
const MINI_SPAN = 150;
/** Metres shown across the large map: the whole playable area with a margin. */
const FULL_SPAN = WORLD.playable.maxZ - WORLD.playable.minZ + 50;
const GOLD = '#fdb515';

/**
 * Bottom-left minimap. Shows the campus around the player, other players as
 * gold dots (pinned to the edge when out of view) and which way is true north.
 * Pressing M or clicking it opens a map of the whole campus.
 */
export function Minimap() {
  const expanded = useHud((s) => s.mapExpanded);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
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
      const span = expanded ? FULL_SPAN : MINI_SPAN;
      const centerX = expanded ? (WORLD.playable.minX + WORLD.playable.maxX) / 2 : p.x;
      const centerZ = expanded ? (WORLD.playable.minZ + WORLD.playable.maxZ) / 2 : p.z;
      const k = size / span; // canvas pixels per metre
      const half = size / 2;
      const project = (x: number, z: number): [number, number] => [(x - centerX) * k + half, (z - centerZ) * k + half];

      g.setTransform(1, 0, 0, 1, 0, 0);
      g.fillStyle = MAP_COLORS.land;
      g.fillRect(0, 0, size, size);
      g.setTransform(k / MAP_SCALE, 0, 0, k / MAP_SCALE, half - (centerX - EXTENT.minX) * k, half - (centerZ - EXTENT.minZ) * k);
      g.drawImage(map, 0, 0);
      g.setTransform(1, 0, 0, 1, 0, 0);

      if (expanded) {
        g.font = `600 ${11 * dpr}px Inter, system-ui, sans-serif`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.lineWidth = 3 * dpr;
        g.strokeStyle = 'rgba(8, 16, 26, 0.85)';
        g.fillStyle = '#eef2f6';
        for (const [label, x, z] of MAP_LABELS) {
          const [lx, ly] = project(x, z);
          g.strokeText(label, lx, ly);
          g.fillText(label, lx, ly);
        }
      }

      // Other players.
      const margin = 8 * dpr;
      for (const remote of net.remotes.values()) {
        if (!remote.visible) continue;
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
      g.moveTo(8 * dpr, 0);
      g.lineTo(-5.5 * dpr, 5.5 * dpr);
      g.lineTo(-2.5 * dpr, 0);
      g.lineTo(-5.5 * dpr, -5.5 * dpr);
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

  return (
    <div
      className={`minimap${expanded ? ' minimap--expanded' : ''}`}
      onClick={() => useHud.getState().set({ mapExpanded: !expanded })}
      title={expanded ? 'Close map (M)' : 'Open campus map (M)'}
    >
      <canvas ref={canvasRef} className="minimap-canvas" data-testid="minimap" />
      <span className="minimap-key">M</span>
    </div>
  );
}
