#!/usr/bin/env python3
"""Static release-policy checks for research-only recognition assets."""
from pathlib import Path
import unittest

ROOT = Path(__file__).resolve().parents[1]
RELEASE = ROOT / "android/app/src/release/java/com/genesisentertainment/plantrecon/recognition/ResearchModelProvider.kt"
DEBUG = ROOT / "android/app/src/debug/java/com/genesisentertainment/plantrecon/recognition/ResearchModelProvider.kt"
GRADLE = ROOT / "android/app/build.gradle.kts"

class ReleaseModelPolicyTests(unittest.TestCase):
    def test_release_loads_photo_id_only_in_a_play_testing_build(self):
        source = RELEASE.read_text(encoding="utf-8")
        body = source.split("): BotanicalRecognizer? {", 1)[1].strip()
        self.assertTrue(body.startswith("if (!BuildConfig.PHOTO_ID_TEST) return null"))
        for name in ("research-genesis", "research-shared-guard", "AssetModelSource"):
            self.assertNotIn(name, source)

    def test_play_testing_is_off_unless_asked_for(self):
        source = GRADLE.read_text(encoding="utf-8")
        self.assertIn('buildConfigField("boolean", "PHOTO_ID_TEST", "false")', source)
        self.assertEqual(source.count('"PHOTO_ID_TEST", "true"'), 1)
        self.assertRegex(source, r'if \(playTestAssets != null\) \{\s+versionNameSuffix = "-test"\s+buildConfigField\("boolean", "PHOTO_ID_TEST", "true"\)')

    def test_debug_model_requires_research_only_nonshipping_manifest(self):
        source = DEBUG.read_text(encoding="utf-8")
        self.assertIn('report.optBoolean("research_only", false) && !report.optBoolean("shipping_allowed", true)', source)

    def test_debug_positive_species_outputs_are_downgraded(self):
        source = DEBUG.read_text(encoding="utf-8")
        self.assertIn("RecognitionOutcome.Identified -> RecognitionOutcome.Inconclusive", source)
        self.assertIn("RecognitionOutcome.GroupLevel -> RecognitionOutcome.Inconclusive", source)

if __name__ == "__main__":
    unittest.main()
