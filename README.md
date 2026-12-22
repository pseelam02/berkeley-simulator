# Berkeley Simulator

An unofficial, browser-based multiplayer recreation of the heart of the UC Berkeley campus. Pick a username, spawn on Sproul Plaza, walk through Sather Gate, climb to the Campanile, cross Memorial Glade, and meet others in your room.

**Play it now: https://berkeley-simulator-mu.vercel.app** (free hosting: the first visit after a quiet spell can take up to a minute for multiplayer to wake up; you can explore alone meanwhile).

> Unofficial fan project. Not affiliated with, sponsored by or endorsed by the University of California, Berkeley.

### Ride a bike to the Campanile

![Riding a bicycle along Campanile Way to the Campanile](docs/media/bike-campanile.gif)

### Walk up Sproul Plaza and through Sather Gate

![Walking up Sproul Plaza and through Sather Gate](docs/media/walk-sather-gate.gif)

### Play together: a second player rides up and you chat

![A second player rides up and the two chat](docs/media/two-players.gif)

Higher-quality MP4s: [bike](docs/media/bike-campanile.mp4) · [walk](docs/media/walk-sather-gate.mp4) · [multiplayer](docs/media/two-players.mp4). Recorded from the game with `npm run videos`. If the clips sit still, click one to play it (GitHub pauses animations when *Settings → Accessibility → Autoplay animated images* is off).

## What is in it

- **The real campus, from survey data.** The model covers 1.6 × 1.0 km. The map marks the smaller playable boundary. The ground is the 2021 USGS LiDAR survey; 610 building footprints, the paths, lawns and Strawberry Creek come from OpenStreetMap; 590 buildings have surveyed heights and roof shapes. The survey supplies 6,358 tree candidates, with exclusions around authored sites and crossings.
- **Landmarks built from measurements:** Sather Gate and its bridge, Upper Sproul Plaza (banded paving, Ludwig's Fountain, the plane-tree rows, the Free Speech Monument), Sproul Hall and the Mario Savio Steps, the Campanile with its podium and esplanade, Doe Library's north front and terrace, Wheeler Hall's south front, South Hall's entrance front. Twelve more buildings have their own facades.
- **Third-person character controller:** walk, sprint, ride a bicycle, jump, slopes, stairs and collision with buildings, trees and furniture.
- **Real multiplayer:** a Node + Socket.IO server, live avatars with usernames, interpolated movement, join/leave notices, room chat, local mute and hide controls, and separate room and campus counts.
- **Explore together.** Share a link with up to three friends, follow a map pin to Sather Gate and take an optional six-stop walk to Memorial Glade. New landmarks include the Lower Sproul stairs and ramps, the pool and the Main Stacks terrace.
- **Interface.** Touch or mouse and keyboard, searchable campus map, minimap, location, controls guide, graphics settings and fullscreen.
- **A research record:** sources, measurements, reference photographs and an accuracy audit for everything above, in [`docs/`](docs) and [`research/`](research).

## Quick start

Requires Node.js 20.19 or newer (developed on Node 26).

```bash
npm install
npm run dev
```

Open http://localhost:5173, enter a username and press **Enter Campus**.

`npm run dev` starts two processes: the game server on port 3001 and the Vite dev server on port 5173, which proxies `/socket.io` to the game server.

### Controls

| Key | Action |
|---|---|
| W A S D or arrow keys | Move |
| Mouse | Look around (click the world first to capture the mouse) |
| Mouse wheel | Zoom |
| Shift | Sprint |
| Space | Jump |
| B | Get on or off a bicycle (about 2.5× walking speed; Shift for more) |
| Enter, T or / | Open chat. Enter sends, Esc cancels |
| M | Open or close the map. Search for a landmark, pan, zoom or select a pin |
| G | Choose a walk stop, skip, pause or reset progress |
| E | Interact at a stop while standing still |
| I | Invite friends, find someone in your group or mute chat |
| V | Wave |
| H | Show or hide the controls card |
| F | Fullscreen |
| Esc | Release the mouse |

If the browser refuses to capture the mouse, drag on the world to turn. On touch screens move with your left thumb, push farther to sprint and drag on the right to look. Settings include reduced motion and **Return to safety**. Opening the map releases the mouse and stops movement. Click the world to recapture.

### Try a walk with a friend

1. Open **Friends** when online. Choose one to three seats, create a link and send it to the people you want to join. Anyone who has it can use an available seat for ten minutes. Making a new link replaces the old one.
2. Groups share a **public room**. Room chat is visible to everyone there. Group members also see each other's map positions and latest shared discovery. Choose **Pin Sather Gate** to walk there or **Go to Gate** to move there immediately. Group seats survive brief disconnects for 90 seconds in the same tab. Expired invitations offer public entry or solo exploration.
3. Open **Walk** and find the Free Speech Monument. Stop at the ring and choose **Read the ring**. Look for the Gate, Wheeler Hall, South Hall, the 4.0 Ball and the lawn at Memorial Glade. Near the route, the map and arrow follow the next turn. Farther away the compass points directly toward the stop. Skip a clue or visit in any order. Discovery progress works while disconnected.
4. At the Glade, frame a postcard alone or invite the group to pose. Nearby friends can opt in or withdraw during a 45-second request. The picture includes consenting avatars and omits usernames and chat. **Save PNG** saves a local file. The game never uploads the picture.

## Testing multiplayer

**Two windows on one computer.** With `npm run dev` running, open http://localhost:5173 in two separate browser windows placed side by side and join with different names. Use two windows rather than two tabs: browsers pause the game loop of a hidden tab, so a background tab stops moving and stops reporting its position (it still receives updates and catches up when shown).

**Two computers on the same network.** The dev server listens on all interfaces. When it starts it prints a `Network:` address such as `http://192.168.1.20:5173`; open that on the second computer. Both machines must be on the same network and the first machine's firewall must allow incoming connections on port 5173.

**What to look for.** Each player sees the other's avatar and name, movement is smooth rather than stepped, the counter in the top right reads `2 online`, chat appears on both sides, and closing one window produces a "left" notice on the other.

**Without the server.** If the game server is not running, the title screen says so and you can still explore alone. The client keeps retrying and joins automatically when the server comes back.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Game server and client with hot reload |
| `npm run videos` | Re-record the README clips into `docs/media/` (needs a running server and ffmpeg; set `SIM_URL`) |
| `npm run build` | Production client into `dist/client`, bundled server into `dist/server` |
| `npm start` | Runs the built server, which serves the client and the WebSocket endpoint on one port |
| `npm run typecheck` | Type-checks client, server and tests |
| `npm test` | Unit and server integration tests (Vitest) |
| `npm run test:e2e` | Builds the app, then drives two real browser sessions through it (Playwright) |
| `npm run test:places` | Checks measured contacts, routes and landmarks with the real controller |
| `node tests/e2e/wake.e2e.mjs --url http://localhost:3983` | Locally simulates 0, 15 and 60 seconds of unavailable multiplayer, then checks whether walking and recovery work |
| `npm run test:mobile -- --url URL` | Tests touch input and layout in nine emulated phone and tablet sizes |
| `npm run test:route -- --url URL` | Walks continuously from a normal spawn to all six discoveries and a saved postcard link |
| `npm run test:soak -- 24 60` | Runs 24 moving clients for 60 seconds against a private loopback server |
| `npm run test:release -- --url URL` | Exercises touch, group joining, the walk, a group postcard and reconnect |
| `npm run accuracy` | Measures the running world, including separate terrain and contact checks |
| `npm run accuracy:compare` | Compares against the saved baseline. Use the fresh evidence workflow below for release checks |
| `npm run shots -- --set NAME` | Captures every camera preset into `research/comparisons/NAME` (needs `npm run dev` running) |
| `npm run walk -- "x,z,heading,seconds"` | Walks the player along a line and reports how far they got: the test for stairs and openings |
| `npm run perf -- --url URL` | Measures load and frame figures into `research/performance/latest.json` |
| `npm run data:*` | Rebuilds the world data from its sources; see [Refreshing the data](#refreshing-the-data) |

### Tests

`npm test` includes group reservations, consent, map projection and interpolation. The server tests start a real server on a spare port and connect real Socket.IO clients to cover joining, name clean-up, movement relay, idle-player silence and keyframes, malformed input, chat delivery and rate limiting, chat history, leaving, room overflow and interest filtering. The rest cover the sanitizers, the spatial grid and the client's interpolation buffer.

`npm run test:e2e` launches two separate Chrome instances and checks the production bundle, including the title screen, spawning near Sather Gate, walking, sprinting, strafing, jumping, mouse look, being blocked by a gate pier and a Sproul Hall wall, walking through the gate and across the bridge, climbing the Savio Steps to the portico and the Campanile's stair to its podium, the second player appearing, smooth remote movement, chat in both directions, the minimap, and leaving. Screenshots are written to `tests/e2e/output/`. It uses your installed Google Chrome; if that is missing, run `npx playwright install chromium` first. Add `--headed` to watch, or `--url http://localhost:5173` to test a server that is already running.

The test inspects the game through `window.__berkeleySim`, a small debug hook that exists in development and whenever the page is opened with `?debug`.

### Reproduce release checks

Run `npm run build` and then `PORT=3983 npm start` in one terminal. In another, use the following after installing Chromium and the Python environment for `accuracy:photo`. Keep this room free of other players and run suites in sequence so other joins do not interfere with roster checks.

```bash
export SIM_URL=http://localhost:3983 SIM_REPORT_DIR=tests/e2e/output
mkdir -p "$SIM_REPORT_DIR"
npm run test:e2e -- --url "$SIM_URL"
npm run test:places -- --url "$SIM_URL"
npm run test:release -- --url "$SIM_URL"
npm run test:mobile -- --url "$SIM_URL"
npm run test:route -- --url "$SIM_URL"
node tests/e2e/wake.e2e.mjs --url "$SIM_URL"
npm run test:soak -- 24 60
npm run shots -- --set work --url "$SIM_URL/?debug=1"
npm run accuracy:photo -- work
npm run accuracy
npm run accuracy:compare
node tests/accuracy-evidence.mjs
npm run perf -- --url "$SIM_URL"
cp "$SIM_REPORT_DIR/latest.json" "$SIM_REPORT_DIR/native.json"
npm run perf -- --url "$SIM_URL" --slow --repeat 5
```

With `SIM_REPORT_DIR` set, measurements go to that folder and comparison requires a matching local production build and fresh evidence. The 19 captures go to `research/comparisons/work/`. The check validates the reference files, 11 scored pairs, ten camera fits, support probes and survey metrics. CI reads the baseline from the base revision. Keep baseline updates separate from implementation changes. Inspect `surface-probes.json` for the complete survey rows, duplicate IDs, out-of-bounds points and fixed-grid residuals. The historic roof series now counts 558 buildings with a hit across the same 24,876 samples. The Main Stacks terrace accounts for 57 newly covered points of 64 there. That is coverage of a built surface above the underground library, with no claim of a new survey.

The slow profile uses Chromium with 4× CPU throttling, 10 Mbps down, 2 Mbps up and 80 ms latency. Check first paint, cold and warm ready times, input latency and transfer size separately. Run the same walk on a laptop with integrated graphics and physical Android and iOS phones for ten minutes, including an orientation change, background and resume, an offline interval and a return to the Glade. Log device, browser, quality, frame intervals and failures. A desktop touch simulation cannot validate phone thermals.

### Local release measurements (21 December 2026)

In a dedicated room on an M5 Pro with headless Chromium 159 at 1280 × 720, DPR 1, the graphics pass became walkable in 1.62 s. All 21 cases reached the 60 fps cap. Six Low ground views ranged from 122 to 248 draws and 281,370 to 374,067 triangles. High used 577 draws at the Gate and 614 at Upper Sproul, down from 628 and 667 earlier on the branch. Camera framing differs from older reports. A visible remote can add draw calls. The distant model packs a posed walker or rider into one instanced draw, with a separate tag when legible.

Across five throttled cold/warm pairs, median readiness was **5.68 s cold** and **3.87 s warm**. Transfer by readiness was 3.21 MB. The warm median missed the 3 s goal. Earlier on this branch, with another browser suite running, the medians were 8.31 and 6.11 s at 3.56 MB. Those timings reflect both code changes and test conditions. See [release QA](docs/RELEASE_QA.md) for software rendering in CI, real-device checks, mixed-version rollout and rollback.

For the first opt-in playtest, pair a phone player and a desktop player. Check whether they meet within two minutes of both becoming ready, how many finish unassisted, and which place they remember. Compare a walk invitation with an unguided start. Record counts without names, chat or position histories. Ask separately about an optional one-week follow-up.

## Architecture

One npm package with three source roots:

```
shared/      Protocol types, constants and input sanitizers used by both sides
server/      Express + Socket.IO game server
src/         Browser client
  state/       Small stores for things that change rarely (session, roster, chat, settings, HUD)
               plus runtime.ts: per-frame state kept outside React
  net/         NetworkClient (socket, remote players) and SnapshotBuffer (interpolation)
  ui/          Entry screen, HUD, map, touch controls, walk, friends, postcard, chat
  game/
    Game.tsx       Canvas and scene assembly
    input/         Keyboard and mouse
    physics/       Collision groups and static collider helpers
    player/        Character controller, avatar rig and animation, name tags, spawn
    camera/        Third-person camera and the title-screen camera
    remote/        Other players
    environment/   Sky (with cloud and the environment light), sun and shadows, distant backdrop
    world/
      data/          campus.json, terrain.bin, cover.png (all generated) and their types
      terrain/       Height field, terrain mesh with levels of detail, ground shader
      campus/        Buildings, paths, stairs, bridges, plazas, water
      props/         Instanced trees, shrubs, stones, benches, lamps
      landmarks/     Hand-built landmarks and the modelling toolkit
      sites.ts       Hand-authored layout: landmark ids, ground pads, keep-clear zones
      zones.ts       Location names
scripts/     The data pipeline and the checking tools
  import-geographic-data/   OpenStreetMap layers and aerial imagery
  process-elevation/        LiDAR download, rasters, trees, the measuring tool
  generate-buildings/       Building heights and roof parts, campus.json, building metadata
  generate-terrain/         Terrain grid, ground cover, creek profile
  optimize-assets/          CC0 textures
  capture-screenshots/      Camera presets, captures, comparisons, walk and probe tools, performance
research/    Data layers, per-building research, comparisons, licences
docs/        Research, data, accuracy and performance documents
tests/       Unit, integration and end-to-end tests
```

### How the world is built

1. **Offline, once.** The pipeline in `scripts/` downloads OpenStreetMap, the USGS LiDAR point cloud and NAIP aerial imagery, brings them into one frame in metres (origin at Sather Gate, +x campus east, −z campus north, rotated 9.25° so Sproul Plaza runs straight up the map) and writes three committed files: `campus.json` (buildings with measured roofs, paths, areas, trees, furniture), `terrain.bin` (the ground at 2 m) and `cover.png` (what covers the ground at 0.5 m). The browser loads this data from the game host. Production serves losslessly compressed row deltas for elevation. Development and browsers without streaming decompression use the original grid. See [`docs/GEOGRAPHIC_DATA.md`](docs/GEOGRAPHIC_DATA.md) and [`docs/TERRAIN_PIPELINE.md`](docs/TERRAIN_PIPELINE.md).
2. **At start-up** `terrain/heightfield.ts` loads the ground, levels the few places where a hand-built surface must meet it exactly (`GROUND_PADS` and `GROUND_EDGES` in `world/sites.ts`) and cuts the creek to its surveyed bed. Everything else asks it for ground heights.
3. **Buildings** are generated from footprints and LiDAR roof parts (`campus/Buildings.tsx`): walls as tall as the roof behind them, flat roofs with parapets, pitched roofs with real eave, ridge and pitch. Facades come from a family style or from the building's own description (`AUTHORED` in `campus/buildingStyles.ts`), drawn by `campus/bayTextures.ts`.
4. **Landmarks** are modelled in code with `landmarks/ModelBuilder.ts` from the measurements in `research/buildings`, either whole (Campanile, Sproul Hall) or as the principal front of a generated building (Doe, Wheeler, South Hall).
5. **Paving** is draped on the ground: each polygon is cut along the terrain's own triangles. Paths become ribbons; mapped stairs become treads with a ramp collider.
6. **Trees** have six instanced forms. On Low, terrain and paving share one shade map made from tree locations, canopy radii and the sun direction at startup. Medium and High keep real shadows with extra contact shading. Distant tree and creek stone batches switch to simpler geometry. Reduced motion pauses tree sway and water ripples.

Photographic textures (ground, paving, roof tile) are CC0 files in `src/assets/textures`. Everything else is drawn in code. There are no downloaded models or sounds.

### Each frame

Frame callbacks run in a fixed order: clock, physics step, local player, remote players and network send, camera, lighting, then rendering. The local player is simulated on the client with Rapier's kinematic character controller, using the frame's own time step.

### Networking

Movement is client-authoritative: each client simulates its own avatar and reports it; the server validates and relays.

| Direction | Event | Payload |
|---|---|---|
| client → server | `join` | `{ name, s?, attempt?, invite?, resume? }`, acknowledged with the player's id, everyone already present, recent chat and server settings |
| client → server | `state` | `[x, y, z, yaw, anim]`, at most 15 per second, only when something changed, plus a 1 Hz heartbeat |
| client → server | `chat` | `{ text }`, acknowledged with ok or an error |
| client → server | `party` | Acknowledged group actions and gestures with per-session event IDs |
| server → client | `party` | Group membership, map positions, discoveries and current pose request, restricted to members |
| server → client | `wave`, `rub` | Short avatar gestures in the room |
| server → client | `presence` | `{ online }`, sent to every socket, including those still on the title screen |
| server → client | `player:join`, `player:leave` | Player info, or an id |
| server → client | `snapshot` | `{ t, s: [[id, x, y, z, yaw, anim], …] }`, 15 per second, containing only players that changed, plus a keyframe per player every second |
| server → client | `chat` | `{ id, from, name, text, t }` |

The server clamps positions to the world, drops malformed or flooding messages, cleans usernames (2–16 letters, digits and a few punctuation marks; duplicates get a number) and chat (200 characters, control and text-direction characters removed, 5 messages per 10 seconds), and keeps the last 30 chat messages for late joiners.

Clients render other players 150 ms in the past and interpolate between the two states around that moment, so uneven network delivery does not show as stutter. If updates stall, motion continues for up to 150 ms and then holds.

Built for growth, but not yet used at scale:

- `RoomManager` puts players into rooms of 64 and opens another room when one fills.
- `SpatialGrid` limits each player's snapshots to players within 450 m. The same "who is near me" query is what proximity voice would need to decide which peers to connect.
- Running more than one server process would need the Socket.IO Redis adapter and shared room assignment. Neither is implemented.

### Extending it

- **Give a building its own facade:** add it to `AUTHORED` in `campus/buildingStyles.ts`: one storey of one bay, in metres and real colours, and the ground storey if it differs.
- **Change a building's family style:** add its name to `BY_NAME` in the same file, or add a preset to `STYLES`.
- **Add a landmark:** research it first (`research/buildings/<name>/`), measure its levels with `scripts/process-elevation/measure.py`, then write a component that builds a `ModelBuilder` (see `landmarks/Campanile.tsx` for one built whole and `landmarks/WheelerHall.tsx` for a front added to a generated building), add it to `world/World.tsx`, add a camera preset that answers a reference photograph, and walk its stairs with `npm run walk`.
- **Name a place:** add a zone to `AUTHORED` in `world/zones.ts`. Named lawns, plazas, paths and buildings in the map data are picked up automatically.
- **Enlarge the map:** change `extent` in `shared/frame.json` and the boundary polygon in `shared/constants.ts`, then rebuild the data.
- **Add a game mechanic:** add a component inside `<Physics>` in `game/Game.tsx`. It can read the local player from `state/runtime.ts` and other players from `net.remotes`. New network messages go in `shared/protocol.ts`, which types both the client and the server.

### Refreshing the data

```bash
npm run data:osm              # OpenStreetMap layers -> research/geographic (add -- --refresh to download again)
npm run data:aerial           # NAIP aerial tiles
npm run data:lidar            # LiDAR tiles and 0.5 m rasters: about 1.7 GB of downloads
npm run data:massing          # building heights and roof parts, trees
npm run data:terrain          # terrain grid, ground cover, creek profile
npm run data:textures         # CC0 textures
npm run data:campus           # campus.json, building metadata, source manifest
npm run data:all              # everything, in order
```

Only `data:osm` and `data:campus` are plain Node. The others are Python and expect a virtual environment at `scripts/.cache/venv` with numpy, scipy, pyproj, rasterio, laspy[lazrs], pillow and shapely. Downloads are cached in `scripts/.cache`, which is not committed. The public Overpass servers are often busy; the import retries across mirrors and records which one answered. Hand-authored layout in `world/sites.ts` refers to buildings by OpenStreetMap id, so it survives renames.

## Deployment

The game needs one long-running Node process that can hold WebSocket connections. The built server serves the client files and the game protocol on the same port.

```bash
npm ci
npm run build
PORT=8080 npm start
```

On a host such as Railway, Render or Fly.io, or on your own server:

- Build command: `npm ci && npm run build`
- Start command: `npm start`
- Health check path: `/api/health`
- Run exactly one instance. Rooms live in that process's memory, so two instances would be two separate worlds.

| Variable | Default | Purpose |
|---|---|---|
| `PORT` | 3001 | Port to listen on |
| `HOST` | 0.0.0.0 | Interface to bind |
| `STATIC_DIR` | `dist/client` | Built client to serve |
| `CORS_ORIGIN` | none | Comma-separated browser origins allowed to connect, when the client is hosted elsewhere |
| `ROOM_CAPACITY` | 64 | Players per room |
| `SNAPSHOT_HZ` | 15 | Snapshot broadcasts per second |

**Client and server on different hosts.** Build the client with `VITE_SERVER_URL=https://your-game-server.example npm run build:client`, upload `dist/client` to any static host, and start the server with `CORS_ORIGIN=https://your-site.example`.

For a staged rollout, set `VITE_FRIENDS=off`, `VITE_DISCOVERIES=off` or `VITE_POSTCARDS=off` at client build time to disable the corresponding interface. These switches do not disable the server protocol. The live site can lag local changes.

## Attribution and licences

Full details are in [`docs/ASSET_ATTRIBUTION.md`](docs/ASSET_ATTRIBUTION.md).

- **Map data** © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors, available under the Open Database License (ODbL). `src/game/world/data/campus.json` is derived from that data and remains under the ODbL.
- **Terrain, building heights, roof shapes and trees** from the U.S. Geological Survey 3D Elevation Program: LiDAR `CA_AlamedaCounty_2021_B21` and the 1 m DEM (public domain).
- **Ground cover and roof colours** from USDA NAIP aerial imagery through the USGS NAIP Plus service (public domain).
- **Photographic textures** from [ambientCG](https://ambientcg.com/) (CC0).
- **Fonts:** Inter and Barlow Condensed, SIL Open Font License 1.1, bundled through Fontsource.
- **Libraries:** React, three.js, React Three Fiber, Drei, Zustand, Socket.IO, Express and Vite (MIT); Rapier (Apache 2.0).
- No third-party 3D models, logos or audio are used. Building and place names are used only to describe real locations. The word "Cal" on avatar hoodies is plain serif text, not the university's script logo, and the university seal is not reproduced.
- Reference photographs in `research/buildings/*/references` are for comparison only, are not part of the game, and keep their own licences (recorded beside them).

## Accuracy

The campus is built from survey data, not drawn by eye. The documents in [`docs/`](docs) say what was measured, what was estimated and what is still wrong:

| | |
|---|---|
| [`CAMPUS_RESEARCH.md`](docs/CAMPUS_RESEARCH.md) | How the campus was researched and what was found |
| [`RESEARCH_SOURCES.md`](docs/RESEARCH_SOURCES.md) | Every source used or assessed, and what happened when it was opened |
| [`GEOGRAPHIC_DATA.md`](docs/GEOGRAPHIC_DATA.md) | The coordinate frame, the datasets and how well they agree |
| [`TERRAIN_PIPELINE.md`](docs/TERRAIN_PIPELINE.md) | From LiDAR to the ground in the game |
| [`BUILDING_REFERENCES.md`](docs/BUILDING_REFERENCES.md) | Each researched building: measured, estimated, missing |
| [`ACCURACY_AUDIT.md`](docs/ACCURACY_AUDIT.md) | Where the game stands against the real campus |
| [`VISUAL_COMPARISONS.md`](docs/VISUAL_COMPARISONS.md) | Captures against reference photographs |
| [`RELEASE_QA.md`](docs/RELEASE_QA.md) | Verification, rollout and rollback for the guided walk |
| [`PERFORMANCE_REPORT.md`](docs/PERFORMANCE_REPORT.md) | Measured load and frame figures |
| [`ASSET_ATTRIBUTION.md`](docs/ASSET_ATTRIBUTION.md) | Licences |
| [`DEVELOPMENT_ROADMAP.md`](docs/DEVELOPMENT_ROADMAP.md) | What to do next |

## Known limitations

- **No cheat protection.** The server trusts each client's reported position within the world's bounds. A modified client could teleport or move too fast.
- **No accounts.** The browser remembers the last entered name, settings and walk progress if local storage is available. Group reservations, room chat and reconnect state live in memory and disappear on server restart.
- **Limited moderation.** Chat has length and rate limits, character filtering and local hide and mute controls. There is no reporting, banning or profanity filter.
- **One server process, rooms of 64.** Larger sessions need the scaling work described above.
- **No proximity voice.** Only the supporting pieces exist.
- **Touch support is experimental.** Automated tests emulate phones. Physical device performance needs validation. No gamepad controls.
- **No audio.**
- **No interiors.** Doors do not open.
- **Uneven detail.** Sather Gate, Sproul Plaza, Sproul Hall, the Campanile and Doe's north front are built from measurements. Wheeler, South Hall and Bancroft have their principal fronts. Many other buildings use generated facades. Some footprints, roof shapes and levels are missing or estimated. See the accuracy audit.
- **Ground at 2 m.** Kerbs, steps and retaining walls exist only where they were modelled by hand; elsewhere they are slopes.
- **Data dates.** LiDAR is from July 2021; OpenStreetMap buildings and paths from December 2026, point features from May 2026. Buildings finished after 2021 have estimated heights.
- **One time of day**, a clear summer afternoon. No ambient occlusion.
- **Large first load.** About 8 MB uncompressed: 3.6 MB of JavaScript (1.2 MB gzipped, mostly the physics engine and three.js), 1.9 MB of textures, 2.4 MB of campus data.
- **Tested in one environment.** Google Chrome on an Apple-silicon Mac, where every graphics preset holds 60 frames per second. Other browsers, operating systems and slower hardware have not been checked.

## Hosting (free)

- **Game page:** Vercel Hobby plan, configured by `vercel.json`. Its build sets `VITE_SERVER_URL` to the multiplayer server.
- **Multiplayer server:** Render free plan, configured by `render.yaml`. `CORS_ORIGIN` is set in Render to the Vercel address. Free instances sleep after about 15 minutes without visitors and take up to a minute to wake.
- Both redeploy automatically on every push to `main`. To check the live site: `npm run test:e2e -- --url https://berkeley-simulator-mu.vercel.app`.

## License

Code: [MIT](LICENSE). Data, textures and reference photographs keep their own licences; see [docs/ASSET_ATTRIBUTION.md](docs/ASSET_ATTRIBUTION.md). Map data © OpenStreetMap contributors.
