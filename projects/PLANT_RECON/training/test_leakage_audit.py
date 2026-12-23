#!/usr/bin/env python3
"""Leakage-audit and train-only geo presence tests."""
import csv
import os
import sys
import tempfile
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import audit_leakage  # noqa: E402
import geo_presence  # noqa: E402


def _write_manifest(path, images, geo_rows):
    os.makedirs(path, exist_ok=True)
    with open(os.path.join(path, "images.csv"), "w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=list(images[0].keys()))
        w.writeheader()
        w.writerows(images)
    with open(os.path.join(path, "classes.csv"), "w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=["class_index", "taxon_id", "name"])
        w.writeheader()
        w.writerow({"class_index": 0, "taxon_id": "601", "name": "Acer negundo"})
    with open(os.path.join(path, "geo_counts.csv"), "w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=["taxon_id", "cell", "observations"])
        w.writeheader()
        w.writerows(geo_rows)


class LeakageAuditTest(unittest.TestCase):
    def test_clean_observer_split_passes_image_checks(self):
        d = tempfile.mkdtemp()
        images = [
            {"photo_id": "1", "ext": "jpg", "label": "601", "taxon_id": "601", "observer_id": "a",
             "observation_uuid": "u1", "license": "cc0", "split": "train", "role": "target",
             "kingdom": "plantae", "lat": "40.0", "lon": "-82.0", "month": "6", "region": "US"},
            {"photo_id": "2", "ext": "jpg", "label": "601", "taxon_id": "601", "observer_id": "b",
             "observation_uuid": "u2", "license": "cc0", "split": "val", "role": "target",
             "kingdom": "plantae", "lat": "40.0", "lon": "-82.0", "month": "6", "region": "US"},
        ]
        _write_manifest(d, images, [{"taxon_id": "601", "cell": "1", "observations": "1"}])
        report = audit_leakage.audit_manifest(d)
        self.assertTrue(report["image_and_observer_clean"])
        self.assertFalse(report["pass"])  # matching totals but wrong cell
        clean = os.path.join(d, "clean")
        audit_leakage.rebuild_copy(d, clean)
        self.assertTrue(audit_leakage.audit_manifest(clean)["pass"])
        self.assertFalse(audit_leakage.audit_manifest(d)["pass"])
        self.assertEqual(0, report["observer_split_violations"])
        self.assertEqual(0, report["duplicate_photo_ids_cross_split"])

    def test_observer_spanning_splits_is_reported(self):
        d = tempfile.mkdtemp()
        images = [
            {"photo_id": "1", "ext": "jpg", "label": "601", "taxon_id": "601", "observer_id": "a",
             "observation_uuid": "u1", "license": "cc0", "split": "train", "role": "target",
             "kingdom": "plantae", "lat": "40.0", "lon": "-82.0", "month": "6", "region": "US"},
            {"photo_id": "2", "ext": "jpg", "label": "601", "taxon_id": "601", "observer_id": "a",
             "observation_uuid": "u2", "license": "cc0", "split": "test", "role": "target",
             "kingdom": "plantae", "lat": "41.0", "lon": "-82.0", "month": "6", "region": "US"},
        ]
        _write_manifest(d, images, [{"taxon_id": "601", "cell": "1", "observations": "2"}])
        report = audit_leakage.audit_manifest(d)
        self.assertFalse(report["image_and_observer_clean"])
        self.assertEqual(1, report["observer_split_violations"])

    def test_duplicate_photo_across_splits_is_leakage(self):
        d = tempfile.mkdtemp()
        images = [
            {"photo_id": "1", "ext": "jpg", "label": "601", "taxon_id": "601", "observer_id": "a",
             "observation_uuid": "u1", "license": "cc0", "split": "train", "role": "target",
             "kingdom": "plantae", "lat": "40.0", "lon": "-82.0", "month": "6", "region": "US"},
            {"photo_id": "1", "ext": "jpg", "label": "601", "taxon_id": "601", "observer_id": "b",
             "observation_uuid": "u2", "license": "cc0", "split": "test", "role": "target",
             "kingdom": "plantae", "lat": "41.0", "lon": "-82.0", "month": "6", "region": "US"},
        ]
        _write_manifest(d, images, [{"taxon_id": "601", "cell": "1", "observations": "1"}])
        report = audit_leakage.audit_manifest(d)
        self.assertFalse(report["image_and_observer_clean"])
        self.assertEqual(1, report["duplicate_photo_ids_cross_split"])

    def test_duplicate_photo_within_one_split_is_recorded_not_failed(self):
        d = tempfile.mkdtemp()
        images = [
            {"photo_id": "1", "ext": "jpg", "label": "601", "taxon_id": "601", "observer_id": "a",
             "observation_uuid": "u1", "license": "cc0", "split": "train", "role": "target",
             "kingdom": "plantae", "lat": "40.0", "lon": "-82.0", "month": "6", "region": "US"},
            {"photo_id": "1", "ext": "jpg", "label": "601", "taxon_id": "601", "observer_id": "a",
             "observation_uuid": "u1", "license": "cc0", "split": "train", "role": "target",
             "kingdom": "plantae", "lat": "40.0", "lon": "-82.0", "month": "6", "region": "US"},
        ]
        _write_manifest(d, images, [{"taxon_id": "601", "cell": "1", "observations": "1"}])
        report = audit_leakage.audit_manifest(d)
        self.assertTrue(report["image_and_observer_clean"])
        self.assertEqual(1, report["duplicate_photo_ids_within_split"])
        self.assertEqual(0, report["duplicate_photo_ids_cross_split"])

    def test_presence_uses_train_split_images_only(self):
        d = tempfile.mkdtemp()
        images = []
        for i, split in enumerate(("train", "train", "val", "test", "test")):
            images.append({
                "photo_id": str(i), "ext": "jpg", "label": "601", "taxon_id": "601",
                "observer_id": f"o{i}", "observation_uuid": f"u{i}", "license": "cc0",
                "split": split, "role": "target", "kingdom": "plantae",
                "lat": "40.0", "lon": "-82.0", "month": "6", "region": "US",
            })
        # Historical geo file counts every split; presence must ignore that leakage.
        _write_manifest(d, images, [{"taxon_id": "601", "cell": str(geo_presence.cell_of(40.0, -82.0)), "observations": "5"}])
        classes = [{"class_index": "0", "taxon_id": "601"}]
        presence = geo_presence.build_presence(d, classes, min_count=2)
        self.assertIsNotNone(presence)
        self.assertTrue(presence[0], "two training observations in one cell must create presence")
        leaked = geo_presence.build_presence_from_geo_counts(d, classes, min_count=2)
        self.assertTrue(leaked[0])
        counts = geo_presence.train_presence_counts(d, classes)
        self.assertEqual(2, sum(counts[0].values()))


if __name__ == "__main__":
    unittest.main(verbosity=1)
