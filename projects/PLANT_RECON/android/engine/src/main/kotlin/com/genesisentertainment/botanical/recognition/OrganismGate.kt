package com.genesisentertainment.botanical.recognition

import com.genesisentertainment.botanical.evidence.RgbImage
import java.util.Properties
import kotlin.math.abs

/** Independent four-class gate: plant, fungus/lichen, non-organism, unknown.
 * A high plant score is NOT proof of a supported species. */
enum class OrganismKind { PLANT, FUNGUS_OR_LICHEN, NON_TARGET, UNKNOWN }

data class OrganismGateManifest(
    val file: String, val sha256: String, val width: Int, val height: Int,
    val scaling: InputScaling, val activation: OutputActivation, val minimum: Float,
    val margin: Float, val license: String, val evidence: String,
) {
    init {
        require(file.matches(Regex("[A-Za-z0-9_.-]+")) && file !in listOf(".", ".."))
        require(sha256.matches(Regex("[0-9a-f]{64}")))
        require(width in 32..1024 && height in 32..1024)
        require(minimum in 0.5f..1f && margin in 0f..1f)
        require(license.isNotBlank() && evidence.isNotBlank())
    }
    companion object {
        fun parseOptional(p: Properties): OrganismGateManifest? {
            if (p.stringPropertyNames().none { it.startsWith("gate.") }) return null
            fun get(k: String) = requireNotNull(p.getProperty("gate.$k")?.trim()?.takeIf { it.isNotEmpty() }) { "Missing gate.$k" }
            return OrganismGateManifest(get("file"), get("sha256"), get("width").toInt(),
                get("height").toInt(), InputScaling.valueOf(get("scaling")),
                OutputActivation.valueOf(get("activation")), get("minimum").toFloat(),
                get("margin").toFloat(), get("license"), get("evidence"))
        }
    }
}

interface OrganismGate : AutoCloseable {
    fun classify(image: RgbImage): OrganismKind
}

class LoadedOrganismGate(
    private val spec: OrganismGateManifest,
    private val inputManifest: ModelManifest,
    private val runtime: InferenceRuntime,
) : OrganismGate {
    override fun classify(image: RgbImage): OrganismKind {
        val raw = runtime.infer(Preprocessor.toInput(image, inputManifest))
        val p = if (spec.activation == OutputActivation.LOGITS) Preprocessor.softmax(raw) else raw
        if (p.size != 4 || p.any { !it.isFinite() || it !in 0f..1f } || abs(p.sum() - 1f) > .01f) return OrganismKind.UNKNOWN
        val ranked = p.indices.sortedByDescending { p[it] }
        val top = ranked[0]
        if (p[top] < spec.minimum || p[top] - p[ranked[1]] < spec.margin) return OrganismKind.UNKNOWN
        return OrganismKind.entries[top]
    }
    override fun close() = runtime.close()
}

object OrganismGateLoader {
    fun load(spec: OrganismGateManifest, source: ModelAssetSource, factory: RuntimeFactory, species: ModelManifest): LoadedOrganismGate {
        require(spec.file != species.modelFile && spec.sha256 != species.modelSha256) { "Gate must be independent of species model" }
        val bytes = requireNotNull(source.read(spec.file)) { "Organism gate file missing" }
        require(ModelLoader.sha256Hex(bytes) == spec.sha256) { "Organism gate checksum mismatch" }
        val input = species.copy(modelFile = spec.file, modelSha256 = spec.sha256, inputWidth = spec.width,
            inputHeight = spec.height, inputScaling = spec.scaling, outputActivation = spec.activation,
            gate = null, cropFraction = 1f)
        val runtime = factory.create(input, bytes)
        if (runtime.outputSize != 4) {
            runtime.close()
            error("Organism gate requires four ordered classes")
        }
        return LoadedOrganismGate(spec, input, runtime)
    }
}
