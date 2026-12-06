# Development roadmap

What to do next, in the order that buys the most recognisability for the least work. Everything here continues the method already in place: measure, find the sources, model, capture from the reference viewpoint, compare, correct.

## Where things stand

Done to a high standard: Sather Gate and its bridge, Upper Sproul Plaza, Sproul Hall and the Savio Steps, the Campanile with its podium and esplanade, Doe's north front and terrace. Done to a good standard: Wheeler's south front, South Hall's east front, Bancroft Library. The whole campus stands on surveyed ground with measured building heights, real trees and the creek in its real course. See `docs/ACCURACY_AUDIT.md` for grades.

## Next: finish the iconic core

1. **Pollarded plane trees.** A sixth tree form: thick pale mottled trunk 3–4 m tall, a few knuckled limbs, a low flat canopy. Use it for mapped *Platanus* on Sproul Plaza and the Campanile esplanade. This is the single most visible error on the acceptance route. (`src/game/world/props/treeModels.ts`)
2. **Lower Sproul and the Student Union.** The research is finished (`research/buildings/mlk-student-union`, `lower-sproul-plaza`, `eshleman-hall`). Needed: the Union's balcony and roof trellis, the glass pavilion on Bancroft Way, the main stair and ramp at (−21, 81)→(−38, 81), striped paving, planters and benches, the Golden Bear column at (−91.5, 87.4), Eshleman's three glass boxes and the bridge at (−69, 141)–(−49, 141), the Golden Bear Café's folded canopy. Take levels from LiDAR first: the plaza is 3.7 m below Upper Sproul.
3. **Memorial Glade.** The Memorial Pool's hedged circle, the brick terrace with the round skylight, the three seal plaques at their mapped positions, curved edge paths as paving.
4. **Dwinelle's east entrance front** and its plaza; Durant and California Hall fronts on the way to Doe.
5. **South Hall's mansard**, and the remaining faces of Wheeler and Doe from the 1917 plates.

## Then: the rest of the campus

6. **Priority 2 buildings**, none researched yet: Valley Life Sciences, Evans, Soda, Cory, Hearst Mining, Sutardja Dai, Stanley, Haas, Berkeley Way West, Moffitt. For each: a research folder as for the others, then at least an authored facade, then the principal front.
7. **Priority 3 places**: Faculty Glade and the Faculty Club, the Greek Theatre, Memorial Stadium (the LiDAR massing of the bowl is already there), North Gate, the Telegraph, Bancroft and University Avenue edges.
8. **Buildings newer than the LiDAR** (The Gateway, Undergraduate Academic Building, Grimes Engineering Center, Bancroft Parking Structure): heights from published project data.
9. **Retaining walls, steps and kerbs** from the map's barrier and step data, cut into the terrain as the Sproul kerbs are, so that level changes stop reading as grass banks.

## Environment

10. **Street furniture from data.** Bollards, bins, bike racks, emergency phones, bus stops and notice boards are already in `campus.json`; they need models and an instanced renderer (`StreetFurniture.tsx`). Import the City of Berkeley streetlight inventory for the city streets.
11. **Tree species.** Ask for permission to use the university's tree inventory (4,207 trees with species); until then, improve the rules: redwood groves are under-detected. Add oak and redwood bark and foliage variants.
12. **Ambient occlusion** and contact shadows (the largest remaining gap in the lighting), then a second time of day.
13. **Strawberry Creek**: real boulders, riffles, the footbridges, redwood and bay canopy along the banks.
14. **Photographic wall textures** (CC0 granite, concrete, stucco) under the drawn windows, and normal maps for brick and pavers.

## Performance and platform

15. Shadow proxies for trees; occlusion culling for buildings; KTX2 textures; measure on integrated graphics and adjust the presets.
16. Touch controls and a phone layout.
17. Load testing with more than two players.

## Data

18. Refresh the OpenStreetMap point features (they came from a mirror dated 2026-05-31): `npm run data:osm -- --refresh`.
19. Ask maps@berkeley.edu for the building, tree and landscape layers under a stated licence.
20. Request historic drawings from the Environmental Design Archives and HABS in person; they would turn the remaining photo estimates into measurements.
21. Contribute corrections back to OpenStreetMap where the research found the map stale (Philosophy Hall, Moffitt Library).

## Keeping it honest

- A building is not done because it renders. It is done when its capture has been put beside a reference photograph from the same place and the differences written down.
- Every new number goes into `measurements.json` as verified (with its quotation or its LiDAR command) or estimated.
- Every stair is walked with `npm run walk` before it is committed.
- Run `npm run typecheck`, `npm test` and `npm run test:e2e` before every push; re-measure with `npm run perf` after anything that adds geometry.
