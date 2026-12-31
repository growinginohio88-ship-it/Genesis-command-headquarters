package com.genesisentertainment.botanical.evidence

/** Small, bounded luminance-only unsharp filter for real catalog photos, at native resolution.
 * No generative detail or changes to model input. Edges and alpha are preserved. */
object ReferencePhotoClarity {
    fun sharpen(pixels: IntArray, width: Int, height: Int): IntArray {
        require(width > 0 && height > 0 && width.toLong() * height == pixels.size.toLong())
        val result = pixels.copyOf()
        fun luminance(p: Int) = (77 * ((p ushr 16) and 255) + 150 * ((p ushr 8) and 255) + 29 * (p and 255)) ushr 8
        for (y in 1 until height - 1) for (x in 1 until width - 1) {
            val i = y * width + x
            val p = pixels[i]
            val edge = 4 * luminance(p) - luminance(pixels[i-1]) - luminance(pixels[i+1]) - luminance(pixels[i-width]) - luminance(pixels[i+width])
            if (kotlin.math.abs(edge) < 12) continue
            val delta = (edge / 10).coerceIn(-12, 12)
            fun channel(shift: Int) = (((p ushr shift) and 255) + delta).coerceIn(0,255) shl shift
            result[i] = (p and 0xff000000.toInt()) or channel(16) or channel(8) or channel(0)
        }
        return result
    }
}
