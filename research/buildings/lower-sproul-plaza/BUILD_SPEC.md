# Lower Sproul, Student Union, Golden Bear Café, Eshleman Hall: build specification

Written 2026-12-12 for roadmap item 2. It covers every element listed there. Read it with the three `notes.md` files; this file adds positions, levels, sizes and counts.

## Conventions

- **Frame:** campus frame of `src/game/world/data/campus.json`, in metres. Origin Sather Gate, +x east, +z south (so −z is north).
- **Levels (`y`):** game height = LiDAR value − 82.62 (the datum in `src/game/world/data/terrain.json`). Each level also gives the height above the local ground.
- **Tags:** every number has a source tag.
  - **[L]** measured on the USGS 3DEP 2021 LiDAR raster `scripts/.cache/rasters/campus_05m.npz` (0.5 m cells; `dtm` is ground, `dsm` the first return, `dsm_last` the last return).
  - **[O]** OpenStreetMap geometry as it appears in `campus.json`, with the way id.
  - **[P n]** reference photograph n in the named folder.
  - **[W]** a published source quoted in a `measurements.json`.
  - **[E]** an estimate. The reason is given next to it.
- **Precision:** LiDAR levels are good to about ±0.05 m on hard flat surfaces. Plan edges taken from LiDAR are good to ±0.5 m (one cell). When I derive a step count, the count is exact for the measured rise at a 0.15 m riser; the true riser could be 0.14 to 0.17 m.
- **Reproducing the measurements:** the scripts are in `research/buildings/lower-sproul-plaza/lidar/` (`lid.py` holds the helper; `m1.py`–`m8.py` do the measuring). Run them from that folder:
  `cd research/buildings/lower-sproul-plaza/lidar && ../../../../scripts/.cache/venv/bin/python m4.py`
  The helper is `g(key, x, z) = R[key][round((z+700)/0.5), round((x+700)/0.5)] − 82.62`.

## 0. Reference levels

| Surface | y | Source |
|---|---|---|
| Upper Sproul paving at the head of the stairs, x −24…−20, z 67–82 | **+0.64 to +0.70** | [L] m6/m7 |
| Upper Sproul by the Student Union's north-east corner, (−20, 88) | +0.75; +1.07 under the arcade at z 90 | [L] m3 |
| Lower Sproul main floor | **−2.75 to −2.95**, mean −2.85. Drains to the south: −2.73 at (−80, 85), −2.98 at (−70, 125) | [L] m3 |
| Foot of the north-east stairs, (−40, 62…68) | −2.61 | [L] m1 |
| Bancroft Way sidewalk at the passage, (−65, 158) | −2.20 | [L] m4 |
| Bancroft Way sidewalk in front of the Union's pavilion, x −46…−16, z 160 | −1.9 (west) to −0.9 (east) | [L] m5 |

**Upper to Lower Sproul is 3.45–3.55 m on the LiDAR.** Use 3.5 m: +0.65 at the top, −2.85 at the bottom. Wikipedia's "twelve feet (3.7 m)" [W] is a rounded figure. Do not place the plaza at −3.05.

---

## 1. North-east stair and ramp complex (Upper to Lower Sproul)

Area x −39…−21, z 66.5…88. It sits between the Chavez Student Center terrace wall (z ≈ 66.3) and the Student Union's north face (z ≈ 89). Two stairs run east–west. Three ramp runs run north–south between long planters, and the stairs cross them. [O] ways 26379541, 669491515/522/531, 669491537/540/542; [L] m6, m7; photo [P lower-sproul 02].

### 1a. North stair, along the Chavez wall (z 66.6–69.4, width 2.8 m) [L] m6 (lines z = 67.5 and 68.5); [O] w669491531/515/522

| Part | x from → to | y | Rise | Count |
|---|---|---|---|---|
| Top (Upper Sproul) | east of −23.5 | +0.64 | | |
| Flight 1 | −23.5 → −24.6 | +0.64 → +0.18 | 0.46 | **3 risers**, 2 treads of 0.35 m |
| Landing A | −24.6 → −28.7 (4.1 m) | +0.18 | | ramp run R2 starts here |
| Flight 2 | −28.7 → −32.3 | +0.16 → −1.64 | 1.80 | **12 risers**, 11 treads of 0.33 m |
| Landing B | −32.3 → −36.6 (4.3 m) | −1.66 | | ramp run R3 starts here |
| Flight 3 | −36.6 → −38.4 | −1.69 → −2.61 | 0.92 | **6 risers**, 5 treads of 0.36 m |
| Foot | west of −38.5 | −2.61 | | |

In total 3.25 m of rise in **21 risers**. OSM puts the flights at x −21.1…−24.7, −26.2…−32.8 and −34.0…−37.6. OSM is up to 1.5 m east of the LiDAR edges; use the LiDAR edges.

### 1b. Cross stair, the "main stair" of the roadmap (z 79.0–82.0, width 3.0 m) [L] m7 (lines z = 79, 80, 80.5, 81, 82); [O] w26379541 (−21.1, 80.5) → (−37.6, 80.7)

| Part | x from → to | y | Rise | Count |
|---|---|---|---|---|
| Top | east of −25.8 | +0.69 | | |
| Flight A | −25.8 → −28.1 | +0.67 → −0.48 | 1.15 | **8 risers**, 7 treads of 0.32 m |
| Landing 1 (crosses ramp R2) | −28.1 → −30.6 (2.5 m) | −0.49 | | |
| Flight B | −30.6 → −31.3 | −0.49 → −0.97 | 0.48 | **3 risers**, 2 treads of 0.33 m |
| Landing 2 | −31.3 → −33.1 (1.8 m) | −0.97 | | |
| Flight C | −33.1 → −35.7 | −0.98 → −2.33 | 1.35 | **9 risers**, 8 treads of 0.32 m |
| Landing 3 (crosses ramp R3) | −35.7 → −38.0 (2.3 m) | −2.33 | | |
| Flight D | −38.0 → −38.8 | −2.33 → −2.78 | 0.45 | **3 risers**, 2 treads of 0.35 m |
| Foot (plaza) | west of −38.8 | −2.78 | | |

In total 3.47 m of rise in **23 risers** (0.151 m each), over 13 m of plan. Planters stand directly north (z 75.5–79) and south (z 82.5–86) of the stair; their walls are its cheeks. [L] m7 (x = −34.5 and −26.5 lines).

### 1c. Switch-back ramp [O] centrelines; [L] levels at the ends

| Run | Centreline [O] | Width [E] | y at the north end → y at the south end [L] | Grade |
|---|---|---|---|---|
| R1 | w669491537: (−24.7, 68.1) → (−23.4, 80.5) → (−22.5, 88.4) → (−20.8, 88.5) | 1.8 m | +0.18 (landing A) → +0.75 (Upper Sproul at z 88) | 1:35 |
| R2 | w669491542: (−26.2, 68.2) down to (−28.1, 80.6) → (−28.9, 86.8); turns at z 86.8 (y −0.71) → (−30.5, 86.8); back up to (−31.1, 80.6) → (−32.8, 68.3) | 1.8 m per leg | landing A +0.18 → turn −0.71 → landing B −1.65 | about 1:20 per leg |
| R3 | w669491540: (−34.0, 68.3) → (−36.8, 86.9) → (−38.4, 86.9) → (−38.7, 82.8), then the plaza | 1.8 m | landing B −1.60 (z 69–72.5) → −2.34 (z 78.5) → −2.48 (z 86) | about 1:13 to z 78, then 1:60 |

The legs of R2 differ in level by up to 0.5 m at any given z, so a planter or kerb wall must stand between them (x ≈ −29.6). Where the cross stair meets a run (z 79–82), the run is level: these are landings 1 and 3.

### 1d. Ramp planters and rails

- **Planters:** board-marked grey concrete. Their tops stand 0.5–0.9 m above the higher adjacent walking surface (the LiDAR mostly sees shrub tops, so +0.7 is an estimate [E]). They fill the strips between runs: x −27…−25.5 and x −35…−32.5 (z 70–79 and z 82.5–86), and x −31…−28.5 (z 70–78). [L] m7 profiles; [P lower-sproul 02]
- **Handrails:** steel tube on posts on both sides of every run and flight. Top at 0.9 m (the ADA 34–38 in. range; a code rule, not measured) [E]. Galvanised grey #8C8F91 [P lower-sproul 02].
- **Chavez side:** a guard or parapet along z ≈ 66.2 with its top at **+2.0 to +2.2**, running from x −44 to −21. Its foot is the Chavez terrace at +1.25 (z 58–65.5, x −44…−36), which slopes down to +0.65 at x −21. [L] m1 (dsm_last rows z 60–66)
- **Treads:** pale concrete, #C9C7C1. **Nosings:** dark grey, #5A5A58 [E, from P lower-sproul 02].

---

## 2. Lower Sproul plaza floor, paving, planters, benches

### 2a. Floor
Model it flat at y −2.85. Optionally tilt it from −2.73 at the north (z 85) to −2.95 at the south (z 130). [L] m3. The outline is OSM way 417682507 [O].

### 2b. Striped paving [P eshleman 01; P lower-sproul 03, 06]
- Long bands of large rectangular concrete pavers. Bands run **north–south (along z)**, parallel to the Zellerbach front and the Student Union's west face [P eshleman 01: the stripes run toward the viewer, who faces SSW].
- Band widths vary irregularly, **0.6–3.0 m** [E, scaled from the 1.2 m bicycle hoops in P eshleman 01]. Use a repeating sequence of 2.4 / 0.6 / 1.2 / 3.0 / 0.9 / 1.8 m.
- Three tones:
  - pale smooth grey **#C9C7C1** (about 55 %)
  - mid grey **#A8A6A0** (about 30 %)
  - tan exposed aggregate **#B79E6B** (about 15 %)
  The first and third are from the notes; mid grey is sampled from P eshleman 01.
- Paver module 0.6 × 1.2 m, long side along the band [E]. Joints #8F8C86.
- There are **no brick bands** on the lower level. Brick is pre-2013 only.

### 2c. Tree planters with benches
Positions are from OSM [O] and from LiDAR objects that stand 0.4–1.3 m above the ground [L] m8.

| Planter | Plan (x, z) | Top above the floor | Planting | Source |
|---|---|---|---|---|
| N1 | x −85…−75, z 74…81.5 (OSM w1037276012, with a notch on its west side) | 0.71 | shrubs, small trees | [O][L] |
| N2 | x −74…−67.5, z 74…78 and x −71.5…−66.5, z 77…81 (OSM w1037276013) | 0.99 / 0.69 | shrubs | [O][L] |
| N3 | x −67…−60, z 74.5…81 (OSM w1037276014) | 1.00 | shrubs | [O][L] |
| W1–W4, along the Student Union's west face | x −66…−62 at z 87.5–95.5, 98.5–100.5, 126–129.5, 130.5–135.5 | 0.56–0.83 | shrubs | [L] m8 |
| E1, in front of Eshleman | centre (−94, 135), about 4 × 3 m | 0.9 [E] | one pine, canopy top +1.0 to +2.7 | [L] m5 (dsm z 134–136); [P eshleman 01] |
| E2, in front of Eshleman | centre (−75, 135), about 3 × 3 m | 0.9 [E] | one pine | [L] m5; [P eshleman 01] |

- **Construction:** board-marked grey concrete **#9E9C96** [P eshleman 01]. Walls 0.25 m thick, with a 0.05 m chamfered top [E].
- **Benches:** slatted timber seats fixed to the planter sides. Seat at 0.45 m, 0.45 m deep, as long as the planter side. Timber **#A07850**, weathering to #9A928A [P eshleman 01; notes].
- **Bench positions:** OSM bench nodes at (−90.2, 80.3), (−82.7, 80.7), (−77.2, 80.7), (−69.9, 80.7), (−59.0, 77.7), (−55.8, 78.5), (−55.3, 75.8) and (−53.9, 79.0) [O] campus.json `benches`. The two Eshleman planters have a bench on their north face [P eshleman 01].
- **Picnic tables:** (−64.3, 90.8), (−64.1, 98.7), (−66.3, 126.7), (−66.3, 117.8) [O] `furniture.tables`.
- **Bins:** (−65.0, 106.1), (−64.8, 105.5), (−40.7, 86.4), (−40.8, 85.9) [O].
- **Bicycle hoops:** one row of about 10 hoops along z ≈ 137, from x −88 to −78, in front of Eshleman [P eshleman 01; E]. Hoops are 0.8 m high, 0.75 m wide and 1.2 m apart, galvanised #A0A3A5.
- **Light masts:** pale grey **#C8CACB** square posts about 6 m high with a 2 m horizontal arm. Two are in front of Eshleman at about (−98, 132) and (−80, 128) [P eshleman 01; E].

---

## 3. Golden Bear column [L] m4; [O] node 9555462016 at (−91.5, 87.4); [P lower-sproul 06]

| Part | Value | Source |
|---|---|---|
| Centre | **(−92.3, 88.0)** on the LiDAR, about 1 m from the OSM node. Use the LiDAR centre | [L] |
| Base | about 3.0 × 3.0 m (x −93.8…−90.8, z 86.5…89.5). Top +0.35 above the floor (y −2.40) | [L] |
| Base steps | 2, each about 0.17 m high and 0.4 m deep, so the upper step is 2.2 m square | [P 06]; [E] split of the measured 0.35 m |
| Shaft | square concrete, about 0.9 m side, from y −2.40 to about +2.2 | [E, P 06 proportions] |
| Flared cap | about 1.5 m square at the top, 0.4 m deep. Top **y +2.6** (5.35 m above the floor) | [L] (dsm plateau 2.5–2.6) |
| Bear | gilded, on all fours, facing north-east [P 06]. About 1.6 m long and 0.7 m wide. Highest point **y +3.9** (6.65 m above the floor) | [L] |
| Colours | concrete **#BDB9B0**; gilding **#C9A13B** with highlights #E8C766 | [P 06] |
| Floor paint (2023) | a yellow square #F2C230, about 6 × 6 m, with "BEARS KEEP THEIR DISTANCE". Optional, and possibly temporary | notes |

---

## 4. Martin Luther King Jr. Student Union

Footprint: OSM w24025428 [O]. The original block spans x −51…−9 and z 89…149 (the arcade line).

### 4a. Balcony (wraps the north, east and west sides) [L] m3, m4

| Item | Value | Source |
|---|---|---|
| Deck top | **y +6.37** (±0.05): 5.7–5.8 m above Upper Sproul on the north and east, and 9.2 m above Lower Sproul on the west | [L] dsm_last at (−30, 89.5–90.5) = 6.40; (−40, 89.5–91) = 6.32–6.48; (−11…−10.5, 110) = 6.31–6.33; (−49.5…−49, 100) = 6.28–6.30 |
| Depth, north | **2.0 m**: outer edge z 89.25, wall line z 91.25 | [L] m4 |
| Depth, east | **2.5 m**: outer edge x −9.0, wall line x −11.5 | [L] m4 (z 110 and 125 lines) |
| Depth, west | about 2.0 m, from x −51.0 to −49.0 | [L] m4 (z 100 line) |
| Railing | close vertical steel bars, about 0.11 m apart; top **+0.75 to +1.05** above the deck (dsm_last 7.10 at x −10) | [L]; [P mlk 02] |
| Fascia | slab edge 0.45 m deep [E], painted #DDD8CC. "MARTIN LUTHER KING JR. STUDENT UNION" in dark capitals 0.3 m high near the north-east corner | [P mlk 01] |
| Supports | the slab cantilevers from the piers; there are no posts at its edge | [P mlk 01, 02] |

### 4b. Roof trellis ("halo") [L] m3, m4

| Item | Value | Source |
|---|---|---|
| Top | **y +18.45 to +18.55**: about 17.85 m above Upper Sproul and 21.35 m above Lower Sproul | [L] continuous dsm 18.4–18.55 along z 89–149 at x −10, and along x −51…−9 at z 89.75 |
| Plan | a band **2.0–2.3 m wide** that lies directly over the balcony on all four sides. Outer edges: x −51.25 (west), x −8.75 (east), z 89.0 (north), z 149.3 (south) | [L] |
| Slot | a 0.5 m open slot between the trellis and the roof parapet runs the full length of every side. The LiDAR sees the balcony through it at x −49, x −11 and z 91.0 | [L] |
| Roof parapet behind | top **+18.6 to +19.0** | [L] |
| Main roof | +17.3 to +18.7, with a shallow ridge at x −29.5. Mostly photovoltaic panels (dark blue #2A3550) in tilted rows | [L] m3; [P mlk 03] |
| Members | the grid is finer than the 0.5 m cells, so the LiDAR cannot resolve it. From the photos: transverse fins at every pier (**15 bays on the east side and 10 on the north**, ±1), each carrying **about 8 slim longitudinal members per bay** across the 2 m band | [P mlk 01, 03]; [E] |
| Member sizes | fins about 0.15 × 0.6 m deep; slats about 0.08 × 0.2 m [E] | [E] |
| Pier bay | east side: 60 m / 15 = **4.0 m**; north side: 42 m / 10 = **4.2 m** | [O] footprint; [P mlk 03] |
| Colour | pale grey-white metal **#E4E2DC** | notes |

### 4c. Upper storeys, the penthouse and the light court [L] m3

- **Penthouse:** x −41…−13, z 119…131, top **+24.4 to +24.7**. Terracotta **#B85A48**.
- **Raised vault or skylight:** x −37…−23, z 132…147, top +21.0 to +21.3, rippled.
- **Lower roof (court):** x −44…−38 and x −22…−15, z 131…142, at **+15.9**.

### 4d. West outdoor stair (Lower Sproul to the Union's upper levels) [L] m6 (lines x = −65, −64, −63)

The stair stands against the west face at x **−66.0…−61.5** (about 4.5 m wide), roughly in the middle of that face. It climbs **southward**.

| Part | z from → to | y | Count |
|---|---|---|---|
| Foot | 104.5 | −2.85 (plaza); a 0.55 m plinth step at z 104–105 | |
| Flight 1 | 104.6 → 111.3 | −2.85 → +1.13 | rise 3.98 m: **24 risers** of 0.166 m, 23 treads of 0.29 m |
| Middle landing | 111.3 → 115.7 (4.4 m) | +1.13 (about the Upper Sproul and second-floor level) | |
| Flight 2 | 115.7 → 121.0 | +1.13 → +4.18 | rise 3.05 m: **18 risers** of 0.17 m, 17 treads of 0.31 m |
| Upper landing | 121.0 → 123.3 | +4.18 | |

The notes put this stair "at the south end" of the west face; the LiDAR places it at z 104–123. Use the LiDAR. Concrete is board-marked grey **#9E9C96**; the soffit under flight 2 is orange **#E07A3A**; balustrades are steel bars [P mlk 04]. The landing is carried on one round concrete column, about 0.6 m across [P mlk 04; E].

### 4e. West addition roof
Flat, at **+6.5**, x −63.5…−51.5, z 124…140 [L] m4. The structure at z 95…121 rises from +7.3 at x −61 to **+11.3** at x −55.5 and falls to +9.3 at x −51. It is a pitched or sloping element in front of the mesh screen, consistent with the campus.json part with ridge 16.97 [L][O].

### 4f. Glass pavilion on Bancroft Way [L] m5 (dsm grid x −50…−12, z 146…162); [P mlk 05, 06]

| Item | Value | Source |
|---|---|---|
| Plan | x **−46.5…−16.5**, z **149.5…158.7**. The campus.json part ring is x −48…−15, z 149…158.7 | [L][O] |
| Roof | one thin flat plane, **tilted**: +5.1 to +5.5 over the western two-thirds (x −46…−26), rising east and south to **+7.1 at the south-east corner (−17, 158.5)** | [L] |
| Height above the sidewalk | west end about 7.0 m (+5.2 above −1.8); south-east corner about 8.0 m (+7.1 above −0.9) | [L] |
| Overhang | the roof plane overhangs the glass by about 1.5–2 m on the south and east sides (the "pointed wing" seen from the street) | [P mlk 06]; [E] |
| Roof | white **#F2F2EE**, 0.3 m thick edge [E] | |
| Walls | full-height clear glass in two tiers, with a mullion every **1.5 m** [E, P mlk 06]. The south face has **20 bays** (30 m / 1.5) and the east face 6 | [E] |
| Mullions | dark grey aluminium #3C4044 | [P mlk 06] |
| Glass | #9DB4BE, with a slight reflection | |

---

## 5. Golden Bear Café folded canopy (east end of the Chavez Student Center) [L] m1, m2; [P sproul-plaza: "Ludwig's Fountain and the Golden Bear Café"]

| Item | Value | Source |
|---|---|---|
| Extent (folded shells) | x **−74…−22.3**, z **33.0…55.3**. The café is the eastern part, x −37…−22.3 | [L] dsm lines z 40, z 48, x −40, x −28 |
| Module | a square grid of V-shaped ("butterfly") shells on a **7.4 m pitch** in both directions | [L] |
| Crest (rim) | **y +6.25 to +6.30** | [L] |
| Valley | **y +5.10 to +5.15**, so each fold is **1.15 m deep** | [L] |
| Arrangement | columns of modules alternate. In "A" columns (x −59.5…−52, −44.5…−37, −30…−22.3) the valley runs east–west, with V profiles across z: crests at z 33.0, 40.3, 47.8, 55.0 and valleys at z 36.6, 44.0, 51.3. In "B" columns (x −51.5…−45, −36.5…−30.5) the valley runs north–south, with a V across x that bottoms at x −48.3 and −33.5 | [L] |
| Lower canopy | a flat strip along the south edge at **+4.1 to +4.2**, z 55.5–57.3, x −44…−26 | [L] |
| Shell thickness | 0.12 m at the rim [E]. White concrete **#F0EEE8** above and below | [P] |
| Columns | round, white, 0.35 m across [E]. One under each module's centre line at the valley, 7.4 m apart. For the café's three east modules that makes **about 6 columns** | [E, P sproul-plaza 04] |
| Floor under it | café terrace at **+1.25**, which is 0.6 m above Upper Sproul. It slopes to +0.65 at x −21 | [L] m1 |
| Sign | a round golden-bear emblem, 1.2 m across [E], hung from the east fascia | [_other notes] |
| Height check | the existing note gives "5.5–5.9 m" above the plaza. The new figures (rim +6.28, valley +5.12, against Upper Sproul +0.65) are 4.5–5.6 m above Upper Sproul and 3.9–5.0 m above the café terrace | [L] |

---

## 6. Eshleman Hall

### 6a. Massing and levels
- **Footprint:** OSM w417682513 [O]. North face z ≈ 139.5–141, from x −125 to −69.
- **Floor levels [E]:** derived from the plaza level, the bridge roof and the roof height, at about 4.0 m per storey.

| Level | y | Basis |
|---|---|---|
| L1 (plaza) | −2.85 | [L] |
| L2 (bridge level) | +0.95 | [E] lines up with the Union's second floor and Upper Sproul; the bridge roof is at +5.78 [L] |
| L3 | +4.95 | [E] |
| L4 | +8.95 | [E] |
| L5 | +12.95 | [E] |
| Roof | **+17.0 to +19.2** | [L] |

- **Roof shape [L] m5:**
  - The main roof dips: +17.8 at x −124, a low of +17.0 at x −103, then a straight rise to **+19.2 at x −70**. The east end kicks up 2.2 m over 33 m (3.8°), which matches the "roof edge kicks up toward the east end".
  - Rooftop units reach +19.3 to +20.2.
  - The east-end terrace roof plane is at +21.2 to +21.5 (x −72…−70, z 150–152).
  - The building is **19.9–22.0 m above Lower Sproul**. The old estimate of "21–24 m" was too high at the top.
- **West wing [L]:** x −132…−124 at +12.9 to +13.0. A strip at x −130 reaches +14.3. Tower elements at x −136…−132 reach +16.3 to +18.0, and lower ones at x −137…−133 reach +9.4 to +10.4.
- **Bancroft saw-tooth [L]:** the strip along z 158 is lower, at +11.5 to +14.3, so the upper floors step back from the street.

### 6b. The three glass boxes on the north face [P eshleman 01]; positions [E]
Box boundaries are scaled from P eshleman 01. The facade is 56 m wide; the photograph is taken obliquely, so these are ±2 m.

| Box | x extent | Storeys | y bottom → top | Panes |
|---|---|---|---|---|
| G1, top east ("top-left" in the photograph) | **−97 → −69** (28 m) | L5 | +12.95 → +18.6 (under the roof edge) | 2 rows: a lower row of 1.4 m panes and a short transom row; **19 panes per row** at 1.5 m |
| G2, centre | **−106 → −86** (20 m) | L3–L4 | +4.95 → +12.95 | 4 rows (2 per storey), **13 panes per row**. A pale grey frame #BFC3C6 projects 0.3 m |
| G3, west ("right-hand") | **−124 → −108** (16 m) | L4–L5 | +8.95 → +17.2 | 4 rows, **11 panes per row** |
| L2 band, east third and centre | −110 → −69 | L2 | +0.95 → +4.95 | continuous, dark tint #3F4E58; it continues east as the bridge glass |
| L1 shopfront | −125 → −76, set back 1.5 m under L2 | L1 | −2.85 → +0.95 | 1.5 m mullions |

- **Glass:** blue-grey **#7F97A6**, reflective. G1 is darker, **#4F6372**.
- **Mullions:** silver **#C4C8CB**, 0.06 m wide.
- **Cream terracotta walls:** **#D8C9AE**, in horizontal courses 0.45 m high.
- **Louvres:** mid grey **#8A8D8F**, 0.15 m blades at 0.2 m spacing. They form three bands on the west third (L2–L4) and one under each ribbon window on the east third (L3–L4).
- **East-end base wall:** board-marked concrete **#9E9C96**, with an orange soffit band **#E07A3A**.

### 6c. Bridge to the Student Union [L] m4 (dsm x-line at z 141.3; z-lines at x −65 and −55); [O] w417682503

| Item | Value | Source |
|---|---|---|
| Plan | x **−68.8 → −50.8** (18 m clear), z **139.0 → 143.3** (4.3 m wide); centreline z 141.3 | [L][O] |
| Roof | **y +5.78** (flat, ±0.03). Edge upstands at **+6.0** along z 139.0–139.5 and 142.5–143.3 | [L] |
| Deck | **y +0.95 ±0.3** (not seen by the LiDAR, which never reaches the underside) | [E]: Eshleman L2, and the Union's Upper Sproul entry level (+0.65…+1.13; the west-stair landing is at +1.13) |
| Soffit | about +0.35 [E], leaving **3.2 m** of clear headroom over the passage floor (−2.85) | [E] |
| Enclosure | glazed both sides, floor to ceiling, in 1.5 m modules: **12 bays per side**. Dark-tint glass #3F4E58 matching Eshleman L2; slab edges silver #C4C8CB | [W] "glassed-in pedestrian bridge"; [P eshleman 01] |
| Underside | orange **#E07A3A** | notes; [P eshleman 02] |
| Passage below | floor −2.85 at z 143, ramping gently to −2.20 at z 154 and on to the sidewalk (1:17, x −68…−60). A short stair at x −58…−50 rises from −2.98 to −2.02 between z 153.5 and 157.5: **6 risers** of 0.16 m | [L] m4; [O] w417682510, w1364423204 |

---

## 7. Colour summary

| Element | Hex |
|---|---|
| Upper Sproul brick | (existing) |
| Lower paving: pale / mid / tan | #C9C7C1 / #A8A6A0 / #B79E6B |
| Board-marked concrete (planters, walls, stairs) | #9E9C96 |
| Stair treads | #C9C7C1; nosings #5A5A58 |
| Handrails | #8C8F91 |
| Timber benches | #A07850 |
| Union piers, balcony, columns | #DDD8CC |
| Union infill panels / penthouse | #C87860 / #B85A48 |
| Union trellis | #E4E2DC |
| Café shells | #F0EEE8 |
| Pavilion roof / mullions / glass | #F2F2EE / #3C4044 / #9DB4BE |
| Eshleman terracotta / glass / dark glass / mullions / louvres | #D8C9AE / #7F97A6 / #4F6372 / #C4C8CB / #8A8D8F |
| Orange soffits | #E07A3A |
| Golden Bear gilding / column | #C9A13B / #BDB9B0 |

## 8. Unverified (needs a site visit or a better photograph)

1. Tread depths and nosing details of every stair. Riser counts come from LiDAR rises at about 0.15 m and could be off by ±1 per flight.
2. Ramp widths (1.8 m) and the exact planter outlines between the runs; LiDAR returns are confused by shrubs.
3. The bridge deck level and soffit: no LiDAR return. They are inferred from storey levels.
4. Eshleman floor levels and glass-box x-extents: from one oblique photograph.
5. The number of trellis members per bay: below the LiDAR resolution and not countable in the free photographs.
6. The number and positions of the café columns.
7. Mullion spacing and pane counts on the pavilion, the bridge and the Eshleman boxes (1.5 m assumed).
8. Paving band widths and their sequence.
9. Bicycle-hoop and light-mast positions.
10. The 2023 floor paint around the Golden Bear.
11. Whether a free photograph of the cross stair (§1b) exists. None was found on Commons or Openverse on 2026-12-12, so no photographs were added.
