"""Put each reference photograph beside the game's capture of the same view.

Every preset in presets.json that names a `reference` image gets
research/comparisons/references/<id>.jpg: the photograph on the left, the
capture from research/comparisons/<set>/<id>.jpg on the right, both at the
same height.

    python scripts/capture-screenshots/reference_pairs.py [set]      (default: after)
"""
import json
import sys
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[2]
SET = sys.argv[1] if len(sys.argv) > 1 else "after"
H = 720


def fit(im):
    return im.convert("RGB").resize((round(im.width * H / im.height), H), Image.LANCZOS)


def main():
    presets = json.loads((Path(__file__).parent / "presets.json").read_text())["presets"]
    out = ROOT / "research" / "comparisons" / "references"
    out.mkdir(parents=True, exist_ok=True)
    made = 0
    for p in presets:
        ref = p.get("reference")
        shot = ROOT / "research" / "comparisons" / SET / f"{p['id']}.jpg"
        if not ref or not (ROOT / ref).exists() or not shot.exists():
            continue
        a, b = fit(Image.open(ROOT / ref)), fit(Image.open(shot))
        sheet = Image.new("RGB", (a.width + b.width + 12, H + 26), "#101216")
        sheet.paste(a, (0, 26))
        sheet.paste(b, (a.width + 12, 26))
        d = ImageDraw.Draw(sheet)
        d.text((6, 6), f"reference photograph: {ref}", fill="#ffd54f")
        d.text((a.width + 18, 6), f"Berkeley Simulator: {p['title']}", fill="#ffd54f")
        sheet.save(out / f"{p['id']}.jpg", quality=86)
        made += 1
    print(f"wrote {made} comparison images to {out.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
