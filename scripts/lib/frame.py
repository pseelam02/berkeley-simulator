"""The campus frame (Python side). Mirrors scripts/lib/frame.mjs; both read shared/frame.json.

  +x = campus east (true east rotated rotationDeg counter-clockwise)
  -z = campus north
  origin = Sather Gate, metres on a local tangent plane.
"""
import json
import math
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[2]
FRAME = json.loads((ROOT / "shared" / "frame.json").read_text())
LAT0 = FRAME["origin"]["lat"]
LON0 = FRAME["origin"]["lon"]
EXTENT = FRAME["extent"]
CACHE = ROOT / "scripts" / ".cache"

_PHI = math.radians(LAT0)
M_PER_DEG_LAT = 111132.92 - 559.82 * math.cos(2 * _PHI) + 1.175 * math.cos(4 * _PHI)
M_PER_DEG_LON = 111412.84 * math.cos(_PHI) - 93.5 * math.cos(3 * _PHI)
_ROT = math.radians(FRAME["rotationDeg"])
_C = math.cos(_ROT)
_S = math.sin(_ROT)


def lonlat_to_local(lon, lat):
    """(lon, lat) degrees -> (x, z) metres. Accepts scalars or numpy arrays."""
    e = (np.asarray(lon, dtype=np.float64) - LON0) * M_PER_DEG_LON
    n = (np.asarray(lat, dtype=np.float64) - LAT0) * M_PER_DEG_LAT
    return e * _C + n * _S, -(-e * _S + n * _C)


def local_to_lonlat(x, z):
    x = np.asarray(x, dtype=np.float64)
    n = -np.asarray(z, dtype=np.float64)
    e = x * _C - n * _S
    nn = x * _S + n * _C
    return LON0 + e / M_PER_DEG_LON, LAT0 + nn / M_PER_DEG_LAT


# USGS data is referenced to NAD83(2011); the frame follows OpenStreetMap (WGS84).
# Around Berkeley the two differ by about 1.5 m, which matters at building scale.
NAD83_DX = FRAME["nad83ToFrame"]["dx"]
NAD83_DZ = FRAME["nad83ToFrame"]["dz"]


def nad83_lonlat_to_local(lon, lat):
    x, z = lonlat_to_local(lon, lat)
    return x + NAD83_DX, z + NAD83_DZ


def local_to_crs(x, z, crs):
    """Campus frame -> projected coordinates in a NAD83-based `crs` (for sampling rasters)."""
    from pyproj import Transformer

    lon, lat = local_to_lonlat(np.asarray(x, dtype=np.float64) - NAD83_DX, np.asarray(z, dtype=np.float64) - NAD83_DZ)
    t = Transformer.from_crs("EPSG:4269", crs, always_xy=True)
    return t.transform(lon, lat)


def crs_to_local(ex, ny, crs):
    """Projected coordinates in a NAD83-based `crs` -> campus frame."""
    from pyproj import Transformer

    t = Transformer.from_crs(crs, "EPSG:4269", always_xy=True)
    lon, lat = t.transform(ex, ny)
    return nad83_lonlat_to_local(lon, lat)


def fit_affine_to_local(crs, bounds_crs):
    """Least-squares affine map from `crs` coordinates to the campus frame over a box.

    Returns (A 2x3, max_residual_m). Projections are smooth, so over a couple of
    kilometres the affine fit is exact to millimetres and far faster than
    projecting a hundred million LiDAR points one by one.
    """
    x0, y0, x1, y1 = bounds_crs
    gx, gy = np.meshgrid(np.linspace(x0, x1, 25), np.linspace(y0, y1, 25))
    lx, lz = crs_to_local(gx.ravel(), gy.ravel(), crs)
    m = np.column_stack([gx.ravel(), gy.ravel(), np.ones(gx.size)])
    ax, *_ = np.linalg.lstsq(m, lx, rcond=None)
    az, *_ = np.linalg.lstsq(m, lz, rcond=None)
    res = np.hypot(m @ ax - lx, m @ az - lz).max()
    return np.vstack([ax, az]), float(res)


def load_geojson(name):
    return json.loads((ROOT / "research" / "geographic" / f"{name}.geojson").read_text())


def rings_local(geometry):
    """Yield (outer, holes) rings of a Polygon/MultiPolygon geometry in the campus frame."""
    polys = geometry["coordinates"] if geometry["type"] == "MultiPolygon" else [geometry["coordinates"]]
    if geometry["type"] not in ("Polygon", "MultiPolygon"):
        return
    for poly in polys:
        out = []
        for ring in poly:
            a = np.asarray(ring, dtype=np.float64)
            x, z = lonlat_to_local(a[:, 0], a[:, 1])
            out.append(np.column_stack([x, z]))
        yield out[0], out[1:]
