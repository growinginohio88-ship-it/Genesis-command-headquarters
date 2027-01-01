package com.genesisentertainment.botanical.recognition

import java.nio.ByteBuffer
import java.nio.ByteOrder
import kotlin.math.exp

/** Optional shared-feature non-plant head. No asset is activated by this parser. */
class MiniNonPlantHead private constructor(
    private val threshold: Double,
    private val bias: Double,
    private val mean: FloatArray,
    private val std: FloatArray,
    private val weight: FloatArray,
    private val hiddenWeights: FloatArray? = null,
    private val hiddenBias: FloatArray? = null,
) {
    fun nonPlantProbability(embedding: FloatArray): Double {
        require(embedding.size == DIM && embedding.all { it.isFinite() }) { "bad mini gate input" }
        var z = bias
        val hidden = hiddenWeights
        if (hidden == null) {
            for (i in embedding.indices) z += ((embedding[i].toDouble() - mean[i]) / std[i]) * weight[i]
        } else {
            val normalized = DoubleArray(DIM) { (embedding[it].toDouble() - mean[it]) / std[it] }
            val biases = requireNotNull(hiddenBias)
            for (h in weight.indices) {
                var value = biases[h].toDouble()
                for (i in normalized.indices) value += normalized[i] * hidden[h * DIM + i]
                z += maxOf(0.0, value) * weight[h]
            }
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
        const val MAX_HIDDEN = 256
        const val FILE_BYTES = 20 + DIM * 12
        private val MAGIC = "PRNP0001".toByteArray(Charsets.US_ASCII)
        private val COMPACT_MAGIC = "PRNP0002".toByteArray(Charsets.US_ASCII)

        fun parse(bytes: ByteArray): MiniNonPlantHead {
            require(bytes.size in 20..(24 + 4 * (2 * DIM + DIM * MAX_HIDDEN + 2 * MAX_HIDDEN))) { "mini gate file length" }
            val f = ByteBuffer.wrap(bytes).order(ByteOrder.LITTLE_ENDIAN)
            val magic = ByteArray(8).also { f.get(it) }
            val compact = magic.contentEquals(COMPACT_MAGIC)
            require(compact || magic.contentEquals(MAGIC)) { "mini gate header" }
            require(f.int == DIM) { "mini gate dimension" }
            val hidden = if (compact) f.int else 0
            if (compact) require(hidden in 1..MAX_HIDDEN) { "mini gate hidden dimension" }
            val expected = if (compact) 24 + 4 * (2 * DIM + DIM * hidden + 2 * hidden) else FILE_BYTES
            require(bytes.size == expected) { "mini gate file length" }
            val threshold = f.float.toDouble()
            val bias = f.float.toDouble()
            require(threshold.isFinite() && threshold > 0 && threshold <= 1 && bias.isFinite()) { "mini gate settings" }
            fun vector(size: Int) = FloatArray(size) { f.float }.also { v ->
                require(v.all { it.isFinite() }) { "mini gate values" }
            }
            val mean = vector(DIM)
            val std = vector(DIM)
            require(std.all { it > 0f }) { "mini gate standard deviation" }
            return if (compact) {
                val matrix = vector(DIM * hidden)
                val hiddenBias = vector(hidden)
                val output = vector(hidden)
                MiniNonPlantHead(threshold, bias, mean, std, output, matrix, hiddenBias)
            } else MiniNonPlantHead(threshold, bias, mean, std, vector(DIM))
        }
    }
}
