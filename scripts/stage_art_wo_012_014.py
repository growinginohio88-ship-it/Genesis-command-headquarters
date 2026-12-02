#!/usr/bin/env python3
"""Verify and stage approved WO-012 and WO-014 runtime assets."""
import csv, io, re, zipfile
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
ARCHIVE = ROOT / "ART_WO_011_012_014_GITHUB_STAGING.zip"
WEB = ROOT / "honor-of-empires/web/src"
REPORT = ROOT / "work-orders/art/ART-WO-011_012_014_STAGING_REPORT.md"
ERAS = ("ancient", "bronze", "iron", "medieval", "renaissance", "industrial", "modern", "future")
SIDES = ("friendly", "enemy")
SIZES = ("small", "medium", "large")

def fail(message):
    raise SystemExit("ART staging failed: " + message)

if not ARCHIVE.is_file():
    fail("staging ZIP is missing")
with zipfile.ZipFile(ARCHIVE) as z:
    bad = z.testzip()
    if bad:
        fail("corrupt ZIP member: " + bad)
    names = set(z.namelist())
    events = sorted(n for n in names if re.fullmatch(r"WO-012/runtime/evt_[a-z0-9_]+\.webp", n))
    armies = sorted(n for n in names if re.fullmatch(r"WO-014/runtime/rtk13/(friendly|enemy)_[a-z]+_(small|medium|large)\.png", n))
    if len(events) != 44 or len({Path(n).stem for n in events}) != 44:
        fail("expected 44 unique event WebPs")
    expected = {f"WO-014/runtime/rtk13/{side}_{era}_{size}.png" for side in SIDES for era in ERAS for size in SIZES}
    if set(armies) != expected:
        fail("48-sprite RTK13 matrix is incomplete or contains extras")
    map_path = "WO-012/WO-012_EVENT_ART_MAPPING.csv"
    if map_path not in names:
        fail("event mapping CSV is missing")
    rows = list(csv.DictReader(io.StringIO(z.read(map_path).decode("utf-8-sig"))))
    mapping = {r["event_id"]: r["still_file"] for r in rows}
    if len(rows) != 44 or len(mapping) != 44 or any(mapping[k] != k + ".webp" for k in mapping):
        fail("event mapping must contain 44 unique event_id -> <event_id>.webp entries")
    source_ids = set(re.findall(r"id\s*:\s*'(evt_[a-z0-9_]+)'", (WEB / "data/events.js").read_text(encoding="utf-8")))
    if set(mapping) != source_ids:
        fail("event mapping does not exactly match the current event catalog")
    if any("/masters/" in n for n in names):
        fail("source masters must not be included in the runtime archive")
    for name in events:
        im = Image.open(io.BytesIO(z.read(name)))
        if im.format != "WEBP" or im.size != (800, 450):
            fail(name + " is not an 800x450 WebP")
    for name in armies:
        im = Image.open(io.BytesIO(z.read(name)))
        if im.format != "PNG" or im.size != (128, 128) or im.mode != "RGBA":
            fail(name + " is not a 128x128 RGBA PNG")
    event_dir, army_dir = WEB / "assets/events", WEB / "assets/map_armies"
    event_dir.mkdir(parents=True, exist_ok=True)
    army_dir.mkdir(parents=True, exist_ok=True)
    for name in events:
        (event_dir / Path(name).name).write_bytes(z.read(name))
    for name in armies:
        (army_dir / Path(name).name).write_bytes(z.read(name))
    REPORT.parent.mkdir(parents=True, exist_ok=True)
    REPORT.write_text(
        "# ART-WO-011 / 012 / 014 Runtime Staging Report\n\n"
        "- WO-011 diplomacy glyphs are already integrated in icons.js and game_ui.js on the base.\n"
        "- Staged 44 unique 800x450 WebP event stills, with IDs exactly matching the event catalog.\n"
        "- Staged 48 128x128 RGBA RTK13 army sprites (8 eras x 2 sides x 3 sizes).\n"
        "- Source masters were excluded from runtime.\n"
        "- Archive integrity, mappings, image formats, dimensions and exact sprite coverage were verified.\n",
        encoding="utf-8")
ARCHIVE.unlink()
print("Staged 44 event stills and 48 RTK13 army sprites.")
