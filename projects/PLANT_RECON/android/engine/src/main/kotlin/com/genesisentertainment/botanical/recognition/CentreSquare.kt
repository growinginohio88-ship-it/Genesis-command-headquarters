package com.genesisentertainment.botanical.recognition

import com.genesisentertainment.botanical.evidence.RgbImage
import kotlin.math.abs
import kotlin.math.max
import kotlin.math.min

/**
 * Centre square of a photo, resized with the triangle filter the training photos went through
 * (Pillow's BILINEAR, which widens when shrinking). Returns size x size x RGB in 0..1.
 */
object CentreSquare {
    fun of(image: RgbImage, size: Int): FloatArray {
        val side = min(image.width, image.height)
        val left = (image.width - side) / 2
        val top = (image.height - side) / 2
        val steps = weights(side, size)
        val across = FloatArray(side * size * 3)
        for (y in 0 until side) for (x in 0 until size) {
            val (first, w) = steps[x]
            var r = 0f; var g = 0f; var b = 0f
            for (k in w.indices) {
                val p = image.argb[(top + y) * image.width + left + first + k]
                r += w[k] * ((p shr 16) and 0xFF); g += w[k] * ((p shr 8) and 0xFF); b += w[k] * (p and 0xFF)
            }
            val at = (y * size + x) * 3
            across[at] = r; across[at + 1] = g; across[at + 2] = b
        }
        val out = FloatArray(size * size * 3)
        for (y in 0 until size) {
            val (first, w) = steps[y]
            for (k in w.indices) {
                val from = (first + k) * size * 3
                val to = y * size * 3
                for (i in 0 until size * 3) out[to + i] += w[k] * across[from + i] / 255f
            }
        }
        return out
    }

    private fun weights(from: Int, to: Int): List<Pair<Int, FloatArray>> {
        val scale = from.toDouble() / to
        val reach = max(scale, 1.0)
        return List(to) { i ->
            val centre = (i + 0.5) * scale
            val first = max(0, (centre - reach + 0.5).toInt())
            val last = min(from, (centre + reach + 0.5).toInt())
            val w = DoubleArray(last - first) { max(0.0, 1 - abs((it + first + 0.5 - centre) / reach)) }
            val sum = w.sum()
            first to FloatArray(w.size) { (w[it] / sum).toFloat() }
        }
    }
}
