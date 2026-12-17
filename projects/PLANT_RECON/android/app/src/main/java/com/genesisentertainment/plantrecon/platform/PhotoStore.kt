package com.genesisentertainment.plantrecon.platform

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Matrix
import android.media.ExifInterface
import android.net.Uri
import com.genesisentertainment.botanical.evidence.RgbImage
import java.io.File
import java.util.UUID
import kotlin.math.max

/**
 * App-owned photo handling. Every image is decoded and re-encoded as a new JPEG, which writes no
 * EXIF block, so GPS/camera metadata from gallery originals is never kept. Files stay in app-private
 * storage and are never uploaded.
 */
class PhotoStore(private val context: Context) {
    private val dir = File(context.filesDir, "photos").apply { mkdirs() }

    fun decodeUri(uri: Uri, maxSide: Int = 2048): Bitmap? {
        val resolver = context.contentResolver
        val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
        val boundsStream = resolver.openInputStream(uri) ?: return null
        boundsStream.use { BitmapFactory.decodeStream(it, null, bounds) }
        // inJustDecodeBounds intentionally returns null; dimensions, not the return value, indicate success.
        if (bounds.outWidth <= 0 || bounds.outHeight <= 0) return null
        var sample = 1
        while (max(bounds.outWidth, bounds.outHeight) / (sample * 2) >= maxSide) sample *= 2
        val bmp = resolver.openInputStream(uri)?.use {
            BitmapFactory.decodeStream(it, null, BitmapFactory.Options().apply { inSampleSize = sample })
        } ?: return null
        val rotation = try {
            resolver.openInputStream(uri)?.use { ExifInterface(it).rotationDegrees() } ?: 0
        } catch (_: Exception) {
            0
        }
        val rotated = rotate(bmp, rotation)
        if (rotated !== bmp) bmp.recycle()
        return rotated
    }

    /** Saves an app-owned, metadata-free JPEG and returns its path relative to filesDir. */
    fun saveCopy(bitmap: Bitmap): String {
        val f = File(dir, "${UUID.randomUUID()}.jpg")
        try {
            f.outputStream().use { check(bitmap.compress(Bitmap.CompressFormat.JPEG, 88, it)) { "JPEG encoding failed" } }
        } catch (e: Exception) {
            f.delete()
            throw e
        }
        return "photos/${f.name}"
    }

    fun load(relative: String, maxSide: Int = 512): Bitmap? {
        val f = File(context.filesDir, relative)
        if (!f.exists()) return null
        val o = BitmapFactory.Options().apply { inJustDecodeBounds = true }
        BitmapFactory.decodeFile(f.path, o)
        var sample = 1
        while (max(o.outWidth, o.outHeight) / (sample * 2) >= maxSide) sample *= 2
        return BitmapFactory.decodeFile(f.path, BitmapFactory.Options().apply { inSampleSize = sample })
    }

    fun delete(relative: String) {
        File(context.filesDir, relative).delete()
    }

    companion object {
        fun rotate(bmp: Bitmap, degrees: Int): Bitmap {
            if (degrees % 360 == 0) return bmp
            val m = Matrix().apply { postRotate(degrees.toFloat()) }
            return Bitmap.createBitmap(bmp, 0, 0, bmp.width, bmp.height, m, true)
        }

        /** Downscaled ARGB copy for quality checks and model preprocessing. */
        fun toRgbImage(bmp: Bitmap, maxSide: Int = 640): RgbImage {
            val scale = minOf(1f, maxSide.toFloat() / max(bmp.width, bmp.height))
            val scaled = if (scale < 1f) {
                Bitmap.createScaledBitmap(bmp, (bmp.width * scale).toInt().coerceAtLeast(1), (bmp.height * scale).toInt().coerceAtLeast(1), true)
            } else {
                bmp
            }
            val px = IntArray(scaled.width * scaled.height)
            scaled.getPixels(px, 0, scaled.width, 0, 0, scaled.width, scaled.height)
            return RgbImage(scaled.width, scaled.height, px)
        }

        private fun ExifInterface.rotationDegrees(): Int = when (getAttributeInt(ExifInterface.TAG_ORIENTATION, ExifInterface.ORIENTATION_NORMAL)) {
            ExifInterface.ORIENTATION_ROTATE_90 -> 90
            ExifInterface.ORIENTATION_ROTATE_180 -> 180
            ExifInterface.ORIENTATION_ROTATE_270 -> 270
            else -> 0
        }
    }
}
