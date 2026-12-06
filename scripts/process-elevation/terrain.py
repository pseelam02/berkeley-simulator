"""Export the terrain the game uses.

  src/game/world/data/terrain.bin    bare-earth heights on a 2 m grid over the campus extent,
                                     little-endian int16 centimetres relative to the datum
  src/game/world/data/terrain.json   grid description, datum, and a coarse regional height grid
                                     (hills and bay shore, 150 m spacing) for the distant backdrop

Sources: USGS 3DEP 1 m DEM (CA_AlamedaCounty_2021_B21) for the campus; USGS 3DEP
elevation image service (seamless, resampled to ~60 m) for the region. Public domain.

    python scripts/process-elevation/terrain.py
"""
import json
import sys
import urllib.parse
import urllib.request
from pathlib import Path

import numpy as np
from scipy.ndimage import map_coordinates, uniform_filter

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "lib"))
import frame as F  # noqa: E402

STEP = 2.0
E = F.EXTENT
DATA = F.ROOT / "src" / "game" / "world" / "data"
REGION_HALF = 9000.0
REGION_STEP = 150.0


def regional():
    """Coarse heights for a square of REGION_HALF metres around the origin."""
    cache = F.CACHE / "dem" / "regional.tif"
    n = int(2 * REGION_HALF / REGION_STEP) + 1
    xs = -REGION_HALF + np.arange(n) * REGION_STEP
    gx, gz = np.meshgrid(xs, xs)
    lon, lat = F.local_to_lonlat(gx.ravel(), gz.ravel())
    w, s, e, nn = lon.min() - 0.01, lat.min() - 0.01, lon.max() + 0.01, lat.max() + 0.01
    if not cache.exists():
        q = urllib.parse.urlencode({
            "bbox": f"{w},{s},{e},{nn}", "bboxSR": 4326, "imageSR": 4326, "size": "720,720", "format": "tiff",
            "pixelType": "F32", "interpolation": "RSP_BilinearInterpolation", "noData": -9999, "f": "image",
        })
        url = f"https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer/exportImage?{q}"
        req = urllib.request.Request(url, headers={"User-Agent": "campus-data-builder/1.0 (build-time elevation fetch)"})
        cache.write_bytes(urllib.request.urlopen(req, timeout=300).read())
    import rasterio

    with rasterio.open(cache) as ds:
        a = ds.read(1).astype(np.float64)
        col = (lon - w) / (e - w) * ds.width - 0.5
        row = (nn - lat) / (nn - s) * ds.height - 0.5
    a[a < -100] = 0
    h = map_coordinates(a, [row, col], order=1, mode="nearest").reshape(n, n)
    return xs, h


def main():
    R = np.load(F.CACHE / "rasters" / "campus_05m.npz")
    dtm = R["dtm"].astype(np.float64)
    # Average the 0.5 m model over the 2 m footprint of each grid vertex to avoid aliasing.
    sm = uniform_filter(dtm, size=int(STEP / 0.5), mode="nearest")
    nx = int(round((E["maxX"] - E["minX"]) / STEP)) + 1
    nz = int(round((E["maxZ"] - E["minZ"]) / STEP)) + 1
    xs = E["minX"] + np.arange(nx) * STEP
    zs = E["minZ"] + np.arange(nz) * STEP
    col = (xs - E["minX"]) / 0.5 - 0.5
    row = (zs - E["minZ"]) / 0.5 - 0.5
    gc, gr = np.meshgrid(col, row)
    grid = map_coordinates(sm, [gr, gc], order=1, mode="nearest")
    # Datum: the ground at the origin (Sather Gate).
    datum = float(map_coordinates(dtm, [[(0 - E["minZ"]) / 0.5 - 0.5], [(0 - E["minX"]) / 0.5 - 0.5]], order=1)[0])
    rel = np.round((grid - datum) * 100).astype(np.int16)
    DATA.mkdir(parents=True, exist_ok=True)
    (DATA / "terrain.bin").write_bytes(rel.astype("<i2").tobytes())

    rxs, rh = regional()
    meta = {
        "x0": E["minX"], "z0": E["minZ"], "step": STEP, "nx": nx, "nz": nz,
        "datum": round(datum, 2), "unit": 0.01,
        "source": "USGS 3D Elevation Program 1 m DEM, CA_AlamedaCounty_2021_B21 (2021 LiDAR), public domain",
        "regional": {
            "x0": float(rxs[0]), "z0": float(rxs[0]), "step": REGION_STEP, "n": len(rxs),
            "source": "USGS 3DEP seamless elevation (image service), resampled",
            "data": [int(round(v - datum)) for v in rh.ravel()],
        },
    }
    (DATA / "terrain.json").write_text(json.dumps(meta))
    print(f"terrain {nx} x {nz} at {STEP} m, datum {datum:.2f} m NAVD88, relief {rel.min() / 100:.1f} .. {rel.max() / 100:.1f} m; "
          f"terrain.bin {(DATA / 'terrain.bin').stat().st_size / 1024:.0f} KB")
    print(f"regional {len(rxs)} x {len(rxs)} at {REGION_STEP} m: {rh.min():.0f} .. {rh.max():.0f} m; sea-level cells {(rh < 0.5).mean() * 100:.0f}%")


if __name__ == "__main__":
    main()
