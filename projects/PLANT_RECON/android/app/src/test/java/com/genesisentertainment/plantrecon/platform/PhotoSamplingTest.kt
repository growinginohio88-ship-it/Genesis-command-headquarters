package com.genesisentertainment.plantrecon.platform

import org.junit.Assert.assertEquals
import org.junit.Test

class PhotoSamplingTest {
    @Test fun downsamplesImagesThatExceedTheRequestedMaximum() {
        assertEquals(2, calculateInSampleSize(width = 4000, height = 3000, maxSide = 2048))
        assertEquals(4, calculateInSampleSize(width = 8000, height = 6000, maxSide = 2048))
        assertEquals(2, calculateInSampleSize(width = 4096, height = 2160, maxSide = 2048))
    }

    @Test fun leavesImagesAtOrBelowTheMaximumAtFullResolution() {
        assertEquals(1, calculateInSampleSize(width = 1920, height = 1080, maxSide = 2048))
        assertEquals(1, calculateInSampleSize(width = 640, height = 640, maxSide = 640))
    }

    @Test(expected = IllegalArgumentException::class)
    fun rejectsInvalidImageDimensions() {
        calculateInSampleSize(width = 0, height = 100, maxSide = 100)
    }

    @Test(expected = IllegalArgumentException::class)
    fun rejectsInvalidMaximumSide() {
        calculateInSampleSize(width = 100, height = 100, maxSide = 0)
    }
}
