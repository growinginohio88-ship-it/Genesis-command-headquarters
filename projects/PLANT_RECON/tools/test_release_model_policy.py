#!/usr/bin/env python3
"""Static release-policy checks for research-only recognition assets."""
from pathlib import Path
import unittest

ROOT = Path(__file__).resolve().parents[1]
RELEASE = ROOT / "android/app/src/release/java/com/genesisentertainment/plantrecon/recognition/ResearchModelProvider.kt"
DEBUG = ROOT / "android/app/src/debug/java/com/genesisentertainment/plantrecon/recognition/ResearchModelProvider.kt"
GRADLE = ROOT / "android/app/build.gradle.kts"

class ReleaseModelPolicyTests(unittest.TestCase):
    def test_release_loads_photo_id_only_when_external_assets_are_enabled(self):
        source = RELEASE.read_text(encoding="utf-8")
        body = source.split("): BotanicalRecognizer? {", 1)[1].strip()
        self.assertTrue(body.startswith("if (!BuildConfig.PHOTO_ID) return null"))
        for name in ("research-genesis", "research-shared-guard", "AssetModelSource"):
            self.assertNotIn(name, source)

    def test_photo_id_is_off_without_the_external_asset_property(self):
        source = GRADLE.read_text(encoding="utf-8")
        self.assertIn('providers.gradleProperty("photoIdAssets").orNull', source)
        self.assertIn('buildConfigField("boolean", "PHOTO_ID", "false")', source)
        self.assertEqual(source.count('"PHOTO_ID", "true"'), 1)
        self.assertRegex(source, r'if \(photoIdAssets != null\) buildConfigField\("boolean", "PHOTO_ID", "true"\)')
        self.assertIn('withPhotoId.set(folder != null)', source)

    def test_external_photo_model_keeps_checksums_catalog_pairing_and_research_marker(self):
        source = (ROOT / "android/app/src/main/java/com/genesisentertainment/plantrecon/recognition/EverydayModel.kt").read_text(encoding="utf-8")
        self.assertIn('ModelLoader.sha256Hex(bytes) == entry.getString("sha256")', source)
        self.assertIn('data.taxon(t.taxonId) != null', source)
        self.assertIn('researchOnly = spec.getBoolean("research_only")', source)

    def test_approved_unified_release_is_distinct_from_research_and_test_signing(self):
        source = GRADLE.read_text(encoding="utf-8")
        self.assertIn('!localGuardBenchmark && !unifiedResearch', source)
        self.assertIn('unifiedResearch || unifiedRelease', source)
        self.assertIn('require(!unifiedRelease || playLicenseKey.isNotBlank())', source)
        loader = (ROOT / "android/app/src/main/java/com/genesisentertainment/plantrecon/recognition/EverydayModel.kt").read_text(encoding="utf-8")
        self.assertIn('!manifest.getBoolean("research_only") && manifest.getBoolean("shipping_allowed")', loader)
        self.assertIn('CEO-2027-01-01-PLANT-RECON-034', loader)
        self.assertIn('release auxiliary identity', loader)

    def test_debug_model_requires_research_only_nonshipping_manifest(self):
        source = DEBUG.read_text(encoding="utf-8")
        self.assertIn('report.optBoolean("research_only", false) && !report.optBoolean("shipping_allowed", true)', source)

    def test_debug_positive_species_outputs_are_downgraded(self):
        source = DEBUG.read_text(encoding="utf-8")
        self.assertIn("RecognitionOutcome.Identified -> RecognitionOutcome.Inconclusive", source)
        self.assertIn("RecognitionOutcome.GroupLevel -> RecognitionOutcome.Inconclusive", source)

if __name__ == "__main__":
    unittest.main()
