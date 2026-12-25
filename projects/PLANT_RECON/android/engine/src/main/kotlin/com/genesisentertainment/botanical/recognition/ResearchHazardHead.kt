package com.genesisentertainment.botanical.recognition

import java.io.ByteArrayInputStream
import java.io.DataInputStream
import kotlin.math.exp

/**
 * Compact research-only hazard head. It consumes the exact 768-D Genesis embedding
 * used for training, NOT the current classifier's softmax scores or pixels.
 * No model can be loaded without an independently checked asset and backbone hash.
 */
class ResearchHazardHead private constructor(
    val labels: List<String>,
    val backboneSha256: String,
    private val threshold: Double,
    private val mean: FloatArray,
    private val scale: FloatArray,
    private val weights: Array<FloatArray>,
    private val bias: FloatArray,
) {
    private val hazardColumns = BooleanArray(labels.size) { labels[it] !in SPECIAL }
    data class Result(val alert: Boolean, val aggregateScore: Double, val topLabel: String)

    fun evaluate(embedding: FloatArray, embeddingBackboneSha256: String): Result {
        require(embeddingBackboneSha256 == backboneSha256) { "Embedding backbone mismatch" }
        require(embedding.size == DIM && embedding.all { it.isFinite() })
        val z = DoubleArray(DIM) { (embedding[it].toDouble() - mean[it]) / scale[it] }
        val logits = DoubleArray(labels.size) { i ->
            var sum = bias[i].toDouble()
            for (j in z.indices) sum += weights[i][j] * z[j]
            sum
        }
        require(logits.all { it.isFinite() })
        val top = logits.indices.maxBy { logits[it] }
        // Same stable softmax and threshold, without boxed probability lists or index filtering.
        var denom = 0.0
        var hazardMass = 0.0
        for (i in logits.indices) {
            val p = exp(logits[i] - logits[top])
            denom += p
            if (hazardColumns[i]) hazardMass += p
        }
        val hazardScore = hazardMass / denom
        return Result(hazardScore >= threshold, hazardScore, labels[top])
    }

    companion object {
        const val DIM = 768
        private val SPECIAL = setOf("__non_target__", "__other_catalog_target__", "__unsupported__")
        private val SHA = Regex("[a-f0-9]{64}")
        private val LABEL = Regex("(species|genus):[A-Za-z][A-Za-z .'-]{0,110}")

        fun parse(bytes: ByteArray, expectedSha256: String, expectedBackboneSha256: String): ResearchHazardHead {
            require(bytes.size in 100..2_000_000)
            require(SHA.matches(expectedSha256) && SHA.matches(expectedBackboneSha256))
            require(ModelLoader.sha256Hex(bytes) == expectedSha256) { "Hazard head checksum mismatch" }
            return DataInputStream(ByteArrayInputStream(bytes)).use { input ->
                val magic = ByteArray(8).also { input.readFully(it) }
                require(magic.toString(Charsets.US_ASCII) == "PRGH0001")
                val backbone = ByteArray(32).also { input.readFully(it) }.joinToString("") { "%02x".format(it) }
                require(backbone == expectedBackboneSha256)
                require(input.readInt() == DIM)
                val n = input.readInt()
                require(n in 4..128)
                val threshold = input.readFloat().toDouble()
                require(threshold.isFinite() && threshold > 0 && threshold <= 1)
                val labels = List(n) {
                    val size = input.readUnsignedShort()
                    require(size in 1..128)
                    val label = ByteArray(size).also { input.readFully(it) }.toString(Charsets.US_ASCII)
                    require(label in SPECIAL || LABEL.matches(label))
                    label
                }
                require(labels.toSet().size == n && labels.containsAll(SPECIAL))
                fun floats(count: Int) = FloatArray(count) { input.readFloat().also { require(it.isFinite()) } }
                val mean = floats(DIM)
                val scale = floats(DIM)
                require(scale.all { it > 0 })
                val weights = Array(n) { floats(DIM) }
                val bias = floats(n)
                require(input.read() == -1) { "Trailing bytes" }
                ResearchHazardHead(labels, backbone, threshold, mean, scale, weights, bias)
            }
        }
    }
}


/** An embedding source must be supplied by a checked research backbone integration.
 * The older scanner's species score vector is not an embedding and cannot be substituted.
 */
fun interface ResearchEmbeddingSource {
    fun embedding(image: com.genesisentertainment.botanical.evidence.EvidenceImage): ResearchEmbedding
}

data class ResearchEmbedding(val vector: FloatArray, val backboneSha256: String)

/** Research adapter only. No candidate species is inferred from an aggregate threshold. */
class EmbeddingGuardSpecialist(
    private val head: ResearchHazardHead,
    private val source: ResearchEmbeddingSource,
) : GuardSpecialist {
    override fun evaluate(images: List<com.genesisentertainment.botanical.evidence.EvidenceImage>): GuardEvidence {
        require(images.isNotEmpty())
        val distinct = DeepFusion.distinctIndices(images.map { it.image })
        // Evaluate every distinct view; a positive must not hide a later incompatible embedding.
        var alert = false
        for (index in distinct) {
            val embedding = source.embedding(images[index])
            val result = head.evaluate(embedding.vector, embedding.backboneSha256)
            alert = alert || result.alert
        }
        return GuardEvidence.fromAggregateHazardAlert(alert)
    }
}
