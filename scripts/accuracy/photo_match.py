"""Photo-match scores: how close each game capture is to its reference photograph.

  scripts/.cache/venv/bin/python scripts/accuracy/photo_match.py [set]     (default set: after)

For every preset in scripts/capture-screenshots/presets.json that has a
`reference` photo and a capture in research/comparisons/<set>/<id>.jpg, scores
three things that survive small differences in viewpoint and light, each 0..1
(1 = identical):

  colour   CIELAB colour of a 4x4 grid of regions (mean delta-E, mapped to 0..1)
  edges    histogram of edge orientations weighted by strength (architecture
           is mostly verticals, horizontals and the slopes of roofs and steps)
  skyline  the outline of buildings and trees against the sky, column by column

The overall score is their mean. Writes research/accuracy/photo-match.json.
These are coarse on purpose: they tell whether a change moved a view towards
or away from the photograph, not whether it is right in detail.
"""
import hashlib
import os
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = Path(__file__).resolve().parents[2]
SET = sys.argv[1] if len(sys.argv) > 1 else "after"
W, H = 480, 270  # 16:9 framing; a preset with an `aspect` keeps the same number of pixels


def size_for(aspect=None):
    """Comparison size for a frame shape (width/height); 480 x 270 for 16:9."""
    a = aspect[0] / aspect[1] if aspect else W / H
    w = round((W * H * a) ** 0.5)
    return w, round(w / a)


def load(path: Path, aspect=None) -> np.ndarray:
    im = Image.open(path).convert("RGB")
    # Same framing for both: centre-crop to the preset's shape (16:9 unless it gives an `aspect`), then resize.
    tw, th = size_for(aspect)
    w, h = im.size
    if w / h > tw / th:
        nw = int(h * tw / th)
        im = im.crop(((w - nw) // 2, 0, (w - nw) // 2 + nw, h))
    else:
        nh = int(w * th / tw)
        im = im.crop((0, (h - nh) // 2, w, (h - nh) // 2 + nh))
    return np.asarray(im.resize((tw, th), Image.LANCZOS), dtype=np.float64) / 255.0


def to_lab(rgb: np.ndarray) -> np.ndarray:
    c = np.where(rgb > 0.04045, ((rgb + 0.055) / 1.055) ** 2.4, rgb / 12.92)
    m = np.array([[0.4124, 0.3576, 0.1805], [0.2126, 0.7152, 0.0722], [0.0193, 0.1192, 0.9505]])
    xyz = c @ m.T / np.array([0.95047, 1.0, 1.08883])
    f = np.where(xyz > 0.008856, np.cbrt(xyz), 7.787 * xyz + 16 / 116)
    return np.stack([116 * f[..., 1] - 16, 500 * (f[..., 0] - f[..., 1]), 200 * (f[..., 1] - f[..., 2])], -1)


def colour_score(a, b):
    la, lb = to_lab(a), to_lab(b)
    H, W = a.shape[:2]
    de = []
    for i in range(4):
        for j in range(4):
            sa = la[i * H // 4:(i + 1) * H // 4, j * W // 4:(j + 1) * W // 4].reshape(-1, 3)
            sb = lb[i * H // 4:(i + 1) * H // 4, j * W // 4:(j + 1) * W // 4].reshape(-1, 3)
            de.append(np.linalg.norm(np.median(sa, 0) - np.median(sb, 0)))
    return float(np.clip(1 - np.mean(de) / 50, 0, 1))  # delta-E 50 or more scores 0


def edge_hist(rgb):
    g = rgb.mean(-1)
    gx, gy = ndimage.sobel(g, 1), ndimage.sobel(g, 0)
    mag = np.hypot(gx, gy)
    ang = np.mod(np.arctan2(gy, gx), np.pi)
    h, _ = np.histogram(ang, bins=18, range=(0, np.pi), weights=mag)
    return h / (h.sum() + 1e-9)


def edges_score(a, b):
    ha, hb = edge_hist(a), edge_hist(b)
    return float(1 - 0.5 * np.abs(ha - hb).sum())


def skyline(rgb):
    lab = to_lab(rgb)
    H, W = rgb.shape[:2]
    # Sky: blue (down to the deep blue overhead when the view looks up) or very bright and grey
    # (overcast), connected to the top edge.
    sky = ((lab[..., 0] > 35) & (lab[..., 2] < -8)) | (lab[..., 0] > 85)
    lbl, _ = ndimage.label(sky)
    top = set(np.unique(lbl[0])) - {0}
    sky = np.isin(lbl, list(top))
    prof = np.array([np.argmax(~sky[:, x]) if (~sky[:, x]).any() else H for x in range(W)], dtype=np.float64)
    return prof / H


def skyline_score(a, b):
    pa, pb = skyline(a), skyline(b)
    return float(np.clip(1 - np.mean(np.abs(pa - pb)) * 3, 0, 1))


def main():
    presets = json.loads((ROOT / "scripts/capture-screenshots/presets.json").read_text())["presets"]
    rows = []
    for p in presets:
        ref = p.get("reference")
        shot = ROOT / "research/comparisons" / SET / f"{p['id']}.jpg"
        if not ref or not (ROOT / ref).exists() or not shot.exists():
            continue
        a, b = load(ROOT / ref, p.get("aspect")), load(shot, p.get("aspect"))
        c, e, s = colour_score(a, b), edges_score(a, b), skyline_score(a, b)
        rows.append({"id": p["id"], "colour": round(c, 3), "edges": round(e, 3), "skyline": round(s, 3), "score": round((c + e + s) / 3, 3)})
        if os.getenv("SIM_REPORT_DIR"):
            rows[-1]["imageHash"] = hashlib.sha256(shot.read_bytes()).hexdigest()
            rows[-1]["referenceHash"] = hashlib.sha256((ROOT / ref).read_bytes()).hexdigest()
    out = {"set": SET, "presets": rows, "meanScore": round(float(np.mean([r["score"] for r in rows])), 3) if rows else None}
    dest = Path(os.getenv("SIM_REPORT_DIR", ROOT / "research/accuracy")) / "photo-match.json"
    if os.getenv("SIM_REPORT_DIR") and len(rows) != sum(bool(p.get("reference")) for p in presets):
        raise ValueError("Missing reference or capture")
    if os.getenv("SIM_REPORT_DIR"):
        index = ROOT / "research/comparisons" / SET / "index.json"
        out["capture"] = json.loads(index.read_text())["capturedAt"]
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.write_text(json.dumps(out, indent=1))
    for r in rows:
        print(f"  {r['id']:<34} score {r['score']:.3f}  colour {r['colour']:.3f}  edges {r['edges']:.3f}  skyline {r['skyline']:.3f}")
    print(f"mean {out['meanScore']} over {len(rows)} presets -> {dest}")


if __name__ == "__main__":
    main()
