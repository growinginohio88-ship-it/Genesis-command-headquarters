package com.genesisentertainment.botanical

import com.genesisentertainment.botanical.evidence.RgbImage
import com.genesisentertainment.botanical.recognition.InferenceRuntime
import com.genesisentertainment.botanical.recognition.ModelAssetSource
import com.genesisentertainment.botanical.recognition.ModelLoader
import com.genesisentertainment.botanical.recognition.ModelManifest
import com.genesisentertainment.botanical.recognition.RuntimeFactory
import com.genesisentertainment.botanical.safety.AffectedGroup
import com.genesisentertainment.botanical.safety.ExposureRoute
import com.genesisentertainment.botanical.safety.Hazard
import com.genesisentertainment.botanical.safety.HazardStatus
import com.genesisentertainment.botanical.safety.Lookalike
import com.genesisentertainment.botanical.safety.LookalikeRisk
import com.genesisentertainment.botanical.safety.ReviewStatus
import com.genesisentertainment.botanical.safety.SafetyProfile
import com.genesisentertainment.botanical.safety.SafetyRepository
import com.genesisentertainment.botanical.safety.Severity
import com.genesisentertainment.botanical.storage.DatabaseInfo
import com.genesisentertainment.botanical.taxonomy.InMemoryTaxonomy
import com.genesisentertainment.botanical.taxonomy.Kingdom
import com.genesisentertainment.botanical.taxonomy.Rank
import com.genesisentertainment.botanical.taxonomy.RecognitionCoverage
import com.genesisentertainment.botanical.taxonomy.Taxon
import com.genesisentertainment.botanical.taxonomy.TaxonId

/**
 * SYNTHETIC TEST FIXTURES ONLY. Nothing here is a real model or real recognition evidence.
 * The runtime below returns scores chosen by the test, so it exercises the pipeline,
 * integrity checks and decision rules, not botanical accuracy.
 */
object Fixtures {
    fun id(s: String) = TaxonId(s)
    private val RS = RecognitionCoverage.RECOGNITION_SUPPORTED

    val taxonomy = InMemoryTaxonomy(
        listOf(
            Taxon(id("apiaceae"), "Apiaceae", Rank.FAMILY, Kingdom.PLANTAE, null, "Carrot family"),
            Taxon(id("conium"), "Conium", Rank.GENUS, Kingdom.PLANTAE, id("apiaceae"), null),
            Taxon(id("daucus"), "Daucus", Rank.GENUS, Kingdom.PLANTAE, id("apiaceae"), null),
            Taxon(id("conium_maculatum"), "Conium maculatum", Rank.SPECIES, Kingdom.PLANTAE, id("conium"), "Poison hemlock", RS),
            Taxon(id("daucus_carota"), "Daucus carota", Rank.SPECIES, Kingdom.PLANTAE, id("daucus"), "Wild carrot", RS),
            Taxon(id("daucus_pusillus"), "Daucus pusillus", Rank.SPECIES, Kingdom.PLANTAE, id("daucus"), "American wild carrot", RS),
            Taxon(id("amanitaceae"), "Amanitaceae", Rank.FAMILY, Kingdom.FUNGI, null, null),
            Taxon(id("amanita"), "Amanita", Rank.GENUS, Kingdom.FUNGI, id("amanitaceae"), null),
            Taxon(id("amanita_phalloides"), "Amanita phalloides", Rank.SPECIES, Kingdom.FUNGI, id("amanita"), "Death cap", RS),
            Taxon(id("amanita_ocreata"), "Amanita ocreata", Rank.SPECIES, Kingdom.FUNGI, id("amanita"), "Western destroying angel"),
            Taxon(id("taraxacum_officinale"), "Taraxacum officinale", Rank.SPECIES, Kingdom.PLANTAE, null, "Dandelion", RS),
            Taxon(id("acer_saccharum"), "Acer saccharum", Rank.SPECIES, Kingdom.PLANTAE, null, "Sugar maple"),
        ),
    )

    /** index: 0 hemlock, 1 wild carrot, 2 american wild carrot, 3 death cap, 4 dandelion, 5 non-plant, 6 unsupported */
    const val LABELS = "#plant-recon-labelmap format=1 version=synthetic-labels-1\n" +
        "0\tconium maculatum\ttaxon:conium_maculatum\n" +
        "1\tdaucus carota\ttaxon:daucus_carota\n" +
        "2\tdaucus pusillus\ttaxon:daucus_pusillus\n" +
        "3\tamanita phalloides\ttaxon:amanita_phalloides\n" +
        "4\ttaraxacum officinale\ttaxon:taraxacum_officinale\n" +
        "5\tbackground\tnonplant:background, people, objects\n" +
        "6\tunsupported species\tunsupported\n"

    val MODEL_BYTES = "SYNTHETIC-FIXTURE-NOT-A-MODEL".toByteArray()

    fun manifest(
        modelSha: String = ModelLoader.sha256Hex(MODEL_BYTES),
        labelSha: String = ModelLoader.sha256Hex(LABELS.toByteArray()),
        labelVersion: String = "synthetic-labels-1",
        minSchema: Int = 1,
    ) = """
        model.id=synthetic-fixture
        model.version=0.0.1
        model.file=model.bin
        model.sha256=$modelSha
        labels.file=labels.tsv
        labels.version=$labelVersion
        labels.sha256=$labelSha
        runtime=synthetic
        input.width=64
        input.height=64
        input.scaling=ZERO_TO_ONE
        output.activation=PROBABILITIES
        quantization=none
        license=test fixture
        provenance=unit test fixture
        db.minSchemaVersion=$minSchema
        threshold.identifyMinScore=0.55
        threshold.identifyMinMargin=0.20
        threshold.closeMatchMinScore=0.80
        threshold.groupMinScore=0.60
        threshold.nonPlantRejectScore=0.50
        threshold.possibilityMinScore=0.08
        threshold.deepScanMinImages=2
        threshold.evidence=synthetic unit-test values; not empirically derived
        synthetic=true
        production.license_reviewed=true
    """.trimIndent()

    fun assets(manifestText: String? = manifest(), labels: String = LABELS, model: ByteArray? = MODEL_BYTES, geo: ByteArray? = null) =
        ModelAssetSource { name ->
            when (name) {
                ModelLoader.MANIFEST_NAME -> manifestText?.toByteArray()
                "labels.tsv" -> labels.toByteArray()
                "model.bin" -> model
                "geo_prior.bin" -> geo
                else -> null
            }
        }

    /** SYNTHETIC geo prior: per species class, the 2-degree cells where it is "recorded". */
    fun geoBytes(cellsPerClass: List<List<Int>>, eps: Float = 0.05f, version: Int = 1): ByteArray {
        val total = 8 + 16 + cellsPerClass.sumOf { 4 + 2 * it.size }
        val b = java.nio.ByteBuffer.allocate(total).order(java.nio.ByteOrder.LITTLE_ENDIAN)
        b.put("PRGEO1\u0000\u0000".toByteArray(Charsets.ISO_8859_1)).putInt(version).putFloat(2.0f).putFloat(eps).putInt(cellsPerClass.size)
        for (cs in cellsPerClass) { b.putInt(cs.size); cs.sorted().forEach { b.putShort(it.toShort()) } }
        return b.array()
    }

    fun withGeo(manifestText: String, geo: ByteArray, eps: Float = 0.05f) =
        manifestText + "\ngeo.file=geo_prior.bin\ngeo.sha256=${ModelLoader.sha256Hex(geo)}\ngeo.cellDegrees=2.0\ngeo.epsilon=$eps"

    val db = DatabaseInfo(schemaVersion = 1, dataVersion = "test", builtFrom = "fixture")

    /** Returns queued score vectors in order, one per inference call. */
    class ScriptedRuntime(private val queue: ArrayDeque<FloatArray>, override val outputSize: Int = 7) : InferenceRuntime {
        var calls = 0
        override val runtimeName = "synthetic-scripted"
        override fun infer(input: FloatArray): FloatArray {
            calls++
            return queue.removeFirst()
        }
    }

    fun factory(vararg scores: FloatArray, size: Int = 7): Pair<RuntimeFactory, () -> ScriptedRuntime?> {
        var made: ScriptedRuntime? = null
        return RuntimeFactory { _, _ -> ScriptedRuntime(ArrayDeque(scores.toList()), size).also { made = it } } to { made }
    }

    fun v(vararg s: Float) = s

    fun checkerboard(w: Int = 320, h: Int = 320, cell: Int = 8): RgbImage =
        RgbImage(w, h, IntArray(w * h) { i -> if (((i % w) / cell + (i / w) / cell) % 2 == 0) 0xFF2E7D32.toInt() else 0xFFE8F5E9.toInt() })

    fun flat(w: Int = 320, h: Int = 320, rgb: Int = 0x808080): RgbImage = RgbImage(w, h, IntArray(w * h) { 0xFF000000.toInt() or rgb })

    val safety = object : SafetyRepository {
        override fun safetyFor(id: TaxonId): SafetyProfile? = when (id.value) {
            "conium_maculatum" -> SafetyProfile(
                id, HazardStatus.DOCUMENTED_HAZARDS,
                listOf(Hazard("All parts are poisonous if eaten.", Severity.POTENTIALLY_FATAL, setOf(ExposureRoute.INGESTION), setOf(AffectedGroup.HUMANS), "all", listOf("t"))),
                emptyList(), ReviewStatus.SOURCE_CITED_UNREVIEWED,
            )
            "daucus_carota" -> SafetyProfile(
                id, HazardStatus.NOT_ASSESSED, emptyList(),
                listOf(Lookalike(id("conium_maculatum"), "Poison hemlock", LookalikeRisk.DANGEROUS, "Hemlock stems are smooth with purple blotches.", listOf("t"))),
                ReviewStatus.SOURCE_CITED_UNREVIEWED,
            )
            "taraxacum_officinale" -> SafetyProfile(id, HazardStatus.NO_HAZARD_FOUND_IN_REVIEWED_SOURCES, emptyList(), emptyList(), ReviewStatus.EXPERT_REVIEWED)
            "amanita_phalloides" -> SafetyProfile(
                id, HazardStatus.DOCUMENTED_HAZARDS,
                listOf(Hazard("Contains amatoxins; eating it can cause fatal liver failure.", Severity.POTENTIALLY_FATAL, setOf(ExposureRoute.INGESTION), setOf(AffectedGroup.HUMANS, AffectedGroup.DOGS), "all", listOf("t"))),
                emptyList(), ReviewStatus.SOURCE_CITED_UNREVIEWED,
            )
            "amanita" -> SafetyProfile(
                id, HazardStatus.DOCUMENTED_HAZARDS,
                listOf(Hazard("Several species contain deadly amatoxins.", Severity.POTENTIALLY_FATAL, setOf(ExposureRoute.INGESTION), setOf(AffectedGroup.HUMANS), "all", listOf("t"))),
                emptyList(), ReviewStatus.SOURCE_CITED_UNREVIEWED,
            )
            else -> null
        }
    }
}
