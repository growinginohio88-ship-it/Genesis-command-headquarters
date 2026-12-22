package com.genesisentertainment.botanical.recognition

/**
 * Research-only single-pass contract for a future multi-head LiteRT export.
 * The checked export concatenates the unchanged primary probabilities and the
 * exact 768-D DINOv2 embedding used by the specialist. Neither the embedding
 * nor the safety head changes the primary probability vector.
 *
 * No mutable "last image" cache: evidence is returned with the same inference.
 * The normal runtime interface still exposes only the original species outputs.
 */
class SharedGuardRuntime(
    private val combined: InferenceRuntime,
    override val outputSize: Int,
    private val head: ResearchHazardHead,
    private val backboneSha256: String,
) : InferenceRuntime {
    init {
        require(outputSize > 1 && outputSize <= 100_000)
        require(combined.outputSize == outputSize + ResearchHazardHead.DIM)
        require(head.backboneSha256 == backboneSha256)
    }

    data class Pass(val speciesScores: FloatArray, val hazard: GuardEvidence?)

    override val runtimeName get() = combined.runtimeName

    @Synchronized
    fun inferWithGuard(input: FloatArray): Pass {
        val outputs = combined.infer(input)
        require(outputs.size == combined.outputSize)
        val primary = outputs.copyOfRange(0, outputSize)
        require(SupportFusion.isValid(primary)) { "Invalid primary probabilities" }
        val feature = outputs.copyOfRange(outputSize, outputs.size)
        // A broken safety head does not establish safety or contaminate species scores.
        val hazard = runCatching { head.evaluate(feature, backboneSha256) }.getOrNull()
            ?.let { GuardEvidence.fromAggregateHazardAlert(it.alert) }
        return Pass(primary, hazard)
    }

    override fun infer(input: FloatArray): FloatArray = inferWithGuard(input).speciesScores

    override fun close() = combined.close()
}
