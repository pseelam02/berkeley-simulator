# Sproul Plaza (Upper Sproul) and Ludwig's Fountain — modelling notes

Research date 2026-12-06. How each fact was obtained is marked:

- **[src n]** text source, listed at the end
- **[img NN]** seen in `references/NN-*.jpg` (all eight images were opened and inspected)
- **[lidar]** measured from the project's 0.5 m LiDAR raster `scripts/.cache/rasters/campus_05m.npz` (USGS 3DEP CA_AlamedaCounty_2021_B21): ground height, surface height, and return intensity (which separates brick from dark paving and grass very clearly)
- **[osm]** computed from the project's OpenStreetMap cache `scripts/.cache/osm/*.json`

Coordinates are in the campus frame of `shared/frame.json`: origin = Sather Gate, **x = campus east, z = campus south (campus north is −z)**, metres. The plaza runs along +z from the gate; its centre line is at x ≈ 0.5.

## Overview

| | |
|---|---|
| What it is | The pedestrian promenade from Bancroft Way / Telegraph Avenue north to Sather Gate, the former last block of Telegraph Avenue (OSM `old_name=Telegraph Avenue`; "In 1958, UC Berkeley extended its southern boundary, purchasing the last block of Telegraph Avenue" [src 4]) |
| Designer | Landscape architect Lawrence Halprin, 1962 [src 1, 2] |
| Named for | Robert Gordon Sproul [src 1] |
| Upper / Lower | "It is divided into two sections: Upper Sproul and Lower Sproul. They are vertically separated by twelve feet (3.7 m) and linked by a set of stairs." [src 1]. These notes cover Upper Sproul only. |
| Fountain | Ludwig's Fountain: "Named in 1961 by Regental decree; honors a German short-haired pointer named Ludwig von Schwarenberg, who loved to wade in it" [src 3] |
| Trees | "a double row of the pollarded London plane trees characteristic of the Berkeley campus" [src 1] |

The design idea, in the words of the campus landscape architect [src 2] — this is the key to modelling the ground:

> The space has stayed true to Halprin's "dark-light-dark concept," as Horner describes it, though the original asphalt of has been replaced with dark pavers.
> "As you enter off Bancroft, the light area is the brick forecourt, then you move into the dark asphalt shaded by the plane trees planted in an architectural pattern, then into the light center in front of Sproul Hall, open air and brick, and then again into the dark in front of the café.

## Overall form and proportions

A straight, almost dead-level corridor about **160 m long** from Sather Gate to the Bancroft Way sidewalk, **23–26 m wide** where it runs between trees, widening to an open square about **36 m wide** in the middle, in front of Sproul Hall.

Five paving zones from north to south. Boundaries are from LiDAR intensity and match the quotation above and the photographs.

| Zone | z from – to (m) | Length | Surface | Trees | Photos |
|---|---|---|---|---|---|
| A. Gate apron | −3 – 5 | 8 | red brick, pale kerb bands | none | (see sather-gate refs) |
| B. North grove ("the dark in front of the café") | 6 – 65 | 59 | dark grey pavers | 3 rows of planes | img 02, 03, 07 |
| C. Open centre ("the light center in front of Sproul Hall") | 66 – 95 | 29 | red brick in a grid of pale bands | none; fountain | img 04, 05, 08 |
| D. South grove | 96 – 151 | 55 | dark grey pavers | 3 rows of planes | img 01 |
| E. Bancroft forecourt ("the brick forecourt") | 151.5 – 163 | 11.5 | red brick | none | img 06 |

South of zone E are the Bancroft Way sidewalk (z ≈ 160–165) and the street (centre line z ≈ 172.7), where Telegraph Avenue continues south on the same axis [osm].

Widths [osm; lidar]:

- Zones B and D: paved width from about x = −9 to x = +14.5. The west edge is the café terrace (zone B) or the student union's east wall at x ≈ −9 (zone D); the east edge is the low kerb wall of the Sproul Hall lawns at x ≈ 14.5.
- Zone C: from the head of the stairs down to Lower Sproul at x ≈ −22 to the foot of the Sproul Hall steps at x ≈ +14. South of z ≈ 89 the student union's corner brings the west edge back to x ≈ −9.
- Zone E: a row of bollards crosses the plaza at z ≈ 151.8 from x = −8.1 to x = +14.7 (22.8 m) [osm].

Levels [lidar], relative to the paving at Sather Gate: +0.1 at the gate, rising gently to +0.7 in front of Sproul Hall (z ≈ 80), back to 0.0 at z = 150 and −0.5 at the Bancroft sidewalk. That is a slope of about 1 %. Model it flat unless you need the drainage.

## West side, north to south [img 03, 04, 01, 06]

1. **z 23–67: César E. Chávez Student Center**, whose east end is the **Golden Bear Café**: a thin white folded-plate concrete canopy (a row of shallow V-shaped bays) on round white columns, about 5.5–5.9 m high [lidar], with a round sign showing a golden bear hung on its fascia; glass café front behind; a row of white bowl planters; blue umbrellas on a terrace raised about 0.4 m [img 04]. Tall dark conifers behind.
2. **z 61–89: the gap to Lower Sproul.** Stairs go down westward here (mapped at z ≈ 68 and z ≈ 80.5, starting at x ≈ −21) [osm]. Lower Sproul is 3.7 m lower [src 1]. Ludwig's Fountain stands in front of this gap.
3. **z 87–159: Martin Luther King Jr. Student Union.** A large modern building: tall narrow concrete piers running the full height, red-brown infill panels and glass between them, a balcony with a metal rail right along the first floor, and a steel-and-glass trellis oversailing the roof edge; wide entrance steps with handrails [img 01, 06]. Its east wall is at x ≈ −9; the part beside the plaza is about 18.5 m high and a higher part behind reaches about 24.5 m [lidar].

A 1980 Commons photograph (viewed, not saved) shows a long folded-plate canopy linking the student union and the café across the head of the Lower Sproul stairs. Whether that link still exists was not confirmed; 2022 photographs show the folded canopy at the café.

## East side, north to south [img 07, 05, 01]

1. **z 13–29 and z 33–66: lawns** in front of and north of Sproul Hall's north wing, raised about 1.2–1.6 m and held by a **low concrete kerb wall** along x ≈ 14.5–16 [osm; lidar]. **Slatted timber benches** with backs stand against the wall facing the plaza [img 07]. A path with a few steps cuts east at z ≈ 31.
2. **z 61–101: the Sproul Hall steps** (Mario Savio Steps): three wide flights and two terraces climbing 3.4 m to the portico (details in `../sproul-hall/notes.md`). The lowest flight is 40 m wide and starts at x ≈ 14.2.
3. **z 97–150: lawn** in front of Sproul Hall's south wing, same kerb wall and benches (benches mapped at z ≈ 106, 115, 123, 146) [osm; img 01].
4. **z 151–159: south-east corner**: a small shelter roof and a cylindrical poster kiosk [osm; img 06].

## The trees [img 01, 02, 03, 05, 07]

London planes (*Platanus × acerifolia*) [osm species tag], **pollarded**: a straight pale mottled trunk about 3–4 m tall ending in a few thick knuckled limbs, from which thin shoots grow each year. In winter they are bare, club-headed and sculptural [img 01]; in summer they make a dense, flat green ceiling [img 02]; in autumn brown-yellow [img 03, 05]. Canopy tops are 7–10 m above the paving [lidar] (about 7–8 m in the north grove, 7–10 m in the south grove).

They stand in straight north–south rows in square pits cut in the paving. OSM maps 38 trees on Upper Sproul:

| Row | x (m) | North grove, z (m) | South grove, z (m) |
|---|---|---|---|
| West | about −3.6 | 23.4, 30.6, 37.7, 45.3, 52.6, 60.9 | 99.3, 106.2, 114.4, 121.2, 128.7, 137.1, 146.4 |
| Middle | about +6.5 | 23.7, 31.8, 38.9, 45.7, 53.2, 60.2 | 99.3, 106.7, 114.4, 121.9, 129.4, 137.6, 146.1 |
| East | about +11.8 | 25.9, 34.0, 42.4, 50.1, 58.2 | 110.3, 118.4, 125.2, 132.8, 141.3 |
| Extra (café side) | about −9.5 | 49.3, 58.1 | — |

So: the main walkway passes between the west and middle rows, which are 10 m apart; trees are about 7.5 m apart along each row; the east row is offset half a spacing and stands close to the lawn kerb. **There are no trees between z ≈ 61 and z ≈ 99** — that is the open centre. Wikipedia's "double row" is the west and middle rows; the mapped third row is visible on the right in image 01.

## Ludwig's Fountain [img 04, 05]

- **Position**: centre at about (x −11.8, z 73.3) — on the **west** side of the open centre, about 12 m off the plaza's centre line, opposite and slightly north of the Sproul Hall steps' axis (z 81.2). (The OSM node is at (−10.0, 74.0).) It sits exactly on one of the paving grid's intersections.
- **Form**: a single low circular basin. A broad, flat-topped rim of pale exposed-aggregate concrete, about **0.42 m high** and roughly 0.8–1 m wide, on a recessed dark base so that it seems to float; people sit all round it. Outer diameter about **7.2 m**; pool about 5.5–6 m [lidar; img 04 with a seated person for scale; OSM water polygon 6.1 m].
- **Water**: the basin interior was painted bright blue and full, with **five white foam jets** rising about 1.5–2 m in a loose cluster, in 2006 [img 05]. In January 2022 it holds shallow water with a few small bubbling jets [img 04].
- **Surround**: a ring of dark paving out to about 9.5–10 m diameter, then the brick grid.

## Paving [img 01, 02, 04, 05, 06, 08; lidar intensity]

- **Open centre (zone C)**: red-brown brick laid **herringbone**, divided into squares by pale concrete bands on a grid **parallel to the plaza axis** (it looks diagonal in images 04 and 05 only because those were taken looking diagonally across it). Grid spacing about **7.25 m**. Band lines at about x = −19.0, −11.75, −4.5, +3.0, +10.0 and z = 66.0, 73.25, 80.5, 87.75, 95.0 [lidar]. Bands are about 0.4–0.5 m wide, pale grey concrete, some with a thin dark strip along them [img 04; sproul-hall img 04]. The z = 80.5 line is close to the centre line of the Sproul Hall steps.
- **Groves (zones B and D)**: dark grey square unit pavers laid **diagonally (at 45°)** to the walk [img 01]; with an occasional red brick band running across [img 02]. Earlier this was asphalt [src 2].
- **Bancroft forecourt (zone E)**: red brick, with a band of grey paving at the bollard line [img 06].
- **Free Speech Monument** [img 08]: a flush circular granite disc with a small soil-filled hole in the middle and this inscription cut round the rim: `THIS SOIL AND THE AIR SPACE EXTENDING ABOVE IT SHALL NOT BE A PART OF ANY NATION AND SHALL NOT BE SUBJECT TO ANY ENTITY'S JURISDICTION`. It is set in a concrete panel with dark joint strips, with brick herringbone at one corner, so it is somewhere in the brick centre; its exact position and diameter were not established. The Commons description credits Mark Brest van Kampen.

## Furniture [img 01, 02, 06, 07]

- **Lamp posts**: dark posts with a traditional glazed lantern head and finial, roughly 4 m tall, along the edges [img 04, 07].
- **Notice kiosks**: small free-standing boards with dark blue pitched roofs, plastered with flyers, between the trees on the east side of both groves [img 01, 02]. Two are mapped at (5.4, 110.5) and (5.6, 118.1) [osm].
- **Poster drum**: a cylindrical kiosk about 2 m across with a flat disc roof and globe lights under its rim, at the south-east corner of the Bancroft forecourt, mapped at (18.4, 158.9); three tall dark poles (they look like flagpoles) stand behind it [img 06; osm].
- **Bollards**: black, about 1 m high, in a row across the plaza at z ≈ 151.8 [img 06; osm].
- **Benches**: slatted timber with backs on dark metal frames, along the east kerb wall [img 07].
- **Bins**: clusters of three or four recycling bins in dark enclosures [img 04, 07].
- On an ordinary term day the groves are lined with student-group tables and sandwich boards [img 02].

## What a quick low-poly model usually gets wrong here

1. **One paving material.** The ground is banded brick – dark – brick – dark – brick along its length. This is the designer's whole idea and it shows from every viewpoint.
2. **Trees everywhere, or round lollipop trees.** The planes are in strict rows, only in the two groves, with a 38 m gap in the middle; they are pollarded — pale trunk, knobbly head, low flat canopy 7–10 m up.
3. **Fountain on the centre line, tall and ornate.** It is a plain low concrete ring 7 m across and knee-high, 12 m west of the centre line.
4. **Slopes.** The plaza itself is flat to within 0.7 m over 160 m. The level changes are all at the edges: +3.4 m up the Sproul Hall steps on the east, −3.7 m down to Lower Sproul on the west, +1.5 m lawns behind a kerb.
5. **A symmetrical street.** The two sides are completely different: a white neoclassical building set far back behind lawns and steps on the east; a tall modern concrete student union hard against the paving on the south-west; a light café canopy on the north-west.
6. **Diagonal brick grid.** The pale bands are parallel and perpendicular to the axis, 7.25 m apart; only the grey pavers in the groves are laid diagonally.
7. **Too wide.** Between the trees the walk is only about 23–26 m wide; it is the open centre (36 m) and the stepped terraces that make it feel like a square.

## Sources

1. Wikipedia, "Sproul Plaza" — https://en.wikipedia.org/wiki/Sproul_Plaza
2. UC Berkeley NewsCenter, 30 Oct 2009, "Landscape designer who built Sproul Plaza leaves a national legacy" — https://newsarchive.berkeley.edu/news/media/releases/2009/10/30_halprin.shtml
3. UC Berkeley campus map, "Ludwig's Fountain" — https://www.berkeley.edu/map/ludwigs-fountain/
4. UC Berkeley press release, 6 Oct 2008 (history of the Telegraph Avenue entrance) — https://newsarchive.berkeley.edu/news/media/releases/2008/10/06_sathergate.shtml
5. UC Berkeley campus map, "Sproul Plaza" — https://www.berkeley.edu/map/sproul-plaza/
6. Photographs: see `references/sources.json`. Other Commons photos viewed but not saved: "Sproul Plaza during Cal Day 2010 12.JPG" (BrokenSphere; overview from the student union looking north, fountain and gate), "Political demonstration on Upper Sproul Plaza UC Berkeley campus 1980.jpg" (R. Toren; looking west), "Sproul-plaza-bulletin-boards.jpg" (A. Twu, 2006), "Sproul Plaza.jpg" (Feezo, 2008).
