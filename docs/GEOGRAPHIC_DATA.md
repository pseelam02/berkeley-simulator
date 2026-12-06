# Geographic data

Everything in the world is placed from survey data. Nothing was traced by eye and no coordinate was invented. This page says what the data is, how it is brought into one frame, and how well the layers agree with each other.

## The campus frame

All positions are metres on a local tangent plane, defined once in `shared/frame.json` and read by the JavaScript scripts, the Python scripts and the game.

| | |
|---|---|
| Origin | The "Sather Gate" node in OpenStreetMap: 37.8702403 N, 122.259509 W |
| Axes | +x = campus east, −z = campus north, y up |
| Rotation | 9.25° anticlockwise from true east, so that Sproul Plaza and Sather Road run straight "up" the map |
| Vertical datum | y = 0 is the ground at the origin, 82.62 m NAVD88 (1 m DEM) |
| Modelled area | x −700…920, z −700…330 (1.62 × 1.03 km): the campus and one block around it |
| Walkable area | A polygon along Oxford/Fulton, Hearst, Gayley/Piedmont and Bancroft (`WORLD.boundary` in `shared/constants.ts`) |

A projected system such as UTM 10N (EPSG:26910) was considered. A local tangent plane was kept because the area is only 1.6 km across (the projection error over that distance is under 2 cm), the game wants its origin at Sather Gate, and the campus grid is easier to model when one axis follows it. The 1 m DEM, which is delivered in EPSG:26910, is reprojected into the frame with pyproj.

The projection is the same few lines in both languages (`scripts/lib/frame.mjs`, `scripts/lib/frame.py`): metres per degree from the standard series at the origin's latitude, then the rotation.

### Datum: WGS84 against NAD83

OpenStreetMap is WGS84. The LiDAR, the DEM and the NAIP imagery are NAD83(2011). At Berkeley in 2021 the two differ by about 1.5 m because the North American plate moves. The frame follows OpenStreetMap, and NAD83 data is shifted by `nad83ToFrame` = (−1.44 m, −0.47 m) in frame axes. That figure is the ITRF2014–NAD83(2011) difference at epoch 2021.5 computed with PROJ. An independent fit of map footprints to LiDAR roof edges gave (−1.0, −0.5) m. After the shift the residual between footprints and roof edges is at most 0.5 m.

## Sources

| Layer | Source | Licence | Date | Script |
|---|---|---|---|---|
| Buildings, building parts, entrances | OpenStreetMap via Overpass | ODbL | 2026-12-06 | `scripts/import-geographic-data/fetch-osm.mjs` |
| Roads, paths, steps, barriers | OpenStreetMap | ODbL | 2026-12-06 | same |
| Lawns, woods, water, plazas, sports fields | OpenStreetMap | ODbL | 2026-12-06 | same |
| Mapped trees, benches, lamps, bollards, bins and other points | OpenStreetMap | ODbL | 2026-05-31 (from a mirror; see Limits) | same |
| Point cloud | USGS 3DEP LiDAR `CA_AlamedaCounty_2021_B21`, flown about July 2021 | Public domain | 2021 | `scripts/process-elevation/fetch_lidar_ept.py` |
| Bare-earth elevation | USGS 3DEP 1 m DEM `USGS_1M_10_x56y420_CA_AlamedaCounty_2021_B21` | Public domain | 2021 | `scripts/process-elevation/rasterize_lidar.py` |
| Regional elevation (backdrop) | USGS 3DEP elevation ImageServer, 150 m grid | Public domain | — | `scripts/generate-terrain/terrain.py` |
| Aerial imagery, red/green/blue/near-infrared | USGS NAIP Plus ImageServer | Public domain | most recent NAIP | `scripts/import-geographic-data/fetch_aerial.py` |

The LiDAR is read from the public Entwine tiles: only the octree nodes that intersect the modelled area are downloaded (about 1.7 GB, kept in `scripts/.cache`, not committed). Inside the area there are 234 million returns, about 140 per square metre.

## What the pipeline produces

`research/geographic/` holds the vector layers as GeoJSON in latitude and longitude, exactly as mapped. `scripts/generate-buildings/build-campus-data.mjs` assembles them, with the LiDAR products, into the one file the game loads, `src/game/world/data/campus.json` (1.24 MB):

| | Count |
|---|---|
| Buildings | 610 (259 named), 590 with LiDAR massing, 1,607 measured roof parts |
| Paths and roads | 2,872 |
| Areas (lawn, parking, wood, scrub, garden, pitch, construction, planter, pool, water, fountain, track) | 356 |
| Barriers (walls, retaining walls, fences, hedges) | 207 |
| Trees | 6,358: every one a LiDAR canopy top; 149 stand at their mapped trunk position; 47 mapped trees the canopy model missed are added |
| Streams | 4, with the bed profile of Strawberry Creek |
| Benches, lamps, entrances | 168, 59, 178 |
| Other mapped furniture | bollards 43, bike parking 106, bins 45, emergency phones 27, bus stops 49, drinking water 5, flagpoles 5, notice boards 19, tables 12, hydrants 37 |

Each building carries its footprint, ground heights (lowest and highest), eave and top heights, and roof parts: flat levels or pitched roofs with eave, ridge and pitch, cut along the building's own axes.

## How well the layers agree

| Check | Result |
|---|---|
| LiDAR ground returns against the 1 m DEM | median difference +2 mm |
| Map footprints against LiDAR roof outlines after the datum shift | residual ≤ 0.5 m; intersection over union 0.667 (roofs overhang walls, and footprints are generalised) |
| Campanile centre from the map against published coordinates | within 3 m of 37°52′19.4″N 122°15′28.3″W |
| Campanile height | highest LiDAR return 92.4 m above the podium = the 303 ft of the 1914 engineering description |
| Buildings with no LiDAR roof | 19 of 610 (built after July 2021, for example The Gateway and the Undergraduate Academic Building); they fall back on a height from map tags |

## Limits

- **The point features are older than the rest.** The main Overpass server failed during the import and the "points" theme came from a mirror dated 2026-05-31. Rerun `npm run data:osm -- --refresh` to bring it up to date.
- **OpenStreetMap is not a survey.** Footprints are typically within a metre. Names lag: the map still says "Moses Hall" for Philosophy Hall and marks Moffitt Library closed. The game overrides names it knows are stale (`BUILDING_NAME_OVERRIDES`).
- **LiDAR is from 2021.** Buildings finished since then have no measured height, and trees are as they stood then.
- **The university's own GIS was not used.** UC Berkeley's ArcGIS layers (buildings with floor counts and construction years, a 4,207-tree inventory, landscape polygons) are reachable but carry no licence. They were used only to cross-check, and are not in the repository. Permission should be asked of maps@berkeley.edu before they are ingested.
- **Overture Maps and Microsoft building footprints** were assessed and not used: their heights are modelled or absent, and LiDAR is better here.

## Rebuilding

```
npm run data:osm        # OpenStreetMap layers -> research/geographic/*.geojson
npm run data:aerial     # NAIP tiles
npm run data:lidar      # LiDAR tiles and 0.5 m rasters (about 1.7 GB of downloads, 15 minutes)
npm run data:massing    # building heights and roof parts; trees
npm run data:terrain    # terrain grid, ground cover, creek profile
npm run data:campus     # campus.json, building metadata, source manifest
```

The Python steps need a virtual environment at `scripts/.cache/venv` with numpy, scipy, pyproj, rasterio, laspy[lazrs], pillow and shapely.
