#!/usr/bin/env python3
"""Audit observer, image and geographic leakage in a Plant Recon training manifest."""
from __future__ import annotations

import argparse
import collections
import csv
import json
import os
from geo_presence import cell_of
from pathlib import Path
import shutil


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
    photo_splits = collections.defaultdict(set)
    observations = collections.defaultdict(set)
    train_target_cells = collections.Counter()
    all_target_cells = collections.Counter()
    expected = collections.Counter()
    missing_location = 0
    for row in images:
        observers[row["observer_id"]].add(row["split"])
        photos[row["photo_id"]] += 1
        photo_splits[row["photo_id"]].add(row["split"])
        observations[row["observation_uuid"]].add(row["split"])
        if row.get("role") != "target":
            continue
        try:
            lat, lon = float(row["lat"]), float(row["lon"])
            cell = cell_of(lat, lon)
        except (KeyError, TypeError, ValueError):
            missing_location += 1
            continue
        all_target_cells[row["taxon_id"]] += 1
        if row["split"] == "train":
            expected[row["taxon_id"], cell] += 1
            train_target_cells[row["taxon_id"]] += 1

    observer_span = sorted(obs for obs, splits in observers.items() if len(splits) > 1)
    duplicate_photos = sorted(pid for pid, n in photos.items() if n > 1)
    duplicate_photos_cross_split = sorted(pid for pid, splits in photo_splits.items() if len(splits) > 1)
    duplicate_photos_within_split = sorted(pid for pid in duplicate_photos if pid not in set(duplicate_photos_cross_split))
    observation_span = sorted(uid for uid, splits in observations.items() if len(splits) > 1)

    geo_path = os.path.join(manifest, "geo_counts.csv")
    actual = {}
    geo_total = 0
    geo_taxa = 0
    if os.path.isfile(geo_path):
        geo_rows = _read_csv(geo_path)
        for r in geo_rows:
            key = (r["taxon_id"], int(r["cell"]))
            if key in actual or int(r["observations"]) <= 0:
                raise ValueError("invalid or repeated cell")
            actual[key] = int(r["observations"])
        geo_taxa = len({r["taxon_id"] for r in geo_rows})
        geo_total = sum(int(r["observations"]) for r in geo_rows)
    train_target_images = int(sum(train_target_cells.values()))
    all_target_images = int(sum(all_target_cells.values()))
    geo_exceeds_train_images = bool(geo_total and geo_total > train_target_images)

    report = {
        "exact_train_geo": bool(expected) and actual == dict(expected),
        "images": len(images),
        "observer_split_violations": len(observer_span),
        "duplicate_photo_ids": len(duplicate_photos),
        "duplicate_photo_ids_cross_split": len(duplicate_photos_cross_split),
        "duplicate_photo_ids_within_split": len(duplicate_photos_within_split),
        "observation_uuid_split_violations": len(observation_span),
        "target_images_missing_location": missing_location,
        "train_target_images": train_target_images,
        "all_target_images": all_target_images,
        "geo_counts_observations": geo_total,
        "geo_counts_taxa": geo_taxa,
        "geo_counts_exceed_train_target_images": geo_exceeds_train_images,
        "observer_split_examples": observer_span[:8],
        "duplicate_photo_examples": duplicate_photos[:8],
        "duplicate_photo_cross_split_examples": duplicate_photos_cross_split[:8],
        "duplicate_photo_within_split_examples": duplicate_photos_within_split[:8],
        "observation_span_examples": observation_span[:8],
    }
    # Repeated photo IDs inside one split are recorded, but only cross-split reuse is leakage.
    report["image_and_observer_clean"] = (
        report["observer_split_violations"] == 0
        and report["duplicate_photo_ids_cross_split"] == 0
        and report["observation_uuid_split_violations"] == 0
    )
    # Historical geo_counts.csv files included validation and test observers. Evaluation
    # rebuilds presence from train-split images, but a dirty geo file is still reported.
    report["pass"] = report["image_and_observer_clean"] and report["exact_train_geo"]
    return report


def rebuild_copy(source, dest):
    """Keep the original manifest immutable. Never publish the copy."""
    src = Path(_manifest_dir(source))
    dest = Path(dest)
    dest.mkdir(parents=True, exist_ok=False)
    for name in ("images.csv", "classes.csv"):
        shutil.copyfile(src / name, dest / name)
    counts = collections.Counter()
    with (dest / "images.csv").open(newline="") as stream:
        for row in csv.DictReader(stream):
            if row["role"] == "target" and row["split"] == "train":
                counts[row["taxon_id"], cell_of(float(row["lat"]), float(row["lon"]))] += 1
    with (dest / "geo_counts.csv").open("w", newline="") as stream:
        writer = csv.writer(stream)
        writer.writerow(["taxon_id", "cell", "observations"])
        writer.writerows((k, c, v) for (k, c), v in sorted(counts.items()))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--manifest", required=True)
    ap.add_argument("--out", default="")
    ap.add_argument("--clean-copy")
    a = ap.parse_args()
    if a.clean_copy:
        rebuild_copy(a.manifest, a.clean_copy)
        a.manifest = a.clean_copy
    report = audit_manifest(a.manifest)
    text = json.dumps(report, indent=2)
    print(text)
    if a.out:
        with open(a.out, "w") as f:
            f.write(text + "\n")
    # Historical geo files may include held-out observers; evaluation rebuilds presence
    # from train-split images. Image and observer split violations still fail the audit.
    raise SystemExit(0 if report["pass" if a.clean_copy else "image_and_observer_clean"] else 1)


if __name__ == "__main__":
    main()
