package com.genesisentertainment.plantrecon.recognition

import android.graphics.Bitmap
import android.net.Uri
import android.util.Log
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import com.genesisentertainment.botanical.evidence.EvidenceImage
import com.genesisentertainment.botanical.recognition.RecognitionOutcome
import com.genesisentertainment.plantrecon.AppContainer
import com.genesisentertainment.plantrecon.platform.PhotoStore
import org.junit.Assert.*
import org.junit.Test
import org.junit.runner.RunWith
import java.io.File

/** Uses the same bundled model provider, database and recognizer as Identify. */
@RunWith(AndroidJUnit4::class)
class ResearchPreviewTest {
    @Test fun realPhotosThroughInstalledResearchApp() {
        val ctx=InstrumentationRegistry.getInstrumentation().targetContext
        val container=AppContainer(ctx)
        val recognizer=container.recognizer
        assertTrue("research assets loaded",recognizer.modelInfo?.researchOnly==true)
        assertTrue("expanded offline catalog",requireNotNull(container.data).speciesCount()>=1500)
        val root=File(ctx.filesDir,"photo-path-evaluation")
        val cases=File(root,"cases.tsv").readLines().filter { it.isNotBlank() }
        assertTrue(cases.size>=20)
        var compared=0;var truthInList=0;var wrongTop=0;var negative=0;var negativeCompared=0
        for(line in cases) {
            val fields=line.split('\t');assertEquals(5,fields.size)
            val (id,truth,stratum,filename,sha)=fields
            val file=File(root,filename)
            assertEquals(sha,com.genesisentertainment.botanical.recognition.ModelLoader.sha256Hex(file.readBytes()))
            val bitmap=requireNotNull(container.photos.decodeUri(Uri.fromFile(file))) { "real gallery decode failed: $id" }
            val report=try { recognizer.quickScan(EvidenceImage(PhotoStore.toRgbImage(bitmap))) } finally { bitmap.recycle() }
            assertTrue(report.model?.researchOnly==true)
            assertFalse("research output must never confirm a species",report.outcome is RecognitionOutcome.Identified || report.outcome is RecognitionOutcome.GroupLevel)
            assertFalse("model must be installed",report.outcome is RecognitionOutcome.ModelUnavailable)
            val suggestions=(report.outcome as? RecognitionOutcome.Inconclusive)?.possibilities.orEmpty()
                .mapNotNull { container.data?.taxon(it.taxonId)?.scientificName }
            if(suggestions.isNotEmpty()){
                compared++
                if(truth in suggestions)truthInList++
                if(suggestions.first()!=truth)wrongTop++
            }
            if(stratum.startsWith("nonplant")){negative++;if(suggestions.isNotEmpty())negativeCompared++}
            Log.i("PlantReconResearch","CASE $id truth=$truth suggestions=$suggestions outcome=${report.outcome::class.simpleName}")
        }
        val tiny=Bitmap.createBitmap(32,32,Bitmap.Config.ARGB_8888)
        val poor=try { recognizer.quickScan(EvidenceImage(PhotoStore.toRgbImage(tiny))) } finally { tiny.recycle() }
        assertTrue(poor.outcome is RecognitionOutcome.InsufficientEvidence)
        Log.i("PlantReconResearch","SUMMARY cases=${cases.size} compared=$compared truthInList=$truthInList wrongTop=$wrongTop negative=$negative negativeCompared=$negativeCompared poorQualityRejected=true noConfirmedResults=true")
        assertTrue("actual botanical comparisons required",compared>0 && truthInList>0)
        assertTrue("negative cases required",negative>0)
        // Any erroneous suggestion is recorded; it cannot count as a validated identification.
        assertEquals("animal inputs must not yield species comparisons",0,negativeCompared)
    }
}
