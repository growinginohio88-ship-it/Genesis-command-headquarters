#!/usr/bin/env python3
"""Build 4.1: Drop your downloaded AI App Icon and Feature Graphic into store_assets/ and run:
    python3 tools/apply_store_art.py <path-to-icon.jpg|png> [path-to-feature.jpg|png]
Automatically generates:
  - resources/icon-only.png (1024x1024)
  - resources/icon-foreground.png (1024x1024, padded for Android adaptive icon safe zone)
  - resources/splash.png & splash-dark.png (2732x2732)
  - src/assets/icons/icon-512.png, icon-192.png, favicon.png
  - store_assets/play_store_icon_512.png (512x512 PNG for Google Play Console)
  - store_assets/play_feature_graphic_1024x500.png (exact 1024x500 PNG for Google Play Console)
"""
import sys, os
from PIL import Image

if len(sys.argv) < 2:
    print("Usage: python3 tools/apply_store_art.py <icon_image> [feature_image]")
    sys.exit(1)

root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
icon_src = Image.open(sys.argv[1]).convert("RGBA")
w, h = icon_src.size
side = min(w, h)
icon_sq = icon_src.crop(((w - side)//2, (h - side)//2, (w + side)//2, (h + side)//2))

res_dir = os.path.join(root, "resources")
icons_dir = os.path.join(root, "src", "assets", "icons")
store_dir = os.path.join(root, "store_assets")
os.makedirs(res_dir, exist_ok=True); os.makedirs(icons_dir, exist_ok=True); os.makedirs(store_dir, exist_ok=True)

icon_1024 = icon_sq.resize((1024, 1024), Image.LANCZOS)
icon_1024.save(os.path.join(res_dir, "icon-only.png"))

# Padded foreground (72% scale centered) so Android circular/squircle masks never clip the emblem
fg = Image.new("RGBA", (1024, 1024), (4, 9, 26, 255))
inner = icon_sq.resize((760, 760), Image.LANCZOS)
fg.paste(inner, ((1024 - 760)//2, (1024 - 760)//2), inner)
fg.save(os.path.join(res_dir, "icon-foreground.png"))

splash = Image.new("RGBA", (2732, 2732), (4, 9, 26, 255))
sp_em = icon_sq.resize((920, 920), Image.LANCZOS)
splash.paste(sp_em, ((2732 - 920)//2, (2732 - 920)//2), sp_em)
splash.save(os.path.join(res_dir, "splash.png"))
splash.save(os.path.join(res_dir, "splash-dark.png"))

icon_sq.resize((512, 512), Image.LANCZOS).save(os.path.join(icons_dir, "icon-512.png"))
icon_sq.resize((192, 192), Image.LANCZOS).save(os.path.join(icons_dir, "icon-192.png"))
icon_sq.resize((64, 64), Image.LANCZOS).save(os.path.join(icons_dir, "favicon.png"))
icon_sq.resize((512, 512), Image.LANCZOS).save(os.path.join(store_dir, "play_store_icon_512.png"))
print("OK updated all app icons and splash screens.")

if len(sys.argv) >= 3:
    feat = Image.open(sys.argv[2]).convert("RGBA")
    fw, fh = feat.size
    target_ratio = 1024 / 500
    cur_ratio = fw / fh
    if cur_ratio > target_ratio:
        nw = int(fh * target_ratio)
        feat = feat.crop(((fw - nw)//2, 0, (fw + nw)//2, fh))
    else:
        nh = int(fw / target_ratio)
        feat = feat.crop((0, (fh - nh)//2, fw, (fh + nh)//2))
    feat.resize((1024, 500), Image.LANCZOS).save(os.path.join(store_dir, "play_feature_graphic_1024x500.png"))
    print("OK generated exact 1024x500 store_assets/play_feature_graphic_1024x500.png")
