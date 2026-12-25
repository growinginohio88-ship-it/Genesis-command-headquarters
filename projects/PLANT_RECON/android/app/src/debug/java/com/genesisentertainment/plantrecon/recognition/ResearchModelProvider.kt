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
        runCatching { EverydayModel.create(context, taxonomy) }
            .onFailure { android.util.Log.w("PlantRecon", "Everyday model refused: ${it.message}") }.getOrNull()
            ?: genesis(context, taxonomy)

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
            val runtime = try {
                if (report.optBoolean("joint_guard_required", false)) {
                    val joint = JSONObject(requireNotNull(source.read("joint_eval.json")).toString(Charsets.UTF_8))
                    require(joint.getBoolean("research_only") && !joint.getBoolean("shipping_allowed"))
                    require(joint.getString("selected_sha256") == manifest.modelSha256)
                    require(joint.getString("gate_sha256") == manifest.gate!!.sha256)
                    require(joint.getString("labels_sha256") == manifest.labelMapSha256)
                    require(joint.getInt("primary_output_size") == labels.size)
                    require(joint.getInt("images") >= 100)
                    require(joint.getDouble("species_top1_agreement") >= .99)
                    require(joint.getDouble("hazard_alert_agreement") >= .99)
                    require(joint.getInt("lost_reference_alerts") == 0)
                    require(joint.getDouble("max_primary_probability_difference") <= .02)
                    val backbone = joint.getString("backbone_sha256")
                    require(manifest.provenance.contains("backbone sha256 $backbone"))
                    val head = ResearchHazardHead.parse(requireNotNull(source.read("hazard_head.prgh")),
                        joint.getString("guard_head_sha256"), backbone)
                    val combined = LiteRtRuntime.FACTORY.create(manifest, model)
                    try { SharedGuardRuntime(combined, labels.size, head, backbone) }
                    catch (e: Exception) { combined.close(); throw e }
                } else {
                    sharedRuntime(context, manifest, labels.size) ?: LiteRtRuntime.FACTORY.create(manifest, model)
                }
            } catch (e: Exception) { gate.close(); throw e }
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
            // Inspect the original decision before research-only display conversion.
            ResearchRecognizer(GuardedRecognizer(
                EngineRecognizer.create(ModelLoadResult.Ready(LoadedModel(manifest, labels, runtime, gate, support, geo)), taxonomy, taxonomy),
                ReconGuard(taxonomy, taxonomy),
            ))
        }.onFailure { android.util.Log.w("PlantRecon", "Genesis research model refused: ${it.message}") }.getOrNull()
    }

    /**
     * Optional debug-only shared graph. It is never packaged by the release provider.
     * An absent or incompatible graph leaves the original research scanner intact.
     * These parity checks are research activation criteria, not a safety/release approval.
     */
    private fun sharedRuntime(context: Context, manifest: ModelManifest, labelCount: Int): InferenceRuntime? {
        val source = AssetModelSource(context.assets, "research-shared-guard")
        val bytes = source.read("shared_eval.json") ?: return null
        return runCatching {
            val report = JSONObject(bytes.toString(Charsets.UTF_8))
            require(report.optBoolean("research_only", false) && !report.optBoolean("shipping_allowed", true))
            require(manifest.outputActivation == OutputActivation.PROBABILITIES)
            require(report.getString("primary_sha256") == manifest.modelSha256)
            val backbone = report.getString("backbone_sha256")
            require(Regex("[a-f0-9]{64}").matches(backbone))
            require(manifest.provenance.contains("backbone sha256 $backbone")) { "Primary backbone not matched" }
            require(report.getInt("primary_output_size") == labelCount && report.getInt("embedding_size") == ResearchHazardHead.DIM)
            val headMeta = JSONObject(requireNotNull(source.read("portable/hazard_head_manifest.json")).toString(Charsets.UTF_8))
            require(headMeta.optBoolean("research_only", false) && !headMeta.optBoolean("shipping_allowed", true))
            require(headMeta.getString("backbone_sha256") == backbone)
            val headSha = report.getString("guard_head_sha256")
            require(headMeta.getString("head_sha256") == headSha)
            val head = ResearchHazardHead.parse(requireNotNull(source.read("portable/hazard_head.prgh")), headSha, backbone)
            val variants = report.getJSONObject("variants")
            val variant = listOf("int8", "float32").firstOrNull { name ->
                val v = variants.optJSONObject(name) ?: return@firstOrNull false
                v.optBoolean("valid", false) && v.optInt("images", 0) >= 100 &&
                    v.optDouble("species_top1_agreement", 0.0) >= .99 &&
                    v.optDouble("hazard_alert_agreement", 0.0) >= .99 &&
                    v.optDouble("max_primary_probability_difference", 1.0) <= .02
            } ?: error("No shared graph met provisional research parity gates")
            val v = variants.getJSONObject(variant)
            val filename = if (variant == "int8") "shared_int8.tflite" else "shared_f32.tflite"
            val model = requireNotNull(source.read(filename))
            require(model.size.toLong() == v.getLong("bytes") && ModelLoader.sha256Hex(model) == v.getString("sha256"))
            val runtime = LiteRtRuntime.FACTORY.create(manifest, model)
            try {
                SharedGuardRuntime(runtime, labelCount, head, backbone)
            } catch (e: Exception) {
                runtime.close()
                throw e
            }
        }.onFailure { android.util.Log.w("PlantRecon", "Shared research graph refused: ${it.message}") }.getOrNull()
    }
}

internal class ResearchRecognizer(private val delegate: BotanicalRecognizer) : BotanicalRecognizer {
    override val modelInfo: ModelInfo? get() = delegate.modelInfo?.copy(researchOnly = true)
    override val unavailable: RecognitionOutcome.ModelUnavailable? get() = delegate.unavailable
    override fun quickScan(image: EvidenceImage, regionCode: String?, location: GeoPoint?): ScanReport =
        compare(delegate.quickScan(image, regionCode, location))
    override fun deepScan(bundle: EvidenceBundle): ScanReport = compare(delegate.deepScan(bundle))
    private fun compare(report: ScanReport): ScanReport {
        // Only the primary match that passed both model policy and Guard may be compared.
        // Preserve warnings; do not present withheld or group-level alternatives as species.
        val outcome = when (val result = report.outcome) {
            is RecognitionOutcome.Identified -> RecognitionOutcome.Inconclusive(listOf(result.primary))
            is RecognitionOutcome.GroupLevel -> RecognitionOutcome.Inconclusive(emptyList())
            is RecognitionOutcome.Inconclusive -> RecognitionOutcome.Inconclusive(emptyList())
            else -> result
        }
        return report.copy(outcome = outcome, model = modelInfo,
            unusedEvidence = report.unusedEvidence + "Research models are not validated for identification or safety. Compare descriptions; never eat or handle an unknown specimen based on these results.")
    }
}
