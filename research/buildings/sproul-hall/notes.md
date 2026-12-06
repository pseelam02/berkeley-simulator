# Sproul Hall — modelling notes

Research date 2026-12-06. How each fact was obtained is marked:

- **[src n]** text source, listed at the end
- **[img NN]** seen in `references/NN-*.jpg` (all eight images were opened and inspected)
- **[lidar]** measured from the project's 0.5 m LiDAR raster `scripts/.cache/rasters/campus_05m.npz` (USGS 3DEP CA_AlamedaCounty_2021_B21). Heights are given **above the plaza paving in front of the steps** (83.2 m NAVD88) unless stated.
- **[osm]** computed from the project's OpenStreetMap cache `scripts/.cache/osm/*.json` (building outline: way 24025028)

Coordinates are in the campus frame of `shared/frame.json`: origin = Sather Gate, **x = campus east, z = campus south (campus north is −z)**, metres. The building's long axis runs along z; its main front faces −x (west).

## Overview

| | |
|---|---|
| Architect | Arthur Brown Jr. ("The neoclassical building, designed by Arthur Brown, Jr." [src 1]; "Brown, Arthur, Jr., and Associates" [src 3]) |
| Date | "Built 1941" [src 2]; "constructed 1940-1942" [src 3] |
| Style | Neoclassical [src 1] |
| Original use | The university's administration building [src 3]; the door lintel still reads ADMINISTRATION [img 03] |
| Named for | Robert Gordon Sproul, university president 1930–58 [src 1] |
| Floors | "Floors: 6" [src 2]; OSM tags it `building:levels=3`. The west front shows three main storeys plus an attic; a basement is exposed at the wings and on the south ("The south basement entrance is usable. It is accessed via a ramp." [src 2]). |
| Setting | "Sproul Hall is situated on a rise above Upper Sproul Plaza and features a broad, terraced stairway leading to the entrance." [src 4] |

No published dimensions were found. Sizes below come from the OSM outline and LiDAR, cross-checked against the photographs.

## Overall form and proportions

**Plan: an H, not a box** [osm; lidar; img 05, 07].

- A long **main block** running north–south, about 52–56 m long and about 20 m deep. This is the tall part, with the attic and the big roof.
- Two **end wings** running east–west across the ends of the main block, each about 39 m × 14 m. They project about 10 m west of the main block's front wall and about 9 m east of its back wall. They are one storey-height lower than the main block and have their own roofs.
- A **portico** block projecting about 2.7 m from the middle of the main block's west wall, about 17 m wide (the OSM outline draws it 15.1 m wide; the LiDAR pediment roof, cornice overhang included, is 18 m).
- At the back, the gap between the wings is filled by a **low flat-roofed addition** about 10 m deep.

Overall footprint 40.3 m east–west × 83.8 m north–south [osm].

Outline in the campus frame [osm; lidar for the tall/low split]:

| Part | x range | z range |
|---|---|---|
| North wing | 28.6 – 68.0 | 38.7 – 53.4 |
| Main block, tall part | 38.9 – about 58.5 | 53.4 – 109.2 |
| Portico projection | 36.0 – 38.9 | 73.8 – 88.9 (OSM); pediment roof spans about 72 – 90 (LiDAR) |
| Low rear addition | about 58.5 – 68.9 | 55.4 – 106.4 |
| South wing | 29.1 – 67.8 | 109.2 – 122.5 |
| Centre line of portico and steps | — | z ≈ 81.2 |

Heights [lidar], above the plaza paving at the foot of the steps:

| Level | Above plaza (m) | Above portico floor (m) |
|---|---|---|
| Plaza paving | 0 | −3.4 |
| Terrace in front of the wings / middle terrace of the steps | 1.5 | −1.9 |
| Portico floor (top of steps); also roughly the ground level behind the building | 3.4 | 0 |
| Roof of the low rear addition | 8.6 | 5.2 |
| Wing eaves | 15.0 | 11.6 |
| Wing ridges | 17.0 – 17.3 | 13.6 – 13.9 |
| Main cornice = base of the portico pediment | 18.5 | 15.1 |
| Apex of the portico pediment | 21.2 | 17.8 |
| Top of the attic storey / eaves of the main roof | about 22.1 | 18.7 |
| Main roof ridge | 25.9 | 22.5 |

The photographs agree: in image 01 the heights of pediment base, attic top and ridge above the portico floor are in the ratio 1 : 1.19 : 1.41 (LiDAR: 1 : 1.24 : 1.49; the roof is set back so it reads a little lower in a photo).

## West (main) front [img 01, 02, 03, 04, 08]

Reading north → south (left → right when you stand on the plaza facing the building):

`north wing | 4 bays | portico (3 bays behind 4 columns) | 4 bays | south wing`

### Portico [img 03]

- **Four giant Ionic columns**, smooth (unfluted) shafts with a slight swell, scroll capitals, moulded bases. Each stands on a plain square plinth block about 1.5 m high, so the plinths read as part of the stair wall. Column height about 11.2 m including base and capital; diameter about 1.45 m; centres about 4.3 m apart. They rise through all three storeys.
- At each end of the row a **plain square pier** (the end of the projecting wall), slightly wider than a column and with a simple moulded cap instead of a scroll capital. So the front reads pier – column – column – column – column – pier.
- **Entablature** about 2.3 m deep: plain architrave, plain frieze with no lettering, moulded cornice.
- **Pediment**: a low triangle (pitch about 17°) with a completely plain tympanum — no sculpture, no lettering, no window.
- **Wall behind the columns**, three bays wide, three storeys:
  - Ground floor: three doorways, each a pair of glazed doors under a tall multi-pane transom window.
  - First floor: three tall multi-pane windows, each with a small black wrought-iron balconette on a projecting stone sill carried on brackets.
  - Second floor: three shorter, nearly square windows.
- **Lettering**: on the stone lintel between the central door and the balconette above it, in dark capitals [img 03, 08; confirmed on an enlarged crop]:

  ```
  SPROUL HALL
  ADMINISTRATION
  ```
  The second line is much smaller. This is the only lettering on the front.

### Wall either side of the portico [img 01, 02]

- **Four window bays on each side** of the portico. Counted on the north side in images 02 and 08; on the south side four are visible in the top row of image 01, but large trees hide most of that half in every recent photograph.
- Three rows of windows with plain square-cut openings and no surrounds: ground-floor windows tall, first-floor windows the tallest, second-floor windows shorter and nearly square. Dark metal frames, small panes.
- The portico's entablature continues along the wall as the main cornice.
- Whole main block front: 4 + 3 + 4 = **11 bays**.

### Attic and roof of the main block [img 01, 05]

- Above the main cornice a low **attic storey**, about 3.6 m high, set back slightly, with small wide windows lined up over the bays below (four north of the pediment and at least three visible south of it in image 01; none behind the pediment).
- Then a **hipped roof of red clay barrel tile**, pitch about 28°, ridge running north–south. A few small vents on the slopes. An antenna mast and several whip aerials stand on the ridge south of centre [img 01, 02, 03].

### The wings as seen from the west [img 05, 06]

- Each wing's west face is **two bays wide, three storeys**, with small basement windows low down in the 1962 view.
- A single **wrought-iron balcony** on a stone slab with brackets runs across both first-floor windows.
- A simpler cornice, lower than the main block's (eaves at 15.0 m against 18.5 m), and a separate **hipped red tile roof** with its ridge running east–west.
- The wing's inner side wall (the north wing's south face, looking onto the forecourt) shows three window bays in `../sproul-plaza/references/05-*.jpg`; it is partly visible in image 06.

## Other faces

- **East (rear)** [img 07, small]: long plain wall with three regular rows of windows and the attic above; roughly fifteen windows per row on the main block (not countable with confidence). No portico. A low flat-roofed addition with roof-top plant stands against the lower part between the wings. The ground at the back is about level with the portico floor [lidar].
- **North and south ends** (the long outer faces of the wings): not seen in any photograph. Each is about 39 m long. The south end has a basement entrance with a ramp [src 2].

## Materials and colours

- Walls, columns and trim: one uniform pale material with fine horizontal joint lines, reading light warm grey to cream in sun [img 01, 08] and cool blue-grey in shade or under cloud [img 03, 06]. Suggested base colour about #d9d6cd. What it actually is (stone or cast concrete) was not found in any source.
- Roofs: terracotta-red clay tile, slightly mottled [img 01, 06, 07].
- Windows: dark frames, glass reading dark grey-blue.
- Ironwork (balconettes, wing balconies, lamp standards): black or very dark green.

## Ornament and lettering

Very restrained: Ionic capitals, the cornices, the iron balconies. Lettering only "SPROUL HALL / ADMINISTRATION" over the central door. A round brass marker for the "Mario Savio Steps" is set in the steps — "A small round brass marker, embedded in the concrete" [src 4]; at the 1997 dedication "The Mario Savio Steps plaque can be seen in the center of the top step" [src 5]. Too small to see in the photographs.

## Steps, terraces and immediate surroundings [img 02, 04, 06; osm; lidar]

The entrance is 3.4 m above the plaza and 22 m back from its edge, reached by three very wide flights with two terraces between. From the plaza eastward along the centre line (z ≈ 81.2):

| Element | x range | Width north–south | Rise | Notes |
|---|---|---|---|---|
| Flight 1 | 14.2 – 16.3 | about 40 m (z 61.4 – 101.2) | about 0.75 m | 5 risers counted in image 04 |
| Lower terrace | 16.3 – 21.3 | about 33 m | — | brick panels framed in concrete |
| Flight 2 | 21.1 – 23.8 | about 29 m | about 0.7 m | about 5 risers |
| Upper terrace | 23.8 – 31.0 | about 29 m (z 66.7 – 96.1) | — | at +1.5 m; named "Savio Steps" in OSM |
| Flight 3 | 31.0 – 36.0 | about 24 m (z 69.3 – 93.5) | about 1.9 m | 10–11 risers counted in image 04; LiDAR rise suggests about 12 |

Steps are pale grey stone or concrete with wide treads. Total about 22 risers.

- **Planters**: large rectangular concrete boxes with spiky flax-like plants at the north and south ends of the upper terrace [img 01, 02, 04].
- **Lamp standards**: one at each end of the top flight, standing on a stone block: dark post, glazed lantern head [img 03, 04, 08].
- **Trees**: big dark evergreen broadleaf trees (they look like live oaks) on the raised lawns either side of the steps, close to the building; the southern one hides most of the south half of the front [img 01, 02, 03].
- **Lawns**: in front of each wing, raised about 1.5 m above the plaza and held by a low concrete kerb wall along the plaza edge at x ≈ 14.5–16, with hedges against the building [img 06; lidar].
- In 1962 the plaza in front had young staked trees and white globe lamps on thin poles [img 05]; today it has mature pollarded planes and lantern-type lamps.

## What a quick low-poly model usually gets wrong here

1. **A single box.** It is an H: two lower cross wings at the ends that project 10 m in front of the main block, each with its own tile roof. The recessed centre with the portico between two projecting wings is what gives the forecourt its shape.
2. **Too many columns.** Four, not six or eight; unfluted Ionic, three storeys tall, with a plain square pier at each end of the row and a blank pediment.
3. **Roof straight on the cornice.** There is an attic storey between the cornice and the roof on the main block (but not on the wings).
4. **Flat or grey roof.** All three roofs are hipped red clay tile at a low pitch.
5. **Building at plaza level.** The door is 3.4 m up and 22 m back, on three flights of steps up to 40 m wide with two terraces; the wings stand on lawns 1.5 m above the plaza.
6. **Uniform windows.** Three different heights (tall, tallest, short) in 11 bays; iron balconettes only on the three first-floor windows inside the portico and across the wing fronts.
7. **Stark white.** The walls are a warm pale grey, and in most views half the front is behind dark trees.
8. **Depth.** The tall main block is only about 20 m deep; the rest of the footprint behind it is a low flat-roofed addition.

## Sources

1. UC Berkeley campus map, "Sproul Hall" — https://www.berkeley.edu/map/sproul-hall/
2. UC Berkeley Office of Disability Access & Compliance, "Sproul Hall" — https://odac.berkeley.edu/node/2019 (reached via https://dac.berkeley.edu/node/2019)
3. Pacific Coast Architecture Database, building 6782 — https://pcad.lib.washington.edu/building/6782/
4. Wikipedia, "Sproul Plaza" (the "Sproul Hall" title redirects here) — https://en.wikipedia.org/wiki/Sproul_Plaza
5. Free Speech Movement Archives, "The Mario Savio Steps Dedication" (1997) — https://www.fsm-a.org/steps.html
6. Photographs: see `references/sources.json`. Other Commons photos viewed but not saved: "Sproul Hall Lock Down.jpg" (Guowei Yang), "Sproul Plaza (8163222443).jpg" (Q. Dombrowski, night view from the student union), "Berkeley - California - Campus - Student Union - 1978.jpg".
