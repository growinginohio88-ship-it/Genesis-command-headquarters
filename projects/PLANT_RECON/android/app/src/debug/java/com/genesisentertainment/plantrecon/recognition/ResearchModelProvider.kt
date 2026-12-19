package com.genesisentertainment.plantrecon.recognition

import android.content.Context
import com.genesisentertainment.botanical.evidence.EvidenceBundle
import com.genesisentertainment.botanical.evidence.EvidenceImage
import com.genesisentertainment.botanical.evidence.RgbImage
import com.genesisentertainment.botanical.recognition.*
import com.genesisentertainment.botanical.storage.DatabaseInfo
import com.genesisentertainment.botanical.taxonomy.LabelMap
import com.genesisentertainment.botanical.taxonomy.LabelTarget
import com.genesisentertainment.plantrecon.data.SqliteBotanicalData
import java.util.Properties
import kotlin.math.exp

/**
 * Debug-only, explicitly unvalidated research preview. Never upgrades a match into a confirmed
 * identification and never changes the release ModelLoader requirements. No network or downloads
 * at runtime. The ordinary debug APK also has no research assets unless CI creates this variant.
 */
object ResearchModelProvider {
    private const val IRIS_SHA = "a919ae6a24f7e7717a36d5213a800a3410f7cee0f694f5014ba8eb07f0a6caa3"
    private const val ROUTER_SHA = "737cc59e597533af311d650a7b379375449c3df6e2bc0877fd79b19d68adf6c4"

    fun create(context: Context, taxonomy: SqliteBotanicalData, info: DatabaseInfo): BotanicalRecognizer? {
        if (!info.dataVersion.contains("research-preview")) return null
        val source = AssetModelSource(context.assets, "research")
        val spec = source.read("research.properties") ?: return null
        return runCatching {
            val p = Properties().apply { load(spec.inputStream()) }
            require(p.getProperty("purpose") == "private-research-only")
            require(p.getProperty("dataVersion") == info.dataVersion)
            fun checked(name: String, sha: String, max: Int): ByteArray {
                val data = requireNotNull(source.read(name))
                require(data.size in 1..max && ModelLoader.sha256Hex(data) == sha)
                return data
            }
            val iris = checked("species.tflite", IRIS_SHA, 10_000_000)
            val router = checked("router.tflite", ROUTER_SHA, 15_000_000)
            val labelSha = requireNotNull(p.getProperty("labels.sha256"))
            val labels = LabelMap.parse(checked("labels.tsv", labelSha, 300_000).toString(Charsets.UTF_8))
            require(labels.size == 1569)
            require(labels.entries.all { e ->
                val target = e.target
                target !is LabelTarget.TaxonLabel || taxonomy.taxon(target.taxonId)?.scientificName == e.rawLabel
            })
            require(labels.entries.count { it.target is LabelTarget.TaxonLabel } >= 1000)
            val manifest = ModelManifest(
                modelId = "research-iris9", modelVersion = "0d5bd213", modelFile = "species.tflite", modelSha256 = IRIS_SHA,
                labelMapFile = "labels.tsv", labelMapVersion = labels.version, labelMapSha256 = labelSha,
                runtime = "litert", inputWidth = 320, inputHeight = 320, inputScaling = InputScaling.ZERO_TO_255,
                outputActivation = OutputActivation.PROBABILITIES, quantization = "float16 weights",
                license = "CC BY 4.0 (research preview, provenance review pending)", provenance = "brunopaiva15/iris",
                minDbSchemaVersion = 1, thresholds = AbstentionThresholds(.70f, .25f, .90f, .90f, .50f, .08f, 2),
                thresholdEvidence = "Exploratory comparisons only; not release calibrated", synthetic = false,
                cropFraction = 320f / 366f,
            )
            val gateRuntime = LiteRtRuntime(480, 480, router)
            val speciesRuntime = try { LiteRtRuntime(320, 320, iris) }
                catch (e: Exception) { gateRuntime.close(); throw e }
            try {
                require(gateRuntime.outputSize == 6 && speciesRuntime.outputSize == labels.size)
                val gate = KindwiseResearchGate(gateRuntime, manifest.copy(inputWidth = 480, inputHeight = 480,
                    inputScaling = InputScaling.ZERO_TO_ONE, cropFraction = 1f))
                val delegate = EngineRecognizer.create(ModelLoadResult.Ready(
                    LoadedModel(manifest, labels, speciesRuntime, gate)), taxonomy, taxonomy)
                ResearchRecognizer(delegate)
            } catch (e: Exception) {
                speciesRuntime.close(); gateRuntime.close(); throw e
            }
        }.getOrNull()
    }
}

internal class KindwiseResearchGate(private val runtime: InferenceRuntime, private val input: ModelManifest) : OrganismGate {
    override fun classify(image: RgbImage): OrganismKind {
        val logits = runtime.infer(Preprocessor.toInput(image, input))
        if (logits.size != 6 || logits.any { !it.isFinite() }) return OrganismKind.UNKNOWN
        // Independent sigmoid classes. Do not treat their scores as a softmax distribution.
        val p = logits.map { 1.0 / (1.0 + exp(-it.toDouble().coerceIn(-80.0, 80.0))) }
        val scores = listOf(
            OrganismKind.PLANT to maxOf(p[0], p[4], p[5]),
            OrganismKind.FUNGUS_OR_LICHEN to p[3],
            OrganismKind.NON_TARGET to maxOf(p[1], p[2])
        ).sortedByDescending { it.second }
        return if (scores[0].second >= .8 && scores[0].second - scores[1].second >= .25)
            scores[0].first else OrganismKind.UNKNOWN
    }
    override fun close() = runtime.close()
}

internal class ResearchRecognizer(private val delegate: BotanicalRecognizer) : BotanicalRecognizer {
    override val modelInfo: ModelInfo? get() = delegate.modelInfo?.copy(researchOnly = true)
    override val unavailable: RecognitionOutcome.ModelUnavailable? get() = delegate.unavailable
    override fun quickScan(image: EvidenceImage, regionCode: String?, location: GeoPoint?): ScanReport =
        compare(delegate.quickScan(image, regionCode, location))
    override fun deepScan(bundle: EvidenceBundle): ScanReport = compare(delegate.deepScan(bundle))
    private fun compare(report: ScanReport): ScanReport {
        // Every positive output remains an unconfirmed comparison; the Journal only accepts
        // Identified/GroupLevel from a validated production model.
        val outcome = when (val result = report.outcome) {
            is RecognitionOutcome.Identified -> RecognitionOutcome.Inconclusive(listOf(result.primary) + result.alternatives)
            is RecognitionOutcome.GroupLevel -> RecognitionOutcome.Inconclusive(result.contributors)
            else -> result
        }
        return report.copy(outcome = outcome, model = modelInfo,
            unusedEvidence = report.unusedEvidence + "Research models are not validated for identification or safety. Compare descriptions; never eat or handle an unknown specimen based on these results.")
    }
}
