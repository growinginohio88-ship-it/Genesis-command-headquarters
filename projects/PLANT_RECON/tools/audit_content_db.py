#!/usr/bin/env python3
"""Run a read-only integrity and coverage audit on the bundled Plant Recon SQLite DB."""
import argparse
import importlib.util
import json
from pathlib import Path

HERE = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location("pr_ct02_manifest", HERE / "pr_ct02_build_coverage_manifest.py")
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)

CHECK_FIELDS = (
    "file_name", "bytes", "sha256", "species_total", "species_by_kingdom",
    "species_by_review_status", "species_by_coverage", "taxon_name_rows_by_kind",
    "profile_text_sections", "profile_text_rows", "profile_text_rows_without_source_ids",
    "safety_rows", "safety_rows_by_hazard_status", "reference_image_rows",
    "source_rows", "category_species_counts", "integrity_check", "foreign_key_violations",
)

def main():
    p = argparse.ArgumentParser()
    p.add_argument("--db", type=Path, required=True)
    p.add_argument("--out", type=Path)
    p.add_argument("--expected-manifest", type=Path)
    a = p.parse_args()
    report = module.audit_database(a.db)
    print(json.dumps(report, indent=2))
    if a.out:
        a.out.parent.mkdir(parents=True, exist_ok=True)
        a.out.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    failures = []
    if report["integrity_check"] != "ok":
        failures.append("SQLite integrity_check did not return ok")
    if report["foreign_key_violations"] != 0:
        failures.append("SQLite foreign_key_check returned violations")
    if a.expected_manifest:
        expected = json.loads(a.expected_manifest.read_text(encoding="utf-8"))["database_audit"]
        for field in CHECK_FIELDS:
            if report.get(field) != expected.get(field):
                failures.append(f"database audit mismatch for {field}: {report.get(field)!r} != {expected.get(field)!r}")
    if failures:
        raise SystemExit("\n".join(failures))

if __name__ == "__main__":
    main()
