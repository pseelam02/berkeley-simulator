"""Tile a set of captures (and optionally their counterparts from other sets) into one image.

    python scripts/capture-screenshots/contact_sheet.py before                 one set, grid
    python scripts/capture-screenshots/contact_sheet.py before after          side by side, one row per preset
    options: --only id1,id2  --out FILE  --width PX (thumbnail width, default 480)
"""
import json
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[2]
COMP = ROOT / "research" / "comparisons"


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    opts = {sys.argv[i][2:]: sys.argv[i + 1] for i in range(1, len(sys.argv) - 1) if sys.argv[i].startswith("--")}
    for v in opts.values():
        if v in args:
            args.remove(v)
    sets = args or ["after"]
    tw = int(opts.get("width", 480))
    th = tw * 9 // 16
    presets = json.loads((ROOT / "scripts/capture-screenshots/presets.json").read_text())["presets"]
    if "only" in opts:
        presets = [p for p in presets if p["id"] in opts["only"].split(",")]
    font = ImageFont.load_default(size=13)
    pad = 20
    if len(sets) == 1:
        cols = 4 if len(presets) > 6 else 3 if len(presets) > 2 else len(presets)
        rows = -(-len(presets) // cols)
        sheet = Image.new("RGB", (cols * tw, rows * (th + pad)), "#101418")
        d = ImageDraw.Draw(sheet)
        for i, p in enumerate(presets):
            x, y = (i % cols) * tw, (i // cols) * (th + pad)
            f = COMP / sets[0] / f"{p['id']}.jpg"
            if f.exists():
                sheet.paste(Image.open(f).convert("RGB").resize((tw, th), Image.LANCZOS), (x, y + pad))
            d.text((x + 6, y + 3), p["id"] + ("" if f.exists() else "  (not in this build)"), fill="#ffd54f", font=font)
    else:
        sheet = Image.new("RGB", (len(sets) * tw, len(presets) * (th + pad)), "#101418")
        d = ImageDraw.Draw(sheet)
        for r, p in enumerate(presets):
            for c, s in enumerate(sets):
                x, y = c * tw, r * (th + pad)
                f = COMP / s / f"{p['id']}.jpg"
                if f.exists():
                    im = Image.open(f).convert("RGB")
                    im.thumbnail((tw, th), Image.LANCZOS)
                    sheet.paste(im, (x + (tw - im.width) // 2, y + pad + (th - im.height) // 2))
                d.text((x + 6, y + 3), f"{s}: {p['id']}" + ("" if f.exists() else "  (missing)"), fill="#ffd54f", font=font)
    out = Path(opts.get("out", COMP / f"sheet-{'-'.join(sets)}.jpg"))
    sheet.save(out, quality=88)
    print("wrote", out, sheet.size)


if __name__ == "__main__":
    main()
