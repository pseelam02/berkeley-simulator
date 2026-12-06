"""Download the part of a USGS 3DEP LiDAR survey that covers the campus extent.

The survey is published on AWS as an Entwine Point Tile (EPT) octree, which lets
us fetch only the octree nodes that intersect the campus instead of the 2 GB of
full tiles. Nodes are cached in scripts/.cache/lidar/ept/ (not committed).

    python scripts/process-elevation/fetch_lidar_ept.py [--max-depth N]

Source: https://s3-us-west-2.amazonaws.com/usgs-lidar-public/CA_AlamedaCo_3_2021/ept.json
(USGS 3D Elevation Program, CA_AlamedaCounty_2021_B21, public domain)
"""
import argparse
import json
import sys
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "lib"))
import frame as F  # noqa: E402

BASE = "https://s3-us-west-2.amazonaws.com/usgs-lidar-public/CA_AlamedaCo_3_2021"
OUT = F.CACHE / "lidar" / "ept"
UA = {"User-Agent": "campus-data-builder/1.0 (build-time lidar fetch)"}


def get(url, tries=5):
    last = None
    for _ in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=120) as r:
                return r.read()
        except Exception as err:  # noqa: BLE001
            last = err
    raise RuntimeError(f"{url}: {last}")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--max-depth", type=int, default=99)
    ap.add_argument("--pad", type=float, default=15.0, help="metres added around the extent")
    args = ap.parse_args()
    OUT.mkdir(parents=True, exist_ok=True)
    ept = json.loads(get(f"{BASE}/ept.json"))
    (OUT.parent / "ept.json").write_text(json.dumps(ept))
    bx0, by0, bz0, bx1, by1, bz1 = ept["bounds"]

    # Campus extent -> a box in the survey's coordinate system (Web Mercator).
    e = F.EXTENT
    xs = np.array([e["minX"] - args.pad, e["maxX"] + args.pad, e["minX"] - args.pad, e["maxX"] + args.pad])
    zs = np.array([e["minZ"] - args.pad, e["minZ"] - args.pad, e["maxZ"] + args.pad, e["maxZ"] + args.pad])
    mx, my = F.local_to_crs(xs, zs, "EPSG:3857")
    q = (mx.min(), my.min(), mx.max(), my.max())
    print(f"query box (EPSG:3857): {q[0]:.0f},{q[1]:.0f} .. {q[2]:.0f},{q[3]:.0f}")

    def node_bounds(d, x, y, z):
        s = (bx1 - bx0) / (1 << d)
        return bx0 + x * s, by0 + y * s, bx0 + (x + 1) * s, by0 + (y + 1) * s

    def hits(d, x, y, z):
        nx0, ny0, nx1, ny1 = node_bounds(d, x, y, z)
        return nx0 <= q[2] and nx1 >= q[0] and ny0 <= q[3] and ny1 >= q[1]

    hier_cache = OUT.parent / "ept-hierarchy"
    hier_cache.mkdir(exist_ok=True)

    def load_hier(key):
        f = hier_cache / f"{key}.json"
        if not f.exists():
            f.write_bytes(get(f"{BASE}/ept-hierarchy/{key}.json"))
        return json.loads(f.read_text())

    nodes = {}
    stack = [("0-0-0-0", load_hier("0-0-0-0"))]
    seen = set()
    while stack:
        key, hier = stack.pop()
        if key in seen:
            continue
        seen.add(key)
        count = hier.get(key)
        if count is None:
            continue
        d, x, y, z = (int(v) for v in key.split("-"))
        if not hits(d, x, y, z) or d > args.max_depth:
            continue
        if count == -1:
            sub = load_hier(key)
            stack.append((key, sub))
            seen.discard(key)
            continue
        if count > 0:
            nodes[key] = count
        for i in range(8):
            child = f"{d + 1}-{2 * x + (i & 1)}-{2 * y + ((i >> 1) & 1)}-{2 * z + ((i >> 2) & 1)}"
            if child in hier:
                stack.append((child, hier))
    total = sum(nodes.values())
    depths = {}
    for k, c in nodes.items():
        depths[int(k.split("-")[0])] = depths.get(int(k.split("-")[0]), 0) + c
    print(f"{len(nodes)} nodes, {total / 1e6:.1f} M points (before clipping). Points by depth: {dict(sorted(depths.items()))}")

    todo = [k for k in nodes if not (OUT / f"{k}.laz").exists()]
    print(f"downloading {len(todo)} nodes ({len(nodes) - len(todo)} cached)")

    def fetch(key):
        data = get(f"{BASE}/ept-data/{key}.laz")
        tmp = OUT / f"{key}.laz.part"
        tmp.write_bytes(data)
        tmp.rename(OUT / f"{key}.laz")
        return len(data)

    done = 0
    size = 0
    with ThreadPoolExecutor(max_workers=24) as pool:
        for n in pool.map(fetch, todo):
            done += 1
            size += n
            if done % 200 == 0 or done == len(todo):
                print(f"  {done}/{len(todo)}  {size / 1e6:.0f} MB", flush=True)
    (OUT.parent / "ept-nodes.json").write_text(json.dumps(nodes))
    print("done")


if __name__ == "__main__":
    main()
