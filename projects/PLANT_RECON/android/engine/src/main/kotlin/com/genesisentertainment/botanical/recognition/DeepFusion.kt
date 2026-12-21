package com.genesisentertainment.botanical.recognition

import com.genesisentertainment.botanical.evidence.RgbImage
import kotlin.math.abs
import kotlin.math.exp
import kotlin.math.ln

/**
 * Deep Scan evidence rules (PR-ENG-02). Pure functions, no model access.
 *
 * 1. Near-identical photos count once (a repeat is not independent confirmation).
 * 2. Photos whose scores clearly contradict each other are refused, not averaged.
 * 3. Remaining photos are combined by adding log-scores, so agreement strengthens a result
 *    and one confident disagreement cannot be washed out by averaging.
 *
 * The numbers are engineering defaults from the PR-ENG-02 benchmark (see docs); they are
 * not probabilities shown to users.
 */
object DeepFusion {

    /** 16x16 brightness signature. Two photos of the same shot (even re-saved) are very close. */
    fun signature(image: RgbImage): IntArray {
        val n = 16
        val out = IntArray(n * n)
        for (y in 0 until n) {
            for (x in 0 until n) {
                val sx = (x * image.width) / n + image.width / (2 * n)
                val sy = (y * image.height) / n + image.height / (2 * n)
                out[y * n + x] = image.luma(sx.coerceAtMost(image.width - 1), sy.coerceAtMost(image.height - 1))
            }
        }
        return out
    }

    /** Mean absolute brightness difference (0..255) after removing each photo's average brightness. */
    fun signatureDistance(a: IntArray, b: IntArray): Double {
        val ma = a.average()
        val mb = b.average()
        var s = 0.0
        for (i in a.indices) s += abs((a[i] - ma) - (b[i] - mb))
        return s / a.size
    }

    /** Indices of photos to keep: a photo is dropped if it is nearly identical to one already kept. */
    fun distinctIndices(images: List<RgbImage>, maxDistance: Double = DUPLICATE_DISTANCE): List<Int> {
        val kept = ArrayList<Int>()
        val sigs = images.map { signature(it) }
        for (i in images.indices) {
            if (kept.none { signatureDistance(sigs[it], sigs[i]) < maxDistance }) kept += i
        }
        return kept
    }

    /**
     * True when two photos disagree strongly: the best species of one photo gets almost no
     * support from the other.
     */
    fun contradicts(scores: List<FloatArray>, floor: Float = CONTRADICTION_FLOOR): Boolean {
        if (scores.size < 2) return false
        val tops = scores.map { s -> s.indices.maxByOrNull { s[it] } ?: 0 }
        for (a in scores.indices) for (b in scores.indices) {
            if (a != b && scores[a][tops[b]] < floor) return true
        }
        return false
    }

    /** Product-of-experts fusion; output sums to 1. [temperature] > 1 softens overconfidence. */
    fun fuse(scores: List<FloatArray>, temperature: Float = FUSION_TEMPERATURE): FloatArray {
        require(scores.isNotEmpty()) { "no scores" }
        val n = scores[0].size
        val logs = DoubleArray(n)
        for (s in scores) for (i in 0 until n) logs[i] += ln(s[i].toDouble() + 1e-9)
        val m = logs.max()
        val e = DoubleArray(n) { exp((logs[it] - m) / temperature) }
        val sum = e.sum()
        return FloatArray(n) { (e[it] / sum).toFloat() }
    }

    const val DUPLICATE_DISTANCE = 3.0
    const val CONTRADICTION_FLOOR = 0.003f
    const val FUSION_TEMPERATURE = 1.5f
}
