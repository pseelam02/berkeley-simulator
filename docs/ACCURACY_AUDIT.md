# Accuracy audit

The 21 December 2026 update covers the Sproul–Glade walk. The other grades retain the 6 December survey and its limitations.

The scale used here:

- **A**: built from measurements, checked against reference photographs from the same viewpoint, and walkable.
- **B**: surveyed massing with the building's own front or facade; right in plan, height and character, simplified in detail.
- **C**: surveyed massing with a generic facade for its type; right in plan and height only.
- **D**: wrong, missing or not attempted.


## Measured accuracy

The grades below are judgements. The [release procedure](../README.md#reproduce-release-checks) produces an independent scoreboard while keeping the [checked-in baseline](../research/accuracy/baseline.json) intact. On 21 December, comparing local production against `71f533b`, roof median and p95 building errors held at 0.07 and 1.43 m across 24,876 probes. Misses fell from 80 to 23. The Main Stacks terrace explains all 57 hits gained. Ground stayed at 0.05 and 0.31 m, with 86% within 0.15 m. Path p95 held at 0.27 m. The separate fixed-grid terrain p95 was 0.133 m over 8,207 in-bounds samples. These tests answer different questions at bridges and stairs.

The mean across 11 photos moved from 0.721 to 0.723 in one run. Small changes can come from foliage, loading and camera fitting. Inspect the [Upper Sproul comparison](../research/comparisons/walk-together/upper-sproul.jpg) and compare the [new pool](../research/comparisons/walk-together/memorial-pool.jpg) to [reference 06](../research/buildings/memorial-glade/references/06-memorial-pool.jpg). The pool close-up is outside the scored set. [Credits](../research/comparisons/walk-together/sources.json).

## The route in the acceptance test

Spawn on Sproul Plaza, walk through Sather Gate, north to the Campanile, on to Memorial Glade.

| Stretch | Grade | What a student would notice is right | What they would notice is wrong |
|---|---|---|---|
| Upper Sproul Plaza | A− | Brick and dark bands in the right places; the brick square's grid; Ludwig's Fountain low and off-centre; three straight rows of pollarded planes with the gap in the middle; raised lawns behind a kerb; Free Speech Monument; the fall to Bancroft Way | Missing café canopy, simplified Union projection and rail, summer leaves in a winter view |
| Sproul Hall | A− | H plan, portico of four columns between piers, attic, tile roofs, three flights of steps at surveyed levels, lettering | Rear and ends plain; window sizes estimated; no aerials; the big live oaks in front are generic broadleaf trees |
| Sather Gate and bridge | A | Four piers, basket arch, lettering, wreath and star, globes, side portals; bridge rising to the north; creek below | Ornament is drawn, not surveyed; the pier reliefs are missing |
| Sather Road to Wheeler | B | Wheeler's south front: arcade, six columns, urns, pavilions, steps running into the slope | Heights of the front are photo estimates; east and west sides lack their recesses; Dwinelle opposite has the right colour and windows but not its entrance front |
| South Hall | B+ | Brick, arched windows, stone basement, door a storey up with the double stair; a 70° slate mansard to the LiDAR curb (28.3 m), a pale metal roof to the 30.5 m ridge, flat wing decks at 27.6 m, eight tall arched dormers a side, iron cresting on every curb, the four roof stacks where the LiDAR finds them (roof error vs LiDAR: median 2.91 m → 0.24 m) | Wing chimney breasts drawn as plain full-height pillars, not the projecting stone-trimmed pavilions; west face assumed to mirror the east (no free modern photograph) |
| Campanile and esplanade | A | Proportions, taper, panels, slits, clocks, belfry, crown, podium, brick stair, balustrades, plane grid, 4.0 Ball | Entrance canopy is a guess at an unphotographed object; belfry levels are within about 0.5 m, not exact |
| Bancroft Library | B− | Plain grid of tall windows, attic, tile roof, roof box | No entrance steps or door; attic windows do not follow the 3-per-2-bay rhythm |
| Doe Library | A− | Basement storey, sixteen columns in rhythm, giant windows, lettering, tile gable with skylights and cresting, terrace, four glass pyramids, curved steps | Columns are less prominent than in life (no ambient occlusion); south block generic; no lamp standards of the real pattern; balustrades simplified |
| Memorial Glade | B− | Sloping lawn, circular granite coping, seat walls, gaps in the hedge, Main Stacks terrace, glass skylight and both stair approaches | Simplified terrace planting and rails. Seat and lamp dimensions estimated. Water approximates the hedge and sky. The plate is abbreviated. |

## Whole campus

| Aspect | Grade | Notes |
|---|---|---|
| Positions and plan | A− | Survey and map share a corrected datum. 17 footprints remain suspect. The bridge and Union approaches deliberately suppress obstructing inferred trunks and a bench. |
| Ground levels | A− | The 2021 survey at 2 m. Kerbs, small walls and steps exist only where modelled by hand (Sproul Plaza, Sproul Hall, Campanile, Doe, Wheeler, South Hall). Elsewhere a retaining wall is a steep grass bank. |
| Building heights and roof shapes | A− | Measured for 590 of 610 buildings. Complex roofs are simplified to at most 14 parts each; dormers, chimneys and plant are not modelled outside the landmarks. 19 newer buildings use tag heights. |
| Facades | C+ | Twelve named buildings have their own colours and window rhythm; the rest share six family styles. No building other than the landmarks has its real entrance. |
| Trees | B | Real positions, heights and crown widths. Species is known only for mapped trees and a few rules; redwoods are under-counted (121 conifers detected). Six tree forms including pollarded planes. |
| Strawberry Creek | B− | Real course and bed levels; dark water, stones, planted banks. No rocks of real size, no riffles, no footbridges beyond the mapped ones. |
| Paving | B | Real extents from the map; real materials only where authored. |
| Street furniture | C | Benches and lamps from the map with generic models. Mapped bollards, bins, bike racks, emergency phones and bus stops are in the data but not yet drawn. |
| Lighting | B | Fixed afternoon sun, soft cloud and haze. Low uses projected canopy and trunk shading ([before](../research/comparisons/walk-together/sproul-low-before.jpg) and [after](../research/comparisons/walk-together/sproul-low-after.jpg)). Medium and High use shadow maps with extra darkening near the trunks. Recesses still read flat. |
| Surroundings | C | Streets and city blocks from the map with generic buildings; real regional terrain in the distance; no traffic. |
| Lower Sproul, Student Union, Eshleman, Zellerbach | B− | Two flights, switchback, striped paving, planters, gilded bear, Union deck, exterior stair, trellis, connector and projecting Eshleman bays. Tread counts and glazing depths are estimates. Zellerbach is still generic. |
| Hearst Greek Theatre | A− | Bowl, aisles, parapets, stage wall, columns, doors and frieze built from Armes (1905) and the 2021 LiDAR; whole surface within 0.05 m median of 3,816 LiDAR points (p90 0.55 m); walkable to the top. Side passages, backstage building and entrances are simplified. |
| North and east campus (Evans, Soda, Cory, Hearst Mining, Haas, stadium) | C | Measured massing; generic or lightly authored facades; not researched in this round. |

## Known wrong

1. **Plane trees are always in leaf.** The pollarded form (stout trunk, knuckled limbs, low flat canopy) is modelled, but the bare winter silhouette is not, and the mottled bark is a generated pattern.
2. **South Hall's wing pavilions** are plain brick pillars, not stone-trimmed projecting pavilions.
3. **Golden Bear Café canopy** is missing. The Union stair reaches a closed landing. See the [plaza measurements](../research/buildings/lower-sproul-plaza/BUILD_SPEC.md) and [Glade notes](../research/buildings/memorial-glade/notes.md) for measured and inferred dimensions.
4. **Buildings newer than 2021** have plausible but unmeasured heights.
5. **Philosophy Hall** is drawn from a footprint still tagged Moses Hall (the name shown is corrected).
6. **Colour.** Granite reads warmer and flatter than in photographs. Colours were matched by eye to photographs taken in different light.
7. **Seasons and time.** Always a clear summer afternoon.

## Not verified

- Anything about the north, south and east ends of Sproul Hall, the west side of South Hall, the south and west sides of Doe and Bancroft.
- The Campanile's entrance canopy, the size of the 4.0 Ball, the diameter of the Free Speech Monument.
- Lamp positions on Sproul Plaza and at the Campanile (placed from photographs, spacing estimated).
- Whether Evans Hall still stands.
- Sustained frame rate on integrated graphics and physical phones. See [release QA](RELEASE_QA.md).

## How this audit was made

Each graded subject was captured from the viewpoint of a reference photograph (`scripts/capture-screenshots/presets.json`) and the two were looked at together; see `docs/VISUAL_COMPARISONS.md` for exactly which images were inspected. Levels were checked by walking the player over them with `npm run walk`. Positions and heights were checked against LiDAR sections, not judged by eye.
