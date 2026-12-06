"""Measure real dimensions from the LiDAR data. All positions are in the campus frame;
heights are printed relative to the datum (the ground at Sather Gate) unless noted.

  profile X0,Z0,X1,Z1 [STEP]     ground and first-surface heights along a line
  box X0,Z0,X1,Z1                statistics of ground and surface inside a rectangle
  section X0,Z0,X1,Z1 HALFWIDTH OUT.png [YMIN YMAX]
                                 an elevation drawing: every LiDAR return within HALFWIDTH of the
                                 line, plotted as distance along the line against height
  plan X0,Z0,X1,Z1 OUT.png [YMIN YMAX]
                                 a plan drawing of the returns in a rectangle, coloured by height

    python scripts/process-elevation/measure.py profile 0,40,0,-40 2
"""
import json
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "lib"))
import frame as F  # noqa: E402

RES = 0.5
E = F.EXTENT


def rasters():
    R = np.load(F.CACHE / "rasters" / "campus_05m.npz")
    meta = json.loads((F.ROOT / "src/game/world/data/terrain.json").read_text())
    return R["dtm"], np.where(np.isfinite(R["dsm"]), R["dsm"], R["dtm"]), meta["datum"]


def at(grid, x, z):
    c = np.clip(((np.asarray(x) - E["minX"]) / RES).astype(int), 0, grid.shape[1] - 1)
    r = np.clip(((np.asarray(z) - E["minZ"]) / RES).astype(int), 0, grid.shape[0] - 1)
    return grid[r, c]


def points_in(x0, z0, x1, z1, pad=0.0):
    """All LiDAR returns whose campus-frame position is inside the rectangle (x, z, elevation, class)."""
    import laspy
    from pyproj import Transformer

    ept = json.loads((F.CACHE / "lidar" / "ept.json").read_text())
    nodes = json.loads((F.CACHE / "lidar" / "ept-nodes.json").read_text())
    bx0, by0, bz0, bx1, by1, bz1 = ept["bounds"]
    lo_x, hi_x = min(x0, x1) - pad, max(x0, x1) + pad
    lo_z, hi_z = min(z0, z1) - pad, max(z0, z1) + pad
    cx = np.array([lo_x, hi_x, lo_x, hi_x])
    cz = np.array([lo_z, lo_z, hi_z, hi_z])
    mx, my = F.local_to_crs(cx, cz, "EPSG:3857")
    q = (mx.min(), my.min(), mx.max(), my.max())
    t = Transformer.from_crs("EPSG:3857", "EPSG:4269", always_xy=True)
    out = []
    for key in nodes:
        d, ix, iy, iz = (int(v) for v in key.split("-"))
        s = (bx1 - bx0) / (1 << d)
        if bx0 + ix * s > q[2] or bx0 + (ix + 1) * s < q[0] or by0 + iy * s > q[3] or by0 + (iy + 1) * s < q[1]:
            continue
        las = laspy.read(F.CACHE / "lidar" / "ept" / f"{key}.laz")
        if len(las.points) == 0:
            continue
        lon, lat = t.transform(np.asarray(las.x), np.asarray(las.y))
        x, z = F.nad83_lonlat_to_local(lon, lat)
        cls = np.asarray(las.classification)
        keep = (x >= lo_x) & (x <= hi_x) & (z >= lo_z) & (z <= hi_z) & (cls != 7) & (cls != 18)
        if keep.any():
            out.append(np.column_stack([x[keep], z[keep], np.asarray(las.z)[keep], cls[keep]]))
    return np.vstack(out) if out else np.zeros((0, 4))


def main():
    cmd = sys.argv[1]
    x0, z0, x1, z1 = (float(v) for v in sys.argv[2].split(","))
    if cmd == "profile":
        dtm, dsm, datum = rasters()
        step = float(sys.argv[3]) if len(sys.argv) > 3 else 2.0
        n = int(np.hypot(x1 - x0, z1 - z0) / step) + 1
        xs, zs = np.linspace(x0, x1, n), np.linspace(z0, z1, n)
        g, s = at(dtm, xs, zs) - datum, at(dsm, xs, zs) - datum
        print("   dist      x       z   ground  surface  above")
        for k in range(n):
            print(f"{k * step:7.1f} {xs[k]:7.1f} {zs[k]:7.1f} {g[k]:8.2f} {s[k]:8.2f} {s[k] - g[k]:6.1f}")
    elif cmd == "box":
        dtm, dsm, datum = rasters()
        c0, c1 = sorted([int((x0 - E["minX"]) / RES), int((x1 - E["minX"]) / RES)])
        r0, r1 = sorted([int((z0 - E["minZ"]) / RES), int((z1 - E["minZ"]) / RES)])
        g, s = dtm[r0:r1 + 1, c0:c1 + 1] - datum, dsm[r0:r1 + 1, c0:c1 + 1] - datum
        pc = lambda a: " ".join(f"{v:7.2f}" for v in np.percentile(a, [0, 5, 25, 50, 75, 95, 100]))
        print("percentiles   min      5%     25%     50%     75%     95%     max")
        print("ground    ", pc(g))
        print("surface   ", pc(s))
        print("above     ", pc(s - g))
    elif cmd in ("section", "plan"):
        from PIL import Image, ImageDraw, ImageFont

        _, _, datum = rasters()
        if cmd == "section":
            half = float(sys.argv[3])
            out = sys.argv[4]
            rest = sys.argv[5:]
            length = float(np.hypot(x1 - x0, z1 - z0))
            ux, uz = (x1 - x0) / length, (z1 - z0) / length
            pts = points_in(x0, z0, x1, z1, pad=half + 1)
            along = (pts[:, 0] - x0) * ux + (pts[:, 1] - z0) * uz
            across = -(pts[:, 0] - x0) * uz + (pts[:, 1] - z0) * ux
            keep = (along >= 0) & (along <= length) & (np.abs(across) <= half)
            a, h, depth = along[keep], pts[keep, 2] - datum, across[keep]
            horiz = length
        else:
            out = sys.argv[3]
            rest = sys.argv[4:]
            pts = points_in(x0, z0, x1, z1)
            a, h, depth = pts[:, 0] - min(x0, x1), pts[:, 2] - datum, pts[:, 1] - min(z0, z1)
            horiz = abs(x1 - x0)
        if len(h) == 0:
            print("no points")
            return
        ymin = float(rest[0]) if len(rest) > 0 else float(np.floor(np.percentile(h, 0.2) - 1))
        ymax = float(rest[1]) if len(rest) > 1 else float(np.ceil(np.percentile(h, 99.9) + 1))
        if cmd == "section":
            vert = ymax - ymin
            scale = min(1500 / horiz, 1000 / vert, 40)
            W, H = int(horiz * scale) + 70, int(vert * scale) + 40
            im = Image.new("RGB", (W, H), "#0d1117")
            px = (60 + a * scale).astype(int)
            py = (H - 25 - (h - ymin) * scale).astype(int)
            ok = (px >= 0) & (px < W) & (py >= 0) & (py < H)
            arr = np.asarray(im).copy()
            # Nearer returns brighter, so the facade in front reads over what is behind it.
            shade = np.clip(255 - (depth - depth.min()) / max(1e-6, np.ptp(depth)) * 150, 90, 255).astype(np.uint8)
            order = np.argsort(-depth[ok])
            arr[py[ok][order], px[ok][order]] = np.column_stack([shade[ok][order], shade[ok][order], (shade[ok][order] * 0.8).astype(np.uint8)])
            im = Image.fromarray(arr)
            d = ImageDraw.Draw(im)
            font = ImageFont.load_default(size=11)
            tick = 1 if vert < 20 else 2 if vert < 45 else 5 if vert < 120 else 10
            for y in np.arange(np.ceil(ymin / tick) * tick, ymax + 0.01, tick):
                yy = H - 25 - (y - ymin) * scale
                d.line([(55, yy), (W, yy)], fill="#2a3340")
                d.text((4, yy - 6), f"{y:6.1f}", fill="#9fb3c8", font=font)
            xt = 1 if horiz < 25 else 5 if horiz < 120 else 10
            for xx in np.arange(0, horiz + 0.01, xt):
                d.line([(60 + xx * scale, H - 25), (60 + xx * scale, H - 20)], fill="#9fb3c8")
                d.text((60 + xx * scale - 6, H - 18), f"{xx:.0f}", fill="#9fb3c8", font=font)
            im.save(out)
            print(f"{len(h)} returns; height range {h.min():.2f} .. {h.max():.2f} m above datum; wrote {out} ({W} x {H}, {scale:.1f} px/m)")
        else:
            depth_m = abs(z1 - z0)
            scale = min(1400 / horiz, 1000 / depth_m, 40)
            W, H = int(horiz * scale) + 1, int(depth_m * scale) + 1
            top = np.full((H, W), -1e9)
            px = np.clip((a * scale).astype(int), 0, W - 1)
            py = np.clip((depth * scale).astype(int), 0, H - 1)
            np.maximum.at(top, (py, px), h)
            t = np.clip((top - ymin) / (ymax - ymin), 0, 1)
            rgb = np.stack([np.interp(t, [0, 0.33, 0.66, 1], c) for c in ([20, 40, 230, 255], [30, 150, 210, 255], [80, 150, 60, 255])], axis=2)
            rgb[top < -1e8] = (8, 10, 14)
            Image.fromarray(rgb.astype(np.uint8)).save(out)
            print(f"{len(h)} returns; height range {h.min():.2f} .. {h.max():.2f}; wrote {out} ({W} x {H}, {scale:.1f} px/m, colour {ymin}..{ymax} m)")


if __name__ == "__main__":
    main()
