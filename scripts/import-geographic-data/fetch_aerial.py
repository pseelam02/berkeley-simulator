"""Download the public-domain USGS "NAIP Plus" orthophoto for the campus extent and
resample it into the campus frame.

Writes
  scripts/.cache/aerial/naip_05m.npz         uint8 R, G, B, NIR on the 0.5 m campus grid (not committed)
  research/aerial/campus-orthophoto.jpg      natural colour, 1 m per pixel (committed, for reference)
  research/aerial/campus-false-colour.jpg    NIR-R-G, 1 m per pixel: vegetation shows red

Source: https://imagery.nationalmap.gov/arcgis/rest/services/USGSNAIPPlus/ImageServer
        (USDA National Agriculture Imagery Program via The National Map; public domain)

    python scripts/import-geographic-data/fetch_aerial.py
"""
import io
import sys
import urllib.parse
import urllib.request
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import map_coordinates

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "lib"))
import frame as F  # noqa: E402

SERVICE = "https://imagery.nationalmap.gov/arcgis/rest/services/USGSNAIPPlus/ImageServer/exportImage"
RES = 0.5
E = F.EXTENT
CRS = "EPSG:26910"


def main():
    nx = int(round((E["maxX"] - E["minX"]) / RES))
    nz = int(round((E["maxZ"] - E["minZ"]) / RES))
    xs = E["minX"] + (np.arange(nx) + 0.5) * RES
    zs = E["minZ"] + (np.arange(nz) + 0.5) * RES
    gx, gz = np.meshgrid(xs, zs)
    ex, ny = F.local_to_crs(gx.ravel(), gz.ravel(), CRS)
    pad = 4.0
    bx0, bx1 = np.floor(ex.min() - pad), np.ceil(ex.max() + pad)
    by0, by1 = np.floor(ny.min() - pad), np.ceil(ny.max() + pad)
    # Two tiles east-west keep each request under the service's 4000 px limit at 0.4 m.
    px = 0.4
    cache = F.CACHE / "aerial"
    cache.mkdir(parents=True, exist_ok=True)
    tiles = []
    n_tiles = int(np.ceil((bx1 - bx0) / px / 3800))
    edges = np.linspace(bx0, bx1, n_tiles + 1)
    for i in range(n_tiles):
        x0, x1 = edges[i], edges[i + 1]
        w = int(round((x1 - x0) / px))
        h = int(round((by1 - by0) / px))
        f = cache / f"naip_{i}.tif"
        if not f.exists():
            q = urllib.parse.urlencode({
                "bbox": f"{x0},{by0},{x1},{by1}", "bboxSR": 26910, "imageSR": 26910, "size": f"{w},{h}",
                "format": "tiff", "pixelType": "U8", "interpolation": "RSP_BilinearInterpolation", "f": "image",
            })
            req = urllib.request.Request(f"{SERVICE}?{q}", headers={"User-Agent": "campus-data-builder/1.0 (build-time imagery fetch)"})
            data = urllib.request.urlopen(req, timeout=300).read()
            f.write_bytes(data)
            print(f"  fetched tile {i}: {w} x {h} px, {len(data) / 1e6:.1f} MB")
        import rasterio

        with rasterio.open(f) as ds:
            arr = ds.read()
            print(f"  tile {i}: bands {ds.count}, size {ds.width} x {ds.height}, dtype {ds.dtypes[0]}")
        tiles.append((x0, x1, arr))

    bands = [np.zeros(nx * nz, np.float32) for _ in range(4)]
    for x0, x1, arr in tiles:
        sel = (ex >= x0) & (ex <= x1)
        h, w = arr.shape[1:]
        col = (ex[sel] - x0) / (x1 - x0) * w - 0.5
        row = (by1 - ny[sel]) / (by1 - by0) * h - 0.5
        for b in range(4):
            bands[b][sel] = map_coordinates(arr[min(b, arr.shape[0] - 1)].astype(np.float32), [row, col], order=1, mode="nearest")
    out = [np.clip(b, 0, 255).astype(np.uint8).reshape(nz, nx) for b in bands]
    np.savez_compressed(cache / "naip_05m.npz", r=out[0], g=out[1], b=out[2], nir=out[3])

    ref = F.ROOT / "research" / "aerial"
    ref.mkdir(parents=True, exist_ok=True)
    rgb = np.dstack(out[:3])
    Image.fromarray(rgb).resize((nx // 2, nz // 2), Image.LANCZOS).save(ref / "campus-orthophoto.jpg", quality=88)
    Image.fromarray(np.dstack([out[3], out[0], out[1]])).resize((nx // 2, nz // 2), Image.LANCZOS).save(ref / "campus-false-colour.jpg", quality=85)
    r = out[0].astype(np.float32)
    n = out[3].astype(np.float32)
    ndvi = (n - r) / np.maximum(n + r, 1)
    print(f"wrote research/aerial/campus-orthophoto.jpg ({nx // 2} x {nz // 2}); NDVI range {ndvi.min():.2f}..{ndvi.max():.2f}, "
          f"{(ndvi > 0.2).mean() * 100:.0f}% of the extent is vegetated")


if __name__ == "__main__":
    main()
