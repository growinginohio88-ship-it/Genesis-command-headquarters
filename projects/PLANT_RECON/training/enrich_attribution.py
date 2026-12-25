#!/usr/bin/env python3
"""Enrich/audit a Plant Recon attribution manifest with exact license
name/URL. PR-026H / Decision A (2026-12-24).

iNaturalist declared codes carry no version in our manifests. Verified
on photo pages 2026-12-24 (15/15 stratified supplement sample):
cc-by -> CC BY 4.0, cc0 -> CC0 1.0. This script applies that platform
mapping, flags numeric/missing creators, cross-checks images.csv vs
attribution.csv when both are present, and emits an audit summary.
It does not verify uploader ownership; reliance on platform CC
declarations plus a takedown process is the adopted policy.

Creator records are never uploaded as CI artifacts: --summary-only
streams the enriched rows into a hash and counts, writing no enriched
file. Full enriched output is for local/private use only.
"""
from __future__ import annotations

import argparse
import csv
import hashlib
import json
from collections import Counter
from pathlib import Path

MAPPING = {
    "cc-by": ("CC BY 4.0", "https://creativecommons.org/licenses/by/4.0/"),
    "cc0": ("CC0 1.0", "https://creativecommons.org/publicdomain/zero/1.0/"),
}


def find_one(root: Path, name: str):
    hits = sorted(root.rglob(name))
    if not hits:
        return None
    for h in hits:
        if (h.parent / "classes.csv").exists():
            return h
    return hits[0]


def creator_flag(row) -> str:
    creator = str(row.get("observer_login") or row.get("attribution") or "").strip()
    if not creator or creator.lower() == "no rights reserved":
        return "missing"
    if creator.isdecimal():
        return "numeric_requires_review"
    return "ok"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--manifest", type=Path, help="dir containing attribution.csv/images.csv")
    ap.add_argument("--attribution", type=Path)
    ap.add_argument("--supplement-json", type=Path, action="append", default=[])
    ap.add_argument("--out-dir", type=Path, required=True)
    ap.add_argument("--summary-only", action="store_true",
                    help="stream enriched rows into hash/counts; write no enriched file")
    a = ap.parse_args()

    attribution = a.attribution
    images = None
    if a.manifest:
        attribution = attribution or find_one(a.manifest, "attribution.csv")
        images = find_one(a.manifest, "images.csv")

    # Cross-check images.csv licenses (id -> license) when available.
    image_licenses = {}
    image_counts = Counter()
    if images:
        with images.open(newline="", encoding="utf-8") as f:
            for row in csv.DictReader(f):
                pid = str(row.get("photo_id") or "").strip()
                lic = (row.get("license") or "").strip().lower()
                image_counts[lic] += 1
                if pid in image_licenses and image_licenses[pid] != lic:
                    image_counts["conflicting_image_license"] += 1
                image_licenses[pid] = lic

    def iter_rows():
        if attribution:
            with attribution.open(newline="", encoding="utf-8") as f:
                yield from csv.DictReader(f)
        for p in a.supplement_json:
            yield from json.loads(p.read_text())

    a.out_dir.mkdir(parents=True, exist_ok=True)
    enriched_path = a.out_dir / "attribution_enriched.csv"
    writer = None
    fh = None
    if not a.summary_only:
        fh = enriched_path.open("w", newline="", encoding="utf-8")

    counts = Counter()
    flags = Counter()
    issues = Counter()
    seen = set()
    digest = hashlib.sha256()
    n = 0
    try:
        for row in iter_rows():
            lic = (row.get("license") or row.get("declared_license") or "").strip().lower()
            pid = str(row.get("photo_id") or "").strip()
            if lic not in MAPPING:
                issues[f"non_eligible_license:{lic or 'missing'}"] += 1
                continue
            name, url = MAPPING[lic]
            if pid in seen:
                issues["duplicate_photo_id"] += 1
            seen.add(pid)
            if image_licenses and image_licenses.get(pid) != lic:
                issues["credit_license_or_id_mismatch"] += 1
            source = str(row.get("source_url") or "").strip()
            if source and source != "https://www.inaturalist.org/photos/" + pid:
                issues["source_url_mismatch"] += 1
            flag = creator_flag(row)
            flags[flag] += 1
            counts[name] += 1
            n += 1
            canonical = f"{pid}\t{lic}\t{name}\t{url}\t{flag}\n"
            digest.update(canonical.encode())
            if fh is not None:
                out = dict(row)
                out.update(license_name=name, license_url=url,
                           license_version_basis="inaturalist_platform_mapping_sample_verified_2026-12-24",
                           rights_review_status="declared_license_only_ownership_unverified",
                           creator_flag=flag)
                if writer is None:
                    writer = csv.DictWriter(fh, fieldnames=sorted(out.keys()))
                    writer.writeheader()
                writer.writerow({k: out.get(k, "") for k in writer.fieldnames})
    finally:
        if fh is not None:
            fh.close()
    if n == 0:
        raise SystemExit("no eligible attribution rows found")
    if image_licenses:
        issues["missing_credit"] = len(set(image_licenses) - seen)
        issues["extra_credit"] = len(seen - set(image_licenses))

    audit = {
        "research_only": True,
        "license_reviewed": False,
        "shipping_allowed": False,
        "rows": n,
        "unique_photo_ids": len(seen),
        "license_counts": dict(counts),
        "creator_flags": dict(flags),
        "image_license_counts": dict(image_counts),
        "issues": {k: v for k, v in issues.items() if v},
        "enriched_canonical_sha256": digest.hexdigest(),
        "summary_only": bool(a.summary_only),
        "limitations": [
            "Platform license-version mapping, sample-verified 15/15 on photo pages 2026-12-24; not per-photo re-fetch.",
            "Checks declared metadata only, not uploader ownership or legal permission.",
            "Numeric/missing creators require review before any attribution rendering.",
            "Does not confirm which manifest rows successfully embedded.",
        ],
    }
    (a.out_dir / "attribution_audit.json").write_text(json.dumps(audit, indent=2) + "\n")
    print(json.dumps(audit, indent=2))


if __name__ == "__main__":
    main()
