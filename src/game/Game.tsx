import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Physics } from '@react-three/rapier';
import { PerformanceMonitor } from '@react-three/drei';
import { Suspense, useEffect, useState } from 'react';
import * as THREE from 'three';
import { runtime } from '../state/runtime';
import { useSession } from '../state/session';
import { useSettings } from '../state/settings';
import { CameraRig } from './camera/CameraRig';
import { DEBUG, installDebugApi } from './debugApi';
import { Backdrop } from './environment/Backdrop';
import { Lighting } from './environment/Lighting';
import { Sky } from './environment/Sky';
import { attachKeyboard } from './input/keyboard';
import { attachMouse } from './input/mouse';
import { PlayerController } from './player/PlayerController';
import { RemotePlayers } from './remote/RemotePlayers';
import { QUALITY } from './quality';
import { World } from './world/World';

installDebugApi();

// Software rasterization on CPU-only runners can take longer than a
// controller step. In debug sessions explicitly requesting manual frames,
// keep R3F, Rapier and networking ticking normally while drawing on demand.
// The full scene still renders during startup, on each capture and in cards.
const manualFrames = DEBUG && new URLSearchParams(window.location.search).get('frames') === 'manual';
function ManualFrames() {
  const { gl, scene, camera } = useThree();
  useFrame(() => {
    if (!useSession.getState().worldReady) gl.render(scene, camera);
  }, 1);
  useEffect(() => {
    const draw = (event: Event) => {
      gl.render(scene, camera);
      event.preventDefault(); // acknowledge a completed draw to the harness
    };
    window.addEventListener('campus:draw', draw);
    return () => window.removeEventListener('campus:draw', draw);
  }, [gl, scene, camera]);
  return null;
}

/** Advances the shared clock and records frame statistics. Runs before everything else each frame. */
function FrameClock() {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);
  runtime.renderer = gl;
  runtime.scene = scene;
  runtime.view = camera;
  useFrame((_, dt) => {
    runtime.time += Math.min(dt, 0.1);
    const perf = runtime.perf;
    perf.frameMs += (dt * 1000 - perf.frameMs) * 0.05;
    perf.fps = 1000 / Math.max(0.001, perf.frameMs);
    perf.drawCalls = gl.info.render.calls;
    perf.triangles = gl.info.render.triangles;
    perf.geometries = gl.info.memory.geometries;
    perf.textures = gl.info.memory.textures;
  }, -100);
  return null;
}

/** Hooks keyboard and mouse up to the canvas for as long as the game is mounted. */
function InputBindings() {
  const canvas = useThree((s) => s.gl.domElement);
  useEffect(() => {
    const detachKeyboard = attachKeyboard();
    const detachMouse = attachMouse(canvas);
    return () => {
      detachKeyboard();
      detachMouse();
    };
  }, [canvas]);
  return null;
}

/** Flags the world as ready once it has actually been drawn. */
function ReadySignal() {
  useEffect(() => {
    performance.mark('campus:physics');
    let frames = 0;
    let id = requestAnimationFrame(function tick() {
      if (++frames >= 3) {
        performance.mark('campus:ready');
        useSession.getState().set({ worldReady: true });
      } else id = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(id);
  }, []);
  return null;
}

/**
 * The 3D scene. Frame callbacks run in a fixed order each frame, set by
 * priority: clock (-100), physics (-50), player (-40), remote players (-35),
 * camera (-30), lighting (-20), everything else, then the render.
 */
export function Game() {
  const maxDpr = useSettings((s) => QUALITY[s.quality].maxDpr);
  const playing = useSession((s) => s.phase === 'playing');
  // 1 = full resolution for the chosen quality; lowered automatically if the frame rate sags.
  const [resolution, setResolution] = useState(1);
  const dpr = Math.max(0.7, Math.min(maxDpr, window.devicePixelRatio || 1) * (0.6 + 0.4 * resolution));

  return (
    <Canvas
      className="game-canvas"
      shadows="percentage"
      dpr={dpr}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
      camera={{ fov: 46, near: 0.5, far: 6000, position: [0.6, 3, 44] }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        // Exposed as a camera would be for a sunny day: white walls in full sun sit just under clipping.
        gl.toneMappingExposure = 0.8;
      }}
    >
      <FrameClock />
      {manualFrames && <ManualFrames />}
      <InputBindings />
      {/* Steps the resolution down while the frame rate stays low, and back up once it recovers. */}
      <PerformanceMonitor factor={1} step={0.2} onChange={({ factor }) => setResolution(factor)} />
      <Sky />
      <Lighting />
      <Backdrop />
      <Suspense fallback={null}>
        <Physics timeStep="vary" updatePriority={-50} gravity={[0, -9.81, 0]}>
          <World />
          {playing && <PlayerController />}
          <RemotePlayers />
          <CameraRig />
        </Physics>
        <ReadySignal />
      </Suspense>
    </Canvas>
  );
}
