# Visual comparisons

The game is checked against photographs by putting a camera where the photographer stood.

## How

`scripts/capture-screenshots/presets.json` lists 18 camera positions in campus coordinates: where the camera stands, how high the eye is, what it looks at, the field of view and, where there is one, the reference photograph it answers.

```
npm run shots -- --set after                 # every preset -> research/comparisons/after/
npm run shots -- --set after --only doe-from-memorial-glade,sproul-hall
npm run shots -- --view "x,z,eye,lookX,lookZ,lookH,fov" --out file.jpg     # any other view
python scripts/capture-screenshots/reference_pairs.py after      # photograph beside capture
python scripts/capture-screenshots/contact_sheet.py before after # sets side by side
```

Captures use the game's photo mode (`window.__berkeleySim.photo`), which hides the interface and the player and reports frame rate, draw calls and triangles for each shot. They need the dev server running.

## What is in the repository

| | |
|---|---|
| `research/comparisons/before/` | The 14 original presets captured before the overhaul (prototype world: stylised landmarks on smoothed ground) |
| `research/comparisons/after/` | All 18 presets after it, with `index.json` (frame rate, draw calls, triangles per shot) |
| `research/comparisons/references/` | Ten pairs: reference photograph on the left, the game on the right |
| `research/comparisons/sheet-before.jpg`, `sheet-after.jpg`, `sheet-before-after.jpg` | Contact sheets |

## Presets

| Preset | Answers reference |
|---|---|
| sather-gate-from-sproul | sather-gate 01, south face |
| sather-gate-facing-sproul | — |
| upper-sproul | sproul-plaza 01, looking north through the south grove |
| sproul-plaza-fountain | sproul-plaza 05, overview from the Student Union |
| sproul-hall | sproul-hall 01, west front |
| lower-sproul | — |
| campanile-from-campanile-way | campanile 01, west face |
| campanile-from-esplanade | — |
| campanile-from-memorial-glade | campanile 08, far view |
| doe-from-memorial-glade | doe-library 01, north front |
| wheeler-hall | wheeler-hall 01, south front |
| south-hall | south-hall 01, east front |
| bancroft-library | bancroft-library 01, east front |
| dwinelle-hall, strawberry-creek, faculty-glade, telegraph-entrance, campus-aerial | — |

## What was actually looked at

This matters, so it is exact. During the work the following were opened and inspected as images:

- **Captures**: several rounds of every landmark as it was built (Sather Gate; Sproul Plaza from above, along both groves and across the brick square; Sproul Hall from the plaza, from above and close to the portico; the Campanile from the west stair, from Campanile Way, from the esplanade, its crown and its belfry; Doe from the glade, from above and along the terrace; Wheeler's south front; South Hall's east front; Bancroft's east front; the Student Union; Strawberry Creek), one contact sheet of all 14 original presets part-way through, and five partial sheets.
- **Reference photographs**: Sather Gate 01 and 02; Sproul Hall 01 and 03; Sproul Plaza 01, 04, 05 and 07; Campanile 01 and 06, with an enlargement of the clock; Doe 01; South Hall 01.
- **Pairs** (`research/comparisons/references`): Doe and Sproul Hall.
- **Aerial photograph and LiDAR crops** of Sproul Plaza, the Campanile podium and esplanade, and Doe's terrace.

- **The final contact sheet** of all 18 presets (`sheet-after.jpg`), after which the creek preset and the Student Union's plain walls were corrected and those views looked at again.

Not looked at: the other eight reference pairs as composed images (their halves were seen separately, except the Wheeler, Bancroft and far Campanile photographs, which were read only through the research notes); `sheet-before-after.jpg`; the `before` set since it was first captured.

## What the comparisons showed, and what was changed

| Subject | Seen | Done |
|---|---|---|
| Sather Gate | The prototype's gate was a generic arch on two pylons. The first rebuild to the LiDAR section read too dark and bare beside the photographs | Four piers and a basket arch at measured sizes; then lighter verdigris, a fuller wreath, pier inscriptions |
| Sproul Plaza | One pale paving everywhere; fountain large and central | Five bands from LiDAR intensity; fountain moved and reduced; band grid and diagonals; brick made redder after the first capture read pink |
| Sproul Hall | A temple front on a box; one flight of steps; no roof visible from the plaza | H plan and three flights from LiDAR; roof brought to its 28° pitch after the pair showed it hidden |
| Campanile | The prototype had a straight shaft with rows of three slit windows, white clock dials and a short crown | Rebuilt to measured levels; numerals without dials after enlarging the reference; panel edges darkened when they did not read; belfry arches opened down to the balustrades |
| Doe | Twelve evenly spaced columns, arched windows, a grand stair | Sixteen columns in rhythm, one giant storey of square windows, curved steps in a terrace recess; columns lightened against the wall when they vanished in shade; the bar given its own gable when the roof could not be seen |
| Wheeler, South Hall | Generic classical boxes | South colonnade and arcade; east entrance stair, chimneys and dormers |
| Lighting | Blue shadows, washed-out walls, cartoon clouds | Paler sky light, lower exposure, procedural cloud |

## Differences that remain visible in the pairs

- **Doe**: the real columns stand out far more; the real roof looks taller because the photograph was taken from higher up; the terrace walls have balustrades throughout.
- **Sproul Hall**: the real building is greyer; aerials on the roof; mature live oaks hide the south half of the front.
- **Campanile**: the real pyramid is faintly green; the real podium has hedges.

See `docs/ACCURACY_AUDIT.md` for the full list.
