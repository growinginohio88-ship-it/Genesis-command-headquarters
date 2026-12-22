#!/usr/bin/env python3
import sys
import unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import collect_dangerous_holdout as holdout
import inat_manifest


class DangerousHoldoutCollection(unittest.TestCase):
    def test_split_matches_manifest_rule(self):
        self.assertEqual(inat_manifest.split_for("315502"), holdout.inat_manifest.split_for("315502"))
        self.assertIn(inat_manifest.split_for("1"), {"train", "val", "test"})

    def test_train_and_val_observers_are_rejected(self):
        observation = {
            "quality_grade": "research",
            "obscured": False,
            "geojson": {"coordinates": [-83.0, 42.0]},
            "taxon": {"name": "Taxus baccata", "rank": "species"},
            "user": {"id": None},
            "photos": [{"id": 1, "license_code": "cc-by", "url": "https://example.test/photos/1/square.jpg"}],
        }
        # Find one observer for each split rather than assuming a particular id.
        found = {}
        for i in range(1, 400):
            split = inat_manifest.split_for(str(i))
            found.setdefault(split, str(i))
            if len(found) == 3:
                break
        self.assertEqual(set(found), {"train", "val", "test"})
        photos = set()
        observers = {"train": set(), "val": set(), "test": set()}
        for split, observer in found.items():
            observation["user"] = {"id": int(observer)}
            row = holdout.candidate_from_observation(observation, "Taxus baccata", photos, observers)
            if split == "test":
                self.assertIsNotNone(row)
                self.assertEqual(row["split"], "test")
            else:
                self.assertIsNone(row)

    def test_manifest_photo_and_observer_leakage_are_rejected(self):
        observer = next(str(i) for i in range(1, 400) if inat_manifest.split_for(str(i)) == "test")
        observation = {
            "quality_grade": "research",
            "obscured": False,
            "geojson": {"coordinates": [-83.0, 42.0]},
            "taxon": {"name": "Lepiota subincarnata", "rank": "species"},
            "user": {"id": int(observer)},
            "photos": [{"id": 99, "license_code": "cc0", "url": "https://example.test/photos/99/square.jpg"}],
        }
        self.assertIsNone(holdout.candidate_from_observation(
            observation, "Lepiota subincarnata", {"99"}, {"train": set(), "val": set(), "test": set()}
        ))
        self.assertIsNone(holdout.candidate_from_observation(
            observation, "Lepiota subincarnata", set(), {"train": {observer}, "val": set(), "test": set()}
        ))

    def test_selection_prefers_distinct_observers_then_fills(self):
        rows = [
            {"observer_id": "a", "photo_id": "1"},
            {"observer_id": "a", "photo_id": "2"},
            {"observer_id": "b", "photo_id": "3"},
            {"observer_id": "c", "photo_id": "4"},
        ]
        chosen = holdout.select_candidates(rows, 3)
        self.assertEqual([r["photo_id"] for r in chosen], ["1", "3", "4"])
        filled = holdout.select_candidates(rows, 4)
        self.assertEqual([r["photo_id"] for r in filled], ["1", "3", "4", "2"])

    def test_non_target_and_unlicensed_photos_are_rejected(self):
        observer = next(str(i) for i in range(1, 400) if inat_manifest.split_for(str(i)) == "test")
        observation = {
            "quality_grade": "research",
            "geojson": {"coordinates": [2.3, 48.8]},
            "taxon": {"name": "Taxus canadensis", "rank": "species"},
            "user": {"id": int(observer)},
            "photos": [{"id": 7, "license_code": "cc-by-nc", "url": "https://example.test/x.jpg"}],
        }
        self.assertFalse(holdout.taxon_matches(observation["taxon"], "Taxus baccata"))
        self.assertIsNone(holdout.first_licensed_photo(observation))


if __name__ == "__main__":
    unittest.main()
