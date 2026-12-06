# Building references

One entry per researched subject: how it is modelled, what in the model is measured, what is estimated, and what is still missing. Generated from `research/buildings/<slug>/metadata.json` (which `npm run data:campus` rewrites) so it cannot drift from the data.

Each folder under `research/buildings/` holds:

- `notes.md`: the modelling notes. Every statement is marked with how it is known: a quoted text source, a named reference image, a LiDAR measurement or the map.
- `measurements.json`: every number, split into verified (quoted word for word from a source, or measured) and estimated (scaled from photographs).
- `references/`: at least five licensed photographs (eight for most), with `sources.json` giving page URL, author, licence and date for each.
- `metadata.json`: position, footprint and LiDAR heights, and the state of the model.

"Measured" below means taken from LiDAR, the map or a quoted historical source. "Estimated" means scaled from photographs or chosen to look right; those numbers should not be relied on.

| Subject | How it is modelled | Reference images | Ground (m NAVD88) | Top above low ground (m) |
|---|---|---|---|---|
| [Sather Gate](../research/buildings/sather-gate/notes.md) | Hand-built from measurements | 8 | — | — |
| [Upper Sproul Plaza](../research/buildings/sproul-plaza/notes.md) | Surveyed ground + authored paving and features | 8 | — | — |
| [Sproul Hall](../research/buildings/sproul-hall/notes.md) | Hand-built from measurements | 8 | 84.1 – 86.6 | 25 |
| [The Campanile (Sather Tower)](../research/buildings/campanile/notes.md) | Hand-built from measurements | 8 | 98.5 – 98.7 | 88.4 |
| [Doe Memorial Library](../research/buildings/doe-library/notes.md) | LiDAR massing + hand-built principal front | 8 | 87.4 – 90.5 | 29.4 |
| [Wheeler Hall](../research/buildings/wheeler-hall/notes.md) | LiDAR massing + hand-built principal front | 8 | 88.4 – 90.3 | 23.1 |
| [South Hall](../research/buildings/south-hall/notes.md) | LiDAR massing + hand-built principal front | 8 | 92.1 – 92.8 | 21.2 |
| [Bancroft Library](../research/buildings/bancroft-library/notes.md) | LiDAR massing + its own facade description | 8 | 89.7 – 94.6 | 26.3 |
| [Martin Luther King Jr. Student Union](../research/buildings/mlk-student-union/notes.md) | LiDAR massing + its own facade description | 8 | 79.7 – 83.3 | 27.3 |
| [Dwinelle Hall](../research/buildings/dwinelle-hall/notes.md) | LiDAR massing + its own facade description | 8 | 76.0 – 83.7 | 27.4 |
| [Eshleman Hall](../research/buildings/eshleman-hall/notes.md) | LiDAR massing + its own facade description | 6 | 75.3 – 80.3 | 28.5 |
| [Lower Sproul Plaza](../research/buildings/lower-sproul-plaza/notes.md) | Survey data only; not yet authored | 8 | — | — |
| [Memorial Glade](../research/buildings/memorial-glade/notes.md) | Survey data only; not yet authored | 8 | — | — |

## Sather Gate

Centre: campus frame (0.25, -0.75), 37.870247 N, 122.259508 W · Code: `src/game/world/landmarks/SatherGate.tsx`

**Measured**

- Position of the gate line and bridge (LiDAR section; map node)
- Pier positions, pier and arch heights (LiDAR section through the gate)
- Bridge length, width and 1.5 m rise; creek bed 3.6 m below the deck (LiDAR profile)

**Estimated**

- Bronze ornament (drawn after photographs, not surveyed)
- Pier mouldings and lamp globes
- Balustrade baluster spacing

**Not yet modelled**

- The four bronze relief panels on the piers
- Night lighting


## Upper Sproul Plaza

Centre: campus frame (2, 85), 37.869487 N, 122.259331 W · Code: `src/game/world/landmarks/SproulPlaza.tsx`

**Measured**

- Paving bands and their boundaries (LiDAR intensity, aerial photograph)
- Band grid of the brick square, 7.25 m (LiDAR intensity)
- Ludwig's Fountain position and diameter (LiDAR, aerial)
- Levels along the plaza: -0.8 m at Bancroft, +0.58 m at Sproul Hall, 0 at the gate (LiDAR)
- Kerb line and height of the east lawns (LiDAR cross-sections)
- 38 plane trees at their mapped positions with LiDAR heights
- Free Speech Monument position (aerial photograph, LiDAR intensity)

**Estimated**

- Free Speech Monument diameter
- Bollard spacing
- Lamp positions along the east kerb
- Student tables (typical term-day scene)

**Not yet modelled**

- Golden Bear Cafe canopy
- Stairs and ramp down to Lower Sproul as built in 2015
- Bins and newspaper racks


## Sproul Hall

Centre: campus frame (48.7, 80.6), 37.869594 N, 122.258815 W · Footprint: OpenStreetMap way 24025028 (ODbL), 2785 m² · Code: `src/game/world/landmarks/SproulHall.tsx`

**Measured**

- H plan: main block, two cross wings, rear addition (map footprint, LiDAR roof outlines)
- Portico floor 3.35 m above the plaza; wing eaves, main cornice, attic and ridge levels (LiDAR)
- Profile of the Mario Savio Steps: three flights and two terraces (LiDAR section)
- Bay counts 4 + 3 + 4 and the lettering over the door (photographs)

**Estimated**

- Column diameter and spacing
- Window sizes
- Entablature depth
- East (rear) window count

**Not yet modelled**

- The Savio Steps marker
- Aerials on the roof
- North and south ends in detail (not seen in any photograph)


## The Campanile (Sather Tower)

Centre: campus frame (178.1, -175.6), 37.87206 N, 122.257832 W · Footprint: OpenStreetMap way 24024507 (ODbL), 108 m² · Code: `src/game/world/landmarks/Campanile.tsx`

**Measured**

- Position and 6 degree rotation (map footprint, LiDAR)
- Shaft 33 ft square tapering to 30 ft 6 in at 189 ft 6 in; pyramid from 224 ft 2 in (1914 engineering description)
- Cornice 70.2 m, parapet 72.7 m, drum 76 m, obelisk tips 77.4 m, top 92.4 m above the podium (LiDAR)
- Podium level, stairs and esplanade levels (LiDAR profiles on both axes)
- Balustrade walls, stairs, walks, canopy plan, plane-tree grid (map)
- Clock numerals and hands (photograph)

**Estimated**

- Belfry levels between the 1914 figures (scaled from a telephoto photograph, about 0.5 m)
- Slit window levels
- Depth of the recessed centre panel
- South stair width, north step width
- Lamp standard positions
- Size of the 4.0 Ball

**Not yet modelled**

- Appearance of the entrance canopy (no photograph found)
- The carillon
- Lightning rods
- The interior and the observation deck (not public data)


## Doe Memorial Library

Centre: campus frame (34.2, -212.8), 37.872182 N, 122.259514 W · Footprint: OpenStreetMap relation 21101411 (ODbL), 5141 m² · Code: `src/game/world/landmarks/DoeLibrary.tsx`

**Measured**

- Footprint and roofs (map, LiDAR)
- North front length 69.2 m (map; Howard gives 224 ft 6 in)
- Terrace level and depth; two curved flights dropping 1.74 m (LiDAR profile)
- Eave 16.6 m and ridge 22.25 m above the terrace (LiDAR)
- 16 columns in the rhythm 2 | 4 | 2 | centre | 2 | 4 | 2; lettering on the frieze (photographs)

**Estimated**

- Basement 5.1 m and column top 14.3 m (scaled from a square-on photograph)
- Column diameter
- Recess that holds the steps
- Pavilion positions (aerial photograph, about 2 m)

**Not yet modelled**

- South block detail and its glass pyramid
- Bronze lamp standards
- Terrace balustrade balusters
- Link to the Bancroft Library
- Interiors


## Wheeler Hall

Centre: campus frame (48.7, -112.1), 37.871308 N, 122.259168 W · Footprint: OpenStreetMap way 1410826203 (ODbL), 3373 m² · Code: `src/game/world/landmarks/WheelerHall.tsx`

**Measured**

- Footprint and roofs (map, LiDAR)
- Door level 7.10 m and the fall of the ground along the front (LiDAR)
- 6 columns, 7 bays, 9 doorways, 6 urns, no pediment (verified counts)

**Estimated**

- All heights of the front (from photographs)
- Column spacing 3.5 m, pavilion width 5.8 m
- Door and window sizes

**Not yet modelled**

- Recessed centres of the east and west sides
- Dormers
- North doors
- Capitals with garlands


## South Hall

Centre: campus frame (104.4, -106.8), 37.871341 N, 122.258533 W · Footprint: OpenStreetMap way 24024509 (ODbL), 767 m² · Code: `src/game/world/landmarks/SouthHall.tsx`

**Measured**

- Footprint 45.7 x 17.7 m and roof heights (map, LiDAR)
- Lawn level at the entrance (LiDAR)

**Estimated**

- Door 3 m above the lawn, stair flights, porch
- Chimney and dormer sizes and positions (from the east-front photograph)

**Not yet modelled**

- True mansard profile (the roof is drawn at the LiDAR pitch)
- West side and south end (no usable photograph)
- Cast-iron relief panels
- Most of the 19 chimney stacks


## Bancroft Library

Centre: campus frame (90.1, -210.8), 37.872245 N, 122.258883 W · Footprint: OpenStreetMap way 24024508 (ODbL), 2366 m² · Code: `src/game/world/campus/buildingStyles.ts`

**Measured**

- Footprint, roof parts and heights (map, LiDAR)

**Estimated**

- Bay width 3.45 m (18 bays on the east front)
- Window sizes

**Not yet modelled**

- Entrance steps and door surround
- Attic window rhythm (3 per 2 bays)


## Martin Luther King Jr. Student Union

Centre: campus frame (-36.3, 122.8), 37.869096 N, 122.259692 W · Footprint: OpenStreetMap way 24025428 (ODbL), 3340 m² · Code: `src/game/world/campus/buildingStyles.ts`

**Measured**

- Footprint, roof parts and heights (map, LiDAR)

**Estimated**

- Pier spacing, panel and glass proportions

**Not yet modelled**

- Wrap-around balcony and roof trellis
- Glass pavilion on Bancroft Way
- West addition, outdoor stair and bridge to Eshleman


## Dwinelle Hall

Centre: campus frame (-89.6, -68.2), 37.870717 N, 122.260639 W · Footprint: OpenStreetMap relation 18934 (ODbL), 6669 m² · Code: `src/game/world/campus/buildingStyles.ts`

**Measured**

- Footprint, roof parts and heights (map, LiDAR)

**Estimated**

- Window rhythm

**Not yet modelled**

- East entrance front with its balcony
- Ishi Court colours
- Glazed 1998 addition


## Eshleman Hall

Centre: campus frame (-104.7, 149.5), 37.868759 N, 122.26041 W · Footprint: OpenStreetMap way 417682513 (ODbL), 1283 m² · Code: `src/game/world/campus/buildingStyles.ts`

**Measured**

- Footprint, roof parts and heights (map, LiDAR)

**Estimated**

- Window bands

**Not yet modelled**

- Three glass boxes of the north face
- Portal to Bancroft Way
- Bridge to the Student Union


## Lower Sproul Plaza

Centre: campus frame (-70, 108), 37.869179 N, 122.260097 W

**Measured**

- Ground levels (LiDAR)
- Paths and steps (map)

**Not yet modelled**

- Striped paving
- Planters and benches
- The Golden Bear column
- Main stair and ramp


## Memorial Glade

Centre: campus frame (64, -324), 37.873214 N, 122.259383 W

**Measured**

- Lawn outline (map)
- Ground levels (LiDAR)
- Trees at the edges (LiDAR)

**Not yet modelled**

- Memorial Pool setting
- Brick terrace with the round skylight
- Bronze plaques

## Other buildings

`research/buildings/_other/notes.md` records architect, year, style, storeys, roof, walls and three identifying features for eleven more buildings (Evans, Social Sciences, Philosophy, Moffitt, Zellerbach, Chavez, Durant, California Hall, Stephens, VLSB, Hearst Mining), together with renames and construction that the map has not caught up with. Twelve buildings have their own facade description in `src/game/world/campus/buildingStyles.ts` (`AUTHORED`); all others use the generic style for their type on LiDAR massing.
