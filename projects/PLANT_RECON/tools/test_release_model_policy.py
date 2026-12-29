#!/usr/bin/env python3
"""Static release-policy checks for research-only recognition assets."""
from pathlib import Path
import unittest

ROOT = Path(__file__).resolve().parents[1]
RELEASE = ROOT / "android/app/src/release/java/com/genesisentertainment/plantrecon/recognition/ResearchModelProvider.kt"
DEBUG = ROOT / "android/app/src/debug/java/com/genesisentertainment/plantrecon/recognition/ResearchModelProvider.kt"
GRADLE = ROOT / "android/app/build.gradle.kts"

class ReleaseModelPolicyTests(unittest.TestCase):
    def test_release_loads_only_the_finished_photo_id(self):
        source = RELEASE.read_text(encoding="utf-8")
        body = source.split("): BotanicalRecognizer? {", 1)[1].strip()
        self.assertTrue(body.startswith("if (!BuildConfig.PHOTO_ID) return null"))
        for name in ("research-genesis", "research-shared-guard", "AssetModelSource"):
            self.assertNotIn(name, source)

    def test_photo_id_needs_its_private_assets_and_release_is_not_marked_as_a_test(self):
        source = GRADLE.read_text(encoding="utf-8")
        self.assertIn('buildConfigField("boolean", "PHOTO_ID", "false")', source)
        self.assertEqual(source.count('"PHOTO_ID", "true"'), 1)
        self.assertIn('if (photoIdAssets != null) buildConfigField("boolean", "PHOTO_ID", "true")', source)
        self.assertNotIn("versionNameSuffix", source)

    def test_debug_model_requires_research_only_nonshipping_manifest(self):
        source = DEBUG.read_text(encoding="utf-8")
        self.assertIn('report.optBoolean("research_only", false) && !report.optBoolean("shipping_allowed", true)', source)

    def test_debug_positive_species_outputs_are_downgraded(self):
        source = DEBUG.read_text(encoding="utf-8")
        self.assertIn("RecognitionOutcome.Identified -> RecognitionOutcome.Inconclusive", source)
        self.assertIn("RecognitionOutcome.GroupLevel -> RecognitionOutcome.Inconclusive", source)

if __name__ == "__main__":
    unittest.main()
