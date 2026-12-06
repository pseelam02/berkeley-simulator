"""Classify the ground surface and measure roof colours.

Ground cover (src/game/world/data/cover.png, 0.5 m per pixel, one class id per pixel):

  1 asphalt        dark paving: low LiDAR intensity, no vegetation signal
  2 concrete       light paving
  3 lawn           green in the near-infrared orthophoto and under 0.6 m tall
  4 planting       green, 0.6 - 2.5 m tall (shrubs, hedges, ground cover)
  5 earth          tan ground: bare soil, mulch, leaf litter, decomposed granite, unirrigated dry grass
  6 water          mapped ponds and pools (the creek is modelled as geometry)

Ground hidden under tree canopy takes the class of the nearest visible ground
within 5 m, otherwise earth.

Roof colour: for each footprint, the share of red-clay-tile coloured pixels (tileShare) and the
median colour of the rest of the roof (roofRgb, roofKind), written into
research/geographic/building-massing.json.

    python scripts/process-elevation/cover.py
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
DATA = F.ROOT / "src" / "game" / "world" / "data"
# The orthophoto has a blue cast; these gains make asphalt neutral grey.
GAIN = np.array([1.07, 1.0, 0.93])


def px(ring):
    return [((x - E["minX"]) / RES, (z - E["minZ"]) / RES) for x, z in ring]


def main():
    R = np.load(F.CACHE / "rasters" / "campus_05m.npz")
    A = np.load(F.CACHE / "aerial" / "naip_05m.npz")
    dtm = R["dtm"]
    chm = np.clip(np.where(np.isfinite(R["dsm"]), R["dsm"], dtm) - dtm, 0, 90)
    inten = np.nan_to_num(R["intensity"], nan=0.6)
    inten = ndi.median_filter(inten, 3)
    multi = np.nan_to_num(R["multi"])
    r, g, b, nir = (A[k].astype(np.float32) for k in ("r", "g", "b", "nir"))
    ndvi = ndi.uniform_filter((nir - r) / np.maximum(nir + r, 1), 3)
    # Tan surfaces (soil, dry grass, decomposed granite) are warm; concrete and asphalt are neutral.
    tan = ndi.uniform_filter((r * GAIN[0] - b * GAIN[2]) / np.maximum((r * GAIN[0] + g + b * GAIN[2]) / 3, 1), 3)
    shape = chm.shape

    bim = Image.new("L", (shape[1], shape[0]), 0)
    wim = Image.new("L", (shape[1], shape[0]), 0)
    bd = ImageDraw.Draw(bim)
    wd = ImageDraw.Draw(wim)
    buildings = []
    for f in F.load_geojson("building-footprints")["features"]:
        t = f["properties"]
        if t.get("building") in ("no", "roof"):
            continue
        for k, (outer, holes) in enumerate(F.rings_local(f["geometry"])):
            bd.polygon(px(outer), fill=1)
            for h in holes:
                bd.polygon(px(h), fill=0)
            bid = t["@id"].replace("way/", "w").replace("relation/", "r") + (f".{k}" if k else "")
            buildings.append((bid, outer, holes))
    for f in F.load_geojson("waterways")["features"]:
        if f["geometry"]["type"] in ("Polygon", "MultiPolygon"):
            for outer, holes in F.rings_local(f["geometry"]):
                wd.polygon(px(outer), fill=1)
    building = np.asarray(bim, bool)
    water = np.asarray(wim, bool)

    veg_tall = (chm >= 2.5) & ((ndi.uniform_filter(multi, 5) > 0.14) | (ndvi > 0.1)) & ~building
    cls = np.zeros(shape, np.uint8)
    low = chm < 0.6
    green = ndvi >= 0.12
    cls[(~green) & (inten < 0.545)] = 1
    cls[(~green) & (inten >= 0.545)] = 2
    cls[(~green) & (tan > 0.17) & (ndvi > -0.09)] = 5
    cls[green & low] = 3
    cls[(ndvi >= 0.10) & (chm >= 0.6) & (chm < 2.5)] = 4
    # Under canopy: take the nearest visible ground, or earth if there is none nearby.
    hidden = veg_tall
    dist, (ir, ic) = ndi.distance_transform_edt(hidden, return_indices=True)
    filled = cls[ir, ic]
    cls = np.where(hidden, np.where(dist * RES <= 5.0, filled, 5), cls)
    cls[water] = 6
    # Remove speckle with a 3x3 majority vote.
    votes = np.stack([ndi.uniform_filter((cls == k).astype(np.float32), 3) for k in range(1, 7)])
    cls = (np.argmax(votes, axis=0) + 1).astype(np.uint8)
    cls[building] = 2
    Image.fromarray(cls, mode="L").save(DATA / "cover.png", optimize=True)
    names = ["", "asphalt", "concrete", "lawn", "planting", "earth", "water"]
    share = {names[k]: round(float((cls[~building] == k).mean()) * 100, 1) for k in range(1, 7)}
    print(f"cover.png {shape[1]} x {shape[0]}, {(DATA / 'cover.png').stat().st_size / 1024:.0f} KB; share of open ground (%): {share}")

    palette = np.array([[0, 0, 0], [92, 94, 100], [176, 172, 164], [106, 158, 84], [70, 120, 70], [148, 128, 98], [70, 130, 180]], np.uint8)
    prev = palette[cls]
    prev[building] = (60, 50, 50)
    Image.fromarray(prev).resize((shape[1] // 2, shape[0] // 2), Image.BILINEAR).save(F.ROOT / "research" / "terrain" / "processed" / "ground-cover.jpg", quality=88)

    # ---- roof colours -----------------------------------------------------------
    path = F.ROOT / "research" / "geographic" / "building-massing.json"
    massing = json.loads(path.read_text())
    rgb = np.dstack([r * GAIN[0], g, b * GAIN[2]])
    kinds = {}
    for bid, outer, holes in buildings:
        rec = massing["buildings"].get(bid)
        if rec is None:
            continue
        p = np.array(px(outer))
        c0, r0 = int(max(0, np.floor(p[:, 0].min()))), int(max(0, np.floor(p[:, 1].min())))
        c1, r1 = int(min(shape[1], np.ceil(p[:, 0].max()) + 1)), int(min(shape[0], np.ceil(p[:, 1].max()) + 1))
        if c1 - c0 < 3 or r1 - r0 < 3:
            continue
        im = Image.new("L", (c1 - c0, r1 - r0), 0)
        d = ImageDraw.Draw(im)
        d.polygon([(x - c0, y - r0) for x, y in p], fill=1)
        for h in holes:
            d.polygon([(x - c0, y - r0) for x, y in px(h)], fill=0)
        m = np.asarray(im, bool)
        er = ndi.binary_erosion(m, iterations=min(6, max(1, int(np.sqrt(m.sum()) / 8))))
        sel = (er if er.sum() > 20 else m) & (ndvi[r0:r1, c0:c1] < 0.1)
        if sel.sum() < 6:
            continue
        col = np.median(rgb[r0:r1, c0:c1][sel], axis=0)
        # Share of red-tile coloured pixels decides tile roofs even when part of the roof is flat.
        px_rgb = rgb[r0:r1, c0:c1][sel]
        is_tile = (px_rgb[:, 0] - px_rgb[:, 2] > 34) & (px_rgb[:, 0] > px_rgb[:, 1] + 12) & (px_rgb[:, 0] > 95)
        tile_share = float(is_tile.mean())
        if (~is_tile).sum() > 10:
            col = np.median(px_rgb[~is_tile], axis=0)
        bright = float(col.mean())
        if tile_share > 0.5:
            kind = "tile"
        elif col[1] > col[0] + 6 and col[1] > col[2] + 2 and bright < 150:
            kind = "green"
        elif bright > 168:
            kind = "light"
        elif bright < 100:
            kind = "dark"
        else:
            kind = "grey"
        rec["roofRgb"] = [int(round(v)) for v in np.clip(col, 0, 255)]
        rec["roofKind"] = kind
        rec["tileShare"] = round(tile_share, 2)
        kinds[kind] = kinds.get(kind, 0) + 1
    path.write_text(json.dumps(massing))
    print(f"roof colours: {kinds}")
    for name in ("Doe Memorial Library", "Evans Hall", "Sproul Hall", "Haas Pavilion", "Wheeler Hall", "Dwinelle Hall", "Zellerbach Hall", "South Hall", "Hearst Memorial Mining Building", "Social Sciences Building"):
        for v in massing["buildings"].values():
            if v.get("name") == name and "roofRgb" in v:
                print(f"  {name:34s} {v['roofRgb']}  {v['roofKind']}  tile share {v['tileShare']}")
                break


if __name__ == "__main__":
    main()
