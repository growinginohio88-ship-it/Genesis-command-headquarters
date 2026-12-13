#!/usr/bin/env python3
"""Offline GP-A art proof. Requires Pillow in the authoring environment only."""
import argparse
from pathlib import Path
from PIL import Image

FACES = [f"m{i:02d}" for i in range(1,8)] + [f"f{i:02d}" for i in range(1,4)]
ROLES = ("general", "governor", "minister", "diplomat")
REQUIRED = FACES + list(ROLES) + ["rank_1","rank_2","age","scar","background"]
SIZE = (384,512)

def load(root, name):
    with Image.open(root / (name + ".png")) as source:
        if source.size != SIZE:
            raise ValueError(f"{name}: expected {SIZE}, got {source.size}")
        if name != "background" and "A" not in source.getbands():
            raise ValueError(f"{name}: transparent RGBA source required")
        return source.convert("RGBA")

def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("masters", type=Path)
    p.add_argument("output", type=Path, help="Empty staging directory outside runtime")
    p.add_argument("--quality", type=int, default=78)
    args = p.parse_args()
    if not 60 <= args.quality <= 95:
        p.error("quality must be 60–95")
    if args.output.exists() and any(args.output.iterdir()):
        p.error("output directory must be empty")
    assets = {name: load(args.masters,name) for name in REQUIRED}
    args.output.mkdir(parents=True,exist_ok=True)
    for face in FACES:
        for role in ("neutral",)+ROLES:
            for aged in (False,True):
                image = assets["background"].copy()
                image.alpha_composite(assets[face])
                if role != "neutral":
                    image.alpha_composite(assets[role])
                if aged:
                    image.alpha_composite(assets["age"])
                suffix = "_aged" if aged and role != "neutral" else ""
                label = "aged" if aged and role == "neutral" else role+suffix
                image.convert("RGB").resize((256,342),Image.Resampling.LANCZOS).save(
                    args.output / f"{face}_{label}.webp", "WEBP", quality=args.quality, method=6)
    files = list(args.output.glob("*.webp"))
    total = sum(f.stat().st_size for f in files)
    print(f"{len(files)} review renders; {total:,} bytes; manifest unchanged.")
    if total > 1_500_000:
        print("WARNING: provisional 1.5 MB pilot budget exceeded; review resolution/quality.")

if __name__ == "__main__":
    main()
