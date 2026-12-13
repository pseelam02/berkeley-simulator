# Plan: fix everything that is wrong

This plan covers every known problem:
- the "Known wrong" and "Not verified" lists in `docs/ACCURACY_AUDIT.md`;
- the outliers the scoreboard measured (`research/accuracy/SCOREBOARD.md`);
- the open items in the research folders.

Each numbered item ships as one PR and follows the checklist in `docs/prompts/ACCURACY_SPRINT_PROMPT.md`:
1. Do the research and record it in `measurements.json`.
2. Build the change.
3. Add a place test in `tests/e2e/places/`.
4. Record the scoreboard before and after. No metric may get worse for the area changed.
5. Make a photo pair.
6. Check the Vercel preview in the browser through MCP.
7. Measure performance.
8. Update the audit.
9. Merge, then run the live e2e suite.

Starting point (2026-12-12):

| Metric | Value |
|---|---|
| Roof error, median | 0.11 m |
| Roof error, 95th percentile | 1.49 m |
| Buildings within 0.5 m | 81% |
| Ground error, 95th percentile | 0.37 m |
| Ground points within 0.15 m | 83% |
| Footprints the LiDAR doesn't support | 18 |
| Photo match, mean | 0.67 |

## A. Measured errors (largest first)

### 1. Hearst Greek Theatre: done
**Done (accuracy/greek-theatre):** modelled bowl and stage; whole-surface error median 0.05 m, p90 0.55 m (was 20.9 m); 15 place checks. Remaining: side passages, backstage building, entrances.

**Problem:** drawn as a solid block 18.7 m too tall; only 7% of its footprint is raised in the LiDAR.

**Fix:**
- Hide OSM way w24025050.
- Carve the stepped bowl into the terrain:
  - orchestra at 38.29 m, flat to radius 9.3 m;
  - lower seating rows from radius 9.5 to 20 m;
  - cross-aisle at 40.3 m;
  - upper rows at 29°, rows 0.775 m apart, from radius 22.5 to 39 m;
  - top walk at 50.1 m;
  - grass slope above.
- Build the stage:
  - floor at 40.18 m;
  - U-shaped back wall with its top at 53.05 m;
  - 14 Doric attached columns.

**Data:** `research/buildings/greek-theatre/`.

**Tests:**
- orchestra, aisle and top-walk levels;
- the player can climb the rows;
- the stage wall blocks the player.

### 2. Camera presets that don't match where the photo was taken: done
**Done (accuracy/camera-fit):** `scripts/accuracy/fit_camera.mjs` solves each preset's camera from 5–11 points matched between its photograph and the campus (site constants, or `__berkeleySim.pick` on a render), by least squares (`solve_camera.py`). Nine presets are fitted; residuals are in `research/accuracy/camera-fits.json`. Photo match, mean: 0.669 → 0.721.

| Preset | Fit | Residual (RMS) |
|---|---|---|
| `campanile-from-memorial-glade` | (7.7, −314.6), fov 30.7 (the earlier estimate was (6.5, −314), 37) | 9.6 px |
| `campanile-from-campanile-way` | now matched to photograph 04, framed 3:4 (the old reference was a 1280 × 3060 elevation) | 3.9 px |
| `greek-theatre` | on the lawn above the top walk, 26° lens | 8.1 px |
| `sather-gate-from-sproul` | 0.7° roll | 6.6 px |
| `south-hall` | square on to the east front | 7.4 px |
| `bancroft-library` | level, about 4.5 m up across Bancroft Way | 8.7 px |
| `doe-from-memorial-glade` | lens held at 34° (all points in one wall) | 16.6 px |
| `sproul-hall` | | 9.3 px |
| `wheeler-hall` | | 15.1 px |
| `upper-sproul` | from the plane trees | 12.9 px |

**Still open:** `sproul-plaza-fountain`. The photograph is from the Student Union looking north-east; its near points could not be matched with confidence.

**Model errors the fits exposed:** these are listed in section B, item 12.

### 3. Worst roofs (error above 2 m)
Buildings:
- Doc Hudson Field House (−6.6 m)
- Cheit Hall (−5.2 m)
- BAMPFA (−3.3 m)
- Hesse (+3.0 m)
- The Standard (−2.8 m)
- Campbell (+2.8 m)
- Student Services (−2.6 m)
- Morrison (−2.5 m)
- Ida Jackson (−2.3 m)
- Haviland (−2.3 m)
- Gerson Bakar (−2.2 m)
- South Gate Apartments (+2.1 m)
- eight unnamed OSM ways

**Fix:** for each one, decide between three causes:
- **roof shape:** add a `ROOF_OVERRIDES` entry or a multi-level roof from LiDAR height bands;
- **wrong footprint:** fix it from OSM or LiDAR;
- **post-2021 change:** take the height from published project data.

Ship them in batches of about five buildings per PR.

**Target:** roof error 95th percentile ≤ 1.0 m; 90% of buildings within 0.5 m.

### 4. Ground-error cluster at x ≈ 645–850
**Problem:** errors of up to +4.8 m around the stadium and hill edge, plus a few isolated points:
- (19, −389), north of Memorial Glade;
- (36, 68), Sproul;
- (520, −265), near the Greek Theatre.

**Fix:** check each against the DTM. Likely causes are retaining walls, cut slopes and terrain smoothing over steep drops. Add OSM retaining walls and cut the terrain to them, the way the Sproul kerbs are done.

**Target:** ground error 95th percentile ≤ 0.25 m.

### 5. Footprints the LiDAR doesn't support (18)
Examples:
- The Gateway
- Undergraduate Academic Building
- Anchor House
- w1013182108, w418454544, w1545606703, w109189907, w826209392, w431330592, …

**Fix:**
- **Built after 2021:** keep, take heights from published data, and mark them "newer than LiDAR" so the scoreboard ignores them.
- **Demolished or mis-tagged:** hide.
- **Shifted:** realign to the LiDAR.

## B. Known wrong (from the audit)

6. **Lower Sproul and Student Union.** Build from `research/buildings/lower-sproul-plaza/BUILD_SPEC.md`:
   - **Drop:** 3.5 m from Upper to Lower Sproul (top +0.65 m, bottom −2.85 m); currently 3.7 m.
   - **Stairs and ramp:** the north stair (21 risers), the cross stair (23 risers), and the switchback ramp.
   - **Student Union:**
     - balcony deck at +6.37 m;
     - roof trellis at +18.5 m;
     - west outdoor stair;
     - Bancroft glass pavilion.
   - **Golden Bear Café canopy:** V-shaped shells on a 7.4 m grid, rims at +6.28 m, valleys at +5.12 m.
   - **Golden Bear column:** at (−92.3, 88.0).
   - **Eshleman:**
     - roof at +17 to +19.2 m;
     - bridge roof at +5.78 m;
     - glass boxes.
   - **Planters.**

   Split into three PRs:
   1. stairs and ramp;
   2. Student Union and café;
   3. Eshleman and the bridge.
7. **South Hall wing pavilions.** Make them projecting, stone-trimmed pavilions with quoins. Re-check the west face against any licensed photo, or keep it marked estimated.
8. **Plane trees.**
   - Mottled bark (a cream, olive and grey patch texture).
   - A bare winter silhouette available when seasons are added (item 11).
9. **Colour calibration.**
   - Measure Lab means of granite, brick, tile and slate from the reference photos, in sunlit regions only.
   - Retune the materials to them.
   - Target: photo-match colour score up on every preset.
10. **Philosophy Hall.** Retag or replace the footprint that is still tagged Moses Hall. Check it against the LiDAR and OSM.
12. **Found by fitting the cameras** (accuracy/camera-fit; see each preset's `fit.note`):
    - **Sproul Hall:** the roof is a hipped red-tile roof behind the parapet; the model is flat. The pediment apex and the main cornice miss by 15–20 px.
    - **Doe Library:**
      - the north front has free-standing fluted Corinthian columns; the model has pilasters;
      - the north door is too short (its sill misses by about 30 px);
      - the terrace skylight pavilions are not where the photograph shows them;
      - the roof has no red tile or copper skylights.
    - **Wheeler Hall:** the colonnade's columns stand about 0.7 m off the piers between the arched doors.
    - **Bancroft Library:**
      - the roof eave is at the wrong height (about 90 px);
      - the rooftop box is drawn as a windowed storey, but it is a plain grey penthouse;
      - a tree stands where the photograph was taken from.
11. **Seasons and time of day.** *Optional, after the accuracy work.*
    - Sun position from date and time (Berkeley latitude).
    - Leaf-off plane trees in winter.
    - Debug hooks for `setTime` and `setSeason`.

## C. Memorial Glade
Graded C+. Data: `research/buildings/memorial-glade/`.

12. **Memorial Pool:**
    - pool 6.1 m across at (−10.95, −319.7);
    - granite plaza 13.5 m across at 3.1 m;
    - a 2.5–3 m clipped hedge ring (inner radius 7 m) with trees behind;
    - west stair of 13 steps;
    - seat walls.
13. **Main Stacks terrace:**
    - terrace level 12.55 m;
    - skylight drum 8.7 m across at (84.1, −272.6), rim +1.65 m above the terrace, glass cone +3.45 m;
    - brick-band paving and the lawn panel;
    - balustrade;
    - east stair.
14. **Paths and plaques:**
    - three seal plaques (bronze disc 0.9 m in a granite ring 2 m across);
    - paths drawn as real paving at their measured widths.

## D. Not verified, to settle
15. **Unseen faces:**
    - the north, south and east ends of Sproul Hall;
    - the south and west sides of Doe and Bancroft;
    - Bancroft's entrance steps and attic window rhythm;
    - the sides of Wheeler.

    For each: research licensed photos plus LiDAR, then build. Anything without photos is marked estimated.
16. **Small measurements:**
    - the Campanile entrance canopy;
    - the size of the 4.0 Ball;
    - the diameter of the Free Speech Monument;
    - lamp positions on Sproul Plaza and at the Campanile, taken from LiDAR intensity and point returns.
17. **Evans Hall.** Confirm whether it still stands (demolition status), then keep or remove it.
18. **Frame rate on other machines.** Run `npm run perf` on the low quality setting with CPU throttling, and record the result in `PERFORMANCE_REPORT.md`.

## E. Test tooling gaps
19. **Held keys in MCP checks.**
    - **Problem:** the Chrome extension sends keys as taps, so the MCP check can't hold keys to walk or ride.
    - **Fix:** add a debug-only `__berkeleySim.hold(keys, ms)` that sends real keydown and keyup events through the same input path.
    - **Result:** live MCP checks can walk and ride, and GIFs show movement.
20. **Live e2e isolation.**
    - **Problem:** the live suite fails if other players are online.
    - **Fix:** give the suite a unique room or name prefix, and count only its own players.

## F. Order
Each step needs the one before it to merge and pass live.

| Step | Items |
|---|---|
| 1 | 19, 20 (tooling) |
| 2 | 1, Greek Theatre (biggest error) |
| 3 | 2 (presets) |
| 4 | 6a–c, Lower Sproul |
| 5 | 12–14, Memorial Glade |
| 6 | 3 (roofs, batches) |
| 7 | 4, 5 |
| 8 | 7, 9, 8, 10 |
| 9 | 15–18 |
| 10 | 11 (optional) |

Finish with re-recorded README clips and a summary PR.

## Done when
**Scoreboard targets:**

| Metric | Target |
|---|---|
| Roof error, 95th percentile | ≤ 1.0 m |
| Buildings within 0.5 m | ≥ 90% |
| Ground error, 95th percentile | ≤ 0.25 m |
| Footprints the LiDAR doesn't support | 0, except buildings marked "newer than LiDAR" |
| Photo match, every preset | ≥ 0.70 |
| Skyline score, every preset | ≥ 0.5 |

**Audit and tests:**
- "Known wrong" holds only deliberate deferrals, each with a reason.
- "Not verified" is empty or marked estimated with sources.
- Every changed place has a place test.
- All suites pass locally and live.
- Frame rate stays at 60 fps on High.
