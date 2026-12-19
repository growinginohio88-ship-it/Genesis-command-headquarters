package com.genesisentertainment.botanical.evidence

import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt
import kotlin.math.sqrt

/** Platform-neutral image: packed ARGB pixels, row-major. Android converts from Bitmap. */
class RgbImage(val width: Int, val height: Int, val argb: IntArray) {
    init {
        require(width > 0 && height > 0) { "Empty image" }
        require(argb.size == width * height) { "Pixel buffer size mismatch" }
    }

    fun luma(x: Int, y: Int): Int {
        val p = argb[y * width + x]
        val r = (p shr 16) and 0xFF
        val g = (p shr 8) and 0xFF
        val b = p and 0xFF
        return (r * 299 + g * 587 + b * 114) / 1000
    }
}

/** Which part of the organism the photo shows. Used for evidence bookkeeping and future organ models. */
enum class Organ(val dbValue: String) {
    WHOLE("whole"), LEAF("leaf"), FLOWER("flower"), FRUIT("fruit"), SEED("seed"),
    BARK("bark"), STEM("stem"), ROOT("root"), FUNGUS_CAP_TOP("cap_top"),
    FUNGUS_UNDERSIDE("cap_underside"), THALLUS("thallus"), UNKNOWN("unknown"),
}

data class EvidenceImage(val image: RgbImage, val organ: Organ = Organ.UNKNOWN)

/** Optional context the user may supply. Never collected automatically in the prototype. */
data class ObservationContext(
    val regionCode: String? = null,
    val month: Int? = null,
    val habitat: String? = null,
    /** Optional, user-approved approximate location. Used only for the offline presence prior. */
    val latitude: Double? = null,
    val longitude: Double? = null,
) {
    init {
        require(month == null || month in 1..12) { "month must be 1..12" }
        require((latitude == null) == (longitude == null)) { "latitude and longitude go together" }
        require(latitude == null || latitude in -90.0..90.0) { "invalid latitude" }
        require(longitude == null || longitude in -180.0..180.0) { "invalid longitude" }
    }
}

data class ManualTrait(val trait: String, val value: String)

data class EvidenceBundle(
    val images: List<EvidenceImage>,
    val context: ObservationContext = ObservationContext(),
    val traits: List<ManualTrait> = emptyList(),
)

enum class QualityIssue(val blocking: Boolean, val advice: String) {
    TOO_SMALL(true, "Image resolution is too low. Move closer or use a larger photo."),
    TOO_DARK(true, "Image is too dark. Find better light."),
    TOO_BRIGHT(true, "Image is overexposed. Avoid direct glare."),
    TOO_BLURRY(true, "Image is blurry. Hold steady and tap to focus."),
    LOW_CONTRAST(false, "Low contrast. Fill the frame with the plant part."),
}

data class QualityReport(
    val issues: Set<QualityIssue>,
    val width: Int,
    val height: Int,
    val meanLuma: Double,
    val lumaStdDev: Double,
    val highlightClipFraction: Double,
    val sharpness: Double,
) {
    val usable: Boolean get() = issues.none { it.blocking }
}

/**
 * Heuristic thresholds. They are provisional engineering defaults verified only on synthetic
 * images in unit tests; they must be re-tuned on a labelled photo set before release
 * (see docs/GF-001_CLOSEOUT.md).
 */
data class QualityConfig(
    val minSide: Int = 224,
    val analysisMaxSide: Int = 256,
    val darkMeanLuma: Double = 35.0,
    val brightMeanLuma: Double = 225.0,
    val maxHighlightClip: Double = 0.45,
    val minSharpness: Double = 25.0,
    val minLumaStdDev: Double = 12.0,
) {
    companion object {
        val DEFAULT = QualityConfig()
    }
}

class ImageQualityAnalyzer(private val config: QualityConfig = QualityConfig.DEFAULT) {

    fun analyze(image: RgbImage): QualityReport {
        val scale = min(1.0, config.analysisMaxSide.toDouble() / max(image.width, image.height))
        val w = max(1, (image.width * scale).roundToInt())
        val h = max(1, (image.height * scale).roundToInt())
        val luma = IntArray(w * h)
        for (y in 0 until h) {
            val sy = min(image.height - 1, (y / scale).toInt())
            for (x in 0 until w) {
                val sx = min(image.width - 1, (x / scale).toInt())
                luma[y * w + x] = image.luma(sx, sy)
            }
        }
        var sum = 0.0
        var sumSq = 0.0
        var clipped = 0
        for (v in luma) {
            sum += v
            sumSq += v.toDouble() * v
            if (v >= 250) clipped++
        }
        val n = luma.size.toDouble()
        val mean = sum / n
        val std = sqrt(max(0.0, sumSq / n - mean * mean))
        val clipFrac = clipped / n
        val sharpness = laplacianVariance(luma, w, h)

        val issues = LinkedHashSet<QualityIssue>()
        if (min(image.width, image.height) < config.minSide) issues += QualityIssue.TOO_SMALL
        if (mean < config.darkMeanLuma) issues += QualityIssue.TOO_DARK
        if (mean > config.brightMeanLuma || clipFrac > config.maxHighlightClip) issues += QualityIssue.TOO_BRIGHT
        if (sharpness < config.minSharpness) issues += QualityIssue.TOO_BLURRY
        if (std < config.minLumaStdDev) issues += QualityIssue.LOW_CONTRAST
        return QualityReport(issues, image.width, image.height, mean, std, clipFrac, sharpness)
    }

    private fun laplacianVariance(l: IntArray, w: Int, h: Int): Double {
        if (w < 3 || h < 3) return 0.0
        var sum = 0.0
        var sumSq = 0.0
        var count = 0
        for (y in 1 until h - 1) {
            for (x in 1 until w - 1) {
                val c = l[y * w + x]
                val lap = (l[(y - 1) * w + x] + l[(y + 1) * w + x] + l[y * w + x - 1] + l[y * w + x + 1] - 4 * c).toDouble()
                sum += lap
                sumSq += lap * lap
                count++
            }
        }
        val mean = sum / count
        return sumSq / count - mean * mean
    }
}
