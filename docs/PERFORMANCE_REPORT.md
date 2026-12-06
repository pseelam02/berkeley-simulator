# Performance report

Measured, not estimated. The figures are from one machine and one browser, stated below; they say nothing about slower hardware, which has not been tested.

## Test conditions

| | |
|---|---|
| Date | 2026-12-06 |
| Machine | Apple M5 Pro, 18 cores, 48 GB, darwin 25.6.0 |
| Graphics | ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Pro, Unspecified Version) |
| Browser | Google Chrome (headless, Playwright), 1280x720, device pixel ratio 1 |
| Build | Production build (`npm run build`), served by the game server on localhost |
| Tool | `npm run perf -- --url http://localhost:PORT` (`scripts/capture-screenshots/measure-performance.mjs`); results in `research/performance/latest.json` |

Headless Chrome is capped at 60 frames per second, so "60" below means "at least 60". Triangle and draw-call counts include the shadow pass.

## Loading

| | |
|---|---|
| Entry screen visible | 31 ms |
| World ready to walk | 1.8 s (local server, warm disk) |
| Requests | 24 |
| Downloaded, uncompressed | 7.9 MB: JavaScript 3.5 MB, textures 1.9 MB, campus data 1.2 MB, terrain 0.8 MB, ground cover 0.4 MB, fonts 0.09 MB |
| On the wire | The server compresses text: the physics engine is 0.84 MB, the game code 0.31 MB and the campus data 0.37 MB gzipped (build output) |
| JavaScript heap after loading | 145 MB |
| `dist/client` on disk | 8736 KB |

Loading over a real network was not measured.

## Drawing

| Quality | View | Frames per second | Draw calls | Triangles | Geometries | Textures |
|---|---|---|---|---|---|---|
| high | sather-gate-from-sproul | 60 | 509 | 1,099,057 | 314 | 59 |
| high | upper-sproul | 60 | 610 | 1,091,325 | 361 | 81 |
| high | campanile-from-campanile-way | 60 | 426 | 1,040,031 | 468 | 82 |
| high | doe-from-memorial-glade | 60 | 479 | 1,070,602 | 561 | 87 |
| high | campus-aerial | 60 | 582 | 959,894 | 590 | 87 |
| medium | sather-gate-from-sproul | 60 | 445 | 895,684 | 608 | 87 |
| medium | upper-sproul | 60 | 542 | 938,509 | 610 | 87 |
| medium | campanile-from-campanile-way | 60 | 386 | 880,971 | 615 | 87 |
| medium | doe-from-memorial-glade | 60 | 427 | 848,305 | 634 | 87 |
| medium | campus-aerial | 60 | 517 | 795,221 | 634 | 87 |
| low | sather-gate-from-sproul | 60 | 302 | 616,134 | 634 | 87 |
| low | upper-sproul | 60 | 388 | 643,839 | 635 | 87 |
| low | campanile-from-campanile-way | 60 | 275 | 565,667 | 635 | 87 |
| low | doe-from-memorial-glade | 60 | 340 | 591,770 | 644 | 87 |
| low | campus-aerial | 60 | 411 | 609,438 | 647 | 87 |

## Multiplayer

The end-to-end test (`npm run test:e2e`) runs two browser sessions against a production build: 44 checks pass, covering movement, collision with Sather Gate, the bridge, climbing the Savio Steps and the Campanile stair, both players seeing each other move, chat both ways, the player counter and leave notices. With two sessions on this machine the second session held 60 frames per second. Larger numbers of players were not tested in this round; the network protocol is unchanged from the first version (15 Hz snapshots, interest management by distance).

## What keeps it this fast

- Buildings are merged into one mesh per material per 220 m tile, so whole districts are culled together.
- Trees, shrubs and stones are instanced in 96–160 m chunks with a cheaper far model; every tree's far model is about a tenth of its near one.
- The terrain is drawn at full, half or quarter resolution by distance. Collision is a single heightfield.
- Windows are texture, not geometry. Landmark ornament (balusters, clock numerals, friezes) is texture or shared merged geometry.
- Photographic textures are 1,024 px JPEGs, 2.3 MB in all; everything else is drawn on a canvas at start-up.
- The quality setting scales pixel ratio, shadow resolution and distance, view distance and vegetation density. A frame-rate monitor lowers the pixel ratio when frames run long.

## Known costs and what has not been done

- About a million triangles at High is a great deal for integrated graphics. The Low setting brings it to about 600,000. It has not been tried on such a machine.
- 6,358 trees cast shadows with their full near geometry inside the shadow radius. A cheaper shadow proxy would save most of that pass.
- There is no occlusion culling: a building hidden behind another is still drawn.
- Textures are not GPU-compressed (KTX2). Texture memory in megabytes was not measured; the table gives the texture count only.
- Mobile browsers were not tested; touch controls do not exist.
