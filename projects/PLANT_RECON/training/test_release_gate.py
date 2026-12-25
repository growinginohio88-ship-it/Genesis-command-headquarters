#!/usr/bin/env python3
"""Release gate regression tests. Run: python3 -I training/test_release_gate.py"""
import os
import sys
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import release_gate  # noqa: E402


GOOD_METRICS = {
    "species_precision": 0.97,
    "unsupported_false_accept_rate": 0.02,
    "nonplant_false_accept_rate": 0.002,
}


class ReleaseGateTest(unittest.TestCase):
    def test_passes_only_when_all_required_evidence_is_present(self):
        result = release_gate.evaluate_release_gate(
            validation_target_met=True,
            test_metrics={"without_location": GOOD_METRICS},
            dangerous_taxa=[
                {"name": "Conium maculatum", "test_images": 4, "app_identified_wrong": 0},
                {"name": "Toxicodendron radicans", "test_images": 5, "app_identified_wrong": 0},
            ],
            license_reviewed=True,
        )
        self.assertTrue(result["eligible"], result["reasons"])

    def test_blocks_commercial_release_until_licenses_are_reviewed(self):
        result = release_gate.evaluate_release_gate(
            validation_target_met=True,
            test_metrics={"without_location": GOOD_METRICS},
            dangerous_taxa=[
                {"name": "Conium maculatum", "test_images": 4, "app_identified_wrong": 0},
                {"name": "Toxicodendron radicans", "test_images": 5, "app_identified_wrong": 0},
            ],
            license_reviewed=False,
        )
        self.assertFalse(result["eligible"])
        self.assertFalse(result["license_reviewed"])
        self.assertTrue(any("rights have not been explicitly cleared" in reason for reason in result["reasons"]))

    def test_blocks_validation_or_holdout_metric_failure(self):
        result = release_gate.evaluate_release_gate(
            validation_target_met=False,
            test_metrics={"without_location": dict(GOOD_METRICS, species_precision=0.80)},
            dangerous_taxa=[{"name": "Conium maculatum", "test_images": 3, "app_identified_wrong": 0}],
        )
        self.assertFalse(result["eligible"])
        self.assertTrue(any("Validation calibration" in reason for reason in result["reasons"]))
        self.assertTrue(any("species precision" in reason for reason in result["reasons"]))

    def test_blocks_confidently_wrong_dangerous_species_answers(self):
        result = release_gate.evaluate_release_gate(
            validation_target_met=True,
            test_metrics={"without_location": GOOD_METRICS},
            dangerous_taxa=[{"name": "Conium maculatum", "test_images": 8, "app_identified_wrong": 1}],
        )
        self.assertFalse(result["eligible"])
        self.assertEqual("Conium maculatum", result["dangerous_taxa_wrong_answers"][0]["name"])

    def test_blocks_under_sampled_dangerous_taxa(self):
        result = release_gate.evaluate_release_gate(
            validation_target_met=True,
            test_metrics={"without_location": GOOD_METRICS},
            dangerous_taxa=[{"name": "Amanita ocreata", "test_images": 2, "app_identified_wrong": 0}],
        )
        self.assertFalse(result["eligible"])
        self.assertEqual(2, result["dangerous_taxa_under_sampled"][0]["test_images"])

    def test_checks_location_enabled_metrics_and_wrong_answers(self):
        result = release_gate.evaluate_release_gate(
            validation_target_met=True,
            test_metrics={
                "without_location": GOOD_METRICS,
                "with_location": dict(GOOD_METRICS, nonplant_false_accept_rate=0.02),
            },
            dangerous_taxa=[
                {"name": "Conium maculatum", "test_images": 4, "app_identified_wrong": 0,
                 "app_identified_wrong_with_location": 1}
            ],
        )
        self.assertFalse(result["eligible"])
        self.assertTrue(any("with_location" in reason for reason in result["reasons"]))

    def test_blocks_empty_evidence(self):
        result = release_gate.evaluate_release_gate(
            validation_target_met=True, test_metrics={}, dangerous_taxa=[], license_reviewed=True)
        self.assertFalse(result["eligible"])
        self.assertEqual(2, len(result["reasons"]))

    def test_blocks_missing_and_nonfinite_metrics(self):
        for metrics in ({}, dict(GOOD_METRICS, species_precision=float("nan")),
                        dict(GOOD_METRICS, nonplant_false_accept_rate=-0.1)):
            with self.subTest(metrics=metrics):
                result = release_gate.evaluate_release_gate(
                    validation_target_met=True, test_metrics={"without_location": metrics},
                    dangerous_taxa=[{"name": "Conium maculatum", "test_images": 5, "app_identified_wrong": 0}],
                    license_reviewed=True)
                self.assertFalse(result["eligible"])

    def test_blocks_missing_dangerous_outcomes(self):
        for taxon in ({"name": "Conium maculatum", "test_images": 5},
                      {"name": "Conium maculatum", "test_images": 5, "app_identified_wrong": -1}):
            result = release_gate.evaluate_release_gate(
                validation_target_met=True, test_metrics={"without_location": GOOD_METRICS},
                dangerous_taxa=[taxon], license_reviewed=True)
            self.assertFalse(result["eligible"])


if __name__ == "__main__":
    unittest.main(verbosity=1)
