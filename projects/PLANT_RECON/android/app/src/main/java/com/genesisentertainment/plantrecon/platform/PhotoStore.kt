package com.genesisentertainment.plantrecon.platform

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Matrix
import android.net.Uri
import androidx.exifinterface.media.ExifInterface
import com.genesisentertainment.botanical.evidence.RgbImage
import java.io.File
import java.io.IOException
import java.util.UUID
import kotlin.math.max

/**
 * Calculates the power-of-two decode sample needed to keep the longest image edge at or below
 * [maxSide]. Kept pure so the boundary behavior is covered by JVM tests.
 */
internal fun calculateInSampleSize(width: Int, height: Int, maxSide: Int): Int {
    require(width > 0 && height > 0) { "Image dimensions must be positive" }
    require(maxSide > 0) { "Maximum image side must be positive" }
    val longest = max(width, height)
    var sample = 1
    while (longest / sample > maxSide && sample <= Int.MAX_VALUE / 2) {
        sample *= 2
    }
    return sample
}

/** Resolve only direct JPEG children of the app-owned photos directory. */
internal fun resolveOwnedPhotoFile(filesDir: File, relative: String): File? {
    if (!relative.startsWith("photos/")) return null
    return try {
        val root = File(filesDir, "photos").canonicalFile
        val candidate = File(filesDir, relative).canonicalFile
        if (candidate.parentFile == root && candidate.extension.equals("jpg", ignoreCase = true)) candidate else null
    } catch (_: IOException) {
        null
    }
}

/** Deletes scan photos left behind when the app was closed mid-scan: everything written before [before] that no journal entry uses. */
internal fun deleteUnsavedPhotos(photosDir: File, saved: Set<String>, before: Long): Int =
    photosDir.listFiles().orEmpty().count { it.isFile && it.lastModified() < before && "photos/${it.name}" !in saved && it.delete() }

/**
 * App-owned photo handling. Every image is decoded and re-encoded as a new JPEG, which writes no
 * EXIF block, so GPS/camera metadata from gallery originals is never kept. Files stay in app-private
 * storage and are never uploaded.
 */
class PhotoStore(private val context: Context) {
    private val dir = File(context.filesDir, "photos").apply { mkdirs() }

    fun decodeUri(uri: Uri, maxSide: Int = 2048): Bitmap? {
        require(maxSide > 0) { "Maximum image side must be positive" }
        val resolver = context.contentResolver
        val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
        val boundsStream = resolver.openInputStream(uri) ?: return null
        boundsStream.use { BitmapFactory.decodeStream(it, null, bounds) }
        // inJustDecodeBounds intentionally returns null; dimensions indicate whether decoding worked.
        if (bounds.outWidth <= 0 || bounds.outHeight <= 0) return null

        val sample = calculateInSampleSize(bounds.outWidth, bounds.outHeight, maxSide)
        val decoded = resolver.openInputStream(uri)?.use {
            BitmapFactory.decodeStream(it, null, BitmapFactory.Options().apply { inSampleSize = sample })
        } ?: return null

        val orientation = try {
            resolver.openInputStream(uri)?.use {
                val exif = ExifInterface(it)
                exif.rotationDegrees to exif.isFlipped
            } ?: (0 to false)
        } catch (_: Exception) {
            0 to false
        }
        val oriented = orient(decoded, orientation.first, orientation.second)
        if (oriented !== decoded) decoded.recycle()
        return oriented
    }

    /** Saves an app-owned, metadata-free JPEG and returns its path relative to filesDir. */
    fun saveCopy(bitmap: Bitmap): String {
        check(dir.isDirectory || dir.mkdirs()) { "Photo storage is unavailable" }
        val file = File(dir, "${UUID.randomUUID()}.jpg")
        try {
            file.outputStream().use {
                check(bitmap.compress(Bitmap.CompressFormat.JPEG, 88, it)) { "JPEG encoding failed" }
            }
        } catch (e: Exception) {
            file.delete()
            throw e
        }
        return "photos/${file.name}"
    }

    fun load(relative: String, maxSide: Int = 512): Bitmap? {
        require(maxSide > 0) { "Maximum image side must be positive" }
        val file = photoFile(relative) ?: return null
        if (!file.isFile) return null
        val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
        BitmapFactory.decodeFile(file.path, bounds)
        if (bounds.outWidth <= 0 || bounds.outHeight <= 0) return null
        val sample = calculateInSampleSize(bounds.outWidth, bounds.outHeight, maxSide)
        return BitmapFactory.decodeFile(file.path, BitmapFactory.Options().apply { inSampleSize = sample })
    }

    fun deleteUnsaved(saved: Set<String>, before: Long) = deleteUnsavedPhotos(dir, saved, before)

    fun delete(relative: String) {
        photoFile(relative)?.delete()
    }

    /** Only app-owned JPEGs directly inside filesDir/photos may be read or deleted. */
    private fun photoFile(relative: String): File? = resolveOwnedPhotoFile(context.filesDir, relative)

    companion object {
        fun rotate(bmp: Bitmap, degrees: Int): Bitmap = orient(bmp, degrees, flipped = false)

        /**
         * ExifInterface defines rotation as the transform after a horizontal flip, if one is needed.
         * Apply the flip first, then the clockwise rotation, so mirrored phone images are oriented too.
         */
        private fun orient(bmp: Bitmap, degrees: Int, flipped: Boolean): Bitmap {
            if (degrees % 360 == 0 && !flipped) return bmp
            val matrix = Matrix().apply {
                if (flipped) postScale(-1f, 1f)
                if (degrees % 360 != 0) postRotate(degrees.toFloat())
            }
            return Bitmap.createBitmap(bmp, 0, 0, bmp.width, bmp.height, matrix, true)
        }

        /** Downscaled ARGB copy for quality checks and model preprocessing. */
        fun toRgbImage(bmp: Bitmap, maxSide: Int = 640): RgbImage {
            require(maxSide > 0) { "Maximum image side must be positive" }
            val scale = minOf(1f, maxSide.toFloat() / max(bmp.width, bmp.height))
            val scaled = if (scale < 1f) {
                Bitmap.createScaledBitmap(
                    bmp,
                    (bmp.width * scale).toInt().coerceAtLeast(1),
                    (bmp.height * scale).toInt().coerceAtLeast(1),
                    true,
                )
            } else {
                bmp
            }
            return try {
                val pixels = IntArray(scaled.width * scaled.height)
                scaled.getPixels(pixels, 0, scaled.width, 0, 0, scaled.width, scaled.height)
                RgbImage(scaled.width, scaled.height, pixels)
            } finally {
                if (scaled !== bmp) scaled.recycle()
            }
        }
    }
}
