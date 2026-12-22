package com.genesisentertainment.plantrecon.recognition

import android.content.Context
import com.genesisentertainment.botanical.evidence.EvidenceBundle
import com.genesisentertainment.botanical.evidence.EvidenceImage
import com.genesisentertainment.botanical.recognition.*
import com.genesisentertainment.botanical.taxonomy.LabelMap
import com.genesisentertainment.botanical.taxonomy.LabelTarget
import com.genesisentertainment.plantrecon.data.SqliteBotanicalData
import org.json.JSONObject

/**
 * Debug-only Genesis research preview. Never upgrades a match into a confirmed identification and
 * never changes the release ModelLoader requirements. No network or downloads at runtime. Only the
 * bundled Genesis Botanical Engine assets are loaded; external comparison models are never app fallbacks.
 */
object ResearchModelProvider {
    fun create(context: Context, taxonomy: SqliteBotanicalData): BotanicalRecognizer? =
        genesis(context, taxonomy)

    /**
     * Genesis Botanical Engine research preview (assets/research-genesis, debug source set only).
     * Same checks as the release [ModelLoader] (manifest, checksums, label map version, independent
     * organism gate, runtime shape) except the two that need human-reviewed data: label taxa flagged
     * recognition_supported in the encyclopedia, and a non-plant class in the label map (the organism
     * gate does the non-plant rejection here). Every result is shown only as an unconfirmed comparison.
     */
    private fun genesis(context: Context, taxonomy: SqliteBotanicalData): BotanicalRecognizer? {
        val source = AssetModelSource(context.assets, "research-genesis")
        val spec = source.read(ModelLoader.MANIFEST_NAME) ?: return null
        return runCatching {
            val manifest = ModelManifest.parse(spec.toString(Charsets.UTF_8))
            val reportBytes = requireNotNull(source.read("report.json")) { "research report missing" }
            val report = JSONObject(reportBytes.toString(Charsets.UTF_8))
            require(report.optBoolean("research_only", false) && !report.optBoolean("shipping_allowed", true)) {
                "research assets must be explicitly marked research-only and not shippable"
            }
            require(!manifest.synthetic && manifest.gate != null)
            val model = requireNotNull(source.read(manifest.modelFile))
            require(ModelLoader.sha256Hex(model) == manifest.modelSha256) { "model checksum" }
            val labelBytes = requireNotNull(source.read(manifest.labelMapFile))
            require(ModelLoader.sha256Hex(labelBytes) == manifest.labelMapSha256) { "label checksum" }
            val labels = LabelMap.parse(labelBytes.toString(Charsets.UTF_8))
            require(labels.version == manifest.labelMapVersion)
            require(labels.entries.all { e -> val t = e.target; t !is LabelTarget.TaxonLabel || taxonomy.taxon(t.taxonId) != null }) { "unknown taxon" }
            val gate = OrganismGateLoader.load(manifest.gate!!, source, LiteRtRuntime.FACTORY, manifest)
            val runtime = try { LiteRtRuntime.FACTORY.create(manifest, model) } catch (e: Exception) { gate.close(); throw e }
            if (runtime.outputSize != labels.size) { runtime.close(); gate.close(); error("output size") }
            // Optional close-up support model: same label map, checked the same way as in ModelLoader.
            val support = try { manifest.support?.let { SupportModelLoader.load(it, source, LiteRtRuntime.FACTORY, manifest, labels.size) } }
                catch (e: Exception) { runtime.close(); gate.close(); throw e }
            val geo = try {
                manifest.geo?.let { spec ->
                    val bytes = requireNotNull(source.read(spec.file)) { "Geo prior missing" }
                    require(ModelLoader.sha256Hex(bytes) == spec.sha256) { "Geo prior checksum mismatch" }
                    GeoPrior.parse(bytes, spec, labels)
                }
            } catch (e: Exception) {
                support?.close()
                runtime.close()
                gate.close()
                throw e
            }
            GuardedRecognizer(
                ResearchRecognizer(EngineRecognizer.create(ModelLoadResult.Ready(LoadedModel(manifest, labels, runtime, gate, support, geo)), taxonomy, taxonomy)),
                ReconGuard(taxonomy, taxonomy),
            )
        }.onFailure { android.util.Log.w("PlantRecon", "Genesis research model refused: ${it.message}") }.getOrNull()
    }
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
