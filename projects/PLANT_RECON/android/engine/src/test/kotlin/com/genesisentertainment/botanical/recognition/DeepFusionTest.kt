package com.genesisentertainment.botanical.recognition

import com.genesisentertainment.botanical.evidence.RgbImage
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class DeepFusionTest {

    private fun image(seed: Int, brightnessShift: Int = 0): RgbImage {
        val w = 64
        val h = 64
        val px = IntArray(w * h) { i ->
            val v = (((i % w) * 3 + (i / w) * seed * 5) % 200 + 20 + brightnessShift).coerceIn(0, 255)
            (0xFF shl 24) or (v shl 16) or (v shl 8) or v
        }
        return RgbImage(w, h, px)
    }

    @Test
    fun identicalPhotosCountOnce() {
        val a = image(1)
        assertEquals(listOf(0), DeepFusion.distinctIndices(listOf(a, a, a)))
    }

    @Test
    fun brighterCopyOfSamePhotoStillCountsOnce() {
        assertEquals(listOf(0), DeepFusion.distinctIndices(listOf(image(1), image(1, brightnessShift = 12))))
    }

    @Test
    fun differentPhotosAreKept() {
        assertEquals(listOf(0, 1), DeepFusion.distinctIndices(listOf(image(1), image(7))))
    }

    @Test
    fun contradictingPhotosAreDetected() {
        val a = floatArrayOf(0.97f, 0.01f, 0.01f, 0.01f)
        val b = floatArrayOf(0.001f, 0.97f, 0.02f, 0.009f)
        assertTrue(DeepFusion.contradicts(listOf(a, b)))
    }

    @Test
    fun agreeingPhotosAreNotContradictory() {
        val a = floatArrayOf(0.7f, 0.2f, 0.05f, 0.05f)
        val b = floatArrayOf(0.5f, 0.3f, 0.1f, 0.1f)
        assertFalse(DeepFusion.contradicts(listOf(a, b)))
    }

    @Test
    fun fusionSumsToOneAndStrengthensAgreement() {
        val a = floatArrayOf(0.5f, 0.3f, 0.1f, 0.1f)
        val fused = DeepFusion.fuse(listOf(a, a), temperature = 1f)
        assertEquals(1f, fused.sum(), 1e-4f)
        assertTrue(fused[0] > a[0])
    }

    @Test
    fun oneConfidentDisagreementIsNotWashedOut() {
        val a = floatArrayOf(0.9f, 0.05f, 0.05f)
        val b = floatArrayOf(0.02f, 0.96f, 0.02f)
        val fused = DeepFusion.fuse(listOf(a, b), temperature = 1f)
        assertTrue(fused.max() < 0.9f)
    }
}
