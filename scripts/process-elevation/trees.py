"""Find individual trees in the LiDAR canopy model.

A tree is a local maximum of the canopy height model (surface minus bare earth)
that is vegetation: laser pulses pass through it (several returns per pulse)
and it is green in the near-infrared orthophoto. For each tree we record its
position, height, crown radius and how pointed the crown is (conifers are
cones, broadleaf trees are domes).

Output: research/geographic/trees-lidar.json   [[x, z, height, crownRadius, fullness], ...]
        research/terrain/processed/trees.jpg   QA image

    python scripts/process-elevation/trees.py
"""
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as ndi

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "lib"))
import frame as F  # noqa: E402

RES = 0.5
E = F.EXTENT
MIN_HEIGHT = 3.0


def building_mask(shape, grow=2):
    im = Image.new("L", (shape[1], shape[0]), 0)
    d = ImageDraw.Draw(im)
    for f in F.load_geojson("building-footprints")["features"]:
        t = f["properties"]
        if t.get("building") in ("no", "roof"):
            continue
        for outer, holes in F.rings_local(f["geometry"]):
            d.polygon([((x - E["minX"]) / RES, (z - E["minZ"]) / RES) for x, z in outer], fill=1)
            for h in holes:
                d.polygon([((x - E["minX"]) / RES, (z - E["minZ"]) / RES) for x, z in h], fill=0)
    return ndi.binary_dilation(np.asarray(im, bool), iterations=grow)


def main():
    R = np.load(F.CACHE / "rasters" / "campus_05m.npz")
    A = np.load(F.CACHE / "aerial" / "naip_05m.npz")
    dtm = R["dtm"]
    dsm = np.where(np.isfinite(R["dsm"]), R["dsm"], dtm)
    multi = np.nan_to_num(R["multi"])
    chm = np.clip(dsm - dtm, 0, 80)
    ndvi = (A["nir"].astype(np.float32) - A["r"]) / np.maximum(A["nir"].astype(np.float32) + A["r"], 1)

    bmask = building_mask(chm.shape)
    # Vegetation evidence, smoothed over about 2 m so single cells do not decide.
    veg = (ndi.uniform_filter(multi, 5) > 0.16) | (ndi.uniform_filter(ndvi, 5) > 0.12)
    canopy = np.where(veg & ~bmask, chm, 0)
    canopy = ndi.median_filter(canopy, 3)
    smooth = ndi.gaussian_filter(canopy, 1.6)

    # Candidate tops: local maxima within a 3 m window.
    peaks = (smooth == ndi.maximum_filter(smooth, size=7)) & (smooth >= MIN_HEIGHT)
    rr, cc = np.nonzero(peaks)
    hh = canopy[rr, cc]
    hs = smooth[rr, cc]
    order = np.argsort(-hs)
    taken = np.zeros(chm.shape, bool)
    trees = []
    yy, xx = np.mgrid[-16:17, -16:17]
    for i in order:
        r, c = int(rr[i]), int(cc[i])
        if taken[r, c]:
            continue
        h = float(max(hh[i], hs[i]))
        # Crowns get wider with height; suppress lesser peaks inside this tree's own crown.
        sup = float(np.clip(1.2 + 0.105 * h, 1.6, 6.0))
        k = int(np.ceil(sup / RES))
        r0, r1, c0, c1 = max(0, r - k), min(chm.shape[0], r + k + 1), max(0, c - k), min(chm.shape[1], c + k + 1)
        disk = (yy[16 - (r - r0):16 + (r1 - r), 16 - (c - c0):16 + (c1 - c)] ** 2 + xx[16 - (r - r0):16 + (r1 - r), 16 - (c - c0):16 + (c1 - c)] ** 2) <= k * k
        taken[r0:r1, c0:c1] |= disk

        # Crown radius: walk outwards in 12 directions until the canopy falls away or rises again.
        radii = []
        for a in np.linspace(0, 2 * np.pi, 12, endpoint=False):
            last = smooth[r, c]
            dist = 0.0
            for step in range(1, 28):
                rr2, cc2 = int(round(r + np.sin(a) * step)), int(round(c + np.cos(a) * step))
                if rr2 < 0 or cc2 < 0 or rr2 >= chm.shape[0] or cc2 >= chm.shape[1]:
                    break
                v = smooth[rr2, cc2]
                if v < 0.45 * h or v < 1.5 or v > last + 0.6:
                    break
                last = min(last, v)
                dist = step * RES
            radii.append(dist)
        radius = float(np.clip(np.median(radii), 0.8, 12.0))
        # Fullness: mean canopy height inside the crown relative to the top. Cones ~0.5-0.65, domes ~0.75+.
        kk = max(1, int(round(radius / RES)))
        r0, r1, c0, c1 = max(0, r - kk), min(chm.shape[0], r + kk + 1), max(0, c - kk), min(chm.shape[1], c + kk + 1)
        win = canopy[r0:r1, c0:c1]
        ys, xs = np.mgrid[r0 - r:r1 - r, c0 - c:c1 - c]
        inside = (ys * ys + xs * xs) <= kk * kk
        fullness = float(np.clip(win[inside].mean() / max(h, 0.1), 0, 1))
        x = E["minX"] + (c + 0.5) * RES
        z = E["minZ"] + (r + 0.5) * RES
        trees.append([round(x, 1), round(z, 1), round(h, 1), round(radius, 1), round(fullness, 2)])

    # Where crowns touch, the walk outwards runs on into the neighbour. A crown cannot be wider
    # than about 0.6 of the distance to the nearest other tree top.
    from scipy.spatial import cKDTree

    xy = np.array([[t[0], t[1]] for t in trees])
    dist, _ = cKDTree(xy).query(xy, k=2)
    for t, d in zip(trees, dist[:, 1]):
        t[3] = round(float(np.clip(min(t[3], 0.62 * d), 0.8, 12.0)), 1)

    out = F.ROOT / "research" / "geographic" / "trees-lidar.json"
    out.write_text(json.dumps({
        "source": "Local maxima of the canopy height model from USGS 3DEP LiDAR CA_AlamedaCounty_2021_B21 (July 2021), vegetation confirmed by multi-return fraction and NAIP NDVI.",
        "fields": ["x", "z", "height_m", "crown_radius_m", "fullness (mean canopy height in crown / top height)"],
        "trees": trees,
    }))
    hts = np.array([t[2] for t in trees])
    print(f"{len(trees)} trees; height median {np.median(hts):.1f} m, 90th percentile {np.percentile(hts, 90):.1f} m, tallest {hts.max():.1f} m")
    print(f"wrote {out.relative_to(F.ROOT)} ({out.stat().st_size / 1024:.0f} KB)")

    # QA image at 1 m: canopy height in green, tree tops as dots sized by crown.
    g = np.clip(canopy[::2, ::2] / 40.0, 0, 1)
    img = np.dstack([g * 60, 40 + g * 200, g * 60]).astype(np.uint8)
    im = Image.fromarray(img)
    d = ImageDraw.Draw(im)
    for x, z, h, r, f in trees:
        px, pz = (x - E["minX"]), (z - E["minZ"])
        col = (255, 235, 59) if f >= 0.66 else (255, 87, 34)
        d.ellipse([px - 1.5, pz - 1.5, px + 1.5, pz + 1.5], fill=col)
    im.save(F.ROOT / "research" / "terrain" / "processed" / "trees.jpg", quality=88)


if __name__ == "__main__":
    main()
