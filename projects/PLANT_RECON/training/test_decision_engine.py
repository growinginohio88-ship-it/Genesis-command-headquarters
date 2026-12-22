#!/usr/bin/env python3
"""Decision-engine regression tests. Run: python3 -I training/test_decision_engine.py"""
import os
import sys
import unittest

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import decision_engine  # noqa: E402


def _toy():
    # Two genera, four species. Labels: 0/1 genus 0, 2/3 genus 1. Families match genera.
    n = 4
    genus_of = np.array([0, 0, 1, 1])
    family_of = np.array([0, 0, 1, 1])
    kingdom_of = np.array([0, 0, 0, 0])
    return n, genus_of, family_of, kingdom_of


class DecisionEngineTest(unittest.TestCase):
    def test_group_answers_count_as_unsupported_false_accepts(self):
        n, genus_of, family_of, kingdom_of = _toy()
        # Unsupported photo whose species mass is split across genus 0, with the
        # leading species still ahead of the unknown classes so the old engine
        # would fall through to a genus answer.
        P = np.array([[0.32, 0.30, 0.05, 0.05, 0.15, 0.13]])
        gk = np.array([0])
        th = dict(identifyMinScore=0.85, identifyMinMargin=0.0, groupMinScore=0.50,
                  groupMinMargin=0.0, groupMinTopScore=0.0, groupMaxUnknownMass=1.0,
                  nonPlantRejectScore=0.5, possibilityMinScore=0.05)
        kind, pick = decision_engine.simulate(P, gk, th, n, genus_of, family_of, kingdom_of)
        self.assertEqual(1, int(kind[0]), "split supported-genus mass currently falls back to genus")
        met = decision_engine.outcome_metrics(kind, pick, np.array([n]), n, genus_of, family_of, np.array(["unsupported"]))
        self.assertEqual(1, met["unsupported_group_accepted"])
        self.assertEqual(1.0, met["unsupported_false_accept_rate"])

    def test_unknown_mass_blocks_group_fallback(self):
        n, genus_of, family_of, kingdom_of = _toy()
        P = np.array([[0.32, 0.30, 0.05, 0.05, 0.15, 0.13]])
        gk = np.array([0])
        th = dict(identifyMinScore=0.85, identifyMinMargin=0.0, groupMinScore=0.50,
                  groupMinMargin=0.10, groupMinTopScore=0.20, groupMaxUnknownMass=0.20,
                  nonPlantRejectScore=0.5, possibilityMinScore=0.05)
        kind, _ = decision_engine.simulate(P, gk, th, n, genus_of, family_of, kingdom_of)
        self.assertGreaterEqual(int(kind[0]), 3)

    def test_supported_genus_fallback_still_works_when_unknown_mass_is_low(self):
        n, genus_of, family_of, kingdom_of = _toy()
        P = np.array([[0.40, 0.38, 0.05, 0.05, 0.06, 0.06]])
        gk = np.array([0])
        th = dict(identifyMinScore=0.85, identifyMinMargin=0.10, groupMinScore=0.60,
                  groupMinMargin=0.10, groupMinTopScore=0.20, groupMaxUnknownMass=0.20,
                  nonPlantRejectScore=0.5, possibilityMinScore=0.05)
        kind, pick = decision_engine.simulate(P, gk, th, n, genus_of, family_of, kingdom_of)
        self.assertEqual(1, int(kind[0]))
        self.assertEqual(0, int(pick[0]))

    def test_calibration_refuses_group_thresholds_that_exceed_rejection_limits(self):
        n, genus_of, family_of, kingdom_of = _toy()
        rng = np.random.default_rng(0)
        rows = []
        labels = []
        roles = []
        # Confident correct targets.
        for _ in range(40):
            p = np.array([0.92, 0.03, 0.02, 0.01, 0.01, 0.01])
            rows.append(p)
            labels.append(0)
            roles.append("target")
        # Unsupported lookalikes that previously leaked through genus fallback.
        for _ in range(20):
            p = np.array([0.32, 0.30, 0.05, 0.05, 0.15, 0.13])
            rows.append(p + rng.normal(0, 0.005, size=6))
            labels.append(n)
            roles.append("unsupported")
        # Non-plants with residual plant mass.
        for _ in range(20):
            p = np.array([0.20, 0.18, 0.04, 0.03, 0.10, 0.45])
            rows.append(np.clip(p, 0.001, None))
            labels.append(n + 1)
            roles.append("nonplant")
        P = np.vstack(rows)
        P = np.clip(P, 0, None)
        P = P / P.sum(1, keepdims=True)
        gk = np.array([0] * 40 + [0] * 20 + [2] * 20)
        role = np.array(roles)
        y = np.array(labels)
        th = decision_engine.calibrate(P, gk, y, n, genus_of, family_of, kingdom_of, role, 0.95, 0.10, 0.01)
        kind, pick = decision_engine.simulate(P, gk, th, n, genus_of, family_of, kingdom_of)
        met = decision_engine.outcome_metrics(kind, pick, y, n, genus_of, family_of, role)
        self.assertLessEqual(met["unsupported_false_accept_rate"], 0.10)
        self.assertLessEqual(met["nonplant_false_accept_rate"], 0.01)
        self.assertGreaterEqual(met["species_precision"], 0.95)
        self.assertGreaterEqual(th.get("selectionPrecision", 0.0), 0.95)
        self.assertTrue(th["targetMetOnValidation"])

    def test_legacy_manifests_keep_historical_group_defaults(self):
        self.assertEqual(0.0, decision_engine.threshold({}, "groupMinMargin"))
        self.assertEqual(1.0, decision_engine.threshold({}, "groupMaxUnknownMass"))

    def test_prepared_decisions_match_simulate_across_batches(self):
        n, genus_of, family_of, kingdom_of = _toy()
        rng = np.random.default_rng(1)
        P = rng.random((5000, n + 2))
        P = P / P.sum(1, keepdims=True)
        gk = rng.integers(0, 4, size=5000)
        th = dict(identifyMinScore=0.40, identifyMinMargin=0.05, groupMinScore=0.55,
                  groupMinMargin=0.05, groupMinTopScore=0.10, groupMaxUnknownMass=0.40,
                  nonPlantRejectScore=0.50, possibilityMinScore=0.05)
        kind, pick = decision_engine.simulate(P, gk, th, n, genus_of, family_of, kingdom_of)
        cache = decision_engine.prepare_rows(P, gk, n, genus_of, family_of, kingdom_of)
        kind2, pick2 = decision_engine.decide_prepared(cache, th)
        np.testing.assert_array_equal(kind, kind2)
        np.testing.assert_array_equal(pick, pick2)

    def test_gate_calibration_does_not_collapse_to_strictest_when_pass_rate_is_short(self):
        n, genus_of, family_of, kingdom_of = _toy()
        # Gate is usually correct but never reaches a 98% pass rate.
        gate_probs = np.array([[0.70, 0.20, 0.10, 0.00]] * 90 + [[0.20, 0.70, 0.10, 0.00]] * 10)
        species = np.tile(np.array([0.92, 0.03, 0.02, 0.01, 0.01, 0.01]), (100, 1))
        y = np.array([0] * 100)
        role = np.array(["target"] * 100)
        row_kingdom = np.array([0] * 100)
        th = dict(identifyMinScore=0.85, identifyMinMargin=0.0, groupMinScore=1.01,
                  nonPlantRejectScore=0.5, possibilityMinScore=0.05)
        chosen = decision_engine.calibrate_gate_rows(
            gate_probs, species, y, n, genus_of, family_of, kingdom_of, row_kingdom, role,
            th, 0.10, 0.01, min_organism_pass=0.98)
        self.assertNotEqual("strictest_fallback", chosen["selection"])
        self.assertLess(chosen["minimum"], 0.95)
        self.assertGreaterEqual(chosen["organism_pass"], 0.90)

    def test_location_merge_never_loosens_rejection_thresholds(self):
        without_location = dict(identifyMinScore=0.85, identifyMinMargin=0.0, closeMatchMinScore=0.85,
                                groupMinScore=0.70, groupMinMargin=0.05, groupMinTopScore=0.10,
                                groupMaxUnknownMass=0.30, nonPlantRejectScore=0.50, targetMetOnValidation=True)
        with_location = dict(identifyMinScore=0.95, identifyMinMargin=0.05, closeMatchMinScore=0.95,
                             groupMinScore=0.80, groupMinMargin=0.10, groupMinTopScore=0.15,
                             groupMaxUnknownMass=0.20, nonPlantRejectScore=0.55, targetMetOnValidation=True)
        merged = decision_engine.merge_location_thresholds(without_location, with_location)
        self.assertEqual(0.95, merged["identifyMinScore"])
        self.assertEqual(0.80, merged["groupMinScore"])
        self.assertEqual(0.10, merged["groupMinMargin"])
        self.assertEqual(0.20, merged["groupMaxUnknownMass"])
        self.assertEqual(0.55, merged["nonPlantRejectScore"])


if __name__ == "__main__":
    unittest.main(verbosity=1)
