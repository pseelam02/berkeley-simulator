# Campus research

How the campus was researched for the accuracy overhaul, what was found, and how far each finding can be trusted. The detail lives beside the data: `research/buildings/<subject>/notes.md` for each landmark, `docs/GEOGRAPHIC_DATA.md` for the survey data, `docs/RESEARCH_SOURCES.md` for every source and what happened when it was opened.

## Method

1. **Survey data first.** Position, plan, ground level and height come from OpenStreetMap and the 2021 USGS LiDAR survey, never from a photograph. A purpose-built tool (`scripts/process-elevation/measure.py`) draws sections and plans straight from the point cloud; that is how the levels of Sather Gate, the Savio Steps, the Campanile and Doe's terrace were found.
2. **Text sources second.** Dimensions and counts that someone published: the 1914 engineering description of the Campanile, John Galen Howard's own figures for Doe, National Register nomination forms, university history pages. A number counts as verified only if the sentence it comes from is quoted in the notes.
3. **Photographs last**, for what surveys cannot see: how many bays, what shape the windows are, what the materials look like, what is written where. Sizes scaled from photographs are marked as estimates.
4. **Every statement is marked** with which of these it rests on, and each subject's notes end with a list of what could not be confirmed.

Three research passes covered thirteen subjects in depth and eleven more buildings briefly. Reference images are public domain, CC0, CC BY or CC BY-SA, with author, licence and source page recorded for each.

## Grades of confidence

| Grade | Meaning | Examples |
|---|---|---|
| Measured | From LiDAR or the map; repeatable with the scripts | Building heights and roof shapes; ground levels; the Campanile's cornice at 70.2 m; the 7.25 m paving grid of Sproul Plaza |
| Verified | Quoted from a named source | The Campanile's shaft, 33 ft square tapering to 30 ft 6 in at 189 ft 6 in; Doe's front, 224 ft 6 in; Wheeler's six columns, nine doorways and six urns |
| Estimated | Scaled from photographs | Column diameters; window sizes; the Campanile's belfry levels (to about 0.5 m); South Hall's stair |
| Unknown | Looked for and not found | Sproul Hall's north and south ends; South Hall's west side; the Campanile's entrance canopy; any interior |

## Findings that changed the model

**The ground is not flat, and the old model's levels were wrong.** Sproul Plaza falls 0.8 m to Bancroft Way and rises 0.58 m in front of Sproul Hall. Sproul Hall's portico is 3.35 m above the plaza, reached by three flights and two terraces, not one flight. The Campanile's podium is 16 m above Sather Gate. Doe's entrance terrace is 1.74 m above the walk in front of it.

**Sather Gate** is a four-pier screen about 18 m wide with a shallow basket arch, not a tall round arch. The bridge behind it rises 1.5 m and the creek is 3.6 m below the deck.

**Sproul Plaza** alternates light and dark along its length: brick, dark paving under the plane trees, the brick square in front of Sproul Hall, dark paving again, brick at Bancroft Way. This was Lawrence Halprin's idea in 1962 and the university's landscape architect describes it in those words. The brick square has pale bands on a 7.25 m grid parallel to the axis. Ludwig's Fountain is a plain low ring 7.2 m across, 12 m west of the centre line. The planes stand in three straight rows with a 38 m gap in the middle.

**The Campanile** is much more slender than photographs taken from its foot suggest (about 9.2 to 1), and nearly a quarter of its height is above the main cornice. The LiDAR's highest return is 92.4 m above the podium, which is the 303 ft of the 1914 description; the university's "307 ft" is not explained by either. It is turned 6° from the Sproul Plaza axis, and so is its esplanade of 48 mapped plane trees.

**Doe Library** has no portico and no pediment on its front: sixteen engaged columns stand on a basement storey in the rhythm 2 | 4 | 2 | centre | 2 | 4 | 2, the windows are square-headed, and the name is on the frieze. The pediments are on the short ends.

**Wheeler Hall's** main front faces south, away from Doe. It has no pediment either: six columns on a rusticated arcade, a flat entablature with six urns, and one flight of steps that runs into the slope.

**South Hall** is entered a storey above the lawn by a double stair on its east side.

**Bancroft Library** is a plain grid of windows with no classical dress at all.

**The Student Union** is defined by thin full-height concrete piers, a balcony and a roof trellis, and was much altered in 2015. **Eshleman Hall** is a new building of 2015; the tower slab that older photographs show was demolished in 2013.

**The map lags reality.** Philosophy Hall is still mapped as Moses Hall; Moffitt Library is mapped as closed though its renovation is listed as completed in August 2026; Evans Hall still stands, with demolition announced but undated. Buildings finished after the 2021 LiDAR flight (The Gateway, the Undergraduate Academic Building, Grimes Engineering Center) have no measured heights.

## What was not possible

- **University GIS, floor plans and drawings.** The GIS layers have no licence and were not ingested; floor plans need a campus login; archives of drawings refused automated access or were offline.
- **Street-level imagery and video.** Not inspected. See `docs/RESEARCH_SOURCES.md`.
- **Photogrammetry and existing 3D models.** None found that is both licensed and downloadable without an account. Google's 3D tiles cannot legally be used as a source of geometry.
- **A site visit.** Everything here is from published sources. Colours in particular depend on the light in whichever photograph was found.

## Where to look

| | |
|---|---|
| Per-subject notes, measurements, references | `research/buildings/<slug>/` |
| State of each model | `docs/BUILDING_REFERENCES.md` |
| How the model compares with the photographs | `docs/ACCURACY_AUDIT.md`, `docs/VISUAL_COMPARISONS.md` |
| Survey data and its accuracy | `docs/GEOGRAPHIC_DATA.md`, `docs/TERRAIN_PIPELINE.md` |
| The full source survey as first written | `research/_survey/findings.md` |
