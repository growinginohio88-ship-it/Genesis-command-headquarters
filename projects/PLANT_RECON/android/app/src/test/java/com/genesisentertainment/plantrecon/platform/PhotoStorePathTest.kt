package com.genesisentertainment.plantrecon.platform

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertNotNull
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder

class PhotoStorePathTest {
    @get:Rule val temporary = TemporaryFolder()

    @Test fun acceptsOnlyDirectAppOwnedJpegs() {
        val files = temporary.root
        val accepted = resolveOwnedPhotoFile(files, "photos/abc.jpg")
        assertNotNull(accepted)
        assertEquals("abc.jpg", accepted!!.name)
        assertEquals("photos", accepted.parentFile!!.name)
    }

    @Test fun rejectsTraversalNestedPathsAndOtherFiles() {
        val files = temporary.root
        assertNull(resolveOwnedPhotoFile(files, "photos/../db/plant_recon_content.db"))
        assertNull(resolveOwnedPhotoFile(files, "../outside.jpg"))
        assertNull(resolveOwnedPhotoFile(files, "photos/nested/abc.jpg"))
        assertNull(resolveOwnedPhotoFile(files, "photos/abc.png"))
        assertNull(resolveOwnedPhotoFile(files, "/tmp/outside.jpg"))
    }
}
