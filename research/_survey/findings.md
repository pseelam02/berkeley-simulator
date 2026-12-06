# Source survey findings (accessed 2026-12-06)

Scope: the 54 URLs in the project brief, plus at most two links deep where a page led to data. Every figure below was retrieved in one research session with a generic research User-Agent; nothing is filled in from memory. Per-URL status is in `sources-survey.json`. The campus box used throughout is 37.866,-122.266 to 37.877,-122.249.

Headline: the biggest finds were one or two links behind the listed pages. UC Berkeley and the City of Berkeley both run ArcGIS servers that answer anonymous queries, giving official building footprints with storey counts, a campus tree inventory with species and heights, campus landscape polygons, city street-level layers and a 3-inch orthophoto. None of these carries an explicit open licence (see section 1 caveats).

What failed: `maps.berkeley.edu` (certificate mismatch), `archives.ced.berkeley.edu` (connection refused), `digicoll.lib.berkeley.edu`, `calisphere.org` and `loc.gov` HABS (bot challenges), the iNaturalist web page (its API worked), and one City of Berkeley dataset (Roofprints 2006) blocked by the portal firewall. Ten sites are JavaScript shells with no content to a plain fetch.

---

## 1. Public UC Berkeley campus GIS data

**Answer: yes, more than the official pages suggest, but with no stated licence.**

### What the official pages say
- Facilities GIS page (https://facilities.berkeley.edu/operating-units/fs-information-technology/gis-mapping-and-drawing): "Data that this group maintains includes: Utilities, Building footprints, Landscape features, ... Accessible paths and building entrances". Both map portals are described as "Requires CalNet authentication", and: "Can I share a web map with external clients? No, for security and infrastructure reasons, we don't allow access to external clients."
- Library GIS guide (https://guides.lib.berkeley.edu/gis/campusresources): "Buildings, utilities, floorplans, and other infrastructure data: contact maps@berkeley.edu".
- GeoData (https://geodata.lib.berkeley.edu/): 44,962 records (Public 44,439; Restricted 523). Only 16 records have place "Berkeley (Calif.)" and none is a campus layer. The restricted items seen were licensed third-party data, not campus data. Relevant public item: "City Trees, Berkeley, California, 2013" (see section 2).

### What is actually reachable without login

| Data | Endpoint | Retrieved facts |
|---|---|---|
| Official building footprints | `https://maps.fs.berkeley.edu/server/rest/services/UCB_Buildings/FeatureServer/0` | 616 polygons, 193 intersect the campus box. Fields: BuildingMapLabel, BuildingLegalName, CampusArea, Floors (578 populated; 188 of the 193), YearBuilt (558 populated), Underground, Address, CAAN. GeoJSON supported. This is the layer behind the public "UC Berkeley Buildings" web map. Layer copyright text: "UC Berkeley Facility Services Information Technology Mapping & Drawing". |
| Campus tree inventory | `https://services2.arcgis.com/iq8zYa0SRsvIFFKz/arcgis/rest/services/TreePoints_Poi_Layer3DToFeat1/FeatureServer/29` (item "TreePoints_Current", created 2026-04-28) and point version `.../Berkleaf_Map_Export_WFL1/FeatureServer/12` (created 2025-11-01) | 4,207 trees (4,201 in the box); the point version has 4,164. Fields: Tree_ID, Location, Botanical, Common, "# of Trunks", "Exact DBH", "Exact Height", Latitude, Longitude. 207 species groups. |
| Campus basemap polygons | `https://services8.arcgis.com/xO7xc7eouQslhc8a/arcgis/rest/services/UC_Berkeley_basemap_no_buildings_simplified_high_contrast/FeatureServer` (last edit 2023-02-18) | Layer 12 LandscapedAreas 1,331 polygons (908 in box); 14 LawnsFieldsPlazas 24 (name, factype); 18 PoolsFountains 16 (NAME, WTRTYPE); 0 Streets 266 segments (Full_Name, Access: "Roads accessible to the public" / "Service Road (access limited by bollards)"); 9 CartographicLines 26 (Feature: "Strawberry Creek", "Sports"); 38 StreetPolygon; 19 CampusAreas. |
| Campus basemap vector tiles (newer) | `https://maps.fs.berkeley.edu/server/rest/services/Hosted/contrast_nobldgs_2025a/VectorTileServer` and `.../muted_nobldgs_2025a/...` | Tile `tile/16/25308/10511.pbf` decoded to LandscapedAreas 382 polygons, LawnsFieldsPlazas 6 (labels FACULTY GLADE, HEARST MINING CIRCLE, MEMORIAL GLADE, OBSERVATORY HILL), PoolsFountains 3, street polygons, a creek line and campus street labels. `exportTilesAllowed: false`. |
| Older building layer | `https://services2.arcgis.com/iq8zYa0SRsvIFFKz/arcgis/rest/services/UCB_Campus_Buildings/FeatureServer/0` (last edit 2020-11-09) | 475 polygons, FLOORCOUNT populated for 430. It has a BLDGHEIGHT field but it is empty in all 475 records. |
| Named places with coordinates | https://www.berkeley.edu/map/ | 235 listings; each detail page has a history paragraph and one lat/lng. |

Named polygons in LawnsFieldsPlazas include: Chancellor's Esplanade, Crescent, Eucalyptus Grove (Garden), Faculty Glade, Hearst Mining Circle, Memorial Glade, Observatory Hill, West Circle, "Wickson Natrual Area" (sic), plus sports fields. PoolsFountains names include Class of 1914 Fountain, Hearst Mining Circle, Memorial Pool.

Sample of official storey counts and dates (UCB_Buildings): Campanile / Sather Tower Floors 9, YearBuilt 1914; Doe Library 5, 1917; Wheeler Hall 7, 1917; Evans Hall 14, 1971; Wurster Hall 11, 1964; Cory Hall 9, 1950; Dwinelle Hall 8, 1952; Sproul Hall 6, 1941; South Hall 4, 1873.

### Caveats
- **Licence: not stated on any of these items** (licenseInfo empty). They are publicly reachable, not openly licensed. Given the Facilities statement about external clients, ask maps@berkeley.edu before redistributing geometry; storey counts and dates can still serve as a cross-check.
- **No height values anywhere in UC data**, only storeys. "Floors" is undefined (it may count basements): it disagrees with OpenStreetMap levels carried in Overture (Evans 14 vs 11, Cory 9 vs 4, Wheeler 7 vs 4).
- The tree services have no description, owner statement or units. Heights read as feet (blue gum average 145, maximum 225) and DBH as inches; "Location" is the nearest building, not a named place. Provenance ("Berkleaf") could not be determined.
- A sibling service, `UC_Berkeley_Buildings`, exposes security and lockdown attribute fields. Do not ingest it; `UCB_Buildings` has only the benign fields.
- The Facilities portal showed a "scheduled system upgrade to version 12.1" notice on the access date; URLs may move. Folders tested other than root and Hosted (Campus, BaseInfo, Monuments) return "Token Required". A campus street-lighting layer referenced by a public web map returned "Service not found".
- **Restricted vs public:** floor plans, drawings, utilities and the two portals' galleries are restricted (CalNet or request). No public item is labelled "UCB only"; the restriction is by login, not by label.

---

## 2. City of Berkeley open data at the campus edge

**Answer: no building heights, but footprints, street trees, street lights, crossings, kerb ramps, contours and orthophotos are all available. The best source is the City's ArcGIS server, not the Socrata portal.**

### Socrata portal (https://data.cityofberkeley.info/, 65 assets)
- Streetlights: dataset `dz4s-un9u`, API `https://data.cityofberkeley.info/resource/dz4s-un9u.json` (38 columns including `mounting_h`, `pole_mater`, `arm_length`, `heads`, `the_geom`). A one-row test (`?%24limit=1`) returned `"mounting_h":"< 25 feet","pole_mater":"Metal"`.
- Others: Traffic signals `nxqb-ng9a`, Parks `ixpz-824i`, Trail `yepa-z7vf`, TaxParcel2017 `rax9-nuvx`, BMC 17.08 Creeks `57qj-fgva`, Streets Network (map `hqnk-qfhq`).
- "Roofprints 2006" (`gnp8-t9x8`, "Outlines of building roofs from 2006"): **geometry could not be retrieved**; the underlying dataset `2upc-mkv3` returned HTTP 403 "Web Page Blocked".
- No tree dataset is in this catalogue.
- Licence: only the four "BMC 17.08" creek datasets carry one ("Public Domain U.S. Government"). City policy (https://berkeleyca.gov/website-policy): "Information linked from berkeleyca.gov that is referred to as “Open Data” can be used without first obtaining City of Berkeley permission."

### City ArcGIS server (https://gis.cityofberkeley.info/arcgis3/rest/services), anonymous, GeoJSON supported
Service `PublicWorks/PubWorks/MapServer`; counts are total / intersecting the campus box:

| Layer | Id | Count | Useful fields |
|---|---|---|---|
| Building Outlines | 34 | 36,091 / 730 | outline only. Description: "Satellite Imagery Date: 2017 ... Quality Check Date: 9/27/2018"; copyright "Pictometry constructed outlines". **No height.** |
| Breaklines | 29 | 51,314 / 2,850 | TYPE = "BREAKLINE" only (untyped survey lines; whether they are kerbs was not determined) |
| Contours 18" Interval | 36 | 407,943 / 6,655 | ELEV, TYPE (INDEX, INTER, ...) |
| Street Lights | 26 | 7,969 / 342 | FIXTURTYPE (e.g. "Cobra Head"), MOUNT_HT, POLEMAT, ARM_LENGTH, HEADS |
| Crosswalk w/ Width | 14 | 5,925 / 275 | COLOR, MARKING_TY, WIDTH |
| Curb Ramps | 13 | 7,080 / 334 | RAMP_TYPE, TRUNCATED_DOME |
| Traffic Signals | 15 | 873 / 71 | POLETYPE, MOUNTTYPE, Z |
| City Trees Inventory | 9 | 46,037 / 1,441 | SPECIES, DBH_IN, SPREAD_FT, P_STRIP_WI, SWK_WIDTH, GROWSPACE |

- Orthophotos: `Imagery/ORTHOPHOTO_2020_3in/ImageServer` (0.25 ft pixels, 3 bands, copyright "City of Berkeley", "produced from nadir images captured by Pictometry International"), also `ORTHOPHOTO_2017_3in` and `ORTHOPHOTO_2014_4in`. A 640-pixel `exportImage` test around the Campanile returned a sharp image covering the campus, so the City imagery includes university land.
- Street trees are also on ArcGIS Online with heights: `https://services1.arcgis.com/IYiCpZoSIq9lAxi8/arcgis/rest/services/Trees_Test/FeatureServer/0` (46,732 points, 1,445 in the box; SPECIES, TREE_HEIGHT, DIAMETER, Spread_Ft, SIDEWALK_WIDTH; last edit 2022-02-09), and as a shapefile from GeoData (`https://spatial.lib.berkeley.edu/maps/berkeley-ark28722-s7gq2s/data/original/data.zip`, 7.4 MB, inventory "completed on April 30, 2013").
- Licence for the ArcGIS services: **not stated**. The tree layers repeat a liability disclaimer ("City of Berkeley, assume no liability for any errors, omissions, or inaccuracies ...") with no reuse terms. Orthophotos are third-party (Pictometry) imagery: treat as reference only.
- **Kerb lines: could not determine** that an explicit kerb layer exists; candidates are Breaklines (untyped) and the university's StreetPolygon layer.

---

## 3. Building heights in Overture and Microsoft footprints

**Answer: both carry heights for Berkeley, and they are largely the same numbers: Overture's heights on campus are almost all Microsoft's model estimates. They are too low for tall buildings.**

### Overture (https://docs.overturemaps.org/, release 2026-11-18.0)
- Schema: `height` "Height of the building or part in meters", `num_floors`, `min_height`, `roof_shape`, `roof_height`, `has_parts`; separate `building_part` type. Licence: "Because it includes OpenStreetMap data, the buildings theme is published under the ODbL license."
- Tiny sample taken: four zoom-14 tiles read by HTTP range request from the inspection PMTiles (1.2 MB transferred of a 181 GB file). Result for the campus box, approximately 755 buildings: **501 with height, 202 with num_floors**, 4 with roof_shape; 50 building parts. Geometry source: OpenStreetMap 740, Microsoft 15. Height source from each feature's `sources`: 481 from "Microsoft ML Buildings" (`/properties/height`) merged onto OSM footprints, 13 on Microsoft footprints, about 7 from OSM tags.
- Sample values: The Campanile (Sather Tower) 93.6 m (OSM); Evans Hall 25.5 m with 11 floors; Bauer Wurster Hall 13.5 m with 10 floors; Doe Memorial Library 14.6 m, 5 floors; Wheeler Hall 16.6 m, 4 floors; Cory Hall 13.8 m, 4 floors; Dwinelle Hall 13.2 m, 6 floors; Bancroft Library, Birge Hall, Haas Pavilion: no height. A 10-storey building at 13.5 m is not plausible, so do not trust these heights without LiDAR.
- The Explorer tiles' `@height_source` label says "OpenStreetMap" for the Microsoft-derived heights; read `sources` instead.

Simplest documented pull (not executed: no DuckDB or pyarrow installed, and nothing was installed):
```
pip install overturemaps
overturemaps download --bbox=-122.266,37.866,-122.249,37.877 -f geojson --type=building -o berkeley_buildings.geojson
overturemaps download --bbox=-122.266,37.866,-122.249,37.877 -f geojson --type=building_part -o berkeley_parts.geojson
```
or DuckDB after `INSTALL spatial; INSTALL httpfs;` (adapted from the documented example; untested):
```
SELECT id, names.primary, height, num_floors, roof_shape, sources, geometry
FROM read_parquet('s3://overturemaps-us-west-2/release/2026-11-18.0/theme=buildings/type=building/*', hive_partitioning=1)
WHERE bbox.xmin < -122.249 AND bbox.xmax > -122.266 AND bbox.ymin < 37.877 AND bbox.ymax > 37.866;
```
The PMTiles (`https://overturemaps-extras-us-west-2.s3.us-west-2.amazonaws.com/tiles/2026-11-18.0/buildings.pmtiles`) are "for data inspection only".

### Microsoft GlobalMLBuildingFootprints (https://github.com/microsoft/GlobalMLBuildingFootprints)
- Licence: "This data is licensed by Microsoft under the CDLA Permissive 2.0." Heights: "We trained a neural network to estimate height above ground ... we take the average height within a building polygon ... Height estimates are in meters."
- Method: read `https://bfppub.blob.core.windows.net/%24web/2026-11-12/dataset-links.csv` (6.3 MB), take the row Location `UnitedStates`, QuadKey `023010212` (the whole campus box is inside it), then stream and filter `https://bfppub.z5.web.core.windows.net/2026-11-12/global-buildings.geojsonl/RegionName=UnitedStates/quadkey=023010212/part-00072-4b4e6876-7466-49a9-940f-834dab87ccde.c000.csv.gz` (64.4 MB, gzipped line-delimited GeoJSON despite the extension).
- Tiny sample taken: the first 1 MB only. 9,646 buildings, 8,641 with a height (2.0 to 27.4 m, median 4.8). Eleven fell in the campus box; ten had heights (3.9 to 14.2 m). `confidence` was null throughout.
- Recommendation: skip the direct download; Overture already merges these heights onto better footprints.

---

## 4. Floor plans and drawings

**Answer: not public. Access is by emailed request and goes through UC Berkeley staff or instructors.**

- https://facilities.berkeley.edu/operating-units/fs-information-technology/gis-mapping-and-drawing/building-floor-plans: "The Mapping & Drawing team maintains floor plans for approximately 150 campus buildings." "Floor plans are shared in the same Box directory as the Campus Drawings Archive."
- https://facilities.berkeley.edu/operating-units/fs-information-technology/gis-mapping-and-drawing/campus-drawings-archive: "To request access to the Campus Drawings Archive collection, email maps@berkeley.edu" and, for consultants, "The request needs to come from a UC Berkeley staff member."
- https://facilities.berkeley.edu/requesting-campus-building-drawings: "We can often provide building drawing to UC Berkeley instructors." "We provide topographical and simple architectural drawings upon request. More sensitive documents require additional review". "A student's instructor must submit a request on student's behalf."
- Historic design drawings exist in the Environmental Design Archives (a Berkeley News caption credits "the John Galen Howard Collection, courtesy of Environmental Design Archives"), but `archives.ced.berkeley.edu` refused connections, so access terms **could not be determined**.
- HABS measured drawings: **could not determine**. loc.gov returned HTTP 403 to every request. A web search limited to loc.gov found Berkeley records only for off-campus or Lab sites (Berkeley Public Library HABS CA-2697, Davis-Byrne Building HABS CA-2314, the Bevatron, Fleming Garden HALS CA-43).

---

## 5. Existing 3D models

**Answer: no CC0 models. A few CC BY models exist, mainly Sather Gate. There is no openly licensed Campanile.**

Sketchfab (public API `https://api.sketchfab.com/v3/search?type=models&q=...`; download needs a login, the download endpoint returned HTTP 401):

| Title | Author | URL | Licence | Download |
|---|---|---|---|---|
| Sather Gate. Berkeley California | John Toeppen | https://sketchfab.com/3d-models/sather-gate-berkeley-california-533cb86e14234947a9acb53f6ddeab48 | CC Attribution 4.0 ("Author must be credited. Commercial use is allowed.") | yes; 1,993,068 faces, photogrammetry from 152 images |
| Sather Gate | thebradqq | https://sketchfab.com/3d-models/sather-gate-2f2b25be91694313885ed11f160ea01b | CC Attribution 4.0 | yes; 2,572 faces ("from Blockeley MC Server") |
| Sather Gate, Berkeley California | John Toeppen | https://sketchfab.com/3d-models/sather-gate-berkeley-california-abe26f282bd540a5955817293d779568 | CC BY-NC-SA 4.0 | yes; 329,999 faces |
| Wurster Hall, U.C. Berkeley | diffdaff | https://sketchfab.com/3d-models/wurster-hall-uc-berkeley-96093606dafe43f5afd500329a80bcbe | CC Attribution 4.0, but described as "captured using photo export from Google Earth": treat as not safely open | yes; 1,470,228 faces |
| Next to UC Berkeley clock tower | indianajohn | https://sketchfab.com/3d-models/next-to-uc-berkeley-clock-tower-81e3129993954641a8bf37e009025a9f | CC Attribution 4.0 | yes; 121,799 faces, iPad LiDAR scan |
| Campanile @ UC Berkeley | zuhayeer | https://sketchfab.com/3d-models/campanile-uc-berkeley-3e8163996296487ba208a8172dfde24d | none | **no**; 810,317 faces |
| UC Berkeley Hearst Museum | CyArk | https://sketchfab.com/3d-models/uc-berkeley-hearst-museum-1a81ad249a2b43e28cb8b894aaeccb22 | none | no (a coffin scan, not the building) |

Searches for "sather tower" and "doe library berkeley" returned nothing. Downloadable-only searches for "campanile berkeley", "sproul plaza", "greek theatre berkeley" and "memorial stadium berkeley" returned nothing.

3D Warehouse (JavaScript app; results from the site's own endpoint, not a documented API): "Sather Tower (Campanile), UC Berkeley" by Igloo Studios (2007, id 8c8d3556489d78b47f6d80d33c9f19eb), "Model of the Sather Tower" by 3D Warehouse Staff (2006), "Sather Tower (The Campanile)" by debby.h.sung (2007), "Campanille, UC Berkeley, Berkeley, CA, USA" by MeaganC (2010); "Sather Gate", "Doe Library" and "Haas Pavilion" by Michael V. (2006-2007); 49 results for "uc berkeley". Pages are `https://3dwarehouse.sketchup.com/model/<id>`. Licence is **not Creative Commons**: "Your use of a Model you download or use is governed by these Terms of Use and the General Model License". The FAQ allows use inside a larger work "As long as the models you downloaded from 3D Warehouse are not transferred or sold as stand-alone items" and calls putting models on a website for members "impermissible aggregation". Whether a browser game that ships the mesh counts as aggregation **could not be determined**; the General Model License text itself was not retrieved. No models were downloaded from either site.

---

## 6. Street-level imagery

- **Mapillary: coverage could not be determined.** The API requires a token for everything: "All requests against https://graph.mapillary.com and https://tiles.mapillary.com must be authorized. They require a client or user access tokens" (https://www.mapillary.com/developer/api-documentation). Unauthenticated tests returned HTTP 403 and "Invalid OAuth 2.0 Access Token". Tokens come from `mapillary.com/dashboard/developers`; the documentation page mentions no price. Limits: 60,000 entity requests and 10,000 search requests per minute per app, 50,000 tile requests per day. Image search by box is limited to under 0.01 square degrees (the campus box qualifies). Image licence is not stated on that page.
- **KartaView: some coverage, no token needed.** `https://api.kartaview.org/2.0/photo/?lat=37.8719&lng=-122.2585&radius=500&itemsPerPage=3` returned photos at 37.868009,-122.256699 (2016-08-30) and 37.873671,-122.255173 (2018-11-16); other tests found photos on the north edge (37.875099,-122.259937, 2018) and west edge (37.872033,-122.266093, 2016). A 150 m radius at the campus centre returned nothing, so coverage looks like perimeter and through-roads from 2016 and 2018, not footpaths. The endpoint could not be checked against documentation (the docs are a JavaScript app), and the licence was not retrieved.

---

## 7. Google Photorealistic 3D Tiles and Cesium ion

**Google** (https://developers.google.com/maps/documentation/tile/3d-tiles, `/tile/policies`, `/tile/usage-and-billing`, `/maps/billing-and-pricing/pricing`):
- Cost: billing must be enabled. SKU "Map Tiles API: Photorealistic 3D Tiles" (Enterprise): free usage cap 1,000 billable events per month, then $6.00 per 1,000 up to 100,000, falling to $2.40 above 5,000,000. The billable event is the root tileset request: "Maximum 10,000 root tileset queries per day"; "Timed session tokens allow for up to three hours of renderer tile requests from a single root tileset request"; "Unlimited renderer-originating tile requests per day."
- Attribution: "you must use a 3D Tiles renderer that supports the display of copyright attribution"; Google Maps logo plus per-tile data attribution.
- Caching: "you must not pre-fetch, index, store, or cache any Content except under the limited conditions stated in the terms."
- Derivative meshes: not allowed. "Don't create content based on Google Maps Content. For example, don't trace or digitize features from satellite imagery, build 3D or terrain models". Own 3D objects may be overlaid only if they "aren't extracted, traced, or otherwise derived by hand or machine from Photorealistic 3D Tiles." Non-visualisation and "Offline uses" are prohibited.

**Cesium ion** (https://cesium.com/platform/cesium-ion/pricing/, https://cesium.com/legal/terms-of-service/):
- Community plan: "Free (individual)", "Personal and non-commercial use"; Storage 10 GB; Streaming 15 GB / month; Global Imagery 1,000 sessions / month; "Google Photorealistic 3D Tiles 1,000 root tiles / month". Commercial: "$149/month (individual)".
- Caching: "You may not copy, store, or redistribute any portion of Cesium Data Output in, or for use in, an offline, disconnected, or local computer environment. However, client-side and proxy-based caching are allowed as long as it is a general caching mechanism for performance".
- Attribution: "making the “Cesium ion” logo prominently viewable to users".
- Derivative meshes from Google content served through Cesium: clause 2.4 makes third-party content subject to its own terms, so the Google rule above should apply. This is an inference; Appendix B-2 was not read.

Evaluation: neither can supply geometry or textures to bake into the game. Both are live, attributed streaming layers only.

---

## 8. Texture and asset libraries

| Library | Licence (quote) | Download without login |
|---|---|---|
| Poly Haven | "Our assets are all licensed as CC0" | Yes. API needs no key; `https://api.polyhaven.com/files/<id>` returns direct `dl.polyhaven.org` URLs (tested HTTP 200). |
| ambientCG | "All assets are released under the Creative Commons CC0 license" | Yes. `https://ambientcg.com/get?file=Ground111_1K-JPG.zip` (tested HTTP 200); JSON API `https://ambientcg.com/api/v2/full_json`. |
| cgbookcase | "The textures are published under the CC0 1.0 license" | Probably. Download starts by script from a "Thanks!" page; no login seen, direct URL not confirmed. |
| TextureCan | "under the Creative Commons CC0 1.0 Universe License" | Yes. Direct zip links (tested HTTP 200). |
| Kenney | "all game assets on the asset pages are public domain licensed (CC0)"; "Attribution is not required." | Yes, but via a script-generated signed link ("Continue without donating..."); no stable URL. |
| Quaternius | "Free to use in personal, educational and commercial projects. (CC0 License)" | Via itch.io, "a free or paid version"; "A portion of the kit is completely free." Not confirmed without the itch.io page. |
| OpenGameArt | **Mixed, per asset**: CC0, CC-BY, CC-BY-SA, OGA-BY, GPL | Yes. Plain file links (tested HTTP 200). Check each asset's licence. |

---

## 9. Campus vegetation by location

Two kinds of source: official text, and the public tree inventory from section 1 (counts by nearest-building "Location"; heights appear to be feet).

- **Campanile esplanade, London planes.** Berkeley News, 2014 (https://news.berkeley.edu/2014/09/02/a-splendid-esplanade-major-overhaul-beneath-campanile/): "An arborist tagged and did a check-up on each of the esplanade's 54 London plane trees, recycled from the 1915 Panama-Pacific Exhibition in San Francisco." The inventory agrees exactly: Location "The Campanile" has 54 *Platanus x acerifolia* (London Plane Tree), average height 16.9, plus 15 Canary Island pine.
- **Sproul Plaza, London planes.** Berkeley News, 2010 (https://news.berkeley.edu/2010/12/16/sproul-plaza-pollarding): "Landscaping crews pollard the London plane trees lining Sproul Plaza". 2004 release (https://newsarchive.berkeley.edu/news/media/releases/2004/11/29_landscapeplans.shtml): "Restoration of pollarded London Plane trees (the iconic trees in Sproul Plaza) along both sides of Sather Road, and along Campanile Way". Inventory: 17 London planes at "MLK Student Union", 17 at "Chavez Student Center", 10 at "Wheeler Hall"; also 16 Eastern Redbud at MLK Student Union.
- **London planes campus-wide.** Berkeley News, 2011 (https://news.berkeley.edu/2011/12/14/campus-tree-pollarding): "the campus's more than 240 London plane trees"; pruning covers "the plane trees at the foot of Sather Tower", "those lining Campanile Way", "the trees around Evans Diamond and Kroeber Hall, and those lining the Wheeler Hall-Durant Hall corridor". Inventory total: 238.
- **Eucalyptus Grove.** https://www.berkeley.edu/map/eucalyptus-grove/: "This grove, planted more than a century ago on the north bank of Strawberry Creek, began life as a windbreak for a running track ... The blue gum eucalyptus, some reaching nearly 200 feet high, are thought to be the tallest stand of hardwood trees in North America." The 2004 release adds: "The grove was planted in 1877 as a windbreak". Inventory: 79 *Eucalyptus globulus*, 66 of them in one cluster centred near 37.87171,-122.26397 (Location "Well Hall"), average height 152, maximum 225.
- **Redwoods along Strawberry Creek.** Same page: "Across Strawberry Creek to the south lies the Grinnell Natural Area, where stands of redwood, Monterey pine and coast live oak give an idea of what this land looked like". https://www.berkeley.edu/map/wickson-natural-area/: "a stand of coast redwoods dating from the 1870s, and a magnificent Chinese gingko planted in 1881." Inventory: 761 *Sequoia sempervirens*, largest groups at "Well Hall" 83, Moffitt Library 64, Valley Life Sciences Building 56, Haviland Hall 51, Dwinelle Hall 37.
- **Faculty Glade oaks.** The official page (https://www.berkeley.edu/map/faculty-glade/) names no species. A 1995 Berkeleyan article (https://newsarchive.berkeley.edu/news/berkeleyan/1995/0927/trees.html) says "In the beginning, there were mainly coast live oaks, bays and buckeyes" and mentions "the ancient buckeye in Faculty Glade". Inventory at "The Faculty Club": 19 Coast Redwood, 14 Coast Live Oak (average 40, maximum 85), 14 California Bay, 10 Japanese Maple. A text source stating "oaks in Faculty Glade" directly was **not found**.
- **Memorial Glade.** The official page names no species: **could not determine** from text. The inventory has no "Memorial Glade" location; surrounding entries are McCone Hall (93 Coast Live Oak, 42 Coast Redwood), Doe Memorial Library (44 trees) and Evans Hall (31).
- **Others.** Chancellor's Esplanade: "shaded by towering Italian stone pine trees" (https://www.berkeley.edu/map/chancellors-esplanade/). Crescent Lawn (inventory): 15 Deodar Cedar, 5 Coast Live Oak, 3 Giant Sequoia. West Gate Kiosk: 37 'Akebono' Yoshino cherries.
- **Whole-campus mix** (inventory, 4,207 trees): Coast Redwood 761, Coast Live Oak 716, London Plane 238, Victorian Box 207, California Bay 151, Deodar Cedar 123, Japanese Maple 92, Hollywood Juniper 84, California Buckeye 82, Blue Gum 79, Canary Island Pine 76.
- **Understory and wild plants** (iNaturalist API, research-grade plants in the box, 319 species): coast redwood 234, lawn daisy 214, California buckeye 198, Armenian blackberry 187, coast live oak 170, greater periwinkle 164, garden nasturtium 140, California bay 91, common ivy 55.
- Not read: the Landscape Heritage Plan PDF (https://capitalstrategies.berkeley.edu/sites/default/files/landscape-heritage-plan-ucberkeley.pdf, 96 MB), which is the likely authoritative planting narrative.
- Side note from the engineering tour PDF: it gives two different dates for McLaughlin Hall ("Built in 1931" and "built in 1924"), so do not take dates from it without a second source.

---

## Ranked sources worth ingesting

Each call below was tested with a small request unless noted. ArcGIS layers return at most 2,000 features per call: add `&orderByFields=OBJECTID&resultOffset=2000`, then `4000`, and so on (paging tested on the tree, landscape and street light layers). Box filter: `geometry=-122.266,37.866,-122.249,37.877&geometryType=esriGeometryEnvelope&inSR=4326&spatialRel=esriSpatialRelIntersects`.

1. **Campus tree inventory** (species, height, trunk diameter, position; licence not stated).
   `https://services2.arcgis.com/iq8zYa0SRsvIFFKz/arcgis/rest/services/Berkleaf_Map_Export_WFL1/FeatureServer/12/query?where=1%3D1&outFields=*&outSR=4326&f=geojson&resultOffset=0`
   Newer copy, attributes only (positions are in Latitude/Longitude): `https://services2.arcgis.com/iq8zYa0SRsvIFFKz/arcgis/rest/services/TreePoints_Poi_Layer3DToFeat1/FeatureServer/29/query?where=1%3D1&outFields=Tree_ID,Location,Botanical,Common,F__of_Trunks,Exact_DBH,Exact_Height,Latitude,Longitude&returnGeometry=false&f=json&resultOffset=0`
2. **Official building footprints with storeys and year built** (licence not stated; 193 features in one call).
   `https://maps.fs.berkeley.edu/server/rest/services/UCB_Buildings/FeatureServer/0/query?where=1%3D1&geometry=-122.266,37.866,-122.249,37.877&geometryType=esriGeometryEnvelope&inSR=4326&spatialRel=esriSpatialRelIntersects&outFields=CAAN,BuildingMapLabel,BuildingLegalName,CampusArea,Floors,YearBuilt,Underground&outSR=4326&f=geojson`
3. **Campus landscape polygons**: planting beds, lawns and plazas, pools and fountains, campus streets, Strawberry Creek (licence not stated). Replace `<id>` with 12, 14, 18, 0, 9, 38 (GeoJSON tested on 12 only):
   `https://services8.arcgis.com/xO7xc7eouQslhc8a/arcgis/rest/services/UC_Berkeley_basemap_no_buildings_simplified_high_contrast/FeatureServer/<id>/query?where=1%3D1&outFields=*&outSR=4326&f=geojson&resultOffset=0`
4. **City of Berkeley street layers at the campus edge** (licence not stated). Replace `<id>` with 26 street lights, 14 crosswalks, 13 curb ramps, 15 traffic signals, 9 city trees, 34 building outlines, 36 contours, 29 breaklines (GeoJSON tested on 34, 26 and 29):
   `https://gis.cityofberkeley.info/arcgis3/rest/services/PublicWorks/PubWorks/MapServer/<id>/query?where=1%3D1&geometry=-122.266,37.866,-122.249,37.877&geometryType=esriGeometryEnvelope&inSR=4326&spatialRel=esriSpatialRelIntersects&outFields=*&outSR=4326&f=geojson&resultOffset=0`
5. **City 3-inch orthophoto, reference only** (third-party imagery; do not ship as textures). Maximum request 15,000 by 4,100 pixels:
   `https://gis.cityofberkeley.info/arcgis3/rest/services/Imagery/ORTHOPHOTO_2020_3in/ImageServer/exportImage?bbox=-122.2590,37.8712,-122.2570,37.8728&bboxSR=4326&imageSR=3857&size=640,640&format=jpg&f=image`
6. **Overture buildings and building parts** (ODbL): fills names, `num_floors`, parts and the few OSM-tagged heights; treat Microsoft-derived heights as a weak fallback behind LiDAR. Command in section 3 (not executed).
7. **Named places with coordinates and history text** (all rights reserved: use as facts and labels, do not copy prose). List at `https://www.berkeley.edu/map/`, detail pages `https://www.berkeley.edu/map/<slug>/`, coordinate in the `google.com/maps/?q=<lat>,<lng>` link.
8. **Understory species list** (per-observation licences; use counts only):
   `https://api.inaturalist.org/v1/observations/species_counts?nelat=37.877&nelng=-122.249&swlat=37.866&swlng=-122.266&iconic_taxa=Plantae&quality_grade=research&per_page=40`
9. **CC0 materials**: Poly Haven `https://api.polyhaven.com/assets?t=textures&c=brick` then `https://api.polyhaven.com/files/<id>`; ambientCG `https://ambientcg.com/api/v2/full_json?type=Material&q=<term>&limit=1&include=downloadData`.
10. **Sather Gate model, CC BY 4.0, manual download with a Sketchfab login**: `https://sketchfab.com/3d-models/sather-gate-2f2b25be91694313885ed11f160ea01b` (2,572 faces) or `https://sketchfab.com/3d-models/sather-gate-berkeley-california-533cb86e14234947a9acb53f6ddeab48` (photogrammetry, needs decimation). Credit the author.
