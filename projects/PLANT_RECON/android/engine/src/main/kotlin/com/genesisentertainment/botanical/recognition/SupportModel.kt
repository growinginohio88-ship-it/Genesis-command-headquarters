package com.genesisentertainment.botanical.recognition

import java.util.Properties
import kotlin.math.abs
import kotlin.math.exp
import kotlin.math.ln
import kotlin.math.max

/**
 * Optional second species model that looks at the same photo differently (for example a
 * close-up centre crop). It must use the main model's label map exactly, so both models
 * score the same species in the same order. The two score vectors are combined by
 * [SupportFusion.combine]; the main manifest's thresholds must have been calibrated on the
 * combined scores ([evidence] says how).
 */
data class SupportModelManifest(
    val file: String, val sha256: String, val width: Int, val height: Int,
    val scaling: InputScaling, val activation: OutputActivation, val cropFraction: Float,
    /** Share of the combined log-score taken from the support model, 0..1. */
    val weight: Float,
    val labelsSha256: String, val license: String, val evidence: String,
) {
    init {
        require(file.matches(Regex("[A-Za-z0-9_.-]+")) && file !in listOf(".", "..")) { "invalid support.file" }
        require(sha256.matches(Regex("[0-9a-f]{64}"))) { "support.sha256 must be 64 lowercase hex chars" }
        require(labelsSha256.matches(Regex("[0-9a-f]{64}"))) { "support.labelsSha256 must be 64 lowercase hex chars" }
        require(width in 32..1024 && height in 32..1024) { "support input size out of range" }
        require(cropFraction.isFinite() && cropFraction in 0.3f..1f) { "invalid support.cropFraction" }
        require(weight.isFinite() && weight in 0f..1f) { "support.weight must be within 0..1" }
        require(license.isNotBlank() && evidence.isNotBlank()) { "support.license and support.evidence are required" }
    }

    companion object {
        fun parseOptional(p: Properties): SupportModelManifest? {
            if (p.stringPropertyNames().none { it.startsWith("support.") }) return null
            fun get(k: String) = requireNotNull(p.getProperty("support.$k")?.trim()?.takeIf { it.isNotEmpty() }) { "Missing support.$k" }
            return SupportModelManifest(
                get("file"), get("sha256").lowercase(), get("width").toInt(), get("height").toInt(),
                InputScaling.valueOf(get("scaling")), OutputActivation.valueOf(get("activation")),
                get("cropFraction").toFloat(), get("weight").toFloat(), get("labelsSha256").lowercase(),
                get("license"), get("evidence"),
            )
        }
    }
}

class LoadedSupportModel(
    val spec: SupportModelManifest,
    /** The main manifest with this model's input settings, for [Preprocessor.toInput]. */
    val inputManifest: ModelManifest,
    val runtime: InferenceRuntime,
) : AutoCloseable {
    override fun close() = runtime.close()
}

object SupportModelLoader {
    fun load(spec: SupportModelManifest, source: ModelAssetSource, factory: RuntimeFactory, species: ModelManifest, labelCount: Int): LoadedSupportModel {
        require(spec.file != species.modelFile && spec.sha256 != species.modelSha256) { "Support model must be a different model file" }
        require(spec.labelsSha256 == species.labelMapSha256) { "Support model was trained for a different label map" }
        val bytes = requireNotNull(source.read(spec.file)) { "Support model file missing" }
        require(ModelLoader.sha256Hex(bytes) == spec.sha256) { "Support model checksum mismatch" }
        val input = species.copy(
            modelFile = spec.file, modelSha256 = spec.sha256, inputWidth = spec.width, inputHeight = spec.height,
            inputScaling = spec.scaling, outputActivation = spec.activation, gate = null, support = null,
            cropFraction = spec.cropFraction,
        )
        val runtime = factory.create(input, bytes)
        if (runtime.outputSize != labelCount) {
            runtime.close()
            error("Support model outputs ${runtime.outputSize} scores but the label map has $labelCount entries")
        }
        return LoadedSupportModel(spec, input, runtime)
    }
}

/** Pure score combination. Identical inputs always give identical outputs. */
object SupportFusion {
    /** Scores below this are floored before taking logs, so one model cannot veto with an exact zero. */
    const val FLOOR = 1e-6

    /**
     * Weighted geometric mean of two probability vectors, renormalised:
     * p ∝ exp((1 - w)·ln main + w·ln support). w = 0 returns [main] unchanged.
     */
    fun combine(main: FloatArray, support: FloatArray, weight: Float): FloatArray {
        require(main.size == support.size) { "score vectors differ in length" }
        require(weight in 0f..1f) { "weight must be within 0..1" }
        if (weight == 0f) return main.copyOf()
        val w = weight.toDouble()
        val log = DoubleArray(main.size) {
            (1 - w) * ln(max(main[it].toDouble(), FLOOR)) + w * ln(max(support[it].toDouble(), FLOOR))
        }
        val m = log.maxOrNull() ?: 0.0
        val e = DoubleArray(log.size) { exp(log[it] - m) }
        val s = e.sum()
        return FloatArray(e.size) { (e[it] / s).toFloat() }
    }

    fun isValid(p: FloatArray): Boolean = p.all { it.isFinite() && it in 0f..1f } && abs(p.sum() - 1f) <= 0.01f

    /** Index of the highest-scoring taxon label, ignoring unsupported and non-plant classes. */
    fun topTaxonIndex(scores: FloatArray, map: com.genesisentertainment.botanical.taxonomy.LabelMap): Int? {
        var best = -1
        var bestScore = -1f
        for (e in map.entries) {
            if (e.target is com.genesisentertainment.botanical.taxonomy.LabelTarget.TaxonLabel && scores[e.index] > bestScore) {
                bestScore = scores[e.index]
                best = e.index
            }
        }
        return best.takeIf { it >= 0 }
    }

    fun topTaxaAgree(main: FloatArray, support: FloatArray, map: com.genesisentertainment.botanical.taxonomy.LabelMap): Boolean =
        topTaxonIndex(main, map) != null && topTaxonIndex(main, map) == topTaxonIndex(support, map)
}
