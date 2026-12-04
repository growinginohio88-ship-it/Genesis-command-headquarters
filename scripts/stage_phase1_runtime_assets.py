#!/usr/bin/env python3
"""Validate and stage the approved 538-file Phase 1 runtime art payload."""
from __future__ import annotations
import hashlib, io, json, sys, zipfile
from collections import Counter
from pathlib import Path, PurePosixPath
from PIL import Image

ARCHIVE = Path(sys.argv[1] if len(sys.argv) > 1 else "PHASE1_RUNTIME_ASSETS.zip")
MANIFEST_NAME = "PHASE1_RUNTIME_ASSET_MANIFEST.json"
README_NAME = "README_PHASE1_RUNTIME_ASSETS.md"
MANIFEST_DEST = Path("projects/HONOR_OF_EMPIRES/Production/manifests/PHASE1_RUNTIME_ASSET_MANIFEST.json")
REPORT_DEST = Path("projects/HONOR_OF_EMPIRES/Production/PHASE1_RUNTIME_ASSET_STAGING_REPORT.md")
EXPECTED_COUNTS = {"ART-WO-009": 334, "ART-WO-010": 60, "ART-WO-018": 144}
EXPECTED_PEOPLE = {"woodland", "mountain", "plains", "coastal", "desert", "arctic"}
EXPECTED_ERAS = {"era_01_ancient", "era_02_bronze", "era_03_iron", "era_04_medieval", "era_05_renaissance", "era_06_industrial_ww2", "era_07_modern", "era_08_future"}
EXPECTED_TIERS = {"city_tier1", "city_tier2", "city_tier3"}
ROOT = Path.cwd().resolve()

def fail(message):
    raise SystemExit(f"PHASE 1 ASSET STAGING FAILED: {message}")

def safe_repo_path(value):
    posix = PurePosixPath(value)
    if posix.is_absolute() or ".." in posix.parts or not value.startswith("honor-of-empires/web/src/assets/"):
        fail(f"unsafe or out-of-scope repository path: {value}")
    target = (ROOT / Path(*posix.parts)).resolve()
    if not target.is_relative_to(ROOT):
        fail(f"path escapes repository: {value}")
    return target

if not ARCHIVE.is_file():
    fail(f"archive not found: {ARCHIVE}")
archive_sha = hashlib.sha256(ARCHIVE.read_bytes()).hexdigest()
with zipfile.ZipFile(ARCHIVE) as zf:
    bad_member = zf.testzip()
    if bad_member:
        fail(f"ZIP CRC failure: {bad_member}")
    names = set(zf.namelist())
    if MANIFEST_NAME not in names or README_NAME not in names:
        fail("archive must contain its manifest and readme")
    manifest = json.loads(zf.read(MANIFEST_NAME))
    rows = manifest.get("runtime_assets", [])
    if manifest.get("asset_count") != 538 or len(rows) != 538:
        fail(f"expected 538 manifest assets, got {manifest.get('asset_count')} / {len(rows)}")
    counts = Counter(row.get("work_order") for row in rows)
    if dict(counts) != EXPECTED_COUNTS:
        fail(f"unexpected work-order counts: {dict(counts)}")
    flag_count = sum("/assets/flags/ancient/" in row.get("runtime_path", "") for row in rows)
    emblem_count = sum("/assets/emblems/ancient/" in row.get("runtime_path", "") for row in rows)
    if flag_count != 30 or emblem_count != 30:
        fail(f"expected 30 Ancient flags and 30 emblems, got {flag_count} / {emblem_count}")
    ids = [row.get("asset_id") for row in rows]
    paths = [row.get("runtime_path") for row in rows]
    hashes = [row.get("sha256") for row in rows]
    if len(set(ids)) != 538: fail("asset IDs are not unique")
    if len(set(paths)) != 538: fail("runtime paths are not unique")
    if len(set(hashes)) != 538: fail("duplicate image content detected")
    expected_members = set(paths) | {MANIFEST_NAME, README_NAME}
    if names != expected_members:
        fail(f"archive membership mismatch; missing={sorted(expected_members-names)[:10]}, extra={sorted(names-expected_members)[:10]}")

    city_people, city_eras, city_tiers = set(), set(), set()
    written = 0
    for row in rows:
        repo_path = row["runtime_path"]
        target = safe_repo_path(repo_path)
        payload = zf.read(repo_path)
        if len(payload) != row["bytes"]: fail(f"byte count mismatch: {repo_path}")
        digest = hashlib.sha256(payload).hexdigest()
        if digest != row["sha256"]: fail(f"SHA-256 mismatch: {repo_path}")
        with Image.open(io.BytesIO(payload)) as image: image.verify()
        with Image.open(io.BytesIO(payload)) as image:
            if image.format != row["format"].upper(): fail(f"format mismatch: {repo_path}")
            if image.size != (row["width"], row["height"]): fail(f"dimension mismatch: {repo_path}")
        if row["work_order"] == "ART-WO-009":
            if "/assets/tech/icons/" not in repo_path or row["format"] != "webp" or (row["width"], row["height"]) != (256,256):
                fail(f"invalid technology icon target: {repo_path}")
        elif row["work_order"] == "ART-WO-010":
            if not ("/assets/flags/ancient/" in repo_path or "/assets/emblems/ancient/" in repo_path) or row["format"] != "png" or (row["width"],row["height"]) != (256,256):
                fail(f"invalid Ancient flag/emblem target: {repo_path}")
        elif row["work_order"] == "ART-WO-018":
            parts = PurePosixPath(repo_path).parts
            if len(parts) < 8 or parts[-3] != "cultures": fail(f"invalid six-people city path: {repo_path}")
            culture, filename = parts[-2], parts[-1]
            if culture not in EXPECTED_PEOPLE or not filename.endswith(".webp"): fail(f"invalid city culture/path: {repo_path}")
            stem = filename[:-5]
            tier = next((candidate for candidate in EXPECTED_TIERS if stem.endswith(candidate)), None)
            if tier is None: fail(f"invalid city tier: {repo_path}")
            era = stem[:-(len(tier)+1)]
            if era not in EXPECTED_ERAS or row["format"] != "webp" or (row["width"],row["height"]) != (512,512):
                fail(f"invalid city era/format/dimensions: {repo_path}")
            city_people.add(culture); city_eras.add(era); city_tiers.add(tier)
        target.parent.mkdir(parents=True, exist_ok=True)
        if target.exists():
            if hashlib.sha256(target.read_bytes()).hexdigest() != digest:
                fail(f"refusing to overwrite different existing asset: {repo_path}")
        else:
            target.write_bytes(payload); written += 1
    if city_people != EXPECTED_PEOPLE or city_eras != EXPECTED_ERAS or city_tiers != EXPECTED_TIERS:
        fail(f"six-people city matrix incomplete: people={city_people}, eras={city_eras}, tiers={city_tiers}")
    MANIFEST_DEST.parent.mkdir(parents=True, exist_ok=True)
    MANIFEST_DEST.write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    REPORT_DEST.write_text(
        "# Phase 1 Runtime Asset Staging Report\n\n"
        f"- Archive SHA-256: {archive_sha}\n"
        "- Verified assets: 538\n"
        "- ART-WO-009 technology icons: 334 (256×256 WebP)\n"
        "- ART-WO-010 Ancient flags and emblems: 60 (256×256 PNG; 30 each)\n"
        "- ART-WO-018 city art: 144 (512×512 WebP; six people × eight eras × three tiers)\n"
        f"- New files written: {written}\n"
        "- All ZIP members, paths, IDs, formats, dimensions, byte counts and SHA-256 values validated.\n"
        "- Source masters and contact sheets were not staged.\n",
        encoding="utf-8",
    )
print(f"Validated and staged {written} new runtime assets. Manifest: {MANIFEST_DEST}")
