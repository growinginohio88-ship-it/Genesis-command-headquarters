#!/usr/bin/env python3
"""Static release-policy checks for research-only recognition assets."""
from pathlib import Path
import unittest

ROOT = Path(__file__).resolve().parents[1]
RELEASE = ROOT / "android/app/src/release/java/com/genesisentertainment/plantrecon/recognition/ResearchModelProvider.kt"
DEBUG = ROOT / "android/app/src/debug/java/com/genesisentertainment/plantrecon/recognition/ResearchModelProvider.kt"

class ReleaseModelPolicyTests(unittest.TestCase):
    def test_release_source_set_never_loads_research_models(self):
        source = RELEASE.read_text(encoding="utf-8")
        self.assertIn("BotanicalRecognizer? = null", source)

    def test_debug_model_requires_research_only_nonshipping_manifest(self):
        source = DEBUG.read_text(encoding="utf-8")
        self.assertIn('report.optBoolean("research_only", false) && !report.optBoolean("shipping_allowed", true)', source)

    def test_debug_positive_species_outputs_are_downgraded(self):
        source = DEBUG.read_text(encoding="utf-8")
        self.assertIn("RecognitionOutcome.Identified -> RecognitionOutcome.Inconclusive", source)
        self.assertIn("RecognitionOutcome.GroupLevel -> RecognitionOutcome.Inconclusive", source)

if __name__ == "__main__":
    unittest.main()
