"""Ground truth samples for the accuracy scoreboard.

Reads the 0.5 m LiDAR rasters (scripts/.cache/rasters/campus_05m.npz, made by
scripts/process-elevation/rasterize_lidar.py) and the campus data, and writes
research/accuracy/truth.json:

  buildings   for every building, interior roof points on a 2 m grid (at most
              ROOF_CAP, evenly thinned) with the LiDAR roof height (last-return
              surface, so trees over roofs are ignored). A grid, not a few
              random points, so the scoreboard sees the roof's shape (RMS),
              not just its typical height
  ground      also includes points every 4 m along footpaths and pedestrian
              ways, where players actually walk
  ground      walkable ground points (paths, plazas, lawns: no building, no
              canopy) with the bare-earth height
  footprints  for every building, the share of its footprint that the LiDAR
              shows as raised (>= 2.5 m above bare earth): low means the map
              footprint is in the wrong place or the building is gone

All heights are metres above the game datum (terrain.json "datum").
"""
import json
import zlib
import sys
from pathlib import Path

import numpy as np
from shapely.geometry import Point, Polygon
from shapely.prepared import prep

ROOT = Path(__file__).resolve().parents[2]
RASTER = ROOT / "scripts/.cache/rasters/campus_05m.npz"
META = ROOT / "scripts/.cache/rasters/campus_05m.json"
CAMPUS = ROOT / "src/game/world/data/campus.json"
TERRAIN = ROOT / "src/game/world/data/terrain.json"
OUT = ROOT / "research/accuracy/truth.json"

rng = np.random.default_rng(1868)  # fixed seed: the same samples every run
ROOF_STEP = 2.0  # metres between roof samples
ROOF_CAP = 64  # most roof samples per building (keeps the in-game raycast quick)
# Open-air structures mapped as buildings (a theatre bowl): measured as walkable ground on their
# surveyed surface (last return), not as a roof or a footprint that should be raised.
OPEN_STRUCTURES = {"w24025050"}  # Hearst Greek Theatre
WALK_KINDS = {"footway", "pedestrian", "path", "cycleway", "living_street", "service"}


def main() -> None:
    if not RASTER.exists():
        sys.exit(f"missing {RASTER}: run `npm run data:lidar` first")
    r = np.load(RASTER)
    meta = json.loads(META.read_text())
    datum = json.loads(TERRAIN.read_text())["datum"]
    res, x0, z0 = meta["res"], meta["x0"], meta["z0"]
    dtm, dsm, dsm_last = r["dtm"], r["dsm"], r["dsm_last"]
    nz, nx = dtm.shape

    def cell(x, z):
        c = int((x - x0) / res)
        rr = int((z - z0) / res)
        return (rr, c) if 0 <= rr < nz and 0 <= c < nx else None

    def at(a, x, z):
        rc = cell(x, z)
        return None if rc is None else float(a[rc])

    campus = json.loads(CAMPUS.read_text())
    out = {"datum": datum, "buildings": [], "ground": [], "footprints": []}
    occupied = []

    open_polys = []
    for b in campus["buildings"]:
        ring = b["ring"]
        if len(ring) < 3:
            continue
        if b["id"] in OPEN_STRUCTURES:
            open_polys.append(prep(Polygon(ring)))
            continue
        poly = Polygon(ring, b.get("holes") or [])
        if not poly.is_valid:
            poly = poly.buffer(0)
        if poly.area < 30:
            continue
        occupied.append(poly)
        inner = poly.buffer(-1.5)
        if inner.is_empty:
            inner = poly
        minx, minz, maxx, maxz = inner.bounds
        p = prep(inner)
        pts = []
        for x in np.arange(minx + ROOF_STEP / 2, maxx, ROOF_STEP):
            for z in np.arange(minz + ROOF_STEP / 2, maxz, ROOF_STEP):
                if not p.contains(Point(x, z)):
                    continue
                first, last = at(dsm, x, z), at(dsm_last, x, z)
                if first is None or last is None or not np.isfinite(first) or not np.isfinite(last):
                    continue
                if first - last > 1.0:  # foliage over the roof: the laser did not see the roof cleanly
                    continue
                pts.append([round(float(x), 2), round(float(z), 2), round(last - datum, 2)])
        if len(pts) > ROOF_CAP:
            # Each building draws from its own generator, seeded by its id, so adding or removing
            # one building never changes another's samples.
            own = np.random.default_rng(zlib.crc32(b["id"].encode()))
            keep = np.sort(own.choice(len(pts), ROOF_CAP, replace=False))
            pts = [pts[i] for i in keep]
        if pts:
            out["buildings"].append({"id": b["id"], "name": b.get("name"), "pts": pts})

        # Footprint agreement: how much of the footprint is actually raised in the LiDAR.
        c0, r0 = int((poly.bounds[0] - x0) / res), int((poly.bounds[1] - z0) / res)
        c1, r1 = int((poly.bounds[2] - x0) / res) + 1, int((poly.bounds[3] - z0) / res) + 1
        c0, r0, c1, r1 = max(c0, 0), max(r0, 0), min(c1, nx), min(r1, nz)
        if c1 > c0 and r1 > r0:
            pp = prep(poly)
            inside = raised = 0
            for rr in range(r0, r1, 2):
                for cc in range(c0, c1, 2):
                    if not pp.contains(Point(x0 + (cc + 0.5) * res, z0 + (rr + 0.5) * res)):
                        continue
                    inside += 1
                    h = dsm_last[rr, cc] - dtm[rr, cc]
                    if np.isfinite(h) and h >= 2.5:
                        raised += 1
            if inside >= 10:
                out["footprints"].append({"id": b["id"], "name": b.get("name"), "raised": round(raised / inside, 3)})

    # Walkable ground: open cells inside the playable extent, away from buildings and canopy.
    from shapely.ops import unary_union

    built = prep(unary_union(occupied).buffer(2.0))
    ext = json.loads((ROOT / "shared/frame.json").read_text())["extent"]
    tries = 0
    while len(out["ground"]) < 4000 and tries < 60000:
        tries += 1
        x = rng.uniform(ext["minX"] + 20, ext["maxX"] - 20)
        z = rng.uniform(ext["minZ"] + 20, ext["maxZ"] - 20)
        g, first = at(dtm, x, z), at(dsm, x, z)
        if g is None or first is None or not np.isfinite(g) or not np.isfinite(first):
            continue
        if any(o.contains(Point(x, z)) for o in open_polys):
            # Stepped seating: the bare-earth model smooths the steps away; the surface is the truth.
            last = at(dsm_last, x, z)
            if last is None or not np.isfinite(last) or first - last > 0.3:
                continue
            # Rows of folding chairs stood on the Greek Theatre's orchestra and lower tier in 2021:
            # there the concrete is the bare-earth height.
            dx, dz = x - 509.5, z + 300.6
            if np.hypot(dx, dz) < 20.5 and dx * 0.874 - dz * 0.485 > -9.3 and last - g > 0.12:
                last = g
            out["ground"].append([round(x, 2), round(z, 2), round(last - datum, 2)])
            continue
        if first - g > 0.4:  # something stands here (tree, car, wall): not open ground
            continue
        if built.contains(Point(x, z)):
            continue
        out["ground"].append([round(x, 2), round(z, 2), round(g - datum, 2)])

    # Ground where players walk: every 4 m along footpaths, skipping covered or built points.
    walk = 0
    for path in campus["paths"]:
        if path.get("kind") not in WALK_KINDS:
            continue
        pts = path["pts"]
        for (ax, az), (bx, bz) in zip(pts, pts[1:]):
            n = max(1, int(np.hypot(bx - ax, bz - az) / 4.0))
            for i in range(n):
                x, z = ax + (bx - ax) * i / n, az + (bz - az) * i / n
                g, first = at(dtm, x, z), at(dsm, x, z)
                if g is None or first is None or not np.isfinite(g) or not np.isfinite(first):
                    continue
                if first - g > 0.4 or built.contains(Point(x, z)) or any(o.contains(Point(x, z)) for o in open_polys):
                    continue
                out["ground"].append([round(x, 2), round(z, 2), round(g - datum, 2), 1])  # 1: on a footpath
                walk += 1
    print(f"  {walk} ground points along footpaths")

    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(out))
    print(f"truth: {len(out['buildings'])} buildings, {sum(len(b['pts']) for b in out['buildings'])} roof points, "
          f"{len(out['ground'])} ground points, {len(out['footprints'])} footprints -> {OUT.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
