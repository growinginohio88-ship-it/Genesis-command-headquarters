package com.genesisentertainment.botanical.recognition

import java.nio.ByteBuffer
import java.nio.ByteOrder
import kotlin.math.exp

/**
 * Optional tiny non-plant head on the existing 768 image features.
 * This parser does not install or load any asset into the app.
 * A positive hazard signal always takes precedence over rejecting a photo.
 */
class MiniNonPlantHead private constructor(
    private val threshold: Double,
    private val bias: Double,
    private val mean: FloatArray,
    private val std: FloatArray,
    private val weight: FloatArray,
) {
    fun nonPlantProbability(embedding: FloatArray): Double {
        require(embedding.size == DIM && embedding.all { it.isFinite() }) { "bad mini gate input" }
        var z = bias
        for (i in embedding.indices) {
            z += ((embedding[i].toDouble() - mean[i]) / std[i]) * weight[i]
        }
        return if (z >= 0) 1.0 / (1.0 + exp(-z)) else {
            val e = exp(z)
            e / (1.0 + e)
        }
    }

    fun shouldReject(embedding: FloatArray, hasHazardEvidence: Boolean): Boolean =
        !hasHazardEvidence && nonPlantProbability(embedding) > threshold

    companion object {
        const val DIM = 768
        const val FILE_BYTES = 20 + DIM * 12
        private val MAGIC = "PRNP0001".toByteArray(Charsets.US_ASCII)

        fun parse(bytes: ByteArray): MiniNonPlantHead {
            require(bytes.size == FILE_BYTES) { "mini gate file length" }
            val f = ByteBuffer.wrap(bytes).order(ByteOrder.LITTLE_ENDIAN)
            require(ByteArray(8).also { f.get(it) }.contentEquals(MAGIC)) { "mini gate header" }
            require(f.int == DIM) { "mini gate dimension" }
            val threshold = f.float.toDouble()
            val bias = f.float.toDouble()
            require(threshold.isFinite() && threshold > 0 && threshold <= 1 && bias.isFinite()) { "mini gate settings" }
            fun vector() = FloatArray(DIM) { f.float }.also { v -> require(v.all { it.isFinite() }) { "mini gate values" } }
            val mean = vector()
            val std = vector()
            require(std.all { it > 0f }) { "mini gate standard deviation" }
            val weight = vector()
            return MiniNonPlantHead(threshold, bias, mean, std, weight)
        }
    }
}
