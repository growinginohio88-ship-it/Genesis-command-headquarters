package com.genesisentertainment.botanical

import com.genesisentertainment.botanical.recognition.*
import com.genesisentertainment.botanical.evidence.EvidenceImage
import com.genesisentertainment.botanical.evidence.RgbImage
import java.io.ByteArrayOutputStream
import java.io.DataOutputStream
import java.io.File
import org.junit.Assert.*
import org.junit.Test

class ResearchHazardHeadTest {
    private val backbone = "00".repeat(32)

    private fun fixture(): ByteArray {
        val b = ByteArrayOutputStream()
        DataOutputStream(b).use { out ->
            out.writeBytes("PRGH0001")
            out.write(ByteArray(32))
            out.writeInt(768)
            out.writeInt(4)
            out.writeFloat(.7f)
            for (label in listOf("__non_target__", "__other_catalog_target__", "__unsupported__", "genus:Conium")) {
                out.writeShort(label.length)
                out.writeBytes(label)
            }
            repeat(768) { out.writeFloat(0f) }
            repeat(768) { out.writeFloat(1f) }
            repeat(4 * 768) { i -> out.writeFloat(if (i == 3 * 768) 2f else 0f) }
            repeat(4) { out.writeFloat(0f) }
        }
        return b.toByteArray()
    }

    @Test fun aggregateAlertMatchesKnownSoftmax() {
        val bytes = fixture()
        val model = ResearchHazardHead.parse(bytes, ModelLoader.sha256Hex(bytes), backbone)
        val x = FloatArray(768)
        assertFalse(model.evaluate(x, backbone).alert)
        x[0] = 2f
        val result = model.evaluate(x, backbone)
        assertTrue(result.alert)
        assertEquals("genus:Conium", result.topLabel)
        assertEquals(kotlin.math.exp(4.0) / (3.0 + kotlin.math.exp(4.0)), result.aggregateScore, 1e-9)
    }

    @Test fun wrongIdentityAndMalformedVectorsAreRefused() {
        val bytes = fixture()
        val sha = ModelLoader.sha256Hex(bytes)
        assertTrue(runCatching { ResearchHazardHead.parse(bytes, "11".repeat(32), backbone) }.isFailure)
        assertTrue(runCatching { ResearchHazardHead.parse(bytes, sha, "22".repeat(32)) }.isFailure)
        val model = ResearchHazardHead.parse(bytes, sha, backbone)
        assertTrue(runCatching { model.evaluate(FloatArray(767), backbone) }.isFailure)
        assertTrue(runCatching { model.evaluate(FloatArray(768) { Float.NaN }, backbone) }.isFailure)
        assertTrue(runCatching { model.evaluate(FloatArray(768), "22".repeat(32)) }.isFailure)
        val truncated = bytes.copyOf(bytes.size - 1)
        assertTrue(runCatching { ResearchHazardHead.parse(truncated, ModelLoader.sha256Hex(truncated), backbone) }.isFailure)
        val trailing = bytes + byteArrayOf(0)
        assertTrue(runCatching { ResearchHazardHead.parse(trailing, ModelLoader.sha256Hex(trailing), backbone) }.isFailure)
    }

    // Optional CI check against the actual exported head and Python-generated parity vectors.
    @Test fun actualExportParityWhenSupplied() {
        val directory = System.getenv("RECON_GUARD_PARITY_DIR") ?: return
        val root = File(directory)
        val lines = root.resolve("numeric_parity.tsv").readLines()
        assertTrue(lines.size >= 5)
        val identity = lines.first().split('\t')
        val model = ResearchHazardHead.parse(root.resolve("hazard_head.prgh").readBytes(), identity[0], identity[1])
        for (row in lines.drop(1)) {
            val fields = row.split('\t')
            val x = fields.drop(3).map { it.toFloat() }.toFloatArray()
            val result = model.evaluate(x, identity[1])
            assertEquals(fields[0].toDouble(), result.aggregateScore, 1e-6)
            assertEquals(fields[1].toBooleanStrict(), result.alert)
            assertEquals(fields[2], result.topLabel)
        }
    }

    @Test fun sharedRuntimeUsesOnePassAndPreservesPrimaryScores() {
        val bytes = fixture()
        val head = ResearchHazardHead.parse(bytes, ModelLoader.sha256Hex(bytes), backbone)
        val primary = floatArrayOf(.03f, .01f, .01f, 0f, .92f, .02f, .01f)
        val vector = primary + FloatArray(768).also { it[0] = 2f }
        var calls = 0
        val combined = object : com.genesisentertainment.botanical.recognition.InferenceRuntime {
            override val runtimeName = "synthetic"
            override val outputSize = vector.size
            override fun infer(input: FloatArray): FloatArray { calls++; return vector.copyOf() }
        }
        val runtime = com.genesisentertainment.botanical.recognition.SharedGuardRuntime(combined, 7, head, backbone)
        val pass = runtime.inferWithGuard(FloatArray(1))
        assertArrayEquals(primary, pass.speciesScores, 0f)
        assertTrue(pass.hazard!!.aggregateHazardAlert)
        assertEquals(1, calls)
        vector[7] = Float.NaN
        val failed = runtime.inferWithGuard(FloatArray(1))
        assertArrayEquals(primary, failed.speciesScores, 0f)
        assertNull(failed.hazard)
        assertEquals(2, calls)
    }

    @Test fun sharedWarningSurvivesOrganismGateWithoutPromotingIdentity() {
        val bytes = fixture()
        val head = ResearchHazardHead.parse(bytes, ModelLoader.sha256Hex(bytes), backbone)
        val primary = floatArrayOf(.03f, .01f, .01f, 0f, .92f, .02f, .01f)
        for (kind in listOf(OrganismKind.NON_TARGET, OrganismKind.UNKNOWN)) {
            for (feature in listOf(2f, 0f, Float.NaN)) {
                val vector = primary + FloatArray(768).also { it[0] = feature }
                var calls = 0
                val combined = object : InferenceRuntime {
                    override val runtimeName = "synthetic"
                    override val outputSize = vector.size
                    override fun infer(input: FloatArray): FloatArray { calls++; return vector.copyOf() }
                }
                val runtime = SharedGuardRuntime(combined, 7, head, backbone)
                val gate = object : OrganismGate {
                    override fun classify(image: RgbImage) = kind
                    override fun close() {}
                }
                val loaded = (ModelLoader.load(Fixtures.assets(), Fixtures.taxonomy, Fixtures.db,
                    RuntimeFactory { _, _ -> runtime }) as ModelLoadResult.Ready).model
                val withGate = ModelLoadResult.Ready(LoadedModel(loaded.manifest, loaded.labelMap, runtime, gate))
                val scanner = GuardedRecognizer(EngineRecognizer.create(withGate, Fixtures.taxonomy),
                    ReconGuard(Fixtures.taxonomy, Fixtures.safety))
                val report = scanner.quickScan(EvidenceImage(Fixtures.checkerboard()))
                if (kind == OrganismKind.NON_TARGET) assertEquals(RecognitionOutcome.NotAPlant, report.outcome)
                else assertEquals(RecognitionOutcome.Inconclusive(emptyList()), report.outcome)
                assertEquals(feature == 2f, report.guardHazardSignal)
                assertEquals(feature == 2f, report.guardNotices!!.any { it.message.contains("possible hazard") })
                assertTrue(report.guardNotices!!.none { it.relatedTaxon != null })
                assertEquals(1, calls)
                scanner.quickScan(EvidenceImage(Fixtures.flat(rgb=0x050505)))
                assertEquals(1, calls)
            }
        }
    }

    @Test fun sharedRuntimeFlowsThroughScannerWithoutSecondInference() {
        val bytes = fixture()
        val head = ResearchHazardHead.parse(bytes, ModelLoader.sha256Hex(bytes), backbone)
        val primary = floatArrayOf(.03f, .01f, .01f, 0f, .92f, .02f, .01f)
        val vector = primary + FloatArray(768).also { it[0] = 2f }
        var calls = 0
        val combined = object : com.genesisentertainment.botanical.recognition.InferenceRuntime {
            override val runtimeName = "synthetic"
            override val outputSize = vector.size
            override fun infer(input: FloatArray): FloatArray { calls++; return vector.copyOf() }
        }
        val runtime = com.genesisentertainment.botanical.recognition.SharedGuardRuntime(combined, 7, head, backbone)
        val load = ModelLoader.load(Fixtures.assets(), Fixtures.taxonomy, Fixtures.db,
            com.genesisentertainment.botanical.recognition.RuntimeFactory { _, _ -> runtime })
        val delegate = com.genesisentertainment.botanical.recognition.EngineRecognizer.create(load, Fixtures.taxonomy)
        val scanner = com.genesisentertainment.botanical.recognition.GuardedRecognizer(delegate,
            com.genesisentertainment.botanical.recognition.ReconGuard(Fixtures.taxonomy, Fixtures.safety))
        val report = scanner.quickScan(com.genesisentertainment.botanical.evidence.EvidenceImage(Fixtures.checkerboard()))
        assertEquals(com.genesisentertainment.botanical.recognition.MatchStrength.POSSIBLE_MATCH, (report.outcome as com.genesisentertainment.botanical.recognition.RecognitionOutcome.Identified).strength)
        assertTrue(report.guardNotices!!.any { it.message.contains("possible hazard") })
        assertEquals(1, calls)
    }
}
