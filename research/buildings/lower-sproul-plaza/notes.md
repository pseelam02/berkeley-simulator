# Lower Sproul Plaza — modeller's notes

Research date: 2026-12-06. This describes the plaza **as rebuilt in 2013–2015**. Image numbers refer to `references/`; image 08 is older (2008) and is kept only for Zellerbach Hall's front, which did not change. Coordinates in square brackets are in the project frame of `src/game/world/data/campus.json` (x = campus east, z = campus south, origin Sather Gate, metres), from the OpenStreetMap data in that file.

## Overview

| | | Source |
|---|---|---|
| Original design | Plaza by landscape architect Lawrence Halprin, 1962, as part of the student centre by Vernon DeMars, Donald Hardison, Don Reay and Richard Komatsu, "built in phases during the late 1950s and early '60s" | [Wikipedia: Sproul Plaza](https://en.wikipedia.org/wiki/Sproul_Plaza); [Architectural Record](https://www.architecturalrecord.com/articles/10221-lower-sproul-redevelopment) |
| Redevelopment | Lower Sproul Redevelopment, Moore Ruble Yudell with CMG Landscape Architecture; construction began 2012; plaza and ground floors open by 1 September 2015; project completion August 2015; total cost $223 million | Architectural Record; [Berkeley News 26 Aug 2015](https://news.berkeley.edu/?p=52077) |
| What changed | Plaza made smaller ("By expanding the base of MLK and deepening the footprint of Eshleman, MRY reduced the size of the lower plaza"); more tree planters; "a new set of stairs and a zig-zagging ramp to connect the lower plaza to the upper one"; a rain garden with a boardwalk off the north-west corner; old Eshleman Hall replaced | Architectural Record; [Berkeley News 30 Jan 2012](https://news.berkeley.edu/?p=23905) |
| Level | About 3.7 m (12 ft) below Upper Sproul Plaza | Wikipedia: Sproul Plaza |
| Surrounded by | Student Union (east), Eshleman Hall (south), Zellerbach Hall (west), Chavez Student Center (north) | [berkeley.edu/map/lower-sproul-plaza](https://www.berkeley.edu/map/lower-sproul-plaza/) |

## Overall shape

The plaza is a sunken, flat, hard-paved room enclosed by buildings on all four sides, open to the sky, with exits at the corners. From the mapped outline (about 3,750 m² in all):

- **Main floor:** about 40 m east–west by 65–75 m north–south, between Zellerbach Hall's east front [x = −101] and the Student Union's west side [x ≈ −61], and between the Chavez Student Center [z ≈ 74] and Eshleman Hall's north face [z ≈ 140].
- **North-east arm** [x −67…−35, z 67…88]: the stairs and ramp up to Upper Sproul Plaza, in the gap between the Chavez terrace and the Student Union's north face.
- **South-east tongue** [x −69…−48, z 140…157]: the passage between the Student Union and the east end of Eshleman Hall, under the bridge, out to Bancroft Way.
- **South-west arm** [x −124…−101, z 129…141]: the gap between Zellerbach Hall's south side and Eshleman Hall, leading west.

## The four sides

### North: Cesar E. Chavez Student Center — images 02, 05

- Two levels. The **lower level** faces the plaza with dark-framed glass shopfronts recessed under a long, plain, **white concrete band** that is the parapet of the terrace above. "CESAR E. CHAVEZ STUDENT CENTER" is lettered on the band in dark capitals.
- The **upper level** is set back behind a terrace (blue umbrellas, railings, planting). Its roof is the building's signature: a row of thin white concrete canopies with upturned edges ("butterfly" shells) over a dark timber-and-glass pavilion. From the air the roof is a grid of square terracotta-coloured units (image 07).
- A blue fabric awning marks an entrance near the east end of the lower level.
- At the west end a concrete stair with a sculpted relief wall climbs to the terrace (image 06).
- At the east end the building steps up to Upper Sproul level with a single-storey wing faced in patterned tan concrete block (image 02).

### East: Student Union west face — image 04

- Glass shopfront at plaza level, a glazed "living room" level above it with a terrace at the north end, and a tall metal-mesh screen over the upper storeys, with the roof trellis showing at the top.
- A **wide exterior stair** rises from the plaza at the south end of this face to the upper level.
- Timber picnic tables stand in front. See `../mlk-student-union/notes.md`.

### South: Eshleman Hall north face — image 03

- Five storeys of glass boxes, cream terracotta cladding and louvres. See `../eshleman-hall/notes.md`.
- Its ground floor is glazed; a board-marked concrete wall with doors stands at the east end under the bridge.

### West: Zellerbach Hall east front — images 06, 08, 01

- A two-storey concrete-framed lobby: an open ground-level arcade of square columns, then a tall storey of large dark glass panels between concrete columns, each panel divided by one horizontal bar; about eleven bays across the front (counted on image 08, give or take two).
- A heavy sectional concrete parapet carries five flagpoles with coloured flags.
- "ZELLERBACH HALL" in dark capitals on the parapet band, right of centre; "TICKET OFFICE" sign at the north-east corner at ground level.
- Behind and above the lobby rises the windowless auditorium block clad in dark red-brown brick or tile, with canted walls.

## How it connects

| Connection | Where | Evidence |
|---|---|---|
| **Main stair to Upper Sproul** | North-east arm, immediately north of the Student Union's north face; mapped as steps running east–west for about 16 m from [−21, 81] (top, by Ludwig's Fountain) to [−38, 81] (bottom) | OSM steps way 26379541 in campus.json; "the sweeping stairs that lead down to Lower Sproul" ([Berkeley News 2014](https://news.berkeley.edu/?p=43277)) |
| **Zig-zag ramp to Upper Sproul** | Beside the stair, on its north side, between concrete planters; at least three runs with steel handrails | Image 02; Architectural Record ("a zig-zagging ramp") |
| **Student Union outdoor stair** | South end of the Student Union's west face, plaza to upper level in two flights | Image 04; Architectural Record ("A new outdoor stair on MLK") |
| **Bridge, Student Union to Eshleman** | Second-storey level, about 20 m long, mapped from [−69, 141] to [−49, 141]; glazed | OSM bridge way 417682503; image 03; Berkeley News 2015 ("glassed-in pedestrian bridge") |
| **Passage to Bancroft Way under the bridge** | South-east tongue, with a few steps near the Bancroft pavement [−49, 152…156] | OSM steps way 417682510; Berkeley News 2012 ("A wide, tall opening under the walkway") |
| **Portal through Eshleman to Bancroft Way** | Two storeys high, through the building | Architectural Record ("a two-story arcade"); Berkeley News 2014 ("A wide passageway leads from Bancroft Way through Eshleman") |
| **West exit** | Gap between Zellerbach Hall and Eshleman Hall | OSM plaza outline |
| **North-west exit** | Stair and path past the west end of the Chavez Student Center, mapped from [−110, 79] to [−120, 62], toward the rain garden and Strawberry Creek | OSM steps way 312179404; Berkeley News 2012 (rain garden "at the west end of Cesar Chavez") |
| **Chavez terrace** | Upper deck of the Chavez Student Center ("Cesar Chavez Patio"), reached from the Upper Sproul side and by the west stair | OSM way 417682517; images 02, 05, 06 |

## Floor, furniture and planting — images 02, 03, 05, 06

- **Paving:** large concrete pavers laid in broad parallel bands of two tones: a smooth pale grey and a rougher tan/ochre exposed aggregate (clearest in image 06). There are no brick bands on the lower level.
- **Tree planters:** big square board-marked concrete boxes, about seat height or a little more, holding pines or cypresses, with slatted timber benches fixed to their sides (image 03). Three planters are mapped in a row along the north side [x −84…−57, z 75…81] with benches beside them.
- **Bicycle racks:** long rows of steel hoops in front of the Chavez Student Center and in front of Eshleman Hall (images 02, 03, 05).
- **Golden Bear:** a gilded bear on a tall square concrete column with a flared square cap, on a two-step square base, in the north-west part of the plaza near Zellerbach Hall's corner [−91.5, 87.4] (image 06). OSM notes it as a gift of the class of 1929, dated 1980. In 2023 a yellow square and the words "Bears Keep Their Distance" were painted around it.
- **Lighting:** slim pale-grey square posts with a horizontal arm (images 03, 04) and plain poles with disc-shaped heads (image 06).
- **Loose furniture:** timber picnic tables near the Student Union (image 04); three-bin waste stations (images 04, 06).
- **Event tent:** a large white frame tent stood on the plaza in May 2022 (images 01, 03). Treat it as temporary.
- **Ramp planters:** the north-east ramp runs between long concrete planters with shrubs, flowering plants and young conifers (image 02).

## Materials and colours (as seen)

| Element | Colour | Image |
|---|---|---|
| Paving, smooth bands | pale grey, about #C9C7C1 | 03, 05 |
| Paving, aggregate bands | tan / ochre, about #B79E6B in sun | 06 |
| Planters, walls, stairs | grey board-marked concrete | 02, 03 |
| Bench slats, picnic tables | natural timber, honey to grey | 03, 04 |
| Chavez balcony band and roof shells | white | 05 |
| Chavez roof tops | terracotta brown | 02, 07 |
| Zellerbach lobby | grey concrete, dark glass | 06, 08 |
| Zellerbach auditorium block | dark red-brown | 01, 08 |
| Upper Sproul paving at the top of the ramp | red brick herringbone with concrete bands | 02 |

## Signage and lettering

- "CESAR E. CHAVEZ STUDENT CENTER" on the white band (image 05).
- "ZELLERBACH HALL" on the parapet; "TICKET OFFICE" at the corner (images 06, 08).
- Orange "STUDENT UNION" directory panel on the Student Union addition (image 04).
- Coloured flags on Zellerbach's flagpoles (images 01, 03, 08).

## What a quick low-poly model usually gets wrong here

1. **Putting it at the same level as Upper Sproul.** It is a full storey lower, and the surrounding buildings show one more floor on this side.
2. **Making it too big and too empty.** Since 2015 it is a smaller room with tree planters, racks and tables.
3. **Using the old Eshleman tower** on the south side. The current building is a five-storey glass block; see the Eshleman notes.
4. **Brick-banded paving.** That was the pre-2013 surface (image 08). The current floor is striped concrete.
5. **Forgetting the connections.** The north-east stair and ramp, the Student Union stair, the bridge and the passage to Bancroft Way are how people actually move through it.
6. **A flat roof on the Chavez Student Center.** Its row of white butterfly canopies is what closes the north side.
7. **Leaving out the Golden Bear column**, the landmark of the plaza.

## Not confirmed

- Exact position and width of the portal through Eshleman Hall.
- Number of steps and exact width of the main stair to Upper Sproul; no clear free photograph of it was found.
- Whether a stage exists on the plaza (a 2014 report mentions "a small stage" on a patio by the Bear's Lair pub).
- Appearance of the rain garden and boardwalk (no free photograph found).
- Whether the tent seen in 2022 is still erected.
- The location of the Emmy Lou Packard relief mural mentioned by Wikipedia ("in the center of the Plaza"); a relief wall is visible beside the Chavez west stair in image 06 but I could not confirm it is that work.
