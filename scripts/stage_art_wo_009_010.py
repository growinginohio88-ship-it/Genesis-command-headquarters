#!/usr/bin/env python3
"""Verify and stage the approved ART-WO-009/010 runtime archive at repository root."""
from __future__ import annotations

import hashlib
import json
import shutil
import sys
import zipfile
from collections import Counter
from io import BytesIO
from pathlib import Path, PurePosixPath

try:
    from PIL import Image
except ImportError as exc:
    raise SystemExit("Pillow is required: python -m pip install Pillow") from exc

ROOT = Path.cwd()
ARCHIVE = ROOT / "ART_WO_009_010_GITHUB_STAGING.zip"
MANIFEST_NAME = "ART_WO_009_010_RUNTIME_MANIFEST.json"
REPORT = ROOT / "work-orders/art/ART-WO-009_010_STAGING_REPORT.md"
EXPECTED = {"ART-WO-009": 334, "ART-WO-010": 60}
RUNTIME_PREFIX = "honor-of-empires/web/src/assets/"


def fail(message: str) -> None:
    raise SystemExit(f"ART-WO-009/010 staging failed: {message}")


def main() -> None:
    if not ARCHIVE.is_file():
        fail(f"missing {ARCHIVE.name} at repository root")

    with zipfile.ZipFile(ARCHIVE) as archive:
        names = set(archive.namelist())
        if MANIFEST_NAME not in names:
            fail(f"missing {MANIFEST_NAME}")
        manifest = json.loads(archive.read(MANIFEST_NAME))
        assets = manifest.get("runtime_assets", [])
        counts = Counter(item.get("work_order") for item in assets)
        if dict(counts) != EXPECTED:
            fail(f"expected {EXPECTED}, found {dict(counts)}")
        if len(assets) != 394:
            fail(f"expected 394 runtime records, found {len(assets)}")

        expected_paths = set()
        staged: list[tuple[Path, bytes, dict]] = []
        era_counts = Counter()
        total_bytes = 0

        for item in assets:
            rel = PurePosixPath(item["runtime_path"])
            if rel.is_absolute() or ".." in rel.parts or not str(rel).startswith(RUNTIME_PREFIX):
                fail(f"unsafe or unexpected runtime path: {rel}")
            rel_text = str(rel)
            if rel_text in expected_paths:
                fail(f"duplicate manifest path: {rel_text}")
            expected_paths.add(rel_text)
            if rel_text not in names:
                fail(f"archive is missing {rel_text}")

            data = archive.read(rel_text)
            if len(data) != item["bytes"]:
                fail(f"byte-size mismatch for {rel_text}")
            digest = hashlib.sha256(data).hexdigest()
            if digest != item["sha256"]:
                fail(f"SHA-256 mismatch for {rel_text}")

            with Image.open(BytesIO(data)) as image:
                if image.size != (item["width"], item["height"]):
                    fail(f"dimension mismatch for {rel_text}: {image.size}")

            target = ROOT.joinpath(*rel.parts)
            if target.exists():
                existing_hash = hashlib.sha256(target.read_bytes()).hexdigest()
                if existing_hash != digest:
                    fail(f"refusing to overwrite a different existing file: {rel_text}")
            staged.append((target, data, item))
            era_counts[item.get("era", "n/a")] += 1
            total_bytes += len(data)

        allowed_meta = {MANIFEST_NAME, "README_ART_WO_009_010_STAGING.md"}
        extras = names - expected_paths - allowed_meta
        missing = expected_paths - names
        if missing or extras:
            fail(f"archive contents differ from manifest; missing={len(missing)}, extras={sorted(extras)[:5]}")

        # Validation completes before any runtime file is written.
        copied = 0
        for target, data, _item in staged:
            if not target.exists():
                target.parent.mkdir(parents=True, exist_ok=True)
                target.write_bytes(data)
                copied += 1

    REPORT.parent.mkdir(parents=True, exist_ok=True)
    lines = [
        "# ART-WO-009 / ART-WO-010 Runtime Staging Report",
        "",
        f"- Verified runtime images: **{len(assets)}**",
        f"- Technology icons: **{counts['ART-WO-009']}**",
        f"- Ancient flags and shield emblems: **{counts['ART-WO-010']}**",
        f"- Newly copied files: **{copied}**",
        f"- Total runtime payload: **{total_bytes:,} bytes**",
        "- SHA-256 and pixel dimensions: **all passed**",
        "",
        "## Technology icons by era",
        "",
    ]
    lines.extend(f"- {era}: {count}" for era, count in sorted(era_counts.items()))
    lines.extend([
        "",
        "The staging script validated every manifest path, byte size, SHA-256 hash, and image dimension before copying any file.",
        "Existing different files are never overwritten. The source ZIP is removed after successful staging; the original approved archive remains in the Library.",
        "",
    ])
    REPORT.write_text("\n".join(lines), encoding="utf-8")
    ARCHIVE.unlink()
    print(f"Staged {copied} new files; verified {len(assets)} runtime images.")
    print(f"Report: {REPORT.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
