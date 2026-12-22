package com.genesisentertainment.botanical.recognition

import com.genesisentertainment.botanical.Fixtures
import com.genesisentertainment.botanical.evidence.EvidenceImage
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertThrows
import org.junit.Assert.assertTrue
import org.junit.Test

/** Synthetic scores only: checks the combination and integrity rules, not botanical accuracy. */
class SupportModelTest {
    private val labelSha = ModelLoader.sha256Hex(Fixtures.LABELS.toByteArray())
    private val supportBytes = "SYNTHETIC-SUPPORT-NOT-A-MODEL".toByteArray()

    private fun supportKeys(
        sha: String = ModelLoader.sha256Hex(supportBytes),
        labels: String = labelSha,
        weight: String = "0.5",
    ) = """
        support.file=support.bin
        support.sha256=$sha
        support.width=64
        support.height=64
        support.scaling=ZERO_TO_ONE
        support.activation=PROBABILITIES
        support.cropFraction=0.55
        support.weight=$weight
        support.labelsSha256=$labels
        support.license=test fixture
        support.evidence=synthetic unit-test values; thresholds apply to combined scores
    """.trimIndent()

    private fun assets(manifest: String) = ModelAssetSource { name ->
        when (name) {
            ModelLoader.MANIFEST_NAME -> manifest.toByteArray()
            "labels.tsv" -> Fixtures.LABELS.toByteArray()
            "model.bin" -> Fixtures.MODEL_BYTES
            "support.bin" -> supportBytes
            else -> null
        }
    }

    /** Main and support runtimes get their own scripted scores; the factory tells them apart by model file. */
    private fun factory(main: FloatArray, support: FloatArray, supportSize: Int = 7) = RuntimeFactory { m, _ ->
        if (m.modelFile == "support.bin") Fixtures.ScriptedRuntime(ArrayDeque(listOf(support)), supportSize)
        else Fixtures.ScriptedRuntime(ArrayDeque(listOf(main)))
    }

    private fun load(manifest: String, main: FloatArray, support: FloatArray, supportSize: Int = 7) =
        ModelLoader.load(assets(manifest), Fixtures.taxonomy, Fixtures.db, factory(main, support, supportSize))

    private fun scan(load: ModelLoadResult) =
        EngineRecognizer.create(load, Fixtures.taxonomy).quickScan(EvidenceImage(Fixtures.checkerboard())).outcome

    @Test fun zeroWeightLeavesMainScoresUnchanged() {
        val main = floatArrayOf(.6f, .4f, 0f)
        assertTrue(main.contentEquals(SupportFusion.combine(main, floatArrayOf(0f, 0f, 1f), 0f)))
    }

    @Test fun combinedScoresAreAProbabilityVector() {
        val p = SupportFusion.combine(floatArrayOf(.7f, .2f, .1f), floatArrayOf(.1f, .8f, .1f), .5f)
        assertTrue(SupportFusion.isValid(p))
        assertEquals(1f, p.sum(), 1e-4f)
    }

    @Test fun agreementStrengthensAndDisagreementWeakens() {
        val main = floatArrayOf(.6f, .3f, .1f)
        assertTrue(SupportFusion.combine(main, floatArrayOf(.9f, .05f, .05f), .5f)[0] > .6f)
        assertTrue(SupportFusion.combine(main, floatArrayOf(.05f, .9f, .05f), .5f)[0] < .6f)
    }

    @Test fun exactZeroFromOneModelDoesNotEraseTheOther() {
        val p = SupportFusion.combine(floatArrayOf(.99f, .01f), floatArrayOf(0f, 1f), .5f)
        assertTrue(p.all { it > 0f })
    }

    @Test fun incompleteSupportManifestIsRejected() {
        assertThrows(IllegalArgumentException::class.java) {
            ModelManifest.parse(Fixtures.manifest() + "\nsupport.file=support.bin")
        }
    }

    @Test fun supportForAnotherLabelMapIsRefused() {
        val r = load(Fixtures.manifest() + "\n" + supportKeys(labels = "b".repeat(64)), FloatArray(7), FloatArray(7))
        assertTrue(r is ModelLoadResult.Unavailable && r.reason == UnavailableReason.RUNTIME_INCOMPATIBLE)
    }

    @Test fun supportChecksumMismatchIsRefused() {
        val r = load(Fixtures.manifest() + "\n" + supportKeys(sha = "c".repeat(64)), FloatArray(7), FloatArray(7))
        assertTrue(r is ModelLoadResult.Unavailable && r.reason == UnavailableReason.RUNTIME_INCOMPATIBLE)
    }

    @Test fun supportWithWrongOutputSizeIsRefused() {
        val r = load(Fixtures.manifest() + "\n" + supportKeys(), FloatArray(7), FloatArray(5), supportSize = 5)
        assertTrue(r is ModelLoadResult.Unavailable && r.reason == UnavailableReason.RUNTIME_INCOMPATIBLE)
    }

    @Test fun supportEvidenceChangesTheDecision() {
        // Main alone: hemlock .6 vs carrot .4 -> margin .2 is met, would say hemlock.
        // Support strongly says carrot. Confident species answers require top-taxon agreement,
        // so disagreement must abstain rather than follow either model alone.
        val main = Fixtures.v(.6f, .4f, 0f, 0f, 0f, 0f, 0f)
        val support = Fixtures.v(.1f, .9f, 0f, 0f, 0f, 0f, 0f)
        val outcome = scan(load(Fixtures.manifest() + "\n" + supportKeys(), main, support))
        assertFalse(outcome is RecognitionOutcome.Identified)
    }

    @Test fun agreeingSupportCanStillIdentify() {
        val main = Fixtures.v(.05f, .88f, .02f, 0f, .02f, .02f, .01f)
        val support = Fixtures.v(.04f, .90f, .02f, 0f, .02f, .01f, .01f)
        val outcome = scan(load(Fixtures.manifest() + "\n" + supportKeys(), main, support))
        assertTrue(outcome is RecognitionOutcome.Identified)
        assertEquals("daucus_carota", (outcome as RecognitionOutcome.Identified).primary.taxonId.value)
    }

    @Test fun disagreementBetweenModelsAbstains() {
        // Each model alone is sure, but they disagree: the combination must not confirm either.
        val main = Fixtures.v(.9f, .1f, 0f, 0f, 0f, 0f, 0f)
        val support = Fixtures.v(.1f, .9f, 0f, 0f, 0f, 0f, 0f)
        val outcome = scan(load(Fixtures.manifest() + "\n" + supportKeys(), main, support))
        assertFalse(outcome is RecognitionOutcome.Identified)
    }

    @Test fun brokenSupportScoresNeverFallBackToMainAlone() {
        val main = Fixtures.v(0f, 1f, 0f, 0f, 0f, 0f, 0f)
        val support = Fixtures.v(Float.NaN, 0f, 0f, 0f, 0f, 0f, 0f)
        assertEquals(RecognitionOutcome.Inconclusive(emptyList()), scan(load(Fixtures.manifest() + "\n" + supportKeys(), main, support)))
    }

    @Test fun modelWithoutSupportBehavesAsBefore() {
        val r = load(Fixtures.manifest(), Fixtures.v(0f, 1f, 0f, 0f, 0f, 0f, 0f), FloatArray(7))
        assertTrue(r is ModelLoadResult.Ready && r.model.support == null)
        assertEquals("daucus_carota", ((scan(r) as RecognitionOutcome.Identified).primary.taxonId.value))
    }
}
