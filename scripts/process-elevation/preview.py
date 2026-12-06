"""Write small preview images of the campus rasters to research/terrain/processed/.

    python scripts/process-elevation/preview.py [--outlines]
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "lib"))
import frame as F  # noqa: E402

R = np.load(F.CACHE / "rasters" / "campus_05m.npz")
OUT = F.ROOT / "research" / "terrain" / "processed"
OUT.mkdir(parents=True, exist_ok=True)
E = F.EXTENT


def half(a):
    """0.5 m -> 1 m by averaging 2x2 blocks (NaN-aware)."""
    a = a[: a.shape[0] // 2 * 2, : a.shape[1] // 2 * 2]
    return np.nanmean(a.reshape(a.shape[0] // 2, 2, a.shape[1] // 2, 2), axis=(1, 3))


def ramp(t, stops):
    t = np.clip(t, 0, 1)
    out = np.zeros(t.shape + (3,), np.float32)
    pos = np.linspace(0, 1, len(stops))
    for c in range(3):
        out[..., c] = np.interp(t, pos, [s[c] for s in stops])
    return out


def hillshade(z, az=315, alt=45, cell=1.0, exaggerate=1.5):
    gy, gx = np.gradient(z * exaggerate, cell)
    slope = np.pi / 2 - np.arctan(np.hypot(gx, gy))
    aspect = np.arctan2(-gx, gy)
    a = np.radians(360 - az + 90)
    h = np.radians(alt)
    return np.clip(np.sin(h) * np.sin(slope) + np.cos(h) * np.cos(slope) * np.cos(a - aspect), 0, 1)


def outlines(im, colour=(255, 255, 255)):
    d = ImageDraw.Draw(im)
    for f in F.load_geojson("building-footprints")["features"]:
        for outer, holes in F.rings_local(f["geometry"]):
            for ring in [outer, *holes]:
                d.line([((x - E["minX"]), (z - E["minZ"])) for x, z in ring] + [((ring[0][0] - E["minX"]), (ring[0][1] - E["minZ"]))], fill=colour, width=1)
    return im


def save(name, rgb, with_outlines=False):
    im = Image.fromarray((np.clip(rgb, 0, 1) * 255).astype(np.uint8))
    if with_outlines:
        im = outlines(im)
    im.save(OUT / name, quality=90)
    print("wrote", (OUT / name).relative_to(F.ROOT), im.size)


def main():
    want_outlines = "--outlines" in sys.argv
    with np.errstate(all="ignore"):
        dtm = half(R["dtm"])
        dsm = half(np.where(np.isfinite(R["dsm"]), R["dsm"], R["dtm"]))
        ndsm = np.maximum(dsm - dtm, 0)
        multi = np.nan_to_num(half(R["multi"]))
        inten = np.nan_to_num(half(R["intensity"]))
    terrain = [(0.20, 0.42, 0.30), (0.55, 0.70, 0.40), (0.90, 0.85, 0.55), (0.75, 0.55, 0.35), (0.95, 0.95, 0.95)]
    lo, hi = np.nanpercentile(dtm, [0.5, 99.5])
    shade = hillshade(dtm)
    save("dtm-hillshade.jpg", ramp((dtm - lo) / (hi - lo), terrain) * (0.35 + 0.75 * shade[..., None]), want_outlines)
    heat = [(0.05, 0.05, 0.10), (0.15, 0.25, 0.55), (0.15, 0.60, 0.55), (0.75, 0.80, 0.25), (0.95, 0.55, 0.15), (0.95, 0.95, 0.95)]
    save("ndsm-height-above-ground.jpg", ramp(ndsm / 45.0, heat) * (0.55 + 0.45 * hillshade(dsm, exaggerate=1.0)[..., None]), want_outlines)
    save("lidar-intensity.jpg", np.repeat((inten ** 0.8)[..., None] * 1.6, 3, axis=2))
    veg = np.clip(multi * 1.6, 0, 1)
    save("multi-return-fraction.jpg", np.stack([0.1 + 0.2 * veg, 0.1 + 0.85 * veg, 0.1 + 0.2 * veg], axis=2))
    print(f"elevation range {np.nanmin(dtm):.1f} .. {np.nanmax(dtm):.1f} m NAVD88; origin {dtm[int(-E['minZ']), int(-E['minX'])]:.2f} m")


if __name__ == "__main__":
    main()
