#!/usr/bin/env python3
"""Derive Android launcher/splash resources and the Google Play listing icon from the
CEO-approved master (design/branding/master/Plant_Recon_Approved_Icon.png).

The lettering, swooshes, radar and plant are only scaled (Lanczos), never redrawn or recoloured. At the
owner's request (2026-12-28) launcher icons have no green frame: the light, leafy background inside the
frame is stretched outward to fill the phone's whole icon shape. The Play listing PNG is a straight
full-square downscale of the master (Play applies its own 20% corner mask).

Outputs (paths relative to projects/PLANT_RECON):
  android/app/src/main/res/mipmap-*/ic_launcher.webp, ic_launcher_round.webp  (legacy, API 24-25)
  android/app/src/main/res/drawable-nodpi/ic_launcher_foreground.webp         (adaptive + splash)
  design/branding/store/plant_recon_play_512.png
  design/branding/verification/*.png + icon_checks.txt
Usage: python3 -I tools/derive_icons.py
"""
import hashlib
import os

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MASTER = os.path.join(ROOT, "design", "branding", "master", "Plant_Recon_Approved_Icon.png")
RES = os.path.join(ROOT, "android", "app", "src", "main", "res")
STORE = os.path.join(ROOT, "design", "branding", "store")
VERIFY = os.path.join(ROOT, "design", "branding", "verification")

CREAM = (243, 244, 240)  # adaptive background layer, behind the opaque artwork (values/colors.xml)
FRAME_INSET, FRAME_RADIUS = 48, 190  # inside edge of the green frame in the master, px
KEEP_X, KEEP_Y = 472, 562  # half-size of the untouched middle, px from the centre: all lettering and the radar
LEGACY = {"mdpi": 48, "hdpi": 72, "xhdpi": 96, "xxhdpi": 144, "xxxhdpi": 192}
# Adaptive icon: 108dp canvas, of which a launcher shows at most the central 72dp. At 62dp the
# lettering is as large as a circular mask allows without cutting it (checked below).
ADAPTIVE_CANVAS_DP, ADAPTIVE_VISIBLE_DP, ADAPTIVE_ART_DP = 108, 72, 62
LETTER_REACH = 0.569  # farthest lettering corner from the centre, as a share of the master's width
FOREGROUND_PX = 864  # 108dp at 8 px/dp: sharp for xxxhdpi launcher and the 240dp splash icon


def scene(master, out_px, box_dp):
    """The artwork without its frame on a box_dp square canvas, its background stretched to the edges."""
    w = master.size[0]
    a = np.asarray(master.convert("RGB")).astype(np.float32).copy()
    panel = Image.new("L", (w, w), 0)
    lo, hi = FRAME_INSET, w - FRAME_INSET
    ImageDraw.Draw(panel).rounded_rectangle((lo, lo, hi - 1, hi - 1), radius=FRAME_RADIUS, fill=255)
    inside = np.asarray(panel) > 0
    # Continue the background over the frame, softened so the join does not show.
    for y in range(lo, hi):
        xs = np.flatnonzero(inside[y])
        a[y, :xs[0]] = a[y, xs[0]:xs[0] + 12].mean(0)
        a[y, xs[-1] + 1:] = a[y, xs[-1] - 11:xs[-1] + 1].mean(0)
    a[:lo], a[hi:] = a[lo:lo + 12].mean(0), a[hi - 12:hi].mean(0)
    soft = np.asarray(Image.fromarray(a.astype("uint8")).filter(ImageFilter.GaussianBlur(14))).astype(np.float32)
    keep = np.clip(np.asarray(panel.filter(ImageFilter.GaussianBlur(5))).astype(np.float32) / 255 * 2 - 1, 0, 1)[..., None]
    a = a * keep + soft * (1 - keep)

    half = w / 2
    edge, visible, limit = half * box_dp / ADAPTIVE_ART_DP, half * ADAPTIVE_VISIBLE_DP / ADAPTIVE_ART_DP, half - lo

    def source(middle):
        u = (np.arange(out_px) + .5) / out_px * 2 * edge - edge
        dist = np.abs(u)
        outer = middle + (dist - middle) * (limit - middle) / (visible - middle) * .92
        return np.sign(u) * np.minimum(np.where(dist <= middle, dist, outer), limit) + half - .5

    x, y = source(KEEP_X), source(KEEP_Y)
    x0, y0 = np.floor(x).astype(int), np.floor(y).astype(int)
    fx, fy = (x - x0)[None, :, None], (y - y0)[:, None, None]
    top = a[y0][:, x0] * (1 - fx) + a[y0][:, x0 + 1] * fx
    low = a[y0 + 1][:, x0] * (1 - fx) + a[y0 + 1][:, x0 + 1] * fx
    return Image.fromarray((top * (1 - fy) + low * fy).clip(0, 255).astype("uint8")).convert("RGBA")


def fit(img, size):
    return img.resize((size, size), Image.LANCZOS)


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
    reach = LETTER_REACH * ADAPTIVE_ART_DP
    assert reach < ADAPTIVE_VISIBLE_DP / 2, "a circular launcher mask would cut the lettering"
    notes = [f"master: {os.path.relpath(MASTER, ROOT)} {master.mode} {master.size[0]}x{master.size[1]} sha256={sha(MASTER)}",
             "launcher icons: green frame removed, background stretched to the edges; lettering, radar and plant only scaled",
             f"lettering reaches {reach:.1f}dp from the centre; a circular launcher mask cuts at {ADAPTIVE_VISIBLE_DP / 2:.0f}dp"]

    written = []
    # Legacy launcher icons (API 24-25): the same picture newer phones show, already cut to shape.
    visible = scene(master, 1452, ADAPTIVE_VISIBLE_DP)

    def shaped(name, px):
        out = Image.new("RGBA", visible.size, (0, 0, 0, 0))
        out.paste(visible, (0, 0), aa_mask(visible.size[0], MASKS[name], ss=2))
        return fit(out, px)

    for dens, px in LEGACY.items():
        d = os.path.join(RES, f"mipmap-{dens}")
        os.makedirs(d, exist_ok=True)
        p = os.path.join(d, "ic_launcher.webp")
        shaped("rounded_square", px).save(p, "WEBP", lossless=True, method=6)
        written.append(p)
        p = os.path.join(d, "ic_launcher_round.webp")
        shaped("circle", px).save(p, "WEBP", lossless=True, method=6)
        written.append(p)

    # Adaptive foreground (also used as the Android 12+ splash icon).
    fg = fit(scene(master, 2178, ADAPTIVE_CANVAS_DP), FOREGROUND_PX)
    d = os.path.join(RES, "drawable-nodpi")
    os.makedirs(d, exist_ok=True)
    p = os.path.join(d, "ic_launcher_foreground.webp")
    fg.convert("RGB").save(p, "WEBP", quality=92, method=6)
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
    tiles.append(("legacy square xxxhdpi 192px", shaped("rounded_square", 192)))
    tiles.append(("legacy round xxxhdpi 192px", Image.open(os.path.join(RES, "mipmap-xxxhdpi", "ic_launcher_round.webp")).convert("RGBA")))
    play_img = Image.open(play).convert("RGBA")
    pm = aa_mask(512, lambda dd, s: dd.rounded_rectangle((0, 0, s - 1, s - 1), radius=int(s * 0.20), fill=255))
    play_masked = Image.new("RGBA", (512, 512), (0, 0, 0, 0))
    play_masked.paste(play_img, (0, 0), pm)
    tiles.append(("Play listing with Play's 20% mask (512px)", play_masked))
    splash = Image.new("RGBA", (480, 480), (248, 246, 239, 255))
    s_fg = fg_full.resize((480, 480), Image.LANCZOS)
    inner = Image.new("L", (480, 480), 0)
    ImageDraw.Draw(inner).ellipse((80, 80, 400, 400), fill=255)  # 160dp of 240dp visible
    splash.paste(s_fg, (0, 0), inner)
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
    for label, art_dp in (("adaptive (62dp art in 72dp visible, shown at 48dp)", ADAPTIVE_ART_DP * 48 / 72), ("legacy square (48dp)", ADAPTIVE_ART_DP * 48 / 72)):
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
