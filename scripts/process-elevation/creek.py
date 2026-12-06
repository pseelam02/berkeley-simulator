"""Snap mapped streams to the channel the LiDAR terrain actually shows, and measure the bed.

For every open (not culverted) stream in the OpenStreetMap extract, walk along it
in 2 m steps, move each point to the lowest ground within 4 m, smooth the line,
and record the bed elevation, forced to fall monotonically downstream.

Output: research/geographic/creek-profile.json  {wayId: {name, pts: [[x, z, bedElevation], ...]}}

    python scripts/process-elevation/creek.py
"""
import json
import sys
from pathlib import Path

import numpy as np
from scipy.ndimage import minimum_filter, uniform_filter1d

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "lib"))
import frame as F  # noqa: E402

RES = 0.5
E = F.EXTENT


def main():
    dtm = np.load(F.CACHE / "rasters" / "campus_05m.npz")["dtm"]
    nz, nx = dtm.shape
    out = {}
    for f in F.load_geojson("waterways")["features"]:
        t = f["properties"]
        g = f["geometry"]
        if g["type"] != "LineString" or t.get("tunnel") or t.get("waterway") not in ("stream", "river", "ditch", "canal"):
            continue
        a = np.asarray(g["coordinates"])
        x, z = F.lonlat_to_local(a[:, 0], a[:, 1])
        seg = np.hypot(np.diff(x), np.diff(z))
        s = np.r_[0, np.cumsum(seg)]
        if s[-1] < 4:
            continue
        ss = np.arange(0, s[-1] + 0.01, 2.0)
        px, pz = np.interp(ss, s, x), np.interp(ss, s, z)
        keep = (px > E["minX"] + 6) & (px < E["maxX"] - 6) & (pz > E["minZ"] + 6) & (pz < E["maxZ"] - 6)
        if keep.sum() < 3:
            continue
        px, pz = px[keep], pz[keep]
        sx, sz, bed = [], [], []
        k = int(4 / RES)
        yy, xx = np.mgrid[-k:k + 1, -k:k + 1]
        disk = (yy * yy + xx * xx) <= k * k
        for cx, cz in zip(px, pz):
            c, r = int((cx - E["minX"]) / RES), int((cz - E["minZ"]) / RES)
            win = dtm[r - k:r + k + 1, c - k:c + k + 1]
            if win.shape != disk.shape:
                sx.append(cx); sz.append(cz); bed.append(float(dtm[min(max(r, 0), nz - 1), min(max(c, 0), nx - 1)]))
                continue
            w = np.where(disk, win, np.inf)
            rr, cc = np.unravel_index(np.argmin(w), w.shape)
            sx.append(E["minX"] + (c - k + cc + 0.5) * RES)
            sz.append(E["minZ"] + (r - k + rr + 0.5) * RES)
            bed.append(float(w[rr, cc]))
        sx = uniform_filter1d(np.array(sx), 5, mode="nearest")
        sz = uniform_filter1d(np.array(sz), 5, mode="nearest")
        bed = np.minimum.accumulate(uniform_filter1d(np.array(bed), 3, mode="nearest"))
        wid = t["@id"].replace("way/", "w")
        out[wid] = {"name": t.get("name", ""), "pts": [[round(float(a), 2), round(float(b), 2), round(float(c), 2)] for a, b, c in zip(sx, sz, bed)]}
        print(f"  {wid:12s} {t.get('name', '')[:30]:30s} {len(sx):4d} pts, bed {bed[0]:.1f} -> {bed[-1]:.1f} m, moved by up to {np.hypot(sx - px, sz - pz).max():.1f} m")
    p = F.ROOT / "research" / "geographic" / "creek-profile.json"
    p.write_text(json.dumps({"source": "OpenStreetMap stream lines snapped to the USGS 3DEP 1 m bare-earth model (2021)", "units": "metres; elevation NAVD88", "streams": out}))
    print(f"wrote {p.relative_to(F.ROOT)}")


if __name__ == "__main__":
    main()
