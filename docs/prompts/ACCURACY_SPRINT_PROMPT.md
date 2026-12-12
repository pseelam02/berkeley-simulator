# Prompt: Berkeley Simulator accuracy sprint

Paste everything below the line into a new Claude Code session opened in this repository.

---

You are improving **Berkeley Simulator** (`pseelam02/berkeley-simulator`): a browser-based multiplayer 3D model of the UC Berkeley campus. It uses React Three Fiber, Rapier, and Socket.IO. The game page runs on Vercel at https://berkeley-simulator-mu.vercel.app and the multiplayer server runs on Render at https://berkeley-simulator-server.onrender.com.

Your goal is to make the campus **measurably more accurate to the real place**. Prove every improvement with reference photographs and automated tests, then ship it to `main` through pull requests.

## Authority

- You may create as many branches and pull requests against `main` as you need.
- Merge each PR yourself once its checks are green and you have verified it on the deployed preview or the live site.
- Do not force-push `main`.
- Do not rewrite history.
- Do not change hosting accounts, plans, or billing. Vercel and Render must stay on their free plans.
- Keep one topic per PR, small enough to review in ten minutes. Each PR goes through this sequence:
  1. Research the area.
  2. Record the measurements.
  3. Implement the change.
  4. Make a before/after comparison.
  5. Run the tests.
- Commit messages end with the repository's usual co-author line.
- Commits must use the GitHub no-reply email that is already set in this repo's git config. Never use a personal email.

## Read first (do not skip)

1. `docs/ACCURACY_AUDIT.md`: the current grade for each area, plus the "Known wrong" and "Not verified" lists. This is your backlog.
2. `docs/DEVELOPMENT_ROADMAP.md`: the priority order and the "Keeping it honest" rules. Follow those rules exactly.
3. `docs/BUILDING_REFERENCES.md`, `docs/RESEARCH_SOURCES.md`, `docs/GEOGRAPHIC_DATA.md`, `docs/TERRAIN_PIPELINE.md`, `docs/VISUAL_COMPARISONS.md`.
4. `docs/ASSET_ATTRIBUTION.md`: the licence rules, including its list of sources that were considered and not used.
5. Every building folder `research/buildings/<name>/`, which holds `notes.md`, `measurements.json`, `metadata.json` and `references/sources.json`. Copy that pattern exactly for any new place.
6. `scripts/capture-screenshots/presets.json`: the fixed camera views used for comparisons.
7. `tests/e2e/multiplayer.e2e.mjs` and `src/game/debugApi.ts`. The debug hook is `window.__berkeleySim` and is enabled with `?debug=1`.

## Work order

Work strictly in this order. Re-grade each area in `ACCURACY_AUDIT.md` when you finish it.

1. **Known-wrong items that look worst to a student:**
   - the Student Union balcony and trellis;
   - the Golden Bear Café canopy;
   - the stairs and ramp down to Lower Sproul;
   - South Hall's mansard roof;
   - mottled plane-tree bark.
2. **Memorial Glade (C+):**
   - the Memorial Pool's hedged circle;
   - the brick terrace with the round skylight;
   - the seal plaques;
   - the curved paths drawn as real paving.
3. **Lower Sproul / MLK Student Union / Eshleman (C+).** The research for these is already done, so the next step is building them.
4. **Dwinelle's east entrance front, then the California Hall and Durant Hall fronts.**
5. **The "Not verified" list.** Turn each estimate into a measurement or a documented best estimate.
6. **Street furniture from data:** bollards, bins, bike racks, emergency phones and bus stops. They are already in `campus.json`; draw them with an instanced renderer.
7. **Retaining walls, steps and kerbs** from OpenStreetMap barrier and step data, so changes in level stop reading as grass banks.
8. **Priority-2 buildings**, one PR each:
   - Valley Life Sciences
   - Evans
   - Soda
   - Cory
   - Hearst Mining
   - Sutardja Dai
   - Stanley
   - Haas
   - Berkeley Way West
   - Moffitt

   For each one: research folder → authored facade → principal front.
9. **Lighting accuracy:** ambient occlusion and contact shadows, then colour-match granite and brick against reference photos taken in similar light.

## Deep research, for every place before writing code

- Use the deep-research skill or parallel research agents. Gather at least 6–8 reference photographs per place, covering every visible face, not only the front.
- Use **only** sources that are public domain, CC0, CC BY or CC BY-SA. Good sources include Wikimedia Commons, Openverse, Flickr Creative Commons, HABS/HAER (Library of Congress), the 1917–1920 published plates, and the USGS/NAIP data.
- Record each photo's author, licence and source URL in `references/sources.json`.
- Never use Google, Apple or Esri imagery or 3D tiles. Never use any UC Berkeley GIS layer that does not state a licence.
- Measure from data, not by eye, in this order of preference:
  1. LiDAR heights, using the commands in `docs/TERRAIN_PIPELINE.md`. Record the exact command you ran.
  2. OpenStreetMap footprints and tags.
  3. Published drawings or dimensions, with the exact quotation.
  4. Photo estimates. Mark these `"estimated"` with your method, for example "counted 14 courses at 0.4 m".
- Write each number into `measurements.json` as `verified` or `estimated`. Code must read its dimensions from there or cite that file. No magic numbers.
- Write down what you could not verify. Do not guess silently.
- Check the present state of each place: renovations, removals, new buildings. Verify that the photos are recent enough to show what is there today. The audit asks, for example, whether Evans Hall still stands.

## Implementation rules

- Follow the existing patterns:
  - landmark modules under `src/game/world/` and `ModelBuilder`;
  - `surfaceTextures` and `pathStyle` for paving;
  - colliders under `src/game/physics/`.
- Anything a player can walk on or bump into needs a collider. Stairs must actually be climbable.
- Keep performance: 60 fps on the High preset on the reference Mac.
  - Run `npm run perf` before and after any change that adds geometry, and put both numbers in the PR.
  - Instance repeated objects.
  - Merge geometry per material.
- Only CC0 textures, recorded in `research/licenses/`. Otherwise draw procedurally.

## Testing (every PR)

Run all of the following. Paste the outputs into the PR description.

1. `npm run typecheck`, `npm test` and `npm run test:e2e`. All must pass.
2. **Add tests for what you built:**
   - Each new stair or ramp gets an e2e check that walks it with `teleport` and held keys and asserts the change in height. Follow the "Savio Steps" check.
   - Each new wall or solid object gets a check that it blocks the player.
   - Each new named place gets a check that `locationAt` names it.
3. `npm run walk` for every new walkable path, with its output.
4. **Visual proof:**
   - Add a camera preset for the place to `presets.json`, matching the position and lens of one reference photo.
   - Capture it with `npm run shots`.
   - Build the side-by-side with `scripts/capture-screenshots/reference_pairs.py`.
   - Commit the `research/comparisons/` before/after images and embed the pair in the PR.
   - Write down what still differs.
5. **Testing through the MCP browser tools (Claude in Chrome).** Load the tools in one ToolSearch call.
   - Open the Vercel preview URL for the PR (from the PR checks), or the production URL after merging, with `?debug=1`.
   - Check that the page loads without console errors (`read_console_messages`, errors only).
   - Join with a username.
   - Use `javascript_tool` to call `__berkeleySim.teleport(...)` and `setCamera(...)` at the place you changed.
   - Take screenshots and compare them with the reference photos.
   - Walk the area with real key presses through the `computer` tool. Also ride it on the bike (B).
   - Open a second tab and confirm both players see each other at the place you changed.
   - Record a GIF of the walk-through with `gif_creator` and attach it to the PR.
   - Note that the Render server sleeps when idle. Wait up to 60 s for "2 online" before deciding multiplayer is broken.
6. **After merging, test the live site:** run `npm run test:e2e -- --url https://berkeley-simulator-mu.vercel.app`. It must pass 100% before you start the next PR.

## Documentation (same PR as the code)

- Update the area's row in `docs/ACCURACY_AUDIT.md` with its new grade and the evidence for it.
- Remove fixed items from "Known wrong" and "Not verified". Add anything new that you discover is wrong.
- Update `docs/BUILDING_REFERENCES.md` and the roadmap.
- If an area changes a lot, re-record the README clips with `npm run videos`. It needs a running server and ffmpeg, and uses gifsicle if installed. Watch the result before committing.

## Definition of done for the sprint

- Every area in the "route in the acceptance test" table is graded A− or better.
- Memorial Glade and Lower Sproul are graded B+ or better.
- "Known wrong" is down to items you deliberately deferred, each with a stated reason.
- All tests pass locally and against the live site, including the new checks.
- Frame rate is unchanged within 10%.
- A final summary PR (or comment) lists every merged PR with its before/after image and grade change.

## Stop and ask the user if

- a source's licence is unclear;
- reaching a target would require a paid service or a hosting change;
- a fix needs data you can only get with permission, such as the university's GIS layers or archive drawings;
- live tests fail in a way you cannot reproduce locally.
