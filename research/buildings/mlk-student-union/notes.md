# Martin Luther King Jr. Student Union — modeller's notes

Research date: 2026-12-06. This describes the **current** building: the 1959–61 block as altered and extended by the Lower Sproul Redevelopment (finished 2015). Image numbers refer to `references/`. Coordinates in square brackets are in the project frame of `src/game/world/data/campus.json` (x = campus east, z = campus south, origin Sather Gate, metres), taken from the OpenStreetMap footprint in that file.

Image note: Commons thumbnails are 1280 px wide (the server's fixed step above 1200); Flickr images are the 1024 px rendition. Image 08 is a 1966 photograph kept only to show what is original.

## Overview

| | | Source |
|---|---|---|
| Original architects | De Mars and Hardison, Associated Architects (Vernon DeMars, Donald Hardison); landscape Lawrence Halprin and Associates | [PCAD 23221](https://pcad.lib.washington.edu/building/23221) |
| Original dates | "constructed 1959-1960" (PCAD building page); "Union Building (1961)" in PCAD's summary of the four-building student centre, which was "completed between 1960 and 1964". The structural engineers of the renovation call it "a 1958 concrete building". | [PCAD 23221](https://pcad.lib.washington.edu/building/23221); [PCAD 23220](https://pcad.lib.washington.edu/building/23220); [Rutherford + Chekene](https://www.ruthchek.com/projects/uc-berkeley-lower-sproul-redevelopment-project) |
| Name | Renamed for Dr King in 1985. Also signed and mapped as "ASUC Student Union" / "MLK Building". | PCAD; OSM `alt_name` |
| Renovation | Lower Sproul Redevelopment: Moore Ruble Yudell (design principal Mario Violich), CMG Landscape Architecture, Rutherford + Chekene, McCarthy Building Companies. Construction began 2012; completion August 2015; opening ceremony announced for 27 October 2015. | [Architectural Record](https://www.architecturalrecord.com/articles/10221-lower-sproul-redevelopment); [Berkeley News 26 Aug 2015](https://news.berkeley.edu/?p=52077) |
| What the renovation did | Kept the building; added "two major additions"; "increased in size by nearly 30,000 square feet"; new campus store on the Bancroft edge; new "living room" and dining level toward Lower Sproul; new outdoor stair; glassed-in bridge to the new Eshleman Hall. | Rutherford + Chekene; Berkeley News; Architectural Record |
| Storeys | "5 stories" (PCAD); "Floors: 6" in the campus access guide, which counts the basement. | PCAD; [dac.berkeley.edu](https://dac.berkeley.edu/navigating-berkeley/buildings/martin-luther-king-jr-student-union) |
| Style | Mid-century modern pavilion: thin concrete piers, wrap-around balcony, flat roof with a projecting sun-screen trellis. Wikipedia groups the Lower Sproul buildings as "brutalist-style 1960s-era buildings". | [Wikipedia: Sproul Plaza](https://en.wikipedia.org/wiki/Sproul_Plaza) |

Level logic, which drives the whole model:

- **Second floor = Upper Sproul Plaza level** (east and north sides). The access guide: "usable entrances on the second floor accessed via a ramp from Sproul Plaza".
- **First floor = Lower Sproul Plaza level** (west side), about 3.7 m lower: Wikipedia gives the difference between the plazas as "twelve feet (3.7 m)".
- Basement below, opening to a garage.
- Above: the tall ballroom storey (Pauley Ballroom) and a roof penthouse.

## Overall massing

1. **Original block.** A rectangle about 52 m east–west by 60 m north–south [x −61…−9, z 88…149]. Three visible layers on the Upper Sproul side (image 01):
   - an open **ground-floor arcade** of square concrete columns with the glass wall set about one bay back;
   - a **continuous balcony** cantilevered on all four sides at the next floor;
   - a tall **upper volume** wrapped in slender full-height concrete piers, topped by a solid attic band and a thin flat roof.
   The piers continue above the roof as paired fins carrying a **horizontal trellis that projects about one bay beyond the piers all round**, like a halo.
2. **Bancroft pavilion (2015)** on the south side [about x −47…−16, z 149…159]: a low glass pavilion housing the campus store, reaching the Bancroft Way pavement. It has a thin, white, flat roof with a deep overhang (image 05) that reads as a pointed wing from street level (image 06), and a small upper box set back behind it.
3. **West addition (2015)** on the Lower Sproul side: a two-level glass-and-metal front at plaza level and the level above, with a terrace at its north end, and a tall metal-mesh screen rising behind it over the original west face (image 04).
4. **Exterior stair (2015)** against the south part of the west face: a broad straight flight from Lower Sproul Plaza to a landing, then a second flight up to the upper level (image 04).
5. **Bridge to Eshleman Hall (2015)** from the south-west corner at second-floor level, crossing the passage that leads from Bancroft Way into Lower Sproul Plaza (image 05; Eshleman image 01).

Heights are estimates: balcony floor about 7 m and roof slab about 21–22 m above Upper Sproul paving; add 3.7 m on the Lower Sproul side.

## Faces

### East face (Upper Sproul Plaza) — images 01, 02, 03, 06

- About **15 pier bays** (counted on image 03; ±1 because of perspective).
- Between the piers: a **terracotta/salmon-coloured solid panel** filling the upper two-thirds of each bay, with a band of windows at balcony level underneath (blue blinds in image 03).
- Above the panels: a cream attic band with fine vertical joints, then the roof edge and trellis.
- Balcony with a railing of closely spaced vertical bars (image 02); coloured banners are hung along it (images 01, 03).
- Ground floor: square columns at every second pier; behind them red-brown brick wall panels with dark doors and round globe wall lights, and glazed entrances (image 02).
- A flight of about six steps with steel handrails runs along the facade up to the arcade, and ramp handrails are visible further north along the same edge (image 02).
- A double row of pollarded London plane trees stands in front.

### North face (toward Ludwig's Fountain and Sather Gate) — images 01, 03, 07

- About **10 pier bays**.
- **Full-height glazing** between the piers instead of panels: tall clear glass in dark frames, with blue curtains behind (image 07). This is the ballroom side.
- The two westernmost bays are **open**: the piers stand free with sky between them, forming a roofed terrace at the north-west corner (image 01).
- Balcony railing reads as pale translucent panels between posts in image 01 (it may be the same close-barred railing seen on the east face, viewed at an angle); the building name is lettered on the balcony fascia near the north-east corner (image 01).
- Ground floor: glazed shopfronts behind the columns, hanging white globe lights, and an open stair inside the arcade near the west end rising to balcony level (image 01).
- Low planters with shrubs and young conifers along the foot of this side.

### South face (Bancroft Way) — images 05, 06, 08

- Upper volume like the east face: piers with terracotta panels, about 10 bays (image 05).
- The lower half is hidden behind the **Bancroft pavilion**: fully glazed, two storeys high at the street, white roof plane, yellow/orange shop signs at pavement level (images 05, 06).
- In 1966 this side had a sunken court and a swooping entrance canopy at the south-east corner (image 08). Both are gone; the pavilion stands over the former "pit".

### West face (Lower Sproul Plaza) — image 04

- **Plaza level:** glass shopfront with grey metal panels above; double doors; an orange "STUDENT UNION" directory panel beside them.
- **Level above:** floor-to-ceiling glass set behind a row of thin grey steel canopies; a terrace with a vertical-bar railing at the north end.
- **Upper storeys:** a tall screen of welded metal mesh panels on a steel frame, in vertical modules with projecting fins, standing in front of the original piers. The roof trellis shows above it.
- **Stair:** wide concrete stair with steel-bar balustrades at the south end; walls beside it are board-marked concrete with a staggered, shingle-like texture; a round concrete column carries the landing; an orange-painted soffit shows under the upper flight.

## Roof — images 03, 05

- Flat, edged by the projecting trellis (a grid of slim light-coloured members).
- A large **photovoltaic array** covers the northern part.
- A **terracotta-coloured penthouse** (one storey, plain walls, one small window on the side facing the Campanile) sits south of centre, with a dark louvred plant enclosure beside it.
- A white low roof or canopy lies south of the penthouse (image 05).
- In 1966 the penthouse was a dark box (image 08).

## Materials and colours (as seen)

| Element | Colour | Image |
|---|---|---|
| Piers, balcony slab, columns | off-white to pale warm grey painted concrete, about #DDD8CC | 01, 02 |
| Infill panels (east, south) and roof penthouse | terracotta / salmon, about #C87860 (east face in sun), redder #B85A48 on the penthouse | 01, 03 |
| Attic band | cream panels with vertical joints | 01 |
| Trellis | pale grey / white metal | 01, 03 |
| North glazing | clear glass, dark frames, blue curtains | 07 |
| East ground-floor infill | red-brown brick, dark doors | 02 |
| West addition | clear glass, mid-grey metal panels, galvanised/stainless mesh, grey board-marked concrete, orange accents | 04 |
| Bancroft pavilion | clear glass, white roof plane | 05, 06 |
| Roof | pale membrane with dark blue PV panels | 03 |

## Signage and lettering

- "MARTIN LUTHER KING JR. STUDENT UNION" in small capitals on the balcony fascia, north face near the north-east corner (image 01), and again on a fascia beside the west stair, where "LUTHER KING JR" is legible (image 04).
- Orange panel lettered "STUDENT UNION" with a floor directory on the west addition (image 04).
- Rainbow-coloured banners on the east balcony (images 01, 03) and a long banner on the north balcony (image 07).
- Tenant graphics behind the ground-floor glass change over time (an Amazon logo was visible in May 2022, image 01).

## Immediate surroundings

- **Upper Sproul Plaza** to the east. Around Ludwig's Fountain the paving is red brick laid herringbone, divided by wide concrete bands (image 01); further south along the east face it is grey square unit pavers (image 02).
- **Ludwig's Fountain**, a low circular concrete basin, lies about 15 m north of the building's north-east corner [−10, 74].
- **Sproul Hall** faces the building across the plaza; **Sather Gate** is about 90 m north of the north face.
- The **Chavez Student Center** and its Golden Bear Cafe terrace adjoin to the north-west.
- **Lower Sproul Plaza** to the west, with timber picnic tables, slim grey light masts with a horizontal arm, and bin stations in front of the west addition (image 04).
- **Bancroft Way** to the south, with the pavilion at the pavement and the junction with Telegraph Avenue at the south-east corner (image 06).

## What a quick low-poly model usually gets wrong here

1. **A plain box.** The identity of the building is piers + balcony + floating trellis. Without the thin vertical piers and the overhanging roof grid it will not read.
2. **Four identical sides.** East and south have terracotta panels, north is glass with an open corner, west is a mesh screen above a glass addition.
3. **One ground level.** The east and north sides stand on Upper Sproul; the west side drops a full storey to Lower Sproul.
4. **Leaving out 2015.** The Bancroft pavilion, the west addition, the big outdoor stair and the bridge to Eshleman are all part of the current building.
5. **Grey concrete colouring.** It is off-white with salmon panels, not raw grey.
6. **Too squat.** The arcade storey is very tall (about 7 m) and the upper volume taller still.
7. **Bare roof.** From the Campanile the PV field, the terracotta penthouse and the trellis edge are what you see.
8. **Using the 1966 view.** The south-east canopy, the sunken court and the old Eshleman slab no longer exist.

## Not confirmed

- Exact opening date of the original building (sources give construction 1959–60, completion 1961, and "1958").
- Exact bay counts (east about 15, north and south about 10) and therefore bay spacing.
- All heights.
- What is behind the mesh screen on the west face, and the exact extent of the west addition in plan.
- The current tenant signage and banner colours (latest photos: 2022–2024).
