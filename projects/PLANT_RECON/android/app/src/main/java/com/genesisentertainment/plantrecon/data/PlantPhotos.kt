package com.genesisentertainment.plantrecon.data

import android.content.res.AssetManager
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.util.LruCache
import com.genesisentertainment.botanical.taxonomy.TaxonId
import java.io.FileNotFoundException

/** Who took a photo and under which terms, shown with it. */
data class PhotoCredit(val photographer: String, val license: String, val photoId: String) {
    val terms get() = if (license == "CC0") "CC0" else "CC BY 4.0"
    val caption get() = "Photo: $photographer, $terms"
    val source
        get() = "$caption. Cropped and resized. https://www.inaturalist.org/photos/$photoId" +
            if (license == "CC0") "" else " https://creativecommons.org/licenses/by/4.0/"
}

internal data class PhotoEntry(val offset: Long, val length: Int, val credit: PhotoCredit)

/** taxon, offset, length, licence, photo id, photographer. Lines without a usable licence or name are ignored. */
internal fun parsePhotoIndex(lines: Sequence<String>): Map<String, PhotoEntry> = lines.mapNotNull { line ->
    val f = line.split('\t')
    val offset = f.getOrNull(1)?.toLongOrNull()
    val length = f.getOrNull(2)?.toIntOrNull()
    if (f.size != 6 || offset == null || length == null || length <= 0 || f[3] !in setOf("CC0", "CC-BY") || f[5].isBlank()) null
    else f[0] to PhotoEntry(offset, length, PhotoCredit(f[5], f[3], f[4]))
}.toMap()

/** One real photo for each plant the app can name, stored end to end in a single uncompressed asset. Reads are for a background thread. */
class PlantPhotos(private val assets: AssetManager) {
    private val index by lazy {
        try {
            assets.open("photos/plants.tsv").bufferedReader().useLines(::parsePhotoIndex)
        } catch (_: FileNotFoundException) {
            emptyMap()
        }
    }
    private val recent = object : LruCache<String, Bitmap>(8 shl 20) {
        override fun sizeOf(key: String, value: Bitmap) = value.byteCount
    }

    fun credit(id: TaxonId): PhotoCredit? = index[id.value]?.credit

    fun load(id: TaxonId): Bitmap? {
        val entry = index[id.value] ?: return null
        recent.get(id.value)?.let { return it }
        val bytes = ByteArray(entry.length)
        assets.openFd("photos/plants.pack").use { fd ->
            fd.createInputStream().use { input ->
                input.channel.position(fd.startOffset + entry.offset)
                var read = 0
                while (read < bytes.size) {
                    val n = input.channel.read(java.nio.ByteBuffer.wrap(bytes, read, bytes.size - read))
                    if (n < 0) return null
                    read += n
                }
            }
        }
        return BitmapFactory.decodeByteArray(bytes, 0, bytes.size)?.also { recent.put(id.value, it) }
    }
}
