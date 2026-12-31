package com.genesisentertainment.plantrecon.recognition

import android.graphics.BitmapFactory
import android.os.SystemClock
import android.util.Log
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import com.genesisentertainment.botanical.evidence.EvidenceImage
import com.genesisentertainment.botanical.recognition.HazardPhotoReview
import com.genesisentertainment.botanical.recognition.isAcceptedIdentification
import com.genesisentertainment.botanical.recognition.matches
import com.genesisentertainment.botanical.safety.NoticeKind
import com.genesisentertainment.botanical.safety.NoticeLevel
import com.genesisentertainment.botanical.safety.Severity
import com.genesisentertainment.botanical.safety.ReviewStatus
import com.genesisentertainment.plantrecon.PlantReconApplication
import com.genesisentertainment.plantrecon.platform.PhotoStore
import java.security.MessageDigest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith

/** Diagnostic only: bundled catalog photos, with unknown training overlap and non-expert hazard labels. */
@RunWith(AndroidJUnit4::class)
class GuardCatalogPhotoBenchmark {
    @Test fun measureActualInstalledRecognizer() {
        val inst = InstrumentationRegistry.getInstrumentation()
        val assets = inst.context.assets
        val app = inst.targetContext.applicationContext as PlantReconApplication
        val c = app.container
        assertEquals("genesis-everyday", c.recognizer.modelInfo?.modelId)
        val cases = assets.open("guard-catalog-cases/cases.tsv").bufferedReader().readLines().filter { it.isNotBlank() }
        assertTrue(cases.size >= 100)
        data class Counts(var total:Int=0,var correct:Int=0,var accepted:Int=0,var correctAccepted:Int=0,var alarm:Int=0,var direct:Int=0,var related:Int=0,var possible:Int=0,var critical:Int=0,var failed:Int=0)
        val counts = linkedMapOf<String, Counts>()
        for (line in cases) {
            val fields = line.split('\t'); require(fields.size == 7)
            val file=fields[0]; val truth=fields[1]; val stratum=fields[2]
            val bytes = assets.open("guard-catalog-cases/$file").use { it.readBytes() }
            val hash=MessageDigest.getInstance("SHA-256").digest(bytes).joinToString("") { "%02x".format(it.toInt() and 255) }
            assertEquals(fields[6], hash)
            val bitmap=requireNotNull(BitmapFactory.decodeByteArray(bytes,0,bytes.size))
            val image=try { PhotoStore.toRgbImage(bitmap) } finally { bitmap.recycle() }
            val start=SystemClock.elapsedRealtime()
            val raw=c.recognizer.quickScan(EvidenceImage(image))
            val (review,report)=HazardPhotoReview().update(raw, if(raw.quality.firstOrNull()?.usable==true) 1 else 0) { id ->
                c.data?.safetyFor(id)?.let { p -> p.review==ReviewStatus.EXPERT_REVIEWED && p.hazards.any { it.severity.rank>=Severity.SEVERE.rank } }==true
            }
            val top=report.outcome.matches.firstOrNull()?.taxonId?.value
            val accepted=report.outcome.isAcceptedIdentification
            val notices=report.guardNotices.orEmpty()
            val direct=notices.any { it.kind==NoticeKind.DOCUMENTED_HAZARD && it.level==NoticeLevel.CRITICAL }
            val related=notices.any { it.kind==NoticeKind.GROUP_HAZARD }
            val possible=notices.any { it.kind==NoticeKind.POSSIBLE_HAZARD || it.kind==NoticeKind.DANGEROUS_CANDIDATE_POSSIBLE }
            val critical=notices.any { it.level==NoticeLevel.CRITICAL }
            val n=counts.getOrPut(stratum){Counts()}; n.total++
            if(top==truth)n.correct++; if(accepted)n.accepted++; if(accepted && top==truth)n.correctAccepted++
            if(report.guardHazardSignal)n.alarm++; if(direct)n.direct++; if(related)n.related++; if(possible)n.possible++; if(critical)n.critical++
            if(top==null)n.failed++
            Log.i("GuardCatalogBench","CASE $file stratum=$stratum truth=$truth top=$top accepted=$accepted modelAlarm=${report.guardHazardSignal} direct=$direct related=$related possible=$possible critical=$critical action=${review.action} ms=${SystemClock.elapsedRealtime()-start}")
        }
        for ((stratum,n) in counts) Log.i("GuardCatalogBench","SUMMARY $stratum $n")
        // No accuracy or toxicity claim: only diagnostic measurements, not a release gate.
        assertEquals(cases.size, counts.values.sumOf { it.total })
        assertTrue("All photo recognitions failed", counts.values.sumOf { it.failed } < cases.size)
    }
}
