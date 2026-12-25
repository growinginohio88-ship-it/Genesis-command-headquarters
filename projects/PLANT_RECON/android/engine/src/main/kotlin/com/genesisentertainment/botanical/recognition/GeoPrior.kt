package com.genesisentertainment.botanical.recognition

import com.genesisentertainment.botanical.taxonomy.LabelMap
import com.genesisentertainment.botanical.taxonomy.LabelTarget
import java.nio.ByteBuffer
import java.nio.ByteOrder
import java.util.Properties
import kotlin.math.floor

/** A location supplied by the user (optional; never collected in the background). */
data class GeoPoint(val latitude: Double, val longitude: Double) {
    init {
        require(latitude in -90.0..90.0 && longitude in -180.0..180.0) { "invalid coordinates" }
    }
}

data class GeoPriorManifest(val file: String, val sha256: String, val cellDegrees: Double, val epsilon: Float) {
    init {
        require(file.matches(Regex("[A-Za-z0-9_.-]+")))
        require(sha256.matches(Regex("[0-9a-f]{64}")))
        require(cellDegrees in 0.25..10.0)
        val rows = 180.0 / cellDegrees
        val cols = 360.0 / cellDegrees
        require(kotlin.math.abs(rows - rows.toInt()) < 1e-6 && kotlin.math.abs(cols - cols.toInt()) < 1e-6) {
            "cellDegrees must divide the latitude and longitude ranges exactly"
        }
        require(epsilon in 0.0001f..1f)
    }

    companion object {
        fun parseOptional(p: Properties): GeoPriorManifest? {
            if (p.getProperty("geo.file").isNullOrBlank()) return null
            fun get(k: String) = requireNotNull(p.getProperty("geo.$k")?.trim()?.takeIf { it.isNotEmpty() }) { "Missing geo.$k" }
            return GeoPriorManifest(get("file"), get("sha256").lowercase(), get("cellDegrees").toDouble(), get("epsilon").toFloat())
        }
    }
}

/**
 * Offline presence map: for each species class, the grid cells where research-grade observations
 * exist nearby. Species never recorded near the user's location are down-weighted by [epsilon]; the
 * vector is then renormalised. Identical to training/train_model.py (apply_geo).
 */
class GeoPrior private constructor(
    val cellDegrees: Double,
    val epsilon: Float,
    private val cells: Array<IntArray>,
) {
    val classCount: Int get() = cells.size

    fun cellOf(p: GeoPoint): Int {
        val rows = (180.0 / cellDegrees).toInt()
        val cols = (360.0 / cellDegrees).toInt()
        val row = floor((p.latitude + 90.0) / cellDegrees).toInt().coerceIn(0, rows - 1)
        val col = floor((p.longitude + 180.0) / cellDegrees).toInt().coerceIn(0, cols - 1)
        return row * cols + col
    }

    fun isRecordedNear(classIndex: Int, p: GeoPoint): Boolean = cells[classIndex].binarySearch(cellOf(p)) >= 0

    /** Applies the prior to a probability vector laid out like [labels]. Returns a new normalised vector. */
    fun apply(probs: FloatArray, labels: LabelMap, p: GeoPoint): FloatArray {
        require(probs.size == labels.size)
        val cell = cellOf(p)
        val out = probs.copyOf()
        for (i in 0 until classCount) {
            if (cells[i].binarySearch(cell) < 0) out[i] *= epsilon
        }
        val sum = out.sum()
        if (!(sum > 0f) || !sum.isFinite()) return probs.copyOf()
        for (i in out.indices) out[i] /= sum
        return out
    }

    companion object {
        private val MAGIC = "PRGEO1\u0000\u0000".toByteArray(Charsets.ISO_8859_1)

        /** Parses geo_prior.bin and checks it lines up with the label map's leading species entries. */
        fun parse(bytes: ByteArray, spec: GeoPriorManifest, labels: LabelMap): GeoPrior {
            val b = ByteBuffer.wrap(bytes).order(ByteOrder.LITTLE_ENDIAN)
            val magic = ByteArray(8).also { b.get(it) }
            require(magic.contentEquals(MAGIC)) { "geo prior: bad header" }
            require(b.int == 1) { "geo prior: unsupported version" }
            val deg = b.float.toDouble()
            val eps = b.float
            val n = b.int
            require(deg == spec.cellDegrees && kotlin.math.abs(eps - spec.epsilon) < 1e-6f) { "geo prior: manifest mismatch" }
            val leadingSpecies = labels.entries.takeWhile { it.target is LabelTarget.TaxonLabel }.size
            require(n == leadingSpecies && n > 0) { "geo prior covers $n classes but label map has $leadingSpecies leading species" }
            val maxCell = (180.0 / deg).toInt() * (360.0 / deg).toInt()
            val cells = Array(n) {
                val k = b.int
                require(k in 0..maxCell) { "geo prior: bad cell count" }
                IntArray(k) { b.short.toInt() and 0xFFFF }.also { arr ->
                    require(arr.all { it in 0 until maxCell }) { "geo prior: cell id out of range" }
                    for (j in 1 until arr.size) require(arr[j] > arr[j - 1]) { "geo prior: cells must be sorted" }
                }
            }
            require(!b.hasRemaining()) { "geo prior: trailing bytes" }
            return GeoPrior(deg, eps, cells)
        }
    }
}
