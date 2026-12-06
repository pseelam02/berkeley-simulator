"""Turn the cached LiDAR nodes and the USGS 1 m DEM into rasters in the campus frame.

Output (scripts/.cache/rasters/campus_05m.npz, not committed), all float32 on a
0.5 m grid covering shared/frame.json's extent, row = z index, column = x index:

  dtm        bare-earth elevation, metres NAVD88 (USGS 1 m DEM, bilinear)
  dsm        highest non-noise LiDAR return per cell (first-surface model)
  dsm_last   highest *last* return per cell (what a laser sees through foliage)
  ground     mean elevation of ground-classified returns (NaN where none)
  bridge     mean elevation of bridge-deck returns (class 17)
  count      returns per cell
  multi      fraction of returns that belong to multi-return pulses (foliage is high, roofs are ~0)
  intensity  mean return intensity of last returns, scaled 0..1

    python scripts/process-elevation/rasterize_lidar.py
"""
import json
import sys
import time
from multiprocessing import Pool
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "lib"))
import frame as F  # noqa: E402

RES = 0.5
E = F.EXTENT
NX = int(round((E["maxX"] - E["minX"]) / RES))
NZ = int(round((E["maxZ"] - E["minZ"]) / RES))
EPT_DIR = F.CACHE / "lidar" / "ept"
DEM_FILE = F.CACHE / "dem" / "USGS_1M_10_x56y420_CA_AlamedaCounty_2021_B21.tif"
OUT = F.CACHE / "rasters"
NOISE = (7, 18)

_T = None


def _reduce(cells, order, bounds, values, fn):
    return fn.reduceat(values[order], bounds)


def process(path):
    """Aggregate one node file to per-cell statistics."""
    global _T
    import laspy
    from pyproj import Transformer

    if _T is None:
        _T = Transformer.from_crs("EPSG:3857", "EPSG:4269", always_xy=True)
    las = laspy.read(path)
    if len(las.points) == 0:
        return None
    lon, lat = _T.transform(np.asarray(las.x), np.asarray(las.y))
    x, z = F.nad83_lonlat_to_local(lon, lat)
    ix = np.floor((x - E["minX"]) / RES).astype(np.int32)
    iz = np.floor((z - E["minZ"]) / RES).astype(np.int32)
    cls = np.asarray(las.classification)
    keep = (ix >= 0) & (ix < NX) & (iz >= 0) & (iz < NZ) & (cls != NOISE[0]) & (cls != NOISE[1])
    if not keep.any():
        return None
    cell = (iz[keep].astype(np.int64) * NX + ix[keep]).astype(np.int64)
    h = np.asarray(las.z)[keep].astype(np.float32)
    cls = cls[keep]
    rn = np.asarray(las.return_number)[keep]
    nr = np.asarray(las.number_of_returns)[keep]
    inten = np.asarray(las.intensity)[keep].astype(np.float32)
    last = rn == nr

    order = np.argsort(cell, kind="stable")
    cs = cell[order]
    starts = np.flatnonzero(np.r_[True, cs[1:] != cs[:-1]])
    ucell = cs[starts]
    hs = h[order]
    out = {
        "cell": ucell,
        "max": np.maximum.reduceat(hs, starts),
        "n": np.add.reduceat(np.ones(len(hs), np.float32), starts),
        "multi": np.add.reduceat((nr[order] > 1).astype(np.float32), starts),
    }
    for name, mask, vals in (
        ("last", last, h),
        ("ground", cls == 2, h),
        ("bridge", cls == 17, h),
        ("inten", last, inten),
    ):
        m = mask[order]
        v = vals[order]
        if name == "last":
            out["last_max"] = np.maximum.reduceat(np.where(m, v, -1e9).astype(np.float32), starts)
        else:
            out[f"{name}_sum"] = np.add.reduceat(np.where(m, v, 0).astype(np.float32), starts)
            out[f"{name}_n"] = np.add.reduceat(m.astype(np.float32), starts)
    return out


def main():
    t0 = time.time()
    files = sorted(str(p) for p in EPT_DIR.glob("*.laz"))
    print(f"{len(files)} node files -> {NX} x {NZ} cells at {RES} m")
    size = NX * NZ
    g = {
        "max": np.full(size, -1e9, np.float32),
        "last_max": np.full(size, -1e9, np.float32),
        "n": np.zeros(size, np.float32),
        "multi": np.zeros(size, np.float32),
        "ground_sum": np.zeros(size, np.float64),
        "ground_n": np.zeros(size, np.float32),
        "bridge_sum": np.zeros(size, np.float64),
        "bridge_n": np.zeros(size, np.float32),
        "inten_sum": np.zeros(size, np.float64),
        "inten_n": np.zeros(size, np.float32),
    }
    points = 0
    with Pool(8) as pool:
        for i, r in enumerate(pool.imap_unordered(process, files, chunksize=16)):
            if r is None:
                continue
            c = r["cell"]
            np.maximum.at(g["max"], c, r["max"])
            np.maximum.at(g["last_max"], c, r["last_max"])
            for k in ("n", "multi", "ground_sum", "ground_n", "bridge_sum", "bridge_n", "inten_sum", "inten_n"):
                np.add.at(g[k], c, r[k])
            points += int(r["n"].sum())
            if i % 1000 == 0:
                print(f"  {i}/{len(files)} files, {points / 1e6:.1f} M points in extent, {time.time() - t0:.0f}s", flush=True)
    print(f"{points / 1e6:.1f} M points inside the extent ({points / (NX * NZ * RES * RES):.1f} per m2)")

    shape = (NZ, NX)
    with np.errstate(invalid="ignore", divide="ignore"):
        dsm = np.where(g["max"] > -1e8, g["max"], np.nan).reshape(shape)
        dsm_last = np.where(g["last_max"] > -1e8, g["last_max"], np.nan).reshape(shape)
        ground = (g["ground_sum"] / g["ground_n"]).astype(np.float32).reshape(shape)
        bridge = (g["bridge_sum"] / g["bridge_n"]).astype(np.float32).reshape(shape)
        multi = (g["multi"] / g["n"]).astype(np.float32).reshape(shape)
        inten = (g["inten_sum"] / g["inten_n"] / 65535.0).astype(np.float32).reshape(shape)
    count = g["n"].reshape(shape)

    # Bare earth from the official 1 m DEM, sampled bilinearly at every cell centre.
    import rasterio
    from rasterio.warp import Resampling, reproject
    from rasterio.transform import Affine

    xs = E["minX"] + (np.arange(NX) + 0.5) * RES
    zs = E["minZ"] + (np.arange(NZ) + 0.5) * RES
    gx, gz = np.meshgrid(xs, zs)
    with rasterio.open(DEM_FILE) as ds:
        ex, ny = F.local_to_crs(gx.ravel(), gz.ravel(), ds.crs)
        col = (ex - ds.transform.c) / ds.transform.a - 0.5
        row = (ny - ds.transform.f) / ds.transform.e - 0.5
        c0 = int(np.floor(col.min())) - 2
        c1 = int(np.ceil(col.max())) + 3
        r0 = int(np.floor(row.min())) - 2
        r1 = int(np.ceil(row.max())) + 3
        win = ds.read(1, window=((r0, r1), (c0, c1))).astype(np.float64)
        win[win < -1000] = np.nan
        dem_meta = {"crs": ds.crs.to_string(), "res": ds.res, "file": DEM_FILE.name}
    from scipy.ndimage import map_coordinates

    dtm = map_coordinates(win, [row - r0, col - c0], order=1, mode="nearest").astype(np.float32).reshape(shape)

    OUT.mkdir(parents=True, exist_ok=True)
    np.savez_compressed(
        OUT / "campus_05m.npz",
        dtm=dtm, dsm=dsm, dsm_last=dsm_last, ground=ground, bridge=bridge, count=count, multi=multi, intensity=inten,
    )
    meta = {
        "res": RES, "nx": NX, "nz": NZ, "x0": E["minX"], "z0": E["minZ"],
        "points": points, "dem": dem_meta,
        "lidar": "USGS 3DEP CA_AlamedaCounty_2021_B21 (EPT resource CA_AlamedaCo_3_2021)",
    }
    (OUT / "campus_05m.json").write_text(json.dumps(meta, indent=1))
    filled = np.isfinite(dsm).mean()
    gdiff = ground - dtm
    print(f"DSM coverage {filled * 100:.1f}% of cells; ground returns vs DEM: median {np.nanmedian(gdiff):+.3f} m, "
          f"90% within {np.nanpercentile(np.abs(gdiff), 90):.2f} m")
    print(f"done in {time.time() - t0:.0f}s -> {OUT / 'campus_05m.npz'}")


if __name__ == "__main__":
    main()
