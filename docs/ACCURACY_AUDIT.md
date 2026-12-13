# Accuracy audit

Where the game stands against the real campus on 6 December 2026, subject by subject: what agrees, what is known to differ, and what has not been checked. It is the honest counterpart to the screenshots.

The scale used here:

- **A**: built from measurements, checked against reference photographs from the same viewpoint, and walkable.
- **B**: surveyed massing with the building's own front or facade; right in plan, height and character, simplified in detail.
- **C**: surveyed massing with a generic facade for its type; right in plan and height only.
- **D**: wrong, missing or not attempted.


## Measured accuracy

The grades below are judgements. Alongside them, `npm run accuracy` measures the game against the 2021 LiDAR survey and the reference photographs, and writes [`research/accuracy/SCOREBOARD.md`](../research/accuracy/SCOREBOARD.md). Baseline (December 2026): roof height median error 0.11 m, 95th percentile 1.51 m; walkable ground median 0.04 m, 95th percentile 0.37 m, 83% within 0.15 m; photo-match mean 0.67. Every change in the accuracy sprint reports its before/after scoreboard.

## The route in the acceptance test

Spawn on Sproul Plaza, walk through Sather Gate, north to the Campanile, on to Memorial Glade.

| Stretch | Grade | What a student would notice is right | What they would notice is wrong |
|---|---|---|---|
| Upper Sproul Plaza | A− | Brick and dark bands in the right places; the brick square's grid; Ludwig's Fountain low and off-centre; three straight rows of pollarded planes with the gap in the middle; raised lawns behind a kerb; Free Speech Monument; the fall to Bancroft Way | No café canopy on the north-west; the Student Union has the right walls but no balcony or trellis; plane bark is striped rather than mottled; no crowds |
| Sproul Hall | A− | H plan, portico of four columns between piers, attic, tile roofs, three flights of steps at surveyed levels, lettering | Rear and ends plain; window sizes estimated; no aerials; the big live oaks in front are generic broadleaf trees |
| Sather Gate and bridge | A | Four piers, basket arch, lettering, wreath and star, globes, side portals; bridge rising to the north; creek below | Ornament is drawn, not surveyed; the pier reliefs are missing |
| Sather Road to Wheeler | B | Wheeler's south front: arcade, six columns, urns, pavilions, steps running into the slope | Heights of the front are photo estimates; east and west sides lack their recesses; Dwinelle opposite has the right colour and windows but not its entrance front |
| South Hall | B+ | Brick, arched windows, stone basement, door a storey up with the double stair; a 70° slate mansard to the LiDAR curb (28.3 m), a pale metal roof to the 30.5 m ridge, flat wing decks at 27.6 m, eight tall arched dormers a side, iron cresting on every curb, the four roof stacks where the LiDAR finds them (roof error vs LiDAR: median 2.91 m → 0.24 m) | Wing chimney breasts drawn as plain full-height pillars, not the projecting stone-trimmed pavilions; west face assumed to mirror the east (no free modern photograph) |
| Campanile and esplanade | A | Proportions, taper, panels, slits, clocks, belfry, crown, podium, brick stair, balustrades, plane grid, 4.0 Ball | Entrance canopy is a guess at an unphotographed object; belfry levels are within about 0.5 m, not exact |
| Bancroft Library | B− | Plain grid of tall windows, attic, tile roof, roof box | No entrance steps or door; attic windows do not follow the 3-per-2-bay rhythm |
| Doe Library | A− | Basement storey, sixteen columns in rhythm, giant windows, lettering, tile gable with skylights and cresting, terrace, four glass pyramids, curved steps | Columns are less prominent than in life (no ambient occlusion); south block generic; no lamp standards of the real pattern; balustrades simplified |
| Memorial Glade | C+ | Open lawn of the right shape and slope, trees only at the edges, Doe and the Campanile in the right places | Memorial Pool is bare water; the brick terrace with the round skylight is missing; paths are map lines |

## Whole campus

| Aspect | Grade | Notes |
|---|---|---|
| Positions and plan | A | Every building, path and tree is where the map or the LiDAR puts it. Datum difference between the two corrected. |
| Ground levels | A− | The 2021 survey at 2 m. Kerbs, small walls and steps exist only where modelled by hand (Sproul Plaza, Sproul Hall, Campanile, Doe, Wheeler, South Hall). Elsewhere a retaining wall is a steep grass bank. |
| Building heights and roof shapes | A− | Measured for 590 of 610 buildings. Complex roofs are simplified to at most 14 parts each; dormers, chimneys and plant are not modelled outside the landmarks. 19 newer buildings use tag heights. |
| Facades | C+ | Twelve named buildings have their own colours and window rhythm; the rest share six family styles. No building other than the landmarks has its real entrance. |
| Trees | B | Real positions, heights and crown widths. Species is known only for mapped trees and a few rules; redwoods are under-counted (121 conifers detected). Five tree forms. |
| Strawberry Creek | B− | Real course and bed levels; dark water, stones, planted banks. No rocks of real size, no riffles, no footbridges beyond the mapped ones. |
| Paving | B | Real extents from the map; real materials only where authored. |
| Street furniture | C | Benches and lamps from the map with generic models. Mapped bollards, bins, bike racks, emergency phones and bus stops are in the data but not yet drawn. |
| Lighting | B | Sun, sky-lit environment, soft cloud, haze, exposure set for a sunny afternoon. One time of day. No ambient occlusion, so recessed detail reads flat in shade. |
| Surroundings | C | Streets and city blocks from the map with generic buildings; real regional terrain in the distance; no traffic. |
| Lower Sproul, Student Union, Eshleman, Zellerbach | C+ | Right walls on right massing; none of the 2015 plaza is modelled. |
| Hearst Greek Theatre | A− | Bowl, aisles, parapets, stage wall, columns, doors and frieze built from Armes (1905) and the 2021 LiDAR; whole surface within 0.05 m median of 3,816 LiDAR points (p90 0.55 m); walkable to the top. Side passages, backstage building and entrances are simplified. |
| North and east campus (Evans, Soda, Cory, Hearst Mining, Haas, stadium) | C | Measured massing; generic or lightly authored facades; not researched in this round. |

## Known wrong

1. **Plane trees are always in leaf.** The pollarded form (stout trunk, knuckled limbs, low flat canopy) is modelled, but the bare winter silhouette is not, and the bark is striped rather than mottled.
2. **South Hall's wing pavilions** are plain brick pillars, not stone-trimmed projecting pavilions.
3. **Golden Bear Café canopy, Student Union balcony and trellis, the stairs and ramp to Lower Sproul**: absent.
4. **Buildings newer than 2021** have plausible but unmeasured heights.
5. **Philosophy Hall** is drawn from a footprint still tagged Moses Hall (the name shown is corrected).
6. **Colour.** Granite reads warmer and flatter than in photographs. Colours were matched by eye to photographs taken in different light.
7. **Seasons and time.** Always a clear summer afternoon.

## Not verified

- Anything about the north, south and east ends of Sproul Hall, the west side of South Hall, the south and west sides of Doe and Bancroft.
- The Campanile's entrance canopy, the size of the 4.0 Ball, the diameter of the Free Speech Monument.
- Lamp positions on Sproul Plaza and at the Campanile (placed from photographs, spacing estimated).
- Whether Evans Hall still stands.
- Frame rate on any machine other than the one in `docs/PERFORMANCE_REPORT.md`.

## How this audit was made

Each graded subject was captured from the viewpoint of a reference photograph (`scripts/capture-screenshots/presets.json`) and the two were looked at together; see `docs/VISUAL_COMPARISONS.md` for exactly which images were inspected. Levels were checked by walking the player over them with `npm run walk`. Positions and heights were checked against LiDAR sections, not judged by eye.
