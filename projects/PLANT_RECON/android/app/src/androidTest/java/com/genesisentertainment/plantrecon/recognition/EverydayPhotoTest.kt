package com.genesisentertainment.plantrecon.recognition

import android.net.Uri
import android.os.SystemClock
import android.util.Log
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import com.genesisentertainment.botanical.evidence.EvidenceImage
import com.genesisentertainment.botanical.evidence.RgbImage
import com.genesisentertainment.botanical.recognition.RecognitionOutcome
import com.genesisentertainment.botanical.taxonomy.TaxonId
import com.genesisentertainment.plantrecon.PlantReconApplication
import com.genesisentertainment.plantrecon.platform.PhotoStore
import java.io.File
import java.nio.ByteBuffer
import java.nio.ByteOrder
import kotlin.math.sqrt
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Assume.assumeTrue
import org.junit.Test
import org.junit.runner.RunWith

/**
 * Real photos through the installed app: decode, image network, species, Recon Guard, catalog. The answers must agree
 * with the Python reference that measured the model (training/photo_cases.py writes the photos and its answers).
 */
@RunWith(AndroidJUnit4::class)
class EverydayPhotoTest {
    @Test
    fun installedAppAgreesWithTheMeasuredModel() {
        val instrumentation = InstrumentationRegistry.getInstrumentation()
        val assets = instrumentation.context.assets
        val supplied = assets.list("everyday-cases").orEmpty().toSet()
        assumeTrue("photos are supplied by the packaging workflow", supplied.contains("cases.tsv"))
        val app = instrumentation.targetContext.applicationContext as PlantReconApplication
        val container = app.container
        val recognizer = container.recognizer
        assertEquals("genesis-everyday", recognizer.modelInfo?.modelId)
        val cases = assets.open("everyday-cases/cases.tsv").bufferedReader().readLines().filter { it.isNotBlank() }.map { it.split('\t') }
        assertTrue(cases.size >= 40)
        var sameName = 0; var sameWarning = 0; var lostWarnings = 0; var right = 0; var named = 0; var wrong = 0; var dangers = 0; var warnedDangers = 0
        var namedDifferently = 0
        val times = ArrayList<Long>(); val alike = ArrayList<Float>(); val network = ArrayList<Float>()
        val embedder = LiteRtEmbedder(app.assets.open("${EverydayModel.DIR}/embedder.tflite").use { it.readBytes() }, SIZE)
        for (case in cases) {
            val (file, truth, dangerous, expectedTop, expectedWarning) = case
            val copy = File(app.cacheDir, file).apply { writeBytes(assets.open("everyday-cases/$file").use { it.readBytes() }) }
            val bitmap = requireNotNull(container.photos.decodeUri(Uri.fromFile(copy)))
            val start = SystemClock.elapsedRealtime()
            val photo = PhotoStore.toRgbImage(bitmap)
            val report = recognizer.quickScan(EvidenceImage(photo))
            times += SystemClock.elapsedRealtime() - start
            val reference = floats(assets.open("everyday-cases/$file.emb").use { it.readBytes() })
            val cosine = cosine(embedder.embed(photo), reference); alike += cosine
            if ("$file.rgb" in supplied) {
                val exact = assets.open("everyday-cases/$file.rgb").use { it.readBytes() }
                val pixels = RgbImage(SIZE, SIZE, IntArray(SIZE * SIZE) { i -> (0xFF shl 24) or ((exact[i * 3].toInt() and 0xFF) shl 16) or ((exact[i * 3 + 1].toInt() and 0xFF) shl 8) or (exact[i * 3 + 2].toInt() and 0xFF) })
                network += cosine(embedder.embed(pixels), reference)
            }
            bitmap.recycle(); copy.delete()
            val ranked = when (val o = report.outcome) {
                is RecognitionOutcome.Identified -> listOf(o.primary)
                is RecognitionOutcome.Inconclusive -> o.possibilities
                else -> emptyList()
            }
            val top = ranked.firstOrNull()?.let { container.data!!.taxon(it.taxonId)!!.scientificName }
            val warned = report.guardHazardSignal
            if (top == null || top == expectedTop) sameName++
            if (warned == (expectedWarning == "1")) sameWarning++ else if (expectedWarning == "1") lostWarnings++
            if (dangerous == "1") { dangers++; if (warned) warnedDangers++ }
            if (report.outcome is RecognitionOutcome.Identified) { named++; if (top == truth) right++ else wrong++; if (top != expectedTop) namedDifferently++ }
            Log.i("EverydayPhoto", "CASE $file truth=$truth top=$top expected=$expectedTop warned=$warned expectedWarning=$expectedWarning outcome=${report.outcome::class.simpleName} alike=$cosine top1=${ranked.firstOrNull()?.rawScore} reference=${case[5]}/${case[6]}")
        }
        embedder.close()
        times.sort(); alike.sort(); network.sort()
        Log.i("EverydayPhoto", "SUMMARY photos=${cases.size} sameName=$sameName sameWarning=$sameWarning lostWarnings=$lostWarnings named=$named right=$right wrong=$wrong dangers=$dangers warnedDangers=$warnedDangers namedDifferently=$namedDifferently medianMs=${times[times.size / 2]}")
        Log.i("EverydayPhoto", "ALIKE photo lowest=${alike.first()} median=${alike[alike.size / 2]} network lowest=${network.first()} median=${network[network.size / 2]}")
        // The network must describe each photo as the reference did. Then only near-ties can rank differently, and a
        // name the app states as an answer must always be the reference's own first choice.
        assertTrue("the image network differs from the reference", network[network.size / 2] >= .995f && network.first() >= .98f)
        assertTrue("photos are decoded differently", alike[alike.size / 2] >= .99f && alike.first() >= .95f)
        assertEquals("a stated name differs from the reference", 0, namedDifferently)
        assertTrue("names differ from the reference", sameName >= cases.size * .9)
        assertTrue("warnings differ from the reference", sameWarning >= cases.size * .95 && lostWarnings <= 1)
        assertTrue("no plant was named", right > 0)
    }

    @Test
    fun everyPlantTheAppCanNameHasACreditedPhoto() {
        val app = InstrumentationRegistry.getInstrumentation().targetContext.applicationContext as PlantReconApplication
        assumeTrue("photos are supplied by the packaging workflow", app.assets.list("photos").orEmpty().contains("plants.pack"))
        val photos = app.container.plantPhotos
        val ids = app.assets.open("${EverydayModel.DIR}/labels.txt").bufferedReader().readLines().mapNotNull { it.split('\t').getOrNull(2)?.takeIf { t -> t.startsWith("taxon:") }?.removePrefix("taxon:") }.map(::TaxonId)
        val credited = ids.filter { photos.credit(it) != null }
        assertTrue("${credited.size} of ${ids.size} have a photo", credited.size >= ids.size * .98)
        for (id in credited.filterIndexed { i, _ -> i % 50 == 0 } + credited.last()) {
            val photo = requireNotNull(photos.load(id)) { "photo of ${id.value} does not open" }
            assertTrue(photo.width to photo.height in setOf(320 to 240, 360 to 270))
        }
    }

    private fun floats(bytes: ByteArray) = FloatArray(bytes.size / 4).also { ByteBuffer.wrap(bytes).order(ByteOrder.LITTLE_ENDIAN).asFloatBuffer().get(it) }

    private fun cosine(a: FloatArray, b: FloatArray): Float {
        var ab = 0.0; var aa = 0.0; var bb = 0.0
        for (i in a.indices) { ab += a[i] * b[i]; aa += a[i] * a[i]; bb += b[i] * b[i] }
        return (ab / sqrt(aa * bb)).toFloat()
    }

    private companion object { const val SIZE = 336 }
}
