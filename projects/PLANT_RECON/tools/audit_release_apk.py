#!/usr/bin/env python3
"""Verify the unsigned release APK contains the full offline catalog and no research model."""
import argparse
import hashlib
import importlib.util
import json
import tempfile
import zipfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location("pr_ct02_manifest", HERE / "pr_ct02_build_coverage_manifest.py")
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)

DEFAULT_MAX_APK_BYTES = 100_000_000  # 100 MB hard download target

CHECK_FIELDS = (
    "file_name", "bytes", "sha256", "species_total", "species_by_kingdom",
    "species_by_review_status", "species_by_coverage", "taxon_name_rows_by_kind",
    "profile_text_sections", "profile_text_rows", "profile_text_rows_without_source_ids",
    "safety_rows", "safety_rows_by_hazard_status", "reference_image_rows",
    "source_rows", "category_species_counts", "integrity_check", "foreign_key_violations",
)

def validate_apk_size(apk: Path, max_bytes: int = DEFAULT_MAX_APK_BYTES) -> int:
    if max_bytes <= 0:
        raise ValueError("Maximum APK size must be a positive number of bytes.")
    size = apk.stat().st_size
    if size > max_bytes:
        raise ValueError(f"Release APK is {size:,} bytes; limit is {max_bytes:,} bytes.")
    return size


def read_properties(text):
    props = {}
    for line in text.splitlines():
        line = line.strip()
        if line and not line.startswith("#") and "=" in line:
            key, value = line.split("=", 1)
            props[key.strip()] = value.strip()
    return props

def main():
    p = argparse.ArgumentParser()
    p.add_argument("--apk", type=Path, required=True)
    p.add_argument("--expected-manifest", type=Path, required=True)
    p.add_argument("--out", type=Path)
    p.add_argument("--max-apk-bytes", type=int, default=DEFAULT_MAX_APK_BYTES)
    a = p.parse_args()
    try:
        apk_bytes = validate_apk_size(a.apk, a.max_apk_bytes)
    except ValueError as exc:
        raise SystemExit(str(exc))
    expected = json.loads(a.expected_manifest.read_text(encoding="utf-8"))["database_audit"]
    with zipfile.ZipFile(a.apk) as z:
        names = set(z.namelist())
        db_asset = "assets/db/plant_recon_content.db"
        props_asset = "assets/db/db.properties"
        if db_asset not in names or props_asset not in names:
            raise SystemExit("Release APK is missing the full offline database or its checksum properties.")
        research_assets = sorted(n for n in names if n.startswith("assets/research/") or n.startswith("assets/research-genesis/"))
        if research_assets:
            raise SystemExit("Research-only model assets found in release APK: " + ", ".join(research_assets[:10]))
        props = read_properties(z.read(props_asset).decode("utf-8"))
        if props.get("db.file") != "plant_recon_content.db":
            raise SystemExit("Release database properties name an unexpected DB file.")
        embedded_db = z.read(db_asset)
        embedded_sha256 = hashlib.sha256(embedded_db).hexdigest()
        if props.get("db.sha256") != embedded_sha256:
            raise SystemExit("Release database properties SHA-256 does not match the database bytes inside the APK.")
        if embedded_sha256 != expected.get("sha256"):
            raise SystemExit("Embedded release database SHA-256 does not match the versioned coverage manifest.")
        with tempfile.TemporaryDirectory() as td:
            db_path = Path(td) / "plant_recon_content.db"
            db_path.write_bytes(embedded_db)
            report = module.audit_database(db_path)
    mismatches = [f"{k}: {report.get(k)!r} != {expected.get(k)!r}" for k in CHECK_FIELDS if report.get(k) != expected.get(k)]
    if mismatches:
        raise SystemExit("Release database differs from the audited catalog snapshot:\n" + "\n".join(mismatches))
    result = {
        "apk": str(a.apk),
        "apk_bytes": apk_bytes,
        "apk_max_bytes": a.max_apk_bytes,
        "embedded_database_sha256": embedded_sha256,
        "database_properties": props,
        "research_assets_absent": True,
        "database_audit": report,
        "status": "PASS",
    }
    output = json.dumps(result, indent=2)
    print(output)
    if a.out:
        a.out.parent.mkdir(parents=True, exist_ok=True)
        a.out.write_text(output + "\n", encoding="utf-8")

if __name__ == "__main__":
    main()
