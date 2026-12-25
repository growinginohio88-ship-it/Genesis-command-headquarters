package com.genesisentertainment.plantrecon.recognition

import android.net.Uri
import android.os.SystemClock
import android.util.Log
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import com.genesisentertainment.botanical.evidence.EvidenceImage
import com.genesisentertainment.botanical.recognition.RecognitionOutcome
import com.genesisentertainment.plantrecon.PlantReconApplication
import com.genesisentertainment.plantrecon.platform.PhotoStore
import java.io.File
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
        assumeTrue("photos are supplied by the packaging workflow", assets.list("everyday-cases").orEmpty().contains("cases.tsv"))
        val app = instrumentation.targetContext.applicationContext as PlantReconApplication
        val container = app.container
        val recognizer = container.recognizer
        assertEquals("genesis-everyday", recognizer.modelInfo?.modelId)
        val cases = assets.open("everyday-cases/cases.tsv").bufferedReader().readLines().filter { it.isNotBlank() }.map { it.split('\t') }
        assertTrue(cases.size >= 40)
        var sameName = 0; var sameWarning = 0; var lostWarnings = 0; var right = 0; var named = 0; var wrong = 0; var dangers = 0; var warnedDangers = 0
        val times = ArrayList<Long>()
        for ((file, truth, dangerous, expectedTop, expectedWarning) in cases) {
            val copy = File(app.cacheDir, file).apply { writeBytes(assets.open("everyday-cases/$file").use { it.readBytes() }) }
            val bitmap = requireNotNull(container.photos.decodeUri(Uri.fromFile(copy)))
            val start = SystemClock.elapsedRealtime()
            val report = recognizer.quickScan(EvidenceImage(PhotoStore.toRgbImage(bitmap)))
            times += SystemClock.elapsedRealtime() - start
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
            if (report.outcome is RecognitionOutcome.Identified) { named++; if (top == truth) right++ else wrong++ }
            Log.i("EverydayPhoto", "CASE $file truth=$truth top=$top expected=$expectedTop warned=$warned expectedWarning=$expectedWarning outcome=${report.outcome::class.simpleName}")
        }
        times.sort()
        Log.i("EverydayPhoto", "SUMMARY photos=${cases.size} sameName=$sameName sameWarning=$sameWarning lostWarnings=$lostWarnings named=$named right=$right wrong=$wrong dangers=$dangers warnedDangers=$warnedDangers medianMs=${times[times.size / 2]}")
        assertTrue("names differ from the reference", sameName >= cases.size * .95)
        assertTrue("warnings differ from the reference", sameWarning >= cases.size * .95 && lostWarnings <= 1)
        assertTrue("no plant was named", right > 0)
    }
}
