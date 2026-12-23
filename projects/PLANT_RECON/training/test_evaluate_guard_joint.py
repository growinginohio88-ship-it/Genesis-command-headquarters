#!/usr/bin/env python3
import unittest
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
import numpy as np
import evaluate_guard_joint as g


class GuardJointMetrics(unittest.TestCase):
    def test_alert_summary_separates_recall_misses_and_false_warnings(self):
        alert = np.array([True, False, True, True, False])
        hazard = np.array([True, True, False, False, False])
        role = np.array(["target", "target", "target", "nonplant", "unsupported"])
        s = g.summarize_alerts(alert, hazard, role)
        self.assertEqual(s["hazard_examples"], 2)
        self.assertEqual(s["hazard_alerts"], 1)
        self.assertEqual(s["missed_hazards"], 1)
        self.assertEqual(s["false_warnings_other_catalog"], 1)
        self.assertEqual(s["false_warnings_nonplant"], 1)
        self.assertEqual(s["hazard_recall"], 0.5)

    def test_dangerous_rows_count_confident_wrong_answers(self):
        classes = [
            {"name": "Taxus baccata", "class_index": "0", "forced": "1"},
            {"name": "Taxus canadensis", "class_index": "1", "forced": "1"},
        ]
        y = np.array([0, 0, 1])
        kind = np.array([0, 3, 0])
        pick = np.array([1, -1, 1])
        rows = g.dangerous_rows(kind, pick, y, classes, ["Taxus baccata", "Lepiota subincarnata"])
        self.assertEqual(rows[0]["test_images"], 2)
        self.assertEqual(rows[0]["app_identified_wrong"], 1)
        self.assertEqual(rows[0]["app_identified_correct"], 0)
        self.assertEqual(rows[1]["test_images"], 0)
        self.assertFalse(rows[1]["present_in_label_map"])

    def test_empty_denominator_is_null_not_zero(self):
        s = g.summarize_alerts(np.array([], dtype=bool), np.array([], dtype=bool), np.array([]))
        self.assertIsNone(s["hazard_recall"])
        self.assertEqual(s["missed_hazards"], 0)


if __name__ == "__main__":
    unittest.main()
