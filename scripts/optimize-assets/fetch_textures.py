"""Download the CC0 surface textures the game uses and shrink them for the web.

Source: ambientCG (https://ambientcg.com), "All assets are released under the
Creative Commons CC0 license". Each asset's 1K JPG pack is fetched, its colour
and (optionally) normal map are re-encoded as 1024 px JPEGs into
src/assets/textures/, and research/licenses/textures.json records what came
from where.

    python scripts/optimize-assets/fetch_textures.py
"""
import io
import json
import sys
import urllib.request
import zipfile
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "src" / "assets" / "textures"
CACHE = ROOT / "scripts" / ".cache" / "textures"

# name in the game -> (ambientCG asset id, keep the normal map?, what it is used for)
ASSETS = {
    "lawn": ("Grass004", False, "mown lawn in the terrain shader"),
    "earth": ("Ground076", False, "bare earth, mulch and dry grass in the terrain shader"),
    "asphalt": ("Asphalt031", False, "roads and car parks in the terrain shader and road ribbons"),
    "concrete": ("Concrete049", False, "exposed-aggregate concrete: pavements and plazas"),
    "pavers": ("PavingStones128", True, "concrete unit pavers (Lower Sproul Plaza)"),
    "brick": ("PavingStones114", False, "red brick paving laid herringbone (Sproul Plaza, brick paths)"),
    "darkpavers": ("Tiles138", False, "dark square unit pavers (Sproul Plaza's tree groves)"),
    "rooftile": ("RoofingTiles014A", True, "red clay roof tile"),
}


# How far each photograph's contrast is reduced (0 = as shot).
SOFTEN = {"concrete": 0.55, "asphalt": 0.3}


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    CACHE.mkdir(parents=True, exist_ok=True)
    record = []
    for name, (asset, normal, use) in ASSETS.items():
        url = f"https://ambientcg.com/get?file={asset}_1K-JPG.zip"
        z = CACHE / f"{asset}_1K-JPG.zip"
        if not z.exists():
            req = urllib.request.Request(url, headers={"User-Agent": "campus-data-builder/1.0 (texture fetch)"})
            z.write_bytes(urllib.request.urlopen(req, timeout=300).read())
        files = []
        with zipfile.ZipFile(z) as zf:
            for suffix, out_suffix, quality in (("_Color.jpg", "color", 84), ("_NormalGL.jpg", "normal", 86)):
                if out_suffix == "normal" and not normal:
                    continue
                member = next(n for n in zf.namelist() if n.endswith(suffix))
                im = Image.open(io.BytesIO(zf.read(member))).convert("RGB").resize((1024, 1024), Image.LANCZOS)
                if out_suffix == "color" and name in SOFTEN:
                    # The photograph is of a coarser finish than the surface it stands for: keep its
                    # grain but pull every pixel part of the way towards the average colour.
                    mean = Image.new("RGB", im.size, im.resize((1, 1), Image.BOX).getpixel((0, 0)))
                    im = Image.blend(im, mean, SOFTEN[name])
                dest = OUT / f"{name}_{out_suffix}.jpg"
                im.save(dest, quality=quality, optimize=True)
                files.append({"file": str(dest.relative_to(ROOT)), "bytes": dest.stat().st_size})
                if out_suffix == "color":
                    px = im.resize((1, 1), Image.BOX).getpixel((0, 0))
                    print(f"  {name:9s} {asset:18s} mean colour {px}  {dest.stat().st_size // 1024} KB")
        record.append({
            "name": name, "asset": asset, "source": "ambientCG", "page": f"https://ambientcg.com/view?id={asset}",
            "download": url, "licence": "CC0 1.0 Universal", "used_for": use, "files": files, "accessed": "2026-12-06",
        })
    lic = ROOT / "research" / "licenses"
    lic.mkdir(parents=True, exist_ok=True)
    (lic / "textures.json").write_text(json.dumps(record, indent=1))
    total = sum(f["bytes"] for r in record for f in r["files"])
    print(f"{len(record)} materials, {total / 1024:.0f} KB in {OUT.relative_to(ROOT)}")


if __name__ == "__main__":
    sys.exit(main())
