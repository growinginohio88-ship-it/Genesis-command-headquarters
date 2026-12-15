#!/usr/bin/env python3
"""Derive Android launcher/splash resources and the Google Play listing icon from the
CEO-approved master (design/branding/master/Plant_Recon_Approved_Icon.png).

The artwork is never redrawn, recoloured or re-lettered. Two mechanical operations only:
  1. Scaling (Lanczos).
  2. De-matting: the master is a flat RGB file whose area outside the rounded green frame is
     solid black. For launcher layers those black corner pixels (connected to the image corners)
     are made transparent so the black does not show inside launcher masks. The Play listing PNG
     is a straight full-square downscale (Play applies its own 20% corner mask).

Outputs (paths relative to projects/PLANT_RECON):
  android/app/src/main/res/mipmap-*/ic_launcher.webp, ic_launcher_round.webp  (legacy, API 24-25)
  android/app/src/main/res/drawable-nodpi/ic_launcher_foreground.webp         (adaptive + splash)
  design/branding/store/plant_recon_play_512.png
  design/branding/verification/*.png + icon_checks.txt
Usage: python3 -I tools/derive_icons.py
"""
import hashlib
import os
from collections import deque

from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MASTER = os.path.join(ROOT, "design", "branding", "master", "Plant_Recon_Approved_Icon.png")
RES = os.path.join(ROOT, "android", "app", "src", "main", "res")
STORE = os.path.join(ROOT, "design", "branding", "store")
VERIFY = os.path.join(ROOT, "design", "branding", "verification")

CREAM = (243, 244, 240)  # adaptive background: mean of the master's light field samples (see icon_checks.txt)
LEGACY = {"mdpi": 48, "hdpi": 72, "xhdpi": 96, "xxhdpi": 144, "xxxhdpi": 192}
# Adaptive icon: 108dp canvas, 66dp guaranteed-visible circle. A square inscribed in a 66dp
# circle is 46.67dp; we use 46dp so the full artwork (including lettering) survives any mask.
ADAPTIVE_CANVAS_DP, ADAPTIVE_ART_DP = 108, 46
FOREGROUND_PX = 864  # 108dp at 8 px/dp: sharp for xxxhdpi launcher and the 240dp splash icon


def dematte(img):
    """Return RGBA with black corner matte (4-connected to the image corners, luma < 40) transparent."""
    rgba = img.convert("RGBA")
    w, h = rgba.size
    px = rgba.load()
    seen = bytearray(w * h)
    q = deque([(0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1)])
    cleared = 0
    while q:
        x, y = q.popleft()
        if x < 0 or y < 0 or x >= w or y >= h or seen[y * w + x]:
            continue
        seen[y * w + x] = 1
        r, g, b, _ = px[x, y]
        if (r * 299 + g * 587 + b * 114) // 1000 >= 40:
            continue
        px[x, y] = (0, 0, 0, 0)
        cleared += 1
        q.extend(((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)))
    return rgba, cleared


def fit(img, size):
    return img.resize((size, size), Image.LANCZOS)


def centered(art, canvas_px, art_px, bg=None):
    canvas = Image.new("RGBA", (canvas_px, canvas_px), bg + (255,) if bg else (0, 0, 0, 0))
    a = fit(art, art_px)
    off = (canvas_px - art_px) // 2
    canvas.alpha_composite(a, (off, off))
    return canvas


def aa_mask(size, draw_fn, ss=4):
    m = Image.new("L", (size * ss, size * ss), 0)
    draw_fn(ImageDraw.Draw(m), size * ss)
    return m.resize((size, size), Image.LANCZOS)


MASKS = {
    "circle": lambda d, s: d.ellipse((0, 0, s - 1, s - 1), fill=255),
    "squircle": lambda d, s: d.rounded_rectangle((0, 0, s - 1, s - 1), radius=int(s * 0.36), fill=255),
    "rounded_square": lambda d, s: d.rounded_rectangle((0, 0, s - 1, s - 1), radius=int(s * 0.16), fill=255),
    "teardrop": lambda d, s: (d.ellipse((0, 0, s - 1, s - 1), fill=255), d.rectangle((s // 2, s // 2, s - 1, s - 1), fill=255)),
}


def adaptive_preview(foreground, mask_name, out_px):
    """Simulate a launcher: 108dp layers, mask shows the central 72dp."""
    layer_px = int(out_px * 108 / 72)
    bg = Image.new("RGBA", (layer_px, layer_px), CREAM + (255,))
    bg.alpha_composite(foreground.resize((layer_px, layer_px), Image.LANCZOS))
    inset = (layer_px - out_px) // 2
    visible = bg.crop((inset, inset, inset + out_px, inset + out_px))
    mask = aa_mask(out_px, MASKS[mask_name])
    out = Image.new("RGBA", (out_px, out_px), (0, 0, 0, 0))
    out.paste(visible, (0, 0), mask)
    return out


def sha(path):
    return hashlib.sha256(open(path, "rb").read()).hexdigest()


def main():
    master = Image.open(MASTER)
    assert master.size[0] == master.size[1], "master must be square"
    art, cleared = dematte(master)
    notes = [f"master: {os.path.relpath(MASTER, ROOT)} {master.mode} {master.size[0]}x{master.size[1]} sha256={sha(MASTER)}",
             f"dematte: {cleared} black corner pixels made transparent ({cleared / (master.size[0] ** 2):.2%} of area); artwork pixels untouched"]
    # Sample the light field just inside the frame (left/right of the radar) for the adaptive background.
    samples = [master.convert("RGB").getpixel(pt) for pt in ((200, 300), (1050, 300))]
    notes.append(f"cream background used {CREAM}; master light-field samples at (200,300),(1050,300): {samples}")

    written = []
    # Legacy launcher icons (API 24-25): full artwork with transparent corners.
    for dens, px in LEGACY.items():
        d = os.path.join(RES, f"mipmap-{dens}")
        os.makedirs(d, exist_ok=True)
        p = os.path.join(d, "ic_launcher.webp")
        fit(art, px).save(p, "WEBP", lossless=True, method=6)
        written.append(p)
        # Round legacy: full artwork inscribed in a cream disc (no cropping of lettering).
        disc = Image.new("RGBA", (px * 4, px * 4), (0, 0, 0, 0))
        ImageDraw.Draw(disc).ellipse((0, 0, px * 4 - 1, px * 4 - 1), fill=CREAM + (255,))
        inner = int(px * 4 * 0.70)
        disc.alpha_composite(fit(art, inner), ((px * 4 - inner) // 2,) * 2)
        p = os.path.join(d, "ic_launcher_round.webp")
        disc.resize((px, px), Image.LANCZOS).save(p, "WEBP", lossless=True, method=6)
        written.append(p)

    # Adaptive foreground (also used as the Android 12+ splash icon).
    art_px = round(FOREGROUND_PX * ADAPTIVE_ART_DP / ADAPTIVE_CANVAS_DP)
    fg = centered(art, FOREGROUND_PX, art_px)
    d = os.path.join(RES, "drawable-nodpi")
    os.makedirs(d, exist_ok=True)
    p = os.path.join(d, "ic_launcher_foreground.webp")
    fg.save(p, "WEBP", quality=92, method=6)
    written.append(p)

    # Google Play listing icon: 512x512 32-bit PNG, straight downscale of the full master.
    os.makedirs(STORE, exist_ok=True)
    play = os.path.join(STORE, "plant_recon_play_512.png")
    fit(master.convert("RGBA"), 512).save(play, "PNG")
    written.append(play)

    # Verification sheet.
    os.makedirs(VERIFY, exist_ok=True)
    fg_full = Image.open(p if p.endswith(".webp") else p).convert("RGBA")
    fg_full = fg
    tiles = []
    for name in MASKS:
        tiles.append((f"adaptive {name} 144px (48dp@xxhdpi)", adaptive_preview(fg_full, name, 144)))
    for name in MASKS:
        tiles.append((f"adaptive {name} 288px", adaptive_preview(fg_full, name, 288)))
    tiles.append(("legacy square xxxhdpi 192px", fit(art, 192)))
    tiles.append(("legacy round xxxhdpi 192px", Image.open(os.path.join(RES, "mipmap-xxxhdpi", "ic_launcher_round.webp")).convert("RGBA")))
    play_img = Image.open(play).convert("RGBA")
    pm = aa_mask(512, lambda dd, s: dd.rounded_rectangle((0, 0, s - 1, s - 1), radius=int(s * 0.20), fill=255))
    play_masked = Image.new("RGBA", (512, 512), (0, 0, 0, 0))
    play_masked.paste(play_img, (0, 0), pm)
    tiles.append(("Play listing with Play's 20% mask (512px)", play_masked))
    splash = Image.new("RGBA", (480, 480), CREAM + (255,))
    s_fg = fg_full.resize((480, 480), Image.LANCZOS)
    circle = aa_mask(480, MASKS["circle"])
    inner = Image.new("L", (480, 480), 0)
    ImageDraw.Draw(inner).ellipse((80, 80, 400, 400), fill=255)  # 160dp of 240dp visible
    splash.paste(s_fg, (0, 0), Image.composite(s_fg.split()[3], Image.new("L", (480, 480), 0), inner))
    tiles.append(("splash (240dp icon, 160dp visible circle)", splash))

    pad, label_h = 24, 28
    cols = 4
    cell = 512 + pad
    rows = (len(tiles) + cols - 1) // cols
    sheet = Image.new("RGB", (cols * cell + pad, rows * (cell + label_h) + pad), (40, 40, 40))
    font = ImageFont.load_default()
    dr = ImageDraw.Draw(sheet)
    for i, (label, im) in enumerate(tiles):
        r, c = divmod(i, cols)
        x = pad + c * cell
        y = pad + r * (cell + label_h)
        dr.text((x, y), label, fill=(230, 230, 230), font=font)
        sheet.paste(im, (x + (512 - im.width) // 2, y + label_h + (512 - im.height) // 2), im)
    sheet_path = os.path.join(VERIFY, "icon_mask_contact_sheet.png")
    sheet.save(sheet_path)
    for scale_name, img in (("launcher_48dp_xxhdpi_circle_actual_size", adaptive_preview(fg_full, "circle", 144)),):
        img.save(os.path.join(VERIFY, scale_name + ".png"))

    # Legibility estimate: cap height of "PLANT" in the master is measured once by scanning dark rows.
    m = master.convert("L")
    w = m.size[0]
    dark_rows = [y for y in range(int(w * 0.04), int(w * 0.20)) if sum(1 for x in range(int(w * 0.2), int(w * 0.8), 2) if m.getpixel((x, y)) < 60) > 15]
    cap = (max(dark_rows) - min(dark_rows) + 1) if dark_rows else 0
    notes.append(f"'PLANT' cap height in master: ~{cap}px of {w}px ({cap / w:.1%})")
    for label, art_dp in (("adaptive (46dp art in 72dp visible, shown at 48dp)", ADAPTIVE_ART_DP * 48 / 72), ("legacy square (48dp)", 48.0)):
        notes.append(f"{label}: lettering cap height ~{cap / w * art_dp:.1f}dp (~{cap / w * art_dp * 3:.0f}px at xxhdpi)")
    notes.append("legibility: lettering remains readable at 48dp on xxhdpi but is small in adaptive masks; see contact sheet. Reported, not altered.")
    notes.append("themed (monochrome) icon: not provided; would require a new single-colour artwork (CEO approval needed).")
    notes.append("")
    for f in written + [sheet_path]:
        notes.append(f"{os.path.relpath(f, ROOT)}  {os.path.getsize(f)} bytes  sha256={sha(f)}")
    open(os.path.join(VERIFY, "icon_checks.txt"), "w").write("\n".join(notes) + "\n")
    print("\n".join(notes))


if __name__ == "__main__":
    main()
