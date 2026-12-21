package com.genesisentertainment.botanical.recognition

import java.io.ByteArrayInputStream
import java.io.DataInputStream
import kotlin.math.sqrt

/** Compact, deterministic cosine retrieval. Scores are similarity, not probabilities.
 * Use only with the exact encoder and preprocessing verified against the pack manifest.
 * This is an independent evidence source, not a standalone species recognizer. */
class ReferenceIndex private constructor(val dimension: Int, private val rows: List<Row>) {
    private data class Row(val taxon: String, val vector: ByteArray, val norm: Double)
    data class Match(val taxon: String, val similarity: Double)
    data class Search(val matches: List<Match>, val passes: Boolean)
    val referenceCount: Int get() = rows.size
    val taxonCount: Int get() = rows.map { it.taxon }.distinct().size

    fun search(query: FloatArray, minSimilarity: Double, minMargin: Double, limit: Int = 5): Search {
        require(query.size == dimension && query.all { it.isFinite() }) { "Invalid encoder vector" }
        require(minSimilarity in 0.0..1.0 && minMargin in 0.0..2.0 && limit in 1..50)
        val norm = sqrt(query.sumOf { it.toDouble() * it })
        require(norm > 1e-9 && norm.isFinite()) { "Empty encoder vector" }
        val unit = DoubleArray(dimension) { query[it] / norm }
        // Max per taxon, not sum: extra organ references do not inflate species scores.
        val best = HashMap<String, Double>()
        for (row in rows) {
            var dot = 0.0
            for (j in unit.indices) dot += unit[j] * row.vector[j]
            val cosine = (dot / row.norm).coerceIn(-1.0, 1.0)
            if (cosine > (best[row.taxon] ?: -2.0)) best[row.taxon] = cosine
        }
        val ranked = best.map { Match(it.key, it.value) }
            .sortedWith(compareByDescending<Match> { it.similarity }.thenBy { it.taxon })
        val first = ranked.firstOrNull()
        val second = ranked.getOrNull(1)
        // A single reference taxon cannot demonstrate a distinction from alternatives.
        val passes = first != null && second != null && first.similarity >= minSimilarity && first.similarity - second.similarity >= minMargin
        return Search(ranked.take(limit), passes)
    }

    companion object {
        // PRV1, u16 dimension, u32 row count, then u16 UTF-8 ID length, ID, signed int8 vector.
        // All integer header fields big endian. No external dependencies; bounded 25 MB pack.
        fun parse(bytes: ByteArray, expectedDimension: Int, expectedSha256: String): ReferenceIndex {
            require(bytes.size in 10..25_000_000) { "Invalid reference pack size" }
            require(expectedSha256.matches(Regex("[0-9a-f]{64}")) &&
                java.security.MessageDigest.getInstance("SHA-256").digest(bytes).joinToString("") { "%02x".format(it) } == expectedSha256) { "Reference pack integrity failure" }
            val input = DataInputStream(ByteArrayInputStream(bytes))
            require(input.readInt() == 0x50525631) { "Invalid reference format" }
            val dim = input.readUnsignedShort(); val count = input.readInt()
            require(dim in 16..2048 && dim == expectedDimension && count in 2..100_000)
            require(count.toLong() * (dim + 3) <= input.available()) { "Truncated reference pack" }
            val rows = ArrayList<Row>(count)
            val seen = HashSet<String>()
            val perTaxon = HashMap<String, Int>()
            repeat(count) {
                val length = input.readUnsignedShort()
                require(length in 1..128 && length + dim <= input.available())
                val name = ByteArray(length).also { input.readFully(it) }.toString(Charsets.UTF_8)
                require(name.matches(Regex("[a-z0-9_:-]+"))) { "Invalid stable taxon ID" }
                val vector = ByteArray(dim).also { input.readFully(it) }
                require(vector.none { it.toInt() == -128 }) { "Invalid quantization" }
                val norm = sqrt(vector.sumOf { it.toDouble() * it })
                require(norm > 0.0) { "Zero reference vector" }
                val hash = java.security.MessageDigest.getInstance("SHA-256").digest(vector).joinToString("") { "%02x".format(it) }
                require(seen.add("$name:$hash")) { "Duplicate reference" }
                val n = (perTaxon[name] ?: 0) + 1
                require(n <= 8) { "Too many reference views per taxon" }
                perTaxon[name] = n
                rows += Row(name, vector, norm)
            }
            require(input.available() == 0 && perTaxon.size >= 2) { "Trailing bytes or insufficient taxa" }
            return ReferenceIndex(dim, rows)
        }
    }
}
