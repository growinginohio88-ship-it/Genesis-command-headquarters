package com.genesisentertainment.botanical

import com.genesisentertainment.botanical.evidence.EvidenceImage
import com.genesisentertainment.botanical.evidence.RgbImage
import com.genesisentertainment.botanical.recognition.*
import com.genesisentertainment.botanical.taxonomy.LabelMap
import org.junit.Assert.*
import org.junit.Test

class OrganismGateTest {
    private val manifest = ModelManifest.parse(Fixtures.manifest())
    private val spec = OrganismGateManifest("gate.bin", "a".repeat(64), 64,64, InputScaling.ZERO_TO_255,
        OutputActivation.PROBABILITIES,.7f,.2f,"fixture","fixture")
    private fun gate(vararg scores: Float): LoadedOrganismGate =
        LoadedOrganismGate(spec, manifest.copy(inputScaling=spec.scaling), Fixtures.ScriptedRuntime(ArrayDeque(listOf(scores)),4))
    private fun recognize(g: LoadedOrganismGate?, scores: FloatArray): RecognitionOutcome {
        val runtime=Fixtures.ScriptedRuntime(ArrayDeque(listOf(scores)))
        val model=LoadedModel(manifest, LabelMap.parse(Fixtures.LABELS),runtime,g)
        return EngineRecognizer.create(ModelLoadResult.Ready(model), Fixtures.taxonomy)
            .quickScan(EvidenceImage(Fixtures.checkerboard())).outcome
    }
    @Test fun realManifestWithoutGateIsRejected() {
        assertThrows(IllegalArgumentException::class.java) {
            ModelManifest.parse(Fixtures.manifest().replace("synthetic=true","synthetic=false"))
        }
    }
    @Test fun incompleteGateManifestIsRejected() {
        assertThrows(IllegalArgumentException::class.java) {
            ModelManifest.parse(Fixtures.manifest()+"\ngate.file=gate.bin")
        }
    }
    @Test fun explicitNonTargetStopsSpeciesGuess() {
        assertEquals(RecognitionOutcome.NotAPlant,recognize(gate(.01f,.01f,.97f,.01f),Fixtures.v(0f,1f,0f,0f,0f,0f,0f)))
    }
    @Test fun ambiguousGateStopsSpeciesGuess() {
        assertEquals(RecognitionOutcome.Inconclusive(emptyList()),recognize(gate(.45f,.45f,.05f,.05f),Fixtures.v(0f,1f,0f,0f,0f,0f,0f)))
    }
    @Test fun crossKingdomMismatchStopsSpeciesGuess() {
        assertEquals(RecognitionOutcome.Inconclusive(emptyList()),recognize(gate(.01f,.97f,.01f,.01f),Fixtures.v(0f,1f,0f,0f,0f,0f,0f)))
    }
    @Test fun compatibleKingdomAllowsSpeciesPolicy() {
        assertTrue(recognize(gate(.97f,.01f,.01f,.01f),Fixtures.v(0f,1f,0f,0f,0f,0f,0f)) is RecognitionOutcome.Identified)
    }
    @Test fun malformedGateOutputIsUnknown() {
        assertEquals(OrganismKind.UNKNOWN,gate(Float.NaN,.1f,.8f,.1f).classify(Fixtures.checkerboard()))
    }
    @Test fun rawRgbAndCropAreSupported() {
        val img=RgbImage(2,2,IntArray(4){0xff804020.toInt()})
        val rgb=Preprocessor.toInput(img,manifest.copy(inputScaling=InputScaling.ZERO_TO_255,cropFraction=.8f))
        assertEquals(128f,rgb[0],.001f);assertEquals(64f,rgb[1],.001f);assertEquals(32f,rgb[2],.001f)
    }
}
