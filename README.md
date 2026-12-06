# Berkeley Simulator

An unofficial, browser-based multiplayer recreation of the heart of the UC Berkeley campus. Pick a username, spawn on Sproul Plaza, walk through Sather Gate, climb to the Campanile, cross Memorial Glade, and see everyone else who is online doing the same.

> Unofficial fan project. Not affiliated with, sponsored by or endorsed by the University of California, Berkeley.

## What is in it

- **A real slice of campus.** About 385 × 577 m, from Bancroft Way and Telegraph Avenue to just north of Memorial Glade. Building footprints, paths, stairs, lawns, trees, benches and Strawberry Creek come from OpenStreetMap; the ground follows real USGS elevation (about 22 m of relief).
- **Hand-built landmarks:** Sather Gate and its bridge, Upper Sproul Plaza (Ludwig's Fountain, tabling tents, banners), Sproul Hall and the Savio Steps, the Campanile and its esplanade, and Doe Library's north colonnade. Around 95 other buildings are generated from their footprints in a matching style.
- **Third-person character controller:** walk, sprint, jump, slopes, stairs and collision with buildings, trees and furniture.
- **Real multiplayer:** a Node + Socket.IO server, live avatars with usernames, interpolated movement, join/leave notices, global text chat and a live player count.
- **Interface:** title screen over the live campus, minimap and full campus map, location name, chat, controls guide, graphics settings and fullscreen.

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
| Enter, T or / | Open chat. Enter sends, Esc cancels |
| M | Campus map |
| H | Show or hide the controls card |
| F | Fullscreen |
| Esc | Release the mouse |

If the browser refuses to capture the mouse, dragging on the world rotates the camera instead.

## Testing multiplayer

**Two windows on one computer.** With `npm run dev` running, open http://localhost:5173 in two separate browser windows placed side by side and join with different names. Use two windows rather than two tabs: browsers pause the game loop of a hidden tab, so a background tab stops moving and stops reporting its position (it still receives updates and catches up when shown).

**Two computers on the same network.** The dev server listens on all interfaces. When it starts it prints a `Network:` address such as `http://192.168.1.20:5173`; open that on the second computer. Both machines must be on the same network and the first machine's firewall must allow incoming connections on port 5173.

**What to look for.** Each player sees the other's avatar and name, movement is smooth rather than stepped, the counter in the top right reads `2 online`, chat appears on both sides, and closing one window produces a "left" notice on the other.

**Without the server.** If the game server is not running, the title screen says so and you can still explore alone. The client keeps retrying and joins automatically when the server comes back.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Game server and client with hot reload |
| `npm run build` | Production client into `dist/client`, bundled server into `dist/server` |
| `npm start` | Runs the built server, which serves the client and the WebSocket endpoint on one port |
| `npm run typecheck` | Type-checks client, server and tests |
| `npm test` | Unit and server integration tests (Vitest) |
| `npm run test:e2e` | Builds the app, then drives two real browser sessions through it (Playwright) |
| `npm run campus:data` | Regenerates `campus.json` from OpenStreetMap and elevation data |

### Tests

`npm test` runs 37 tests. The server tests start a real server on a spare port and connect real Socket.IO clients to cover joining, name clean-up, movement relay, idle-player silence and keyframes, malformed input, chat delivery and rate limiting, chat history, leaving, room overflow and interest filtering. The rest cover the sanitizers, the spatial grid and the client's interpolation buffer.

`npm run test:e2e` launches two separate Chrome instances and checks 43 things against the production bundle: the title screen, spawning near Sather Gate, walking, sprinting, strafing, jumping, mouse look, being blocked by a gate pylon and a Sproul Hall wall, walking through the gate and across the bridge, climbing the Savio Steps, the second player appearing, smooth remote movement, chat in both directions, the minimap, and leaving. Screenshots are written to `tests/e2e/output/`. It uses your installed Google Chrome; if that is missing, run `npx playwright install chromium` first. Add `--headed` to watch, or `--url http://localhost:5173` to test a server that is already running.

The test inspects the game through `window.__berkeleySim`, a small debug hook that exists in development and whenever the page is opened with `?debug`.

## Architecture

One npm package with three source roots:

```
shared/      Protocol types, constants and input sanitizers used by both sides
server/      Express + Socket.IO game server
src/         Browser client
  state/       Small stores for things that change rarely (session, roster, chat, settings, HUD)
               plus runtime.ts: per-frame state kept outside React
  net/         NetworkClient (socket, remote players) and SnapshotBuffer (interpolation)
  ui/          Entry screen, HUD, minimap, chat
  game/
    Game.tsx       Canvas and scene assembly
    input/         Keyboard and mouse
    physics/       Collision groups and static collider helpers
    player/        Character controller, avatar rig and animation, name tags, spawn
    camera/        Third-person camera and the title-screen camera
    remote/        Other players
    environment/   Sky, sun and shadows, backdrop and clouds
    world/
      data/          campus.json (generated) and its types
      terrain/       Height field, terrain mesh, ground texture
      campus/        Buildings, paths, stairs, bridges, plazas, water
      props/         Instanced trees, shrubs, benches, lamps
      landmarks/     Hand-built landmarks and the modelling toolkit
      sites.ts       Hand-authored layout: landmark ids, ground pads, keep-clear zones
      zones.ts       Location names
scripts/     build-campus-data.mjs
tests/       Unit, integration and end-to-end tests
```

### How the world is built

1. `scripts/build-campus-data.mjs` queries OpenStreetMap (Overpass) and a public elevation service once, at build time. It projects everything into a local frame in metres (origin at Sather Gate, +x campus east, -z campus north, rotated 9.25° from true north so Sproul Plaza runs straight up the map) and writes `src/game/world/data/campus.json`. That file is committed, so the game itself never needs the network for map data.
2. At start-up `terrain/heightfield.ts` turns the elevation samples into a 3 m grid, flattens the ground under each building and plaza, and carves the creek. Everything else asks it for ground heights.
3. Buildings are generated from footprints (`campus/Buildings.tsx`) using style presets in `campus/buildingStyles.ts`. Paths become ribbons draped on the terrain; mapped stairs become treads with a ramp collider; mapped bridges become decks.
4. Landmarks are modelled in code with `landmarks/ModelBuilder.ts` and placed using their real footprints.
5. Trees and furniture use positions from the map where they exist, then rule-based scatter. Everything repeated is instanced and grouped into chunks that switch to a simpler mesh, or disappear, with distance.

All geometry and textures are generated in code. There are no downloaded models, images or sounds.

### Each frame

Frame callbacks run in a fixed order: clock, physics step, local player, remote players and network send, camera, lighting, then rendering. The local player is simulated on the client with Rapier's kinematic character controller, using the frame's own time step.

### Networking

Movement is client-authoritative: each client simulates its own avatar and reports it; the server validates and relays.

| Direction | Event | Payload |
|---|---|---|
| client → server | `join` | `{ name, s? }`, acknowledged with the player's id, everyone already present, recent chat and server settings |
| client → server | `state` | `[x, y, z, yaw, anim]`, at most 15 per second, only when something changed, plus a 1 Hz heartbeat |
| client → server | `chat` | `{ text }`, acknowledged with ok or an error |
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

- **Restyle or resize a building:** add its name to `BY_NAME` in `campus/buildingStyles.ts`.
- **Add a building style:** add a preset to `STYLES` in the same file.
- **Add a landmark:** write a component that builds a `ModelBuilder` (see `landmarks/SproulHall.tsx` for one that decorates a generated building and `landmarks/Campanile.tsx` for one built from scratch), add it to `world/World.tsx`, and, if it needs level ground, add a pad to `GROUND_PADS` in `world/sites.ts`.
- **Name a place:** add a zone to `AUTHORED` in `world/zones.ts`. Named lawns, plazas, paths and buildings in the map data are picked up automatically.
- **Enlarge the map:** change `PLAYABLE` in `scripts/build-campus-data.mjs` and `WORLD.playable` in `shared/constants.ts` to the same values, then run `npm run campus:data`.
- **Add a game mechanic:** add a component inside `<Physics>` in `game/Game.tsx`. It can read the local player from `state/runtime.ts` and other players from `net.remotes`. New network messages go in `shared/protocol.ts`, which types both the client and the server.

### Refreshing map data

```bash
npm run campus:data                        # reuse cached downloads if present
npm run campus:data -- --refresh           # download OpenStreetMap again
npm run campus:data -- --refresh-elevation
```

The public Overpass servers are often busy; the script retries across several mirrors. If none respond it leaves the existing `campus.json` untouched. Hand-authored layout in `world/sites.ts` refers to buildings by OpenStreetMap id, so it survives renames.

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

This project has not been deployed anywhere as part of this work. The single-process setup above was verified locally (`npm run build`, `npm start`, then the end-to-end test against it).

## Attribution and licences

- **Map data** © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors, available under the Open Database License (ODbL). `src/game/world/data/campus.json` is an extract of that data and remains under the ODbL.
- **Elevation** from the U.S. Geological Survey 3D Elevation Program (public domain), retrieved through [OpenTopoData](https://www.opentopodata.org/).
- **Fonts:** Inter and Barlow Condensed, SIL Open Font License 1.1, bundled through Fontsource.
- **Libraries:** React, three.js, React Three Fiber, Drei, Zustand, Socket.IO, Express and Vite (MIT); Rapier (Apache 2.0).
- No third-party 3D models, textures, logos or audio are used. Building and place names are used only to describe real locations. The word "Cal" on avatar hoodies is plain serif text, not the university's script logo, and the university seal is not reproduced.

## Known limitations

- **No cheat protection.** The server trusts each client's reported position within the world's bounds. A modified client could teleport or move too fast.
- **Nothing persists.** There are no accounts; names are not reserved; chat history lives in memory and is lost on restart.
- **Minimal moderation.** Chat has length limits, rate limits and character filtering only. There is no profanity filter, muting, reporting or banning.
- **One server process, rooms of 64.** Larger sessions need the scaling work described above.
- **No proximity voice.** Only the supporting pieces exist.
- **Desktop only.** Keyboard and mouse; no touch or gamepad controls.
- **No audio.**
- **No interiors.** Doors do not open.
- **Approximate architecture.** Landmarks are stylised models that aim to be recognisable, not surveyed reproductions. Other buildings are extrusions of their footprints with estimated heights and a generic facade for their style.
- **Simplified ground.** Terrain is a smoothed 10 m elevation model with level pads under buildings. Real retaining walls and terraces are mostly absent, and the creek is a stylised channel.
- **Map data can be out of date.** The committed extract reflects OpenStreetMap as of July 2026 on the mirror that answered.
- **No post-processing.** Ambient occlusion was considered and left out.
- **Large first load.** The client is about 3.8 MB of JavaScript (1.3 MB gzipped), mostly the physics engine and three.js.
- **Tested in one environment.** Development and automated tests used Google Chrome on an Apple-silicon Mac, where every graphics preset holds 60 frames per second. Other browsers, operating systems and slower hardware have not been checked.
