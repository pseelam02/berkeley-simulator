import { useEffect, useRef, type PointerEvent } from 'react';
import { input } from '../game/input/keyboard';
import { rotateCamera } from '../game/input/mouse';

export function TouchControls() {
  const stick = useRef<number | null>(null);
  const look = useRef<{ id: number; x: number; y: number } | null>(null);
  const pad = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const reset = () => {
      stick.current = null;
      look.current = null;
      input.x = input.z = 0;
      input.boost = false;
      pad.current?.style.removeProperty('--knob');
    };
    window.addEventListener('blur', reset);
    window.addEventListener('orientationchange', reset);
    document.addEventListener('visibilitychange', reset);
    return () => {
      reset();
      window.removeEventListener('blur', reset);
      window.removeEventListener('orientationchange', reset);
      document.removeEventListener('visibilitychange', reset);
    };
  }, []);
  const move = (e: PointerEvent<HTMLDivElement>) => {
    if (stick.current !== e.pointerId) return;
    const r = e.currentTarget.getBoundingClientRect();
    const reach = (r.width - 46) / 2;
    const x = (e.clientX - r.left - r.width / 2) / reach;
    const z = (e.clientY - r.top - r.height / 2) / reach;
    const radius = Math.max(1, Math.hypot(x, z));
    input.x = x / radius;
    input.z = -z / radius;
    input.boost = Math.hypot(x, z) > 1.45;
    e.currentTarget.style.setProperty('--knob', 'translate(' + input.x * reach + 'px,' + -input.z * reach + 'px)');
  };
  return (
    <>
      <div
        className="look-pad"
        aria-label="Drag to look"
        onPointerDown={(e) => {
          if (look.current) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          look.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
        }}
        onPointerMove={(e) => {
          const p = look.current;
          if (!p || p.id !== e.pointerId) return;
          rotateCamera((e.clientX - p.x) * 2, (e.clientY - p.y) * 2);
          p.x = e.clientX;
          p.y = e.clientY;
        }}
        onLostPointerCapture={(e) => {
          if (look.current?.id === e.pointerId) look.current = null;
        }}
      />
      <div
        ref={pad}
        className="stick"
        aria-label="Move"
        onPointerDown={(e) => {
          if (stick.current !== null) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          stick.current = e.pointerId;
          move(e);
        }}
        onPointerMove={move}
        onLostPointerCapture={(e) => {
          if (stick.current !== e.pointerId) return;
          stick.current = null;
          input.x = input.z = 0;
          input.boost = false;
          e.currentTarget.style.removeProperty('--knob');
        }}
      >
        <i />
      </div>
      <div className="touch-actions">
        <button onClick={() => input.bike()}>Bike</button>
        <button
          onPointerDown={() => input.jump()}
          onClick={(e) => {
            if (e.detail === 0) input.jump();
          }}
        >
          Jump
        </button>
      </div>
    </>
  );
}
