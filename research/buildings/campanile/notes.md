# Sather Tower ("the Campanile") — modelling notes

Research date 2026-12-06. How each fact was obtained is marked:

- **[src n]** text source, listed at the end
- **[img NN]** seen in `references/NN-*.jpg` (all eight images were opened and inspected)
- **[lidar]** measured from the project's 0.5 m LiDAR raster `scripts/.cache/rasters/campus_05m.npz` (USGS 3DEP CA_AlamedaCounty_2021_B21), surface height minus the podium paving level (98.6 m NAVD88)
- **[osm]** computed from the project's OpenStreetMap cache `scripts/.cache/osm/*.json`

Coordinates are in the campus frame of `shared/frame.json`: origin = Sather Gate, **x = campus east, z = campus south (campus north is −z)**, metres.

## Overview

| | |
|---|---|
| Architect | John Galen Howard [src 1, 2, 4]; engineering with Charles Derleth Jr., Dean of the College of Engineering [src 3] |
| Dates | Construction began summer 1913; steel frame finished 31 Jan 1914; "Late 1915: Construction of the tower is complete"; clocks first ran 1 Dec 1915; opened to visitors 24 Mar 1916; bells hung Oct 1917 [src 5]. The National Register form says "Completed in 1914" [src 2]; PCAD says "constructed 1913-1914" [src 3]; Wikipedia's infobox says built 1914 and its text says completed 1915 [src 1]. |
| Style | A "free version" of St Mark's Campanile in Venice [src 2]. Wikipedia's infobox labels it Gothic Revival [src 1]; the National Register nomination groups it with the campus's "Neo-Classic" buildings [src 2]. What you see is a Venetian bell-tower form with classical (Renaissance) detail and no Gothic detail. |
| Structure | "a steel-frame structure, fireproofed with concrete and faced with granite" [src 3] |
| Height | "307 feet" (93.6 m) in current university sources [src 1, 4, 6]; "303 ft. above ground" in the 1914 engineering description [src 3]. The LiDAR's highest return is 92.4 m (303 ft) above the podium paving [lidar]. |

The two key written descriptions, verbatim:

National Register form (OCR) [src 2]:

> Sather Tower is a steel-frame structure sheathed in granite. The seven-story shaft with an indented central section has a slit window at each floor and a clock at the top. The observation loggia above has a Classically detailed balustrade and 3 open arches. A Classic entablature supports another balustrade with 4 corner posts having pyramidal obelisks capped with bronze flames. Within is a smaller tower element which terminates in a bronze, spiked lantern. The tower is set on a raised podium with Classical balustrades around the corners called the Esplanade. It is edged on 3 sides with hedges, extends north, and has 3 flights of steps on its raised sides. Six rows of pollarded plane trees are set in squares of grass, interspersed with herringbone brick walls. At the central intersection are a drinking fountain and 4 benches. Before the entrance to the tower is a granite square inscribed to J. G. Howard. At the entrance is a steel-framed canopy designed by Gardner Dailey.

("brick walls" is presumably an OCR or typing slip for "walks".)

Engineering News, 24 Dec 1914, as quoted by PCAD [src 3]:

> The tower is a steel-frame structure, fireproofed with concrete and faced with granite, 303 ft. aove ground and 28 ft. below, with a base 33 ft. in. square, tapering to 30 ft. 6 in. square at a height of 189 ft. 6 in. above the ground. This section continues to an elevation of 224 ft. 2 in. above ground, where the crowning pyramid begins.

(The inches figure after "33 ft." is missing in the source.)

## Overall form and proportions

A square tower in four stacked parts: (1) a tall, very slightly tapering shaft; (2) an open belfry stage with three arches per face; (3) a parapet with four corner obelisks around a set-back square drum; (4) a steep four-sided stone pyramid ending in a bronze lantern and spike. All four faces are the same except at ground level.

Plan size: 33 ft (10.06 m) square at the base, 30 ft 6 in (9.30 m) square from the top of the shaft upward [src 3]. The OSM footprint measures 10.56 × 10.25 m [osm]. Height to width is therefore about 9.2 : 1 — much more slender than close-up photographs suggest.

### Levels (metres above the podium paving)

| Level | Height (m) | % of 92.4 | How known |
|---|---|---|---|
| Podium paving | 0 | 0 | datum |
| Centres of the seven slit windows | about 2.7, 10, 17.5, 25, 32.5, 40, 47.5 | | estimated, see below |
| Clock centre | about 54 | 58 | img 07 scaled to the LiDAR levels |
| Top of tapered shaft = underside of the ring-pattern string course | 57.8 (189 ft 6 in) | 62.5 | src 3; agrees with img 07 scaled |
| Belfry floor (foot of the balustrade) | about 59.5 | 64 | img 07 scaled |
| Sill of the arched openings (top of balustrade) | about 61 (university sources say the observation deck is "200 feet", 61 m) | 66 | img 07 scaled; src 1 |
| Springing / crown of the arches | about 66.4 / 67.4 | 72–73 | img 07 scaled |
| Underside of frieze ("where the crowning pyramid begins") | 68.3 (224 ft 2 in) | 74 | src 3; agrees with img 07 scaled |
| Top of main cornice | 70.2 | 76 | lidar |
| Top of parapet | 72.7 | 79 | lidar |
| Top of drum = base of pyramid | about 76 | 82 | lidar; img 07 gives 76.2 |
| Tips of the four corner obelisks | 77.4 | 84 | lidar |
| Top of pyramid = base of lantern block | about 87.6 | 95 | img 07 scaled; consistent with the LiDAR slope |
| Top of lantern roof | about 91.5 | 99 | img 07 scaled |
| Tip of spike | at least 92.4; 93.6 if the 307 ft figure is to the tip | 100 | lidar; src 1, 4, 6 |

"img 07 scaled" means pixel rows in the telephoto image 07 converted with the two LiDAR levels visible in it (parapet top and cornice top, 85 px = 2.5 m). That scale reproduces the other LiDAR levels and both 1914 figures to within about 0.3 m, so the intermediate levels should be good to roughly ±0.5 m.

**The single most useful fact:** the crown (everything above the main cornice) is 22 m tall, **24 % of the whole height**, and more than twice the height of the arcade below it. Ground-level photographs foreshorten it badly: in image 01 it occupies only about 15 % of the tower's image height, in image 04 about 18 %.

Stage widths:

| Part | Plan size | How known |
|---|---|---|
| Shaft at base | 10.06 m square | src 3 |
| Shaft at top, belfry stage | 9.30 m square | src 3 |
| Main cornice | about 10.6 m square (overhang about 0.65 m) | lidar |
| Parapet | on the wall line, about 9 m square | lidar |
| Obelisk centres | about 4.0–4.1 m from each centre line, i.e. at the corners | lidar |
| Drum | about 7.4 m square | lidar; OSM maps a 7.1–7.4 m "pyramidal" part |
| Pyramid base | about 6.8 m square | img 07; lidar |
| Pyramid top | about 1.4 m square | img 07 |

## The shaft [img 01, 04, 05]

- **Taper.** 10.06 m to 9.30 m over 57.8 m: each face leans in by 0.38 m, about 0.4°. Barely visible but it is why the tower does not look like an extruded box.
- **Coursing.** Smooth granite ashlar in horizontal courses of varying height, roughly 0.5–0.6 m each (not counted), with staggered vertical joints. Very fine joints; from a distance it reads as faint horizontal ruling.
- **Recessed centre panel.** Each face is divided vertically into two corner piers and a centre panel set slightly back ("indented central section" [src 2]). The piers are each about one fifth of the face width, the panel about three fifths. The step is small — two close parallel edges run the full height of the shaft on each side of the panel [img 01, 05; also Commons "Sather Tower looking up.JPG"]. Depth not measured; it looks like 0.15–0.3 m.
- **Slit windows.** One narrow vertical slot per storey on the centre line of every face. Seven counted on the west face in image 01; six are visible on the south face in image 05, where the lowest is hidden. Each slot is about 0.3 m wide and 1.5 m tall, with a small glazed window in its lower half. Even spacing of about 7.5 m; the lowest is centred about 2.7 m above the podium and the highest about 6 m below the clock centre.
- **Clock.** One on each of the four faces [src 1, 4], near the top of the centre panel. "The tower's four 17-foot-diameter clocks" [src 5] — 5.2 m, which is 55 % of the face width and matches the photographs. There is **no dial plate**: twelve Roman numerals stand directly on the granite in a circle, with two long hands, each with a short counterweight tail [img 06, 07]. The campus map page says the clocks have "hands made of Sitka spruce and numerals of bronze" [src 4]; hands and numerals all read dark green. (That page says "17-foot hands", which cannot be right on a 9.3 m face; the 17 ft is the dial diameter.)

## The belfry stage [img 06, 07]

Bottom to top, on every face:

1. **String course**: a projecting moulding carrying a band of interlaced circles with rosettes (guilloche), about 1.5 m tall in all, 57.8 to about 59.3 m.
2. **Balustrade**: three short runs of turned balusters (four or five balusters each), one under each arch, between plain pedestal blocks; about 1.6 m tall.
3. **Arcade**: **three round-headed arches per face**, grouped inside one shallow rectangular recess that takes up the middle two thirds of the face (about 6.3 m of 9.3 m), leaving a plain corner pier about 1.5 m wide on each side. The arches rest on **two slender free-standing columns** with leafy capitals and on matching half-columns at the two ends. Each opening is about 1.7 m wide and 6.3 m tall from sill to crown. The openings are unglazed but filled with a dark metal grille of vertical bars with a few cross bars ("today's open metal grill, installed in 1981" [src 5]); bells are visible behind.
4. **Frieze**: a continuous band of carved foliage about 1.1 m tall, then a row of dentils.
5. **Cornice**: strongly projecting, about 0.65 m beyond the wall, top at 70.2 m.

## The crown [img 06, 07]

In order going up:

1. **Parapet**, 70.2 to 72.7 m. Solid, not pierced: **three square sunk panels per side**, each with a carved ornament (a palmette or fleur-de-lis-like device), between plain blocks.
2. **Four corner obelisks.** At each corner the parapet becomes a square pedestal about 1.5 m across, level with the parapet top. On it stands a plain square tapering obelisk about 3.9 m tall, about 1.1 m square at the foot, topped by a **bronze flame finial** (twisted flame, green patina) about 0.8 m tall. Tips at 77.4 m. Thin lightning rods stand beside some of them. In silhouette the obelisks overlap the bottom of the pyramid.
3. **Drum** ("a smaller tower element" [src 2]), about 7.4 m square, set back a little under 1 m inside the parapet, rising from the roof to about 76 m. Plain white wall with a small moulded cornice at the top; a small rectangular hatch with a moulded frame in the middle of at least the face shown in image 06.
4. **Pyramid**, about 76 to 87.6 m: four flat triangular faces of smooth white stone, base about 6.8 m, top about 1.4 m, so the faces slope at roughly 77° from the horizontal. Each face has a thin incised line running parallel to its edges, forming an inner triangle. Sharp arrises. Not a cone, and not octagonal.
5. **Lantern**, about 87.6 to 91.5 m: a small two-step stone block, then a square bronze lantern with glazed multi-pane sides and a flared roof whose four corners turn up into long curved spikes. It is a working light (lit in image 07).
6. **Spike**: a thin rod from the lantern roof to the top.

## Each face at ground level

The tower's own axes are rotated about 6° from the campus frame (see Surroundings), so "north" below means the face that looks toward −z, slightly west of true north.

- **West face** [img 01, 04]: blank at the base; a planting bed and low hedge against the wall. The main brick stair comes up to the podium in front of it.
- **South face** [img 05]: a bronze bust on a tall narrow pedestal stands against the centre of the base — "A bronze bust of Abraham Lincoln is put into place at the base of the Campanile's south façade" (1921) [src 5]. Otherwise blank.
- **North face**: the public entrance, under a flat steel canopy about 6 m wide, 5.5 m deep and 3.0 m high [lidar; OSM maps it as a roof on the north side; canopy "added at the entrance" in the 1950s, src 5]. **Not visible in any of the eight photographs** — treat the canopy's appearance as unknown.
- **East face**: not seen at ground level in any photograph; nothing is mapped against it.

## Materials and colours

- Shaft and belfry: light grey granite ("blocks of light gray granite from a Sierra foothills quarry", 1914 newspaper report quoted in src 5). Near-white with a warm cast in direct sun [img 02, 05], cool blue-grey in shade [img 06 right face], with faint darker vertical weather streaks [img 04]. Suggested base colour about #dcd9d2.
- Pyramid and drum: smoother and whiter than the granite (a 1913 description promises "walls all of white granite and marble" [src 3]). Reads white in image 06 (2025), pale mint green in images 01, 02 and 04 (2005–2017), where it looks stained by run-off from the bronze lantern. Either white or a very pale green-grey is defensible; I would use white with a slight green tint.
- Bronze (lantern, flame finials, clock hands and numerals): dark green to black-green.
- Arcade grilles: dark grey metal. Bells inside: dark bronze; the bell frame is painted rust-orange (seen in a Commons interior photo, not saved).
- Night: the pyramid and belfry are floodlit warm white and the lantern glows [img 07].

## Ornament and lettering

No lettering was seen anywhere on the exterior. Ornament is confined to the belfry stage and crown: guilloche string course, baluster runs, column capitals, foliage frieze, dentils, three carved parapet panels per side, flame finials. The shaft is completely plain.

On the ground about 9 m north of the entrance, OSM records a stone memorial with the inscription "John Galen Howard 1864-1931 Founder of the School of Architecture and teacher therein for three decades HIS GREATEST MONUMENTS YOU SEE ABOUT YOU" [osm]; the National Register form mentions "a granite square inscribed to J. G. Howard" [src 2]. Not seen in a photograph.

## Immediate surroundings [img 01, 03, 04; lidar; osm]

- **Position and rotation.** Tower centre at (x 178.1, z −175.6). Its sides are turned about 6° anticlockwise (seen from above) relative to the campus frame: the tower's local east axis points along (0.994, −0.105) in (x, z). In three.js with z pointing south that is `rotation.y ≈ +0.105`. The podium and the plane-tree grid share this rotation.
- **Podium.** The tower stands in the middle of a level raised square about 40 m on a side (corner walls mapped at x 158–198, z −196 to −156), with an L-shaped classical balustrade at each corner (vase-shaped granite balusters between solid blocks, about 1 m high) and hedges. A paved square about 20 m across surrounds the tower.
- **West side.** The ground falls away; a straight flight of **22 red brick steps** [osm] about 7.7 m wide between granite cheek walls climbs about 3.3 m to the podium on the tower's axis [img 01; lidar]. A metal handrail runs down each side. In front of it Campanile Way arrives as two paths either side of a narrow lawn. This is the classic view.
- **South side.** Two parallel stair flights about 7 m apart drop about 1.8 m [osm; lidar]. A stone bench and, further south, a sundial are mapped.
- **East side.** Level with the service road; no steps needed.
- **North side.** The entrance canopy, then the level esplanade running about 75 m north: a formal grid of **pollarded London plane trees**, six trees across, with brick paths and grass squares, a wider central aisle on the tower's axis. OSM maps 48 trees (6 × 8, in two blocks of four rows separated by a cross path); the university says "The walkway's 54 plane trees" [src 5]. Canopy tops are about 7–8 m above ground [lidar]. Steps down about 1.2 m at the north end.
- **Lamps.** Dark posts carrying a cluster of four or five globes stand either side of the west stair near the podium's west corners [img 01]; another Commons photo shows one beside the south side.
- **Neighbours.** Lower white buildings with red tile roofs on several sides; the tower's cornice is far above every roof around it [img 08].

## What a quick low-poly model usually gets wrong here

1. **Crown too short.** Above the main cornice there are still 22 m — parapet, drum, an 11.5 m pyramid, lantern and spike. That is nearly a quarter of the height. Copying a photo taken from the foot of the tower gives a stubby cap.
2. **Too fat.** The real ratio is about 9.2 : 1. Image 01 reads 7.5 : 1 because of foreshortening.
3. **No taper.** The shaft narrows from 10.06 to 9.30 m; a straight prism looks heavier at the top than the real thing.
4. **Flat faces.** Each face has a recessed centre panel between corner piers and a column of seven slit windows. These catch the light and are what make it read as stone rather than a box.
5. **One big belfry opening.** It is three arches on two columns per face, set in the middle two thirds, with a balustrade below and plain corner piers.
6. **Clock with a white dial, or too small.** No dial plate; bare numerals and hands on the stone, 5.2 m across, more than half the face width, just under the string course.
7. **Missing obelisks.** Four tall corner obelisks with bronze flames. Without them the top looks like a plain church steeple.
8. **Pyramid sitting on the cornice.** It sits on a square drum that is narrower than the tower, behind the parapet. And it is a square pyramid, steep (about 77°), not a cone.
9. **Wrong colour.** Pale grey granite and a white (or faintly green) pyramid — not sandstone yellow, not a green copper roof, not a red tile roof.
10. **Dropped on a lawn.** It stands on a balustraded podium with a brick stair on the west, an entrance canopy on the north and the plane-tree grid beyond, and it is turned about 6° from the Sproul Plaza axis.

## Sources

1. Wikipedia, "Sather Tower" — https://en.wikipedia.org/wiki/Sather_Tower
2. National Register of Historic Places nomination form, "Sather Tower" (Berkeley, University of California Multiple Resource Area, 1982), NPS NPGallery — https://npgallery.nps.gov/GetAsset/757c07a2-b262-4f30-97c8-dc414750ae24
3. Pacific Coast Architecture Database, building 1687 (quotes Architect and Engineer of California, Dec 1913, and Engineering News, 24 Dec 1914) — https://pcad.lib.washington.edu/building/1687/
4. UC Berkeley campus map, "Campanile" — https://www.berkeley.edu/map/campanile/
5. UC Berkeley Visitor Services, "History Timeline" of the Campanile — https://visit.berkeley.edu/campus-attractions/campanile-sather-tower/history-campanile/history-timeline
6. UC Berkeley Visitor Services, "Campanile" — https://visit.berkeley.edu/campus-attractions/campanile
7. Photographs: see `references/sources.json`. Other Commons photos viewed but not saved include "Sather Tower looking up.JPG" (BrokenSphere), "Sather Tower, Campanile University Berkeley.jpg" (B. Mücke), "Sather Tower 2013-09-29 13-34-23.jpg" (EricDLee), "Sather Tower at Uni of California, Berkeley - panoramio.jpg" (R. Patel), "UC Berkeley Sather Tower - Jan 16, 2022.jpg" (D. Letterman) and two interior views by M. Pihulic.
