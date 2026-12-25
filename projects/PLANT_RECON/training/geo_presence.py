#!/usr/bin/env python3
"""Train-split-only geographic presence maps for the optional location prior."""
from __future__ import annotations

import collections
import csv
import os

CELL_DEG = 2.0
ROWS = int(180 / CELL_DEG)
COLS = int(360 / CELL_DEG)


def cell_of(lat, lon):
    if not (-90 <= lat <= 90 and -180 <= lon <= 180):
        raise ValueError("invalid coordinates")
    row = min(ROWS - 1, max(0, int((lat + 90.0) // CELL_DEG)))
    col = min(COLS - 1, max(0, int((lon + 180.0) // CELL_DEG)))
    return row * COLS + col


def _presence_from_counts(counts, n_classes, min_count):
    presence = []
    for ci in range(n_classes):
        hood = collections.Counter()
        for cell, n in counts[ci].items():
            row, col = divmod(cell, COLS)
            for dr in (-1, 0, 1):
                neighbour_row = row + dr
                if not 0 <= neighbour_row < ROWS:
                    continue
                for dc in (-1, 0, 1):
                    hood[neighbour_row * COLS + (col + dc) % COLS] += n
        presence.append(sorted(c for c, n in hood.items() if n >= min_count and c >= 0))
    return presence


def train_presence_counts(manifest, classes):
    """Count train-split target images per class and 2-degree cell."""
    path = os.path.join(manifest, "images.csv")
    cls_index = {c["taxon_id"]: int(c["class_index"]) for c in classes}
    counts = collections.defaultdict(collections.Counter)
    if not os.path.isfile(path):
        return counts
    with open(path, newline="") as f:
        for row in csv.DictReader(f):
            if row.get("split") != "train" or row.get("role") != "target":
                continue
            ci = cls_index.get(row.get("taxon_id") or row.get("label"))
            if ci is None:
                continue
            try:
                cell = cell_of(float(row["lat"]), float(row["lon"]))
            except (KeyError, TypeError, ValueError):
                continue
            counts[ci][cell] += 1
    return counts


def build_presence_from_geo_counts(manifest, classes, min_count=2):
    """Legacy presence from geo_counts.csv. Historical files included val/test observers."""
    path = os.path.join(manifest, "geo_counts.csv")
    if not os.path.exists(path):
        return None
    cls_index = {c["taxon_id"]: int(c["class_index"]) for c in classes}
    counts = collections.defaultdict(collections.Counter)
    with open(path, newline="") as f:
        for r in csv.DictReader(f):
            ci = cls_index.get(r["taxon_id"])
            if ci is not None:
                counts[ci][int(r["cell"])] += int(r["observations"])
    return _presence_from_counts(counts, len(classes), min_count)


def build_presence(manifest, classes, min_count=2):
    """Per class: cells whose 3x3 neighbourhood holds >= min_count train-split observations.

    Validation and test observers never contribute. A single observation cannot create
    presence by itself when min_count >= 2.
    """
    images_path = os.path.join(manifest, "images.csv")
    if os.path.isfile(images_path):
        counts = train_presence_counts(manifest, classes)
        if any(counts[ci] for ci in range(len(classes))):
            return _presence_from_counts(counts, len(classes), min_count)
    # Never fall back to historical counts when training locations are unavailable.
    return None
