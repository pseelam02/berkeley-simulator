# Hearst Greek Theatre (1903), research notes

John Galen Howard, opened 24 September 1903; NRHP 1982 (ref 82004644). OSM way 24025050 (`w24025050` in campus.json) is tagged as a building, so the game extrudes the whole ring. It is an open bowl plus a separate stage building.

## Shape from LiDAR (authoritative)

Reproduce from the repo root: `scripts/.cache/venv/bin/python research/buildings/greek-theatre/lidar_measure.py`.
Game height = raster - 82.62. Polar frame: O = orchestra centre (509.5, -300.6); u = (0.874, -0.485) points from the stage into the bowl; n = (0.485, 0.874) runs along the stage. The bowl opens away from the stage, which sits on the west (campus -x side).

Radial profile (identical in sectors at 0, +/-50, +/-80 deg):

| r (m) | level (game m) | element |
|---|---|---|
| 0 - 9.3 | 38.3 flat | orchestra (50 ft = 15.2 m circle, plus apron) |
| 9.5 - 20 | 38.4 -> 40.2 | lower cavea, 12 low steps (6 in) for chairs |
| 20 - 22.5 | 40.3 flat | diazoma, at stage level; 6 ft wall on its outer side |
| 22.5 - 39 | 40.5 -> 49.8 | upper cavea, 19 concrete seat rows, ~30 deg (0.41 m x 0.76 m; LiDAR period 0.775 m) |
| 39 - 43 | 50.0 - 50.2 | top walk |
| 43 - 49+ | 50.3 -> 53.7 | grass slope (the "lawn") |

Bowl spans about +/-95.5 deg about u (a bit over a semicircle).

Stage building (rectangle centre (496.3, -293.4), 48.8 m along n x 13.9 m along u, long axis 61 deg from +x towards +z):
- Stage floor 40.18 (1.9 m above orchestra), front edge at t = -9.3, back wall front face at t = -17.2.
- Back wall t -17.2..-20.5 (3 m); central bay |k| < 5.9 projects back to t = -22 (royal door aedicule).
- Side wings k -24.6..-19.2 and 17.2..24.4 run forward from the back wall to t = -8.1.
- Wall/cornice top 53.05 (14.8 m above orchestra, 12.9 m above stage; text: 42 ft = 12.8 m). Columns are engaged, so the colonnade top is the wall top.
- Behind the wall (t < -22) the ground is at about stage level, with a 1957 backstage roof and trees.

Model suggestion: carve the bowl into the terrain (or set the terrain there from DTM), drop the extruded OSM block, add stepped rings per the table, and build the stage as a U of walls 12.9 m high on a 1.9 m platform.

## Sources (quotations)

William Dallam Armes, *The Greek Theater at Berkeley*, San Francisco, 1905, public domain, https://archive.org/details/greektheateratbe00armerich :
- "The auditorium forms a great semicircle two hundred and fifty-four feet in diameter." (r = 38.7 m; LiDAR 39)
- "a level circle fifty feet in diameter, the orchestra"
- "twelve broad steps on which sixteen hundred chairs can be placed. They are divided into six sections by aisles"
- "eleven openings, nineteen rows of steps ... the angle approximating thirty degrees"; "sixteen inches high and two feet and a half deep. Eleven aisles with steps but eight inches high divide this portion of the auditorium into ten wedges"
- "The stage, which is elevated six feet above the orchestra ... is one hundred and thirty-three feet long and twenty-eight feet deep; and is enclosed on the back and sides by a paneled wall forty-two feet high."
- "the 'royal door' ... flanked on each side by a smaller and plainer doorway. Each side wall is pierced by a similar smaller doorway and terminates in a massive pylon of the same width as the diazoma."
- "fourteen majestic Doric columns that support a classic cornice with triglyphs and metopes, ornamented by bosses. The walls, columns, cornices ... covered with a thick layer of the best Portland cement, carefully finished by hand."

Wikipedia, https://en.wikipedia.org/wiki/Hearst_Greek_Theatre (has an LLM-text warning banner; use only as secondary):
- "an 8,500-seat Greek Theatre"; "a grassy mound at the top of the bowl, leading to 19 rows of concrete benches"; "11 aisles, with 9 entrances at the top and 11 at the bottom"; "28 intricately carved stone chairs"; "high walls with attached Doric columns and entablatures on three sides".

Every LiDAR figure agrees with Armes to within about 0.5 m.

## Not verified
- Exact column positions, diameters and spacing, and how the 14 are split between the back and side walls. Look at photos 02, 07 and 03.
- Colour: pale buff concrete render, judged from photos only.
- Details of the entrance gates and stairs (photo 05 shows the west entrance). Positions of the 9 top entrances are not measured.
- HABS: none found. The NRHP nomination PDF (npgallery ef0cce13-...) is a scanned image with no text layer and was not read.
- Some later changes (1957 Ernest Born backstage/roof, 2012-2014 CAW retrofit) are not covered in detail.

## Model (accuracy/greek-theatre)
`src/game/world/landmarks/GreekTheatre.tsx`, constants `GREEK` in `src/game/world/sites.ts`.

What is drawn:
- **Bowl:**
  - orchestra (r 9.5) with its ring;
  - 12 chair steps to the diazoma (40.35), with the parapet and the 6 ft wall;
  - 19 concrete rows fitted to the LiDAR (see `measurements.json`), with painted seat numbers;
  - 5 lower and 11 upper aisles with half-height steps; 9 open at the top through the back parapet;
  - top walk and lawn curb;
  - 28 stone chairs;
  - about 1,600 folding chairs on the lower tier, plus rows on the orchestra, as in photo 01 and the 2021 LiDAR.
- **Stage:**
  - floor at 40.18 with its front wall;
  - back wall to the cornice at 53.05;
  - 14 engaged fluted Doric columns (12 on the back wall, one on each side wall);
  - paired panels;
  - the royal-door aedicule and four plain doors;
  - architrave, triglyph frieze with bosses, and cornice;
  - pylons with attics.
- **Ground and colliders:**
  - The terrain under the model follows its surface, kept a margin below it so the distant, coarser terrain never shows through.
  - Every step is a collider no taller than the player's 0.42 m autostep, so you can walk up any aisle to the top.

Checks (`npm run test:places -- --only greek-theatre`, 15):
- six LiDAR levels;
- the whole surface against 3,816 LiDAR points: median 0.05 m, p90 0.55 m, 82% within 0.3 m;
- climbing the central aisle to the top walk;
- the wall between aisles stops the player;
- the stage wall stops the player at its face;
- standing on the stage;
- the location badge.

Still open:
- The side passages beyond the seating (ends of the bowl), which are most of the remaining error.
- The 1957 backstage building behind the wall.
- Entrance gates and stairs.
- Exact column spacing; the columns are evenly spaced at 3 m.
