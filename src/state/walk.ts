import { runtime } from './runtime';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export const stops = [
  {
    id: 'speech',
    name: 'Free Speech Monument',
    x: 3,
    z: 87.9,
    y: 0.56,
    r: 4,
    clue: 'Turn south, away from the Gate. Find the small circle set into the bricks.',
    action: 'Read the ring',
    story: 'The ring marks a tiny space dedicated to free speech. Imagine that space extending all the way into the sky.',
  },
  {
    id: 'gate',
    name: 'Sather Gate',
    x: 0.25,
    z: 1,
    y: 0,
    r: 6,
    clue: 'Meet under the bronze arch at the north end of Sproul Plaza.',
    action: 'Wave hello',
    story: 'The Gate once marked the southern edge of campus. Listen for the creek just beyond it.',
  },
  {
    id: 'wheeler',
    name: 'Wheeler Hall',
    x: 53,
    z: -77,
    y: 6.45,
    r: 5,
    clue: 'Cross the creek, then look for six columns above a row of arches.',
    action: 'Look up',
    story: 'Six Ionic columns frame seven bays. The stair narrows as the ground climbs along the building.',
  },
  {
    id: 'south',
    name: 'South Hall',
    x: 113.8,
    z: -107.9,
    y: 13.05,
    r: 2.1,
    clue: 'On the east side of the brick building, take either stair to the porch.',
    action: 'Visit the porch',
    story: 'These two stairs meet at the entrance to the oldest building on campus, completed in 1873.',
  },
  {
    id: 'ball',
    name: 'The 4.0 Ball',
    x: 172.43,
    z: -220.86,
    y: 15.62,
    r: 3,
    clue: 'Go north from the Campanile and find the stone sphere where the brick paths cross.',
    action: 'Rub for luck',
    story: 'Students rub this stone for good luck before exams. A perfect GPA remains a matter of tradition.',
  },
  {
    id: 'glade',
    name: 'Memorial Glade',
    x: 7.7,
    z: -314.57,
    y: 3.65,
    r: 9,
    clue: 'Head for the west end of the Glade, east of the pool. Turn back toward the tower.',
    action: 'Frame a postcard',
    story: 'From the lawn, the Campanile rises above Doe. Save this view or invite your friends to pose.',
  },
];

export function withinReach(stop: (typeof stops)[number], p: { x: number; y: number; z: number; speed: number; grounded: boolean }) {
  const dx = stop.x - p.x,
    dz = stop.z - p.z;
  const distance = Math.hypot(dx, dz);
  if (!p.grounded || p.speed >= 1 || Math.abs(p.y - stop.y) >= 1.15 || distance >= stop.r) return false;
  // Leave the final 60 cm for the monument's own collider.
  return distance <= 0.6 || !runtime.probe?.(p.x, p.y + 1.35, p.z, dx, stop.y - p.y, dz, distance - 0.6);
}

interface Walk {
  active: boolean;
  found: string[];
  next: number;
  start: (index?: number) => void;
  discover: (id: string) => void;
  skip: () => void;
  reset: () => void;
}

export const useWalk = create<Walk>()(
  persist(
    (set) => ({
      active: false,
      found: [],
      next: 0,
      start: (next = 0) => set({ active: true, next }),
      discover: (id) =>
        set((s) => {
          const found = Array.from(new Set([...s.found, id]));
          const next = stops.findIndex((stop) => !found.includes(stop.id));
          return { found, next: Math.max(0, next), active: next >= 0 && s.active };
        }),
      skip: () =>
        set((s) => {
          for (let offset = 1; offset < stops.length; offset++) {
            const next = (s.next + offset) % stops.length;
            if (!s.found.includes(stops[next].id)) return { next };
          }
          return { active: false };
        }),
      reset: () => set({ active: false, found: [], next: 0 }),
    }),
    { name: 'berkeley-sim:luck-v1', version: 1 },
  ),
);
