"""Measure every building footprint against the LiDAR surface model.

For each OpenStreetMap footprint inside the campus extent this script

  1. checks registration: how well the footprint lines up with the solid,
     elevated surfaces the LiDAR saw (a global shift and a per-building score);
  2. measures the ground the building stands on (lowest and highest adjacent grade);
  3. segments the roof into continuous surfaces ("parts"), each either flat
     (one level) or pitched (eave, ridge and pitch), with outlines snapped to
     the building's own axes.

Output: research/geographic/building-massing.json (committed), plus a QA image
research/terrain/processed/building-parts.jpg.

    python scripts/process-elevation/buildings.py [--only w24025028,r21101411] [--debug]

Heights are metres NAVD88. LiDAR: USGS 3DEP CA_AlamedaCounty_2021_B21 (flown 2021).
Buildings newer than the survey have no roof surface in it and are flagged.
"""
import json
import math
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as ndi
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from shapely.geometry import MultiPolygon, Polygon, shape
from shapely.ops import unary_union

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "lib"))
import frame as F  # noqa: E402

RES = 0.5
E = F.EXTENT
X0, Z0 = E["minX"], E["minZ"]
OUT_JSON = F.ROOT / "research" / "geographic" / "building-massing.json"
OUT_IMG = F.ROOT / "research" / "terrain" / "processed" / "building-parts.jpg"

STEP = 0.5  # height jump between neighbouring cells that separates two roof surfaces (m)
MIN_PART = 14.0  # m2; smaller roof fragments are merged into their neighbours
MAX_PARTS = 14


def px(pts):
    """World (x, z) -> raster (col, row) floats."""
    a = np.asarray(pts, dtype=np.float64)
    return np.column_stack([(a[:, 0] - X0) / RES, (a[:, 1] - Z0) / RES])


def rasterize(outer, holes, c0, r0, w, h):
    im = Image.new("L", (w, h), 0)
    d = ImageDraw.Draw(im)
    d.polygon([(float(c - c0), float(r - r0)) for c, r in px(outer)], fill=1)
    for hole in holes:
        d.polygon([(float(c - c0), float(r - r0)) for c, r in px(hole)], fill=0)
    return np.asarray(im, dtype=bool)


def principal_angle(ring):
    """Dominant wall direction of a footprint, radians in [0, pi/2)."""
    a = np.asarray(ring)
    d = np.roll(a, -1, axis=0) - a
    length = np.hypot(d[:, 0], d[:, 1])
    ang = np.arctan2(d[:, 1], d[:, 0]) % (math.pi / 2)
    # Length-weighted circular mean on the 90-degree circle.
    s = (length * np.sin(4 * ang)).sum()
    c = (length * np.cos(4 * ang)).sum()
    return (math.atan2(s, c) / 4) % (math.pi / 2)


def regularize(poly, theta, tol_deg=14.0, min_edge=1.2):
    """Snap a polygon's edges to the directions theta and theta + 90 degrees."""

    def fix_ring(coords):
        pts = np.asarray(coords[:-1], dtype=np.float64)
        n = len(pts)
        if n < 4:
            return None
        lines = []  # (point on line, unit direction)
        for i in range(n):
            a, b = pts[i], pts[(i + 1) % n]
            d = b - a
            length = float(np.hypot(*d))
            if length < 1e-6:
                continue
            ang = math.atan2(d[1], d[0])
            rel = (ang - theta) % (math.pi / 2)
            off = rel if rel < math.pi / 4 else rel - math.pi / 2
            if abs(math.degrees(off)) <= tol_deg and length >= min_edge:
                ang -= off
            u = np.array([math.cos(ang), math.sin(ang)])
            lines.append(((a + b) / 2, u, length))
        if len(lines) < 3:
            return None
        out = []
        m = len(lines)
        for i in range(m):
            p1, u1, _ = lines[i]
            p2, u2, _ = lines[(i + 1) % m]
            cross = u1[0] * u2[1] - u1[1] * u2[0]
            if abs(cross) < 0.05:
                # Nearly parallel neighbours: join them with a short perpendicular jog.
                mid = (p1 + p2) / 2
                out.append(p1 + u1 * np.dot(mid - p1, u1))
                out.append(p2 + u2 * np.dot(mid - p2, u2))
            else:
                t = ((p2[0] - p1[0]) * u2[1] - (p2[1] - p1[1]) * u2[0]) / cross
                out.append(p1 + u1 * t)
        return out

    try:
        ext = fix_ring(list(poly.exterior.coords))
        if ext is None:
            return poly
        holes = [h for h in (fix_ring(list(r.coords)) for r in poly.interiors) if h is not None]
        q = Polygon(ext, holes)
        if not q.is_valid:
            q = q.buffer(0)
        if q.is_empty or q.area < 0.5 * poly.area or q.area > 1.6 * poly.area:
            return poly
        return q
    except Exception:  # noqa: BLE001
        return poly


def segment(z, mask):
    """Label cells of `mask` into surfaces that are continuous in height."""
    h, w = z.shape
    idx = np.arange(h * w).reshape(h, w)
    pairs_a, pairs_b = [], []
    for da, db in (((slice(None), slice(0, -1)), (slice(None), slice(1, None))), ((slice(0, -1), slice(None)), (slice(1, None), slice(None)))):
        ok = mask[da] & mask[db] & (np.abs(z[da] - z[db]) < STEP)
        pairs_a.append(idx[da][ok])
        pairs_b.append(idx[db][ok])
    a = np.concatenate(pairs_a)
    b = np.concatenate(pairs_b)
    graph = coo_matrix((np.ones(len(a), np.int8), (a, b)), shape=(h * w, h * w))
    _, labels = connected_components(graph, directed=False)
    labels = labels.reshape(h, w) + 1
    labels[~mask] = 0
    return labels


def merge_small(labels, mask, min_cells):
    """Give cells of small regions the label of the nearest large region."""
    ids, counts = np.unique(labels[mask], return_counts=True)
    big = set(ids[counts >= min_cells].tolist())
    if not big:
        big = {int(ids[np.argmax(counts)])}
    keep = np.isin(labels, list(big))
    _, (ir, ic) = ndi.distance_transform_edt(~keep, return_indices=True)
    out = labels[ir, ic]
    out[~mask] = 0
    return out


def main():
    args = sys.argv[1:]
    only = None
    if "--only" in args:
        only = set(args[args.index("--only") + 1].split(","))
    R = np.load(F.CACHE / "rasters" / "campus_05m.npz")
    dtm = R["dtm"]
    dsm = R["dsm"]
    multi = np.nan_to_num(R["multi"], nan=1.0)
    count = R["count"]
    NZ, NX = dtm.shape
    ndsm = np.where(np.isfinite(dsm), dsm, dtm) - dtm
    solid = (ndsm > 2.5) & (multi < 0.3)

    feats = F.load_geojson("building-footprints")["features"]
    buildings = []
    for f in feats:
        t = f["properties"]
        if t.get("building") in ("no", "roof") or t.get("location") == "underground":
            continue
        try:
            if t.get("layer") is not None and float(t["layer"]) < 0:
                continue
        except ValueError:
            pass
        for k, (outer, holes) in enumerate(F.rings_local(f["geometry"])):
            if outer[:, 0].max() < E["minX"] or outer[:, 0].min() > E["maxX"] or outer[:, 1].max() < E["minZ"] or outer[:, 1].min() > E["maxZ"]:
                continue
            osm_id = t["@id"].replace("way/", "w").replace("relation/", "r") + (f".{k}" if k else "")
            buildings.append({"id": osm_id, "tags": t, "outer": outer[:-1] if np.allclose(outer[0], outer[-1]) else outer, "holes": [h[:-1] if np.allclose(h[0], h[-1]) else h for h in holes]})
    print(f"{len(buildings)} building polygons in the extent")

    # ---- 1. global registration -------------------------------------------------
    osm_mask = np.zeros((NZ, NX), bool)
    for b in buildings:
        p = px(b["outer"])
        c0, r0 = int(max(0, np.floor(p[:, 0].min()))), int(max(0, np.floor(p[:, 1].min())))
        c1, r1 = int(min(NX, np.ceil(p[:, 0].max()) + 1)), int(min(NZ, np.ceil(p[:, 1].max()) + 1))
        if c1 <= c0 or r1 <= r0:
            continue
        osm_mask[r0:r1, c0:c1] |= rasterize(b["outer"], b["holes"], c0, r0, c1 - c0, r1 - r0)
    # Search shifts in 0.25 m steps (half a cell, by linear interpolation of the mask).
    best = (-1.0, 0.0, 0.0)
    scores = {}
    fm = osm_mask.astype(np.float32)
    sf = solid.astype(np.float32)
    for dz in np.arange(-2.0, 2.01, 0.25):
        for dx in np.arange(-2.0, 2.01, 0.25):
            shifted = ndi.shift(fm, (dz / RES, dx / RES), order=1, mode="constant")
            score = float((shifted * sf).sum() / np.maximum(shifted, sf).sum())
            scores[(float(dx), float(dz))] = score
            if score > best[0]:
                best = (score, float(dx), float(dz))
    print(f"registration: footprint/LiDAR-roof overlap (IoU) is {scores[(0.0, 0.0)]:.3f} with no shift; "
          f"best {best[0]:.3f} at shift x {best[1]:+.2f} m, z {best[2]:+.2f} m")

    # ---- 2 + 3. per-building measurements --------------------------------------------
    out = {}
    qa = np.zeros((NZ // 2, NX // 2, 3), np.uint8)
    rng = np.random.default_rng(7)
    n_parts = 0
    for b in buildings:
        if only and b["id"] not in only:
            continue
        p = px(b["outer"])
        pad = 10
        c0, r0 = int(np.floor(p[:, 0].min())) - pad, int(np.floor(p[:, 1].min())) - pad
        c1, r1 = int(np.ceil(p[:, 0].max())) + pad + 1, int(np.ceil(p[:, 1].max())) + pad + 1
        if c0 < 0 or r0 < 0 or c1 > NX or r1 > NZ:
            cc0, rr0, cc1, rr1 = max(c0, 0), max(r0, 0), min(c1, NX), min(r1, NZ)
            if cc1 - cc0 < 4 or rr1 - rr0 < 4:
                continue
            c0, r0, c1, r1 = cc0, rr0, cc1, rr1
        w, h = c1 - c0, r1 - r0
        mask = rasterize(b["outer"], b["holes"], c0, r0, w, h)
        area = float(Polygon(b["outer"], b["holes"]).area)
        if mask.sum() < 8:
            continue
        zd = dsm[r0:r1, c0:c1]
        g = dtm[r0:r1, c0:c1]
        mu = multi[r0:r1, c0:c1]
        ring_band = ndi.binary_dilation(mask, iterations=5) & ~ndi.binary_dilation(mask, iterations=1)
        gvals = g[ring_band]
        if gvals.size == 0:
            gvals = g[mask]
        ground_min = float(np.percentile(gvals, 4))
        ground_max = float(np.percentile(gvals, 96))
        ground_med = float(np.median(gvals))

        inner = ndi.binary_erosion(mask, iterations=1) if mask.sum() > 60 else mask
        valid = inner & np.isfinite(zd) & (mu < 0.35) & (zd - g > 1.5)
        coverage = float(valid.sum() / max(1, inner.sum()))
        rec = {
            "name": b["tags"].get("name"),
            "area": round(area, 1),
            "ground": [round(ground_min, 2), round(ground_med, 2), round(ground_max, 2)],
            "lidarCoverage": round(coverage, 2),
        }
        for key in ("height", "building:levels", "roof:shape", "roof:levels", "building:material", "building:colour", "roof:colour", "roof:material", "start_date", "architect", "wikidata"):
            if b["tags"].get(key):
                rec.setdefault("osm", {})[key] = b["tags"][key]
        if coverage < 0.25 or valid.sum() < 8:
            rec["lidar"] = "no roof surface found (newer than the 2021 survey, demolished, under trees, or open structure)"
            out[b["id"]] = rec
            continue

        # Fill foliage / gaps from the nearest solid roof cell, then smooth lightly.
        _, (ir, ic) = ndi.distance_transform_edt(~valid, return_indices=True)
        zf = zd[ir, ic]
        zf = ndi.median_filter(zf, size=3)
        zs = zf[mask]
        rec["roof"] = {
            "p10": round(float(np.percentile(zs, 10)), 2),
            "p50": round(float(np.percentile(zs, 50)), 2),
            "p90": round(float(np.percentile(zs, 90)), 2),
            "max": round(float(np.percentile(zs, 99.5)), 2),
        }
        rec["heightAboveLowGround"] = round(float(np.percentile(zs, 50)) - ground_min, 1)

        theta = principal_angle(b["outer"])
        rec["axisDeg"] = round(math.degrees(theta), 1)
        footprint = Polygon(b["outer"], b["holes"])
        if not footprint.is_valid:
            footprint = footprint.buffer(0)

        labels = segment(zf, mask)
        min_cells = max(MIN_PART, 0.012 * area) / (RES * RES)
        labels = merge_small(labels, mask, min_cells)

        gy, gx = np.gradient(zf, RES)
        slope = np.hypot(gx, gy)
        dist_in = ndi.distance_transform_edt(mask) * RES

        def describe(lab):
            cells = labels == lab
            vals = zf[cells]
            core = cells & ndi.binary_erosion(cells, iterations=2)
            sl = slope[core] if core.sum() > 12 else slope[cells]
            pitch = math.degrees(math.atan(float(np.median(sl))))
            spread = float(np.percentile(vals, 95) - np.percentile(vals, 5))
            pitched = pitch > 9.0 and spread > 1.2
            d = {"cells": int(cells.sum()), "pitched": pitched}
            if pitched:
                edge = cells & ~ndi.binary_erosion(cells, iterations=3)
                d["eave"] = float(np.percentile(zf[edge], 12))
                d["ridge"] = float(np.percentile(vals, 98))
                d["pitch"] = pitch
                d["top"] = d["eave"]
            else:
                d["top"] = float(np.median(vals))
            return d

        info = {int(lab): describe(lab) for lab in np.unique(labels[mask])}

        # Merge neighbouring flat surfaces that are nearly level with each other.
        changed = True
        while changed and len(info) > 1:
            changed = False
            for lab in sorted(info, key=lambda k: info[k]["cells"]):
                if info[lab]["pitched"]:
                    continue
                grown = ndi.binary_dilation(labels == lab, iterations=1) & mask & (labels != lab)
                near, cnt = np.unique(labels[grown], return_counts=True)
                cand = [(c, int(n)) for n, c in zip(near, cnt) if int(n) in info and not info[int(n)]["pitched"] and abs(info[int(n)]["top"] - info[lab]["top"]) < 0.9]
                if cand:
                    target = max(cand)[1]
                    labels[labels == lab] = target
                    del info[lab]
                    info[target] = describe(target)
                    changed = True
                    break
        # Keep the number of parts manageable: fold the smallest into neighbours.
        while len(info) > MAX_PARTS:
            lab = min(info, key=lambda k: info[k]["cells"])
            grown = ndi.binary_dilation(labels == lab, iterations=1) & mask & (labels != lab)
            near, cnt = np.unique(labels[grown], return_counts=True)
            near = [(c, int(n)) for n, c in zip(near, cnt) if int(n) in info]
            if not near:
                del info[lab]
                continue
            target = max(near)[1]
            labels[labels == lab] = target
            del info[lab]
            info[target] = describe(target)

        # Vectorise each part, snap it to the building's axes and clip it to the footprint.
        from rasterio import features
        from rasterio.transform import Affine

        tr = Affine(RES, 0, X0 + c0 * RES, 0, RES, Z0 + r0 * RES)
        parts = []
        for geom, value in features.shapes(labels.astype(np.int32), mask=mask, transform=tr, connectivity=4):
            lab = int(value)
            if lab not in info:
                continue
            poly = shape(geom)
            if poly.area < 4:
                continue
            poly = poly.simplify(0.7, preserve_topology=True)
            poly = regularize(poly, theta)
            poly = poly.buffer(0.45, join_style="mitre").intersection(footprint)
            for piece in poly.geoms if isinstance(poly, MultiPolygon) else [poly]:
                if piece.is_empty or piece.geom_type != "Polygon" or piece.area < 4:
                    continue
                d = info[lab]
                part = {
                    "ring": [[round(x, 2), round(y, 2)] for x, y in list(piece.exterior.coords)[:-1]],
                    "top": round(d["top"], 2),
                    "area": round(piece.area, 1),
                }
                if piece.interiors:
                    part["holes"] = [[[round(x, 2), round(y, 2)] for x, y in list(r.coords)[:-1]] for r in piece.interiors]
                if d["pitched"]:
                    part["eave"] = round(d["eave"], 2)
                    part["ridge"] = round(d["ridge"], 2)
                    part["pitchDeg"] = round(d["pitch"], 1)
                parts.append(part)
        parts.sort(key=lambda q: -q["area"])
        rec["parts"] = parts
        n_parts += len(parts)

        # Wall-top level seen just inside each footprint edge, for facades.
        main = max(info.values(), key=lambda d: d["cells"])
        rec["eave"] = round(main["top"], 2)
        rec["top"] = round(max((d.get("ridge", d["top"]) for d in info.values())), 2)
        out[b["id"]] = rec

        # QA image: each part in its own colour.
        for lab in info:
            col = rng.integers(60, 255, 3)
            cells = labels == lab
            rr, cc = np.nonzero(cells)
            qa[np.clip((rr + r0) // 2, 0, qa.shape[0] - 1), np.clip((cc + c0) // 2, 0, qa.shape[1] - 1)] = col if not info[lab]["pitched"] else (col * 0.5 + np.array([120, 20, 20])).astype(np.uint8)

    measured = [r for r in out.values() if "parts" in r]
    print(f"{len(out)} buildings measured; {len(measured)} with roof parts ({n_parts} parts); {len(out) - len(measured)} without a LiDAR roof")
    if not only:
        OUT_JSON.write_text(json.dumps({
            "source": "USGS 3DEP LiDAR CA_AlamedaCounty_2021_B21 (2021) over OpenStreetMap footprints; see scripts/process-elevation/buildings.py",
            "units": "metres, NAVD88; rings in the campus frame",
            "registration": {"iouNoShift": round(float(scores[(0.0, 0.0)]), 3), "bestIou": round(float(best[0]), 3), "bestShiftX": best[1], "bestShiftZ": best[2]},
            "buildings": out,
        }))
        print(f"wrote {OUT_JSON.relative_to(F.ROOT)} ({OUT_JSON.stat().st_size / 1024:.0f} KB)")
        im = Image.fromarray(qa)
        d = ImageDraw.Draw(im)
        for b in buildings:
            d.line([((x - X0), (z - Z0)) for x, z in np.vstack([b["outer"], b["outer"][:1]])], fill=(255, 255, 255), width=1)
        im.save(OUT_IMG, quality=90)
        print(f"wrote {OUT_IMG.relative_to(F.ROOT)}")
    else:
        for k, v in out.items():
            v2 = dict(v)
            v2["parts"] = [{kk: vv for kk, vv in q.items() if kk not in ("ring", "holes")} for q in v.get("parts", [])]
            print(k, json.dumps(v2, indent=1))


if __name__ == "__main__":
    main()
