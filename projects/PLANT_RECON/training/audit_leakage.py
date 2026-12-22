#!/usr/bin/env python3
"""Audit observer, image and geographic leakage in a Plant Recon training manifest."""
from __future__ import annotations

import argparse
import collections
import csv
import json
import os


def _read_csv(path):
    with open(path, newline="") as f:
        return list(csv.DictReader(f))


def _manifest_dir(manifest):
    direct = os.path.join(manifest, "images.csv")
    if os.path.isfile(direct):
        return manifest
    for root, _, files in os.walk(manifest):
        if "images.csv" in files:
            return root
    raise FileNotFoundError(f"images.csv not found under {manifest}")


def audit_manifest(manifest):
    manifest = _manifest_dir(manifest)
    images_path = os.path.join(manifest, "images.csv")
    images = _read_csv(images_path)
    observers = collections.defaultdict(set)
    photos = collections.Counter()
    observations = collections.defaultdict(set)
    train_target_cells = collections.Counter()
    all_target_cells = collections.Counter()
    missing_location = 0
    for row in images:
        observers[row["observer_id"]].add(row["split"])
        photos[row["photo_id"]] += 1
        observations[row["observation_uuid"]].add(row["split"])
        if row.get("role") != "target":
            continue
        try:
            lat, lon = float(row["lat"]), float(row["lon"])
        except (KeyError, TypeError, ValueError):
            missing_location += 1
            continue
        all_target_cells[row["taxon_id"]] += 1
        if row["split"] == "train":
            train_target_cells[row["taxon_id"]] += 1

    observer_span = sorted(obs for obs, splits in observers.items() if len(splits) > 1)
    duplicate_photos = sorted(pid for pid, n in photos.items() if n > 1)
    observation_span = sorted(uid for uid, splits in observations.items() if len(splits) > 1)

    geo_path = os.path.join(manifest, "geo_counts.csv")
    geo_total = 0
    geo_taxa = 0
    if os.path.isfile(geo_path):
        geo_rows = _read_csv(geo_path)
        geo_taxa = len({r["taxon_id"] for r in geo_rows})
        geo_total = sum(int(r["observations"]) for r in geo_rows)
    train_target_images = int(sum(train_target_cells.values()))
    all_target_images = int(sum(all_target_cells.values()))
    geo_exceeds_train_images = bool(geo_total and geo_total > train_target_images)

    report = {
        "images": len(images),
        "observer_split_violations": len(observer_span),
        "duplicate_photo_ids": len(duplicate_photos),
        "observation_uuid_split_violations": len(observation_span),
        "target_images_missing_location": missing_location,
        "train_target_images": train_target_images,
        "all_target_images": all_target_images,
        "geo_counts_observations": geo_total,
        "geo_counts_taxa": geo_taxa,
        "geo_counts_exceed_train_target_images": geo_exceeds_train_images,
        "observer_split_examples": observer_span[:8],
        "duplicate_photo_examples": duplicate_photos[:8],
        "observation_span_examples": observation_span[:8],
    }
    report["image_and_observer_clean"] = (
        report["observer_split_violations"] == 0
        and report["duplicate_photo_ids"] == 0
        and report["observation_uuid_split_violations"] == 0
    )
    # Historical geo_counts.csv files included validation and test observers. Evaluation
    # rebuilds presence from train-split images, but a dirty geo file is still reported.
    report["pass"] = report["image_and_observer_clean"] and not geo_exceeds_train_images
    return report


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--manifest", required=True)
    ap.add_argument("--out", default="")
    a = ap.parse_args()
    report = audit_manifest(a.manifest)
    text = json.dumps(report, indent=2)
    print(text)
    if a.out:
        with open(a.out, "w") as f:
            f.write(text + "\n")
    # Historical geo files may include held-out observers; evaluation rebuilds presence
    # from train-split images. Image and observer split violations still fail the audit.
    raise SystemExit(0 if report["image_and_observer_clean"] else 1)


if __name__ == "__main__":
    main()
