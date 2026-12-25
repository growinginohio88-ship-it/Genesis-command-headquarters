package com.genesisentertainment.plantrecon

import com.genesisentertainment.plantrecon.data.parsePhotoIndex
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class PlantPhotosTest {
    @Test fun onlyPhotosWithALicenceAndAPhotographerAreUsed() {
        val index = parsePhotoIndex(sequenceOf("a\t0\t10\tCC0\t1\tAnn", "b\t10\t20\tCC-BY\t2\tBo Lee", "c\t30\t5\tCC-BY-NC\t3\tCy", "d\t35\t5\tCC0\t4\t ", "broken", "e\tx\t5\tCC0\t5\tDi"))
        assertEquals(setOf("a", "b"), index.keys)
        assertEquals("Photo: Bo Lee, CC BY 4.0", index.getValue("b").credit.caption)
        assertTrue("creativecommons.org/licenses/by/4.0" in index.getValue("b").credit.source && "photos/2" in index.getValue("b").credit.source)
        assertEquals("Photo: Ann, CC0", index.getValue("a").credit.caption)
    }
}
