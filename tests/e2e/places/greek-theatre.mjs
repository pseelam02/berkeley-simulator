/**
 * Hearst Greek Theatre: the drawn bowl and stage against the 2021 LiDAR, and walking it as a visitor
 * would (research/buildings/greek-theatre/, GREEK in src/game/world/sites.ts).
 */
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { ROOT } from '../lib/harness.mjs';

const G = { x: 509.5, z: -300.6, rotY: Math.atan2(0.874, -0.485) };
/** Theatre frame (x across, z from the stage into the bowl) to world [x, z]. */
const W = (lx, lz) => [G.x + lx * Math.cos(G.rotY) + lz * Math.sin(G.rotY), G.z - lx * Math.sin(G.rotY) + lz * Math.cos(G.rotY)];
const polar = (r, deg) => W(r * Math.sin((deg * Math.PI) / 180), r * Math.cos((deg * Math.PI) / 180));
/** Heading (player yaw) that walks along +z of the theatre frame. */
const INTO_BOWL = Math.atan2(-0.874, 0.485);
const MODEL = ['greek-theatre', 'terrain'];
/** The surface truth is the concrete (bare earth under the 2021 chairs), so the chairs are left out. */
const SURFACE = MODEL;

export default {
  name: 'Hearst Greek Theatre',
  async run(s, { check, fmt }) {
    // Levels (LiDAR, research notes): orchestra 38.3, diazoma 40.35, a mid row, top walk 50.2, stage 40.18, cornice 53.05.
    const levels = [
      ['orchestra floor', W(0, 3), 38.31, 0.1],
      ['diazoma walkway (between the aisles)', polar(22.2, 9.5), 40.35, 0.1],
      ['10th concrete row', polar(24.18 + 0.778 * 9.5, 28.6), 41.9 + 0.4585 * 9, 0.15],
      ['walk round the top', polar(41, -40), 50.15, 0.1],
      ['stage floor', W(8, -12), 40.18, 0.1],
      ['cornice of the stage wall', W(8, -18.5), 53.05, 0.15],
    ];
    const hits = await s.raycast(levels.map((l) => l[1]), MODEL);
    levels.forEach(([label, , want, tol], i) => check(`${label} at the LiDAR level (${want} m)`, hits[i] !== null && Math.abs(hits[i] - want) <= tol, `drawn ${fmt(hits[i])}`));

    // The whole surface: every clean 1 m LiDAR sample inside the theatre, cast through the model.
    const truth = JSON.parse(await readFile(path.join(ROOT, 'research/buildings/greek-theatre/surface-truth.json'), 'utf8')).points;
    const drawn = await s.raycast(truth.map((p) => [p[0], p[1]]), SURFACE);
    const errs = truth.map((p, i) => (drawn[i] === null ? null : drawn[i] - p[2])).filter((e) => e !== null);
    const abs = errs.map(Math.abs).sort((a, b) => a - b);
    const median = abs[Math.floor(abs.length / 2)];
    const p90 = abs[Math.floor(abs.length * 0.9)];
    const within = abs.filter((e) => e <= 0.3).length / abs.length;
    check('whole surface vs LiDAR: median error <= 0.15 m', median <= 0.15, `median ${fmt(median)} m over ${abs.length} points`);
    check('whole surface vs LiDAR: 90th percentile <= 0.6 m', p90 <= 0.6, `p90 ${fmt(p90)} m`);
    check('whole surface vs LiDAR: >= 80% of points within 0.3 m', within >= 0.8, `${Math.round(within * 100)}% within 0.3 m`);

    // Walking: from the orchestra up the central aisle (low steps, then the aisle flight through the
    // 6 ft wall and the half-height aisle steps) all the way to the walk round the top.
    const [ox, oz] = W(0, 4);
    const climb = await s.walk(ox, oz, INTO_BOWL, ['KeyW'], 22000);
    check('climbs the central aisle from the orchestra to the top walk', climb.end.y > 49.75, `from y=${fmt(climb.start.y)} to y=${fmt(climb.end.y)}`);

    // The concrete rows are 16 in high: too tall to step, so between the aisles the 6 ft wall stops you.
    const [dx, dz] = polar(21.8, 9.5);
    const rows = await s.walk(dx, dz, INTO_BOWL - (9.5 * Math.PI) / 180, ['KeyW'], 3000);
    check('away from the aisles the 6 ft wall stops the player', rows.end.y < 41, `stayed at y=${fmt(rows.end.y)}`);

    // The stage wall: walking at it from the stage stops at its face.
    const [sx, sz] = W(8, -11);
    const wall = await s.walk(sx, sz, INTO_BOWL + Math.PI, ['KeyW'], 3000);
    const reached = (wall.end.x - G.x) * Math.sin(G.rotY) + (wall.end.z - G.z) * Math.cos(G.rotY);
    check('the stage wall stops the player at its face', reached > -17.4 && reached < -16, `stopped ${fmt(-reached)} m from the centre (face at 17.2)`);
    check('standing on the stage', Math.abs(wall.end.y - 40.18) < 0.3, `y=${fmt(wall.end.y)}`);

    const state = await s.page.evaluate(() => window.__berkeleySim.state());
    check('location badge names the Greek Theatre', /greek theatre/i.test(state.location), state.location);
  },
};
