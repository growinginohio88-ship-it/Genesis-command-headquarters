package com.genesisentertainment.plantrecon.recognition

import android.graphics.BitmapFactory
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import com.genesisentertainment.plantrecon.AppContainer
import com.genesisentertainment.plantrecon.platform.PhotoStore
import com.genesisentertainment.botanical.evidence.EvidenceImage
import com.genesisentertainment.botanical.recognition.RecognitionOutcome
import org.junit.Assert.*
import org.junit.Test
import org.junit.runner.RunWith

@RunWith(AndroidJUnit4::class)
class JointGuardAndroidTest {
    @Test fun offlineLegalCreditsAreBundled() {
        val assets = InstrumentationRegistry.getInstrumentation().targetContext.assets
        val credits = assets.open("legal/CREDITS.txt").bufferedReader().use { it.readText() }
        val apache = assets.open("legal/APACHE-2.0.txt").bufferedReader().use { it.readText() }
        assertTrue(credits.contains("World Checklist of Vascular Plants"))
        assertTrue(credits.contains("https://doi.org/10.15468/j4zygc"))
        assertTrue(credits.contains("not approved for release"))
        assertTrue(credits.contains("https://creativecommons.org/licenses/by/4.0/"))
        val contributors = assets.open("legal/PHOTO_CONTRIBUTORS.txt").bufferedReader().use { it.readLines() }
        assertTrue(contributors.count { it.isNotBlank() && !it.startsWith("# ") } > 5000)
        assertTrue(apache.contains("Apache License"))
        assertTrue(apache.contains("Version 2.0"))
    }

    @Test fun actualJointBundleLoadsAndScansOffline() {
        val inst = InstrumentationRegistry.getInstrumentation()
        val container = AppContainer(inst.targetContext)
        val recognizer = container.recognizer
        assertTrue(requireNotNull(container.data).speciesCount() >= 61506)
        assertEquals("plant-recon-na-joint-013", recognizer.modelInfo?.modelId)
        assertTrue(recognizer.modelInfo?.researchOnly == true)
        val assets = inst.context.assets
        val names = requireNotNull(assets.list("joint-photos"))
        assertTrue(names.size >= 4)
        var inferred = 0
        var hazardSignals = 0
        for (name in names) {
            val bitmap = assets.open("joint-photos/$name").use { BitmapFactory.decodeStream(it) }
            val report = try { recognizer.quickScan(EvidenceImage(PhotoStore.toRgbImage(bitmap))) }
                finally { bitmap.recycle() }
            assertFalse(report.outcome is RecognitionOutcome.ModelUnavailable)
            assertFalse(report.outcome is RecognitionOutcome.Identified)
            assertNotNull(report.guardNotices)
            if (report.inferenceMillis != null) inferred++
            if (name.startsWith("hazard-") && report.guardHazardSignal) hazardSignals++
        }
        assertTrue("No actual inference completed", inferred > 0)
        assertTrue("No positive Guard signal on reference alert photos", hazardSignals > 0)
    }
}
