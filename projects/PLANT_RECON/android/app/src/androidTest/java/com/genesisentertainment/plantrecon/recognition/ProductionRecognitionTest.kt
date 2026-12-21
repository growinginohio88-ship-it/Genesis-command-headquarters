package com.genesisentertainment.plantrecon.recognition

import android.net.Uri
import android.os.SystemClock
import android.util.Log
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import com.genesisentertainment.botanical.evidence.EvidenceImage
import com.genesisentertainment.botanical.recognition.ModelLoader
import com.genesisentertainment.botanical.recognition.RecognitionOutcome
import com.genesisentertainment.botanical.safety.NoticeKind
import com.genesisentertainment.botanical.safety.NoticeLevel
import com.genesisentertainment.plantrecon.AppContainer
import com.genesisentertainment.plantrecon.platform.PhotoStore
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import java.io.File

/**
 * The shipping recognizer exactly as users get it: bundled model + gate loaded by the release
 * ModelLoader (checksums, label map, DB compatibility), real photo decode, quality check, gate,
 * species model, abstention rules and SafetyAdvisor. Photos are locked held-out-observer test images
 * staged by tools/stage_device_test.py. Runs in airplane mode.
 */
@RunWith(AndroidJUnit4::class)
class ProductionRecognitionTest {
    @Test fun bundledModelIdentifiesHeldOutPhotosOffline() {
        val ctx = InstrumentationRegistry.getInstrumentation().targetContext
        val container = AppContainer(ctx)
        val recognizer = container.recognizer
        assertEquals("production model must load: ${container.modelStatus}", null, container.modelStatus)
        val info = assertNotNullAnd(recognizer.modelInfo)
        assertFalse("production path must not be research-only", info.researchOnly)
        assertFalse("production model must not be synthetic", info.synthetic)
        val data = assertNotNullAnd(container.data)
        val advisor = assertNotNullAnd(container.safetyAdvisor)

        val root = File(ctx.filesDir, "photo-path-evaluation")
        val cases = File(root, "cases.tsv").readLines().filter { it.isNotBlank() }
        assertTrue(cases.size >= 30)
        val modes = if (info.locationPrior) listOf(false, true) else listOf(false)
        for (withLocation in modes) {
            var target = 0; var correct = 0; var wrong = 0; var group = 0; var groupOk = 0
            var unsupported = 0; var unsupportedAccepted = 0; var nonplant = 0; var nonplantAccepted = 0
            var dangerousShown = 0; var dangerousTarget = 0
            val ms = ArrayList<Long>()
            for (line in cases) {
                val f = line.split('\t')
                assertTrue(f.size >= 5)
                val (id, truth, stratum, filename, sha) = f
                val location = if (withLocation && f.size >= 7 && f[5].isNotBlank() && f[6].isNotBlank())
                    com.genesisentertainment.botanical.recognition.GeoPoint(f[5].toDouble(), f[6].toDouble()) else null
                val file = File(root, filename)
                assertEquals(sha, ModelLoader.sha256Hex(file.readBytes()))
                val bmp = requireNotNull(container.photos.decodeUri(Uri.fromFile(file))) { "decode failed $id" }
                val t0 = SystemClock.elapsedRealtime()
                val report = try { recognizer.quickScan(EvidenceImage(PhotoStore.toRgbImage(bmp)), location = location) } finally { bmp.recycle() }
                ms += SystemClock.elapsedRealtime() - t0
                val outcome = report.outcome
                assertFalse("model must be installed", outcome is RecognitionOutcome.ModelUnavailable)
                val predicted = (outcome as? RecognitionOutcome.Identified)?.let { data.taxon(it.primary.taxonId)?.scientificName }
                val grp = (outcome as? RecognitionOutcome.GroupLevel)?.group
                val notices = advisor.forOutcome(outcome)
                when (stratum) {
                    "target" -> {
                        target++
                        if (predicted != null) { if (predicted == truth) correct++ else wrong++ }
                        if (grp != null) { group++; if (truth.startsWith(grp.scientificName + " ")) groupOk++ }
                        val truthTaxon = data.search(com.genesisentertainment.botanical.encyclopedia.EncyclopediaQuery(nameText = truth)).firstOrNull { it.scientificName == truth }
                        val dangerous = truthTaxon?.let { advisor.forProfile(it.taxonId).any { n -> n.level == NoticeLevel.CRITICAL && n.kind != NoticeKind.WILD_MUSHROOM } } ?: false
                        if (dangerous && (predicted == truth || grp != null)) {
                            dangerousTarget++
                            if (notices.any { it.level == NoticeLevel.CRITICAL }) dangerousShown++
                        }
                    }
                    "unsupported" -> { unsupported++; if (predicted != null || grp != null) unsupportedAccepted++ }
                    else -> { nonplant++; if (predicted != null || grp != null) nonplantAccepted++ }
                }
                Log.i(TAG, "CASE $id location=$withLocation stratum=$stratum truth=$truth outcome=${outcome::class.simpleName} predicted=${predicted ?: grp?.scientificName ?: "-"} ms=${ms.last()}")
            }
            val sorted = ms.sorted()
            Log.i(TAG, "SUMMARY location=$withLocation cases=${cases.size} model=${info.modelId}:${info.modelVersion} target=$target correct=$correct wrong=$wrong " +
                "group=$group groupCorrect=$groupOk unsupported=$unsupported unsupportedAccepted=$unsupportedAccepted nonplant=$nonplant " +
                "nonplantAccepted=$nonplantAccepted dangerousAnswered=$dangerousTarget dangerousCriticalShown=$dangerousShown " +
                "medianMs=${sorted[sorted.size / 2]} p90Ms=${sorted[(sorted.size * 9) / 10]}")
            assertTrue("real identifications required", correct > 0)
            assertEquals("animals must never receive a plant identification", 0, nonplantAccepted)
            assertEquals("answers about dangerous species must carry a critical warning", dangerousTarget, dangerousShown)
            assertTrue("species precision on device below 80%: $correct/${correct + wrong}", correct * 5 >= (correct + wrong) * 4)
        }
    }

    private fun <T> assertNotNullAnd(v: T?): T { assertNotNull(v); return v!! }

    companion object { const val TAG = "PlantReconProduction" }
}
