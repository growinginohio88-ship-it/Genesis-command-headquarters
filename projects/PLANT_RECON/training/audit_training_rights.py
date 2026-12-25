#!/usr/bin/env python3
"""Audit manifest metadata only. Never redistribute raw photos or creator records."""
import argparse
from collections import Counter
import csv
import hashlib
import json
from pathlib import Path

ALLOWED = {"cc0", "cc-by"}

def digest(path):
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()

def audit(folder):
    image_file, credit_file = folder / "images.csv", folder / "attribution.csv"
    issues = Counter()
    counts = Counter()
    images = {}
    with image_file.open(newline="", encoding="utf-8") as stream:
        for row in csv.DictReader(stream):
            pid, license = row["photo_id"].strip(), row["license"].strip().lower()
            counts[license] += 1
            if not pid.isdecimal() or license not in ALLOWED:
                issues["invalid_id_or_license"] += 1
            if pid in images and images[pid] != license:
                issues["conflicting_image_license"] += 1
            images[pid] = license
    credits = {}
    credit_rows = 0
    numeric_creator = 0
    with credit_file.open(newline="", encoding="utf-8") as stream:
        for row in csv.DictReader(stream):
            credit_rows += 1
            pid, license = row["photo_id"].strip(), row["license"].strip().lower()
            creator = row["observer_login"].strip()
            source = row["source_url"].strip()
            if license not in ALLOWED or images.get(pid) != license:
                issues["credit_license_or_id_mismatch"] += 1
            if source != "https://www.inaturalist.org/photos/" + pid:
                issues["source_url_mismatch"] += 1
            if not creator:
                issues["missing_creator"] += 1
            if creator.isdecimal():
                numeric_creator += 1
            identity = (license, creator, source)
            if pid in credits and credits[pid] != identity:
                issues["conflicting_credit"] += 1
            credits[pid] = identity
    issues["missing_credit"] = len(set(images) - set(credits))
    issues["extra_credit"] = len(set(credits) - set(images))
    if not images or not credits:
        issues["empty_manifest"] += 1
    return {
        "research_only": True, "license_reviewed": False, "shipping_allowed": False,
        "metadata_check_pass": not any(issues.values()),
        "image_rows": sum(counts.values()), "unique_photo_ids": len(images),
        "license_counts": dict(sorted(counts.items())), "credit_rows": credit_rows,
        "unique_credit_ids": len(credits), "numeric_creator_rows_require_review": numeric_creator,
        "issues": dict(issues), "images_sha256": digest(image_file),
        "attribution_sha256": digest(credit_file),
        "limitations": ["Checks saved metadata consistency, not ownership or legal permission.",
                        "Exact CC BY license versions and numeric creator fallbacks require review.",
                        "Does not confirm which manifest rows successfully embedded or assess pretraining rights."]
    }

def main():
    p = argparse.ArgumentParser()
    p.add_argument("--manifest", type=Path, required=True)
    p.add_argument("--out", type=Path, required=True)
    a = p.parse_args()
    result = audit(a.manifest)
    a.out.parent.mkdir(parents=True, exist_ok=True)
    a.out.write_text(json.dumps(result, indent=2) + "\n")
    print(json.dumps(result, indent=2))
    if not result["metadata_check_pass"]:
        raise SystemExit(1)

if __name__ == "__main__":
    main()
