# Terrain pipeline

The ground the player walks on is the real ground: the 2021 USGS LiDAR survey of Alameda County, resampled to a 2 m grid, with the hand-built landmarks set into it.

## Stages

| Stage | Script | Output |
|---|---|---|
| 1. Fetch | `scripts/process-elevation/fetch_lidar_ept.py` | The Entwine octree nodes that cross the modelled area, as LAZ, in `scripts/.cache/lidar/ept` (not committed) |
| 2. Rasterise | `scripts/process-elevation/rasterize_lidar.py` | `scripts/.cache/rasters/campus_05m.npz`: 3,240 × 2,060 cells of 0.5 m. Bare earth (DTM), first-return surface (DSM), last-return surface, ground returns, bridge decks, return count, multi-return fraction, intensity |
| 3. Preview | `scripts/process-elevation/preview.py` | `research/terrain/processed/*.jpg`: hillshade, height above ground, intensity, multi-return fraction |
| 4. Buildings | `scripts/generate-buildings/massing.py` | `research/geographic/building-massing.json`: per building, ground heights and roof parts |
| 5. Trees | `scripts/process-elevation/trees.py` | `research/geographic/trees-lidar.json`: position, height, crown radius, fullness |
| 6. Terrain grid | `scripts/generate-terrain/terrain.py` | `src/game/world/data/terrain.bin` (811 × 516 heights at 2 m, 16-bit centimetres, 817 KB) and `terrain.json` (grid description, datum, regional backdrop heights) |
| 7. Ground cover | `scripts/generate-terrain/cover.py` | `src/game/world/data/cover.png`: one class per 0.5 m cell (asphalt, concrete, lawn, planting, earth, water); roof colour and tile share per building |
| 8. Creek | `scripts/generate-terrain/creek.py` | `research/geographic/creek-profile.json`: stream lines snapped to the lowest ground within 4 m, with a bed that only ever falls |

The point cloud has ground, water, bridge-deck and noise classes only; buildings and vegetation are unclassified. Bare earth therefore comes from the USGS 1 m DEM, which the LiDAR ground returns match to a median of 2 mm. Buildings are separated from trees with the map footprints, the fraction of pulses that return more than once (laser pulses pass through leaves, not roofs) and the near-infrared band of the aerial photograph.

## How each product is made

**Roof parts.** Inside each footprint the surface is split into connected regions of continuous height. Small regions are merged; each remaining region is either a flat roof (one level) or a pitched one (eave, ridge, pitch). Outlines are simplified and squared to the building's own axes. A building gets at most 14 parts.

**Trees.** A tree is a local maximum of the canopy height model that is vegetation. Taller trees suppress lesser peaks over a wider radius. The crown radius is the median distance, in twelve directions, to where the canopy falls away, capped at 0.62 of the distance to the nearest other tree. Where the map records a tree, the nearest canopy top is moved to the mapped trunk (one to one, closest pairs first): formal rows stay straight and keep their measured heights.

**Ground cover.** Green from the vegetation index; asphalt from low LiDAR intensity; earth from a warm colour ratio; the rest is concrete. Under tree canopy the class is filled from the nearest visible ground within 5 m, otherwise earth. Along every stream the bed is set to earth and the banks to planting, because the channel is hidden under trees in the photograph.

**Creek.** Strawberry Creek's bed falls from 98.8 m to 59.3 m NAVD88 across the area. The game cuts a channel 3.2 m wide down to the surveyed bed (it only ever lowers the ground) and floats the water 0.22 m above it.

## In the game

`src/game/world/terrain/heightfield.ts` loads the grid and applies, in order:

1. **Path grading**: a light levelling across mapped paths (at most ±0.6 m).
2. **Ground pads** (`GROUND_PADS` in `sites.ts`): the few places where a hand-built surface must meet the ground exactly. Each is a polygon at a height taken from LiDAR: the Campanile podium (16.04 m), Doe's terrace (7.44 m), Ludwig's Fountain, and pits under modelled stairs.
3. **Ground edges** (`GROUND_EDGES`): where paving runs level up to a kerb, the foot of the bank behind is kept off the paving.
4. **Creek channels.**

The terrain is drawn in chunks of 64 cells at full, half or quarter resolution by distance, with skirts that hide the seams. Collision uses one Rapier heightfield. The shader blends four photographic ground textures by the cover map and turns steep slopes to bare earth.

Paving, lawns and plazas are draped: each polygon is cut along the terrain's own grid lines and diagonals, so it lies exactly on the ground.

## Two rules learned the hard way

- **A pit under a modelled stair must begin more than 2 m inside the foot of the flight.** The grid is 2 m, so a lowered sample spreads a dip to its neighbours. A dip in front of the first step leaves the stair's collision ramp too high to step onto.
- **Stair ramps are carried on below their foot.** The character can only mount a ramp whose leading edge is within a few centimetres of the ground, and the real ground is seldom exactly where a model assumes.

`npm run walk -- "x,z,heading,seconds"` walks the player along a line and reports how far they got; it is the test for both rules.

## Accuracy

| | |
|---|---|
| Horizontal | LiDAR point spacing about 0.1 m; rasters 0.5 m; game grid 2 m |
| Vertical | USGS quality level 2 or better (10 cm RMSE class); stored to 1 cm |
| Not captured | Kerbs, steps and walls narrower than 2 m are smoothed by the grid. They exist in the game only where they are modelled by hand |

Measured levels used throughout the model (metres above the datum): Sproul Plaza −0.80 at Bancroft Way, +0.58 in front of Sproul Hall, 0.0 at Sather Gate; Sproul Hall's portico floor 3.93; the Sather Gate bridge rises to 1.5; the creek bed is 3.6 m below the deck; Wheeler Hall's doors 7.10; Doe's terrace 7.44; the Campanile podium 16.04.

## Measuring tool

`scripts/process-elevation/measure.py` reads the rasters and the raw points:

```
measure.py profile X0,Z0,X1,Z1 [STEP]             ground and surface heights along a line
measure.py box X0,Z0,X1,Z1                        statistics inside a rectangle
measure.py section X0,Z0,X1,Z1 HALFWIDTH OUT.png  an elevation drawing from the raw returns
measure.py plan X0,Z0,X1,Z1 OUT.png               a plan drawing coloured by height
measure.py crop X0,Z0,X1,Z1 OUT.jpg [PX_PER_M]    aerial photo, LiDAR intensity and height side by side, with a 10 m grid
```

Every "LiDAR" figure in the building notes came from this tool.
