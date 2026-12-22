#!/usr/bin/env python3
"""Audit local reference-photo candidates without publishing or approving images.

Run on the private photo store only. Report aggregate counts, never photo URLs,
names of photographers, image files or per-photo identifiers.
"""
import argparse
import collections
import hashlib
import json
from pathlib import Path
from pr_na02_review import load_items, load_decisions


def audit(store):
    decisions = load_decisions(store / "review" / "review_decisions.csv")
    by_taxon = collections.defaultdict(collections.Counter)
    invalid = collections.Counter()
    for item in load_items(store):
        taxon = item["scientific_name"]
        path = Path(item["file"])
        digest = hashlib.sha256()
        with path.open("rb") as src:
            for chunk in iter(lambda: src.read(1024 * 1024), b""):
                digest.update(chunk)
        if digest.hexdigest() != item["sha256"]:
            invalid["checksum_mismatch"] += 1
            continue
        if not item.get("attribution", "").strip() or not item.get("source", "").startswith("https://"):
            invalid["missing_attribution_or_source"] += 1
            continue
        if item.get("license") not in ("CC0-1.0", "CC-BY-4.0", "CC-BY-2.0", "public-domain"):
            invalid["license_needs_review"] += 1
            continue
        stats = by_taxon[taxon]
        stats["verified_candidates"] += 1
        if item["specialist_required"] == "yes":
            stats["specialist_queue"] += 1
        else:
            decision = decisions.get(item["sha256"], {})
            if (decision.get("decision") == "approve"
                    and decision.get("scientific_name") == taxon
                    and decision.get("reviewer", "").strip()
                    and decision.get("reviewed_at", "").strip()):
                stats["general_review_approved"] += 1
            else:
                stats["general_review_pending"] += 1
    totals = collections.Counter()
    for row in by_taxon.values():
        totals.update(row)
    return {
        "taxa_with_verified_candidates": len(by_taxon),
        "totals": dict(totals),
        "invalid": dict(invalid),
        "taxa": [{"scientific_name": name, **dict(row)}
                 for name, row in sorted(by_taxon.items(), key=lambda pair: (
                    pair[1]["general_review_approved"], -pair[1]["specialist_queue"], pair[0]))],
        "shipping_approved": False,
        "note": "General review is not final commercial-rights, specialist, training or release approval.",
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--store", required=True, type=Path)
    args = parser.parse_args()
    print(json.dumps(audit(args.store), indent=2))
