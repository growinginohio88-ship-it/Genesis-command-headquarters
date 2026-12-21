package com.genesisentertainment.plantrecon.recognition

import android.os.SystemClock
import android.util.Log
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import com.genesisentertainment.botanical.recognition.ModelLoader
import org.junit.Assert.*
import org.junit.Test
import org.junit.runner.RunWith
import java.io.File
import kotlin.math.abs

/** Real LiteRT inference; fixed synthetic pixel pattern tests runtime only, not botanical accuracy.
 * Model is supplied via adb run-as and is not part of any packaged asset. */
@RunWith(AndroidJUnit4::class)
class IrisRuntimeTest {
    @Test fun pinnedIris9RunsLocally() {
        val ctx = InstrumentationRegistry.getInstrumentation().targetContext
        val file = File(ctx.filesDir, "iris9-evaluation.tflite")
        assertTrue("Evaluation model must be staged explicitly", file.isFile)
        val bytes = file.readBytes()
        assertEquals(9_005_584, bytes.size)
        assertEquals("a919ae6a24f7e7717a36d5213a800a3410f7cee0f694f5014ba8eb07f0a6caa3", ModelLoader.sha256Hex(bytes))
        val input = FloatArray(320 * 320 * 3) { ((it.toLong() * 7919L) % 256L).toFloat() }
        LiteRtRuntime(320, 320, bytes).use { runtime ->
            assertEquals(1569, runtime.outputSize)
            val start = SystemClock.elapsedRealtimeNanos()
            val first = runtime.infer(input)
            val ms = (SystemClock.elapsedRealtimeNanos() - start) / 1_000_000.0
            val second = runtime.infer(input)
            assertTrue(first.all { it.isFinite() && it >= 0f })
            assertTrue(abs(first.sum() - 1f) < 0.01f)
            assertTrue(first.indices.all { abs(first[it] - second[it]) < 0.0001f })
            Log.i("PlantReconEvaluation", "PASS Android local model inference: ${first.size} outputs, ${ms}ms emulator; accuracy NOT measured")
        }
    }
}
