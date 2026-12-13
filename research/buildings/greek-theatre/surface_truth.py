"""Dense LiDAR surface truth for the Greek Theatre place test.

Samples the 2021 last-return surface every 1 m inside the theatre's map outline, keeping only
points the laser saw cleanly (first and last return within 0.3 m: no trees, no people), and
writes research/buildings/greek-theatre/surface-truth.json as [x, z, y] in game metres
(y above the datum 82.62). On the orchestra and the lower tier the 2021 flight saw rows of
folding chairs; where the last return stands more than 0.12 m above the bare-earth model there,
the bare-earth height (the concrete under the chairs) is used instead. tests/e2e/places/greek-theatre.mjs casts every point through the
drawn model and reports the error.

Run from the repo root: scripts/.cache/venv/bin/python research/buildings/greek-theatre/surface_truth.py
"""
import json
from pathlib import Path

import numpy as np
from shapely.geometry import Point, Polygon
from shapely.prepared import prep

ROOT = Path(__file__).resolve().parents[3]
r = np.load(ROOT / "scripts/.cache/rasters/campus_05m.npz")
meta = json.loads((ROOT / "scripts/.cache/rasters/campus_05m.json").read_text())
datum = json.loads((ROOT / "src/game/world/data/terrain.json").read_text())["datum"]
campus = json.loads((ROOT / "src/game/world/data/campus.json").read_text())
ring = next(b for b in campus["buildings"] if b["id"] == "w24025050")["ring"]
poly = Polygon(ring)
inner = prep(poly.buffer(-0.75))
res, x0, z0 = meta["res"], meta["x0"], meta["z0"]
first, last, bare = r["dsm"], r["dsm_last"], r["dtm"]
# The bowl's axis, as in src/game/world/sites.ts (GREEK): chairs stand inside r 20.5 m, in front of the stage.
GX, GZ = 509.5, -300.6
UX, UZ = 0.874, -0.485


def on_chair_ground(x, z):
    dx, dz = x - GX, z - GZ
    return np.hypot(dx, dz) < 20.5 and dx * UX + dz * UZ > -9.3
pts = []
minx, minz, maxx, maxz = poly.bounds
for x in np.arange(np.floor(minx) + 0.25, maxx, 1.0):
    for z in np.arange(np.floor(minz) + 0.25, maxz, 1.0):
        if not inner.contains(Point(x, z)):
            continue
        rr, cc = int((z - z0) / res), int((x - x0) / res)
        f, l = float(first[rr, cc]), float(last[rr, cc])
        if not (np.isfinite(f) and np.isfinite(l)) or f - l > 0.3:
            continue
        b = float(bare[rr, cc])
        if on_chair_ground(x, z) and np.isfinite(b) and l - b > 0.12:
            l = b
        pts.append([round(float(x), 2), round(float(z), 2), round(l - datum, 2)])
out = ROOT / "research/buildings/greek-theatre/surface-truth.json"
out.write_text(json.dumps({"source": "USGS 3DEP CA_AlamedaCounty_2021 LiDAR, last return (bare earth under the 2021 chairs), 0.5 m cells", "datum": datum, "points": pts}))
print(f"{len(pts)} points -> {out.relative_to(ROOT)}")
