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

    @Test fun clearsOnlyOldPhotosTheJournalDoesNotUse() {
        val photos = temporary.newFolder("photos")
        fun photo(name: String, time: Long) = java.io.File(photos, name).apply { writeText("x"); setLastModified(time) }
        val saved = photo("saved.jpg", 1_000_000)
        val left = photo("left.jpg", 1_000_000)
        val current = photo("current.jpg", 9_000_000)
        assertEquals(1, deleteUnsavedPhotos(photos, setOf("photos/saved.jpg"), 5_000_000))
        assertEquals(listOf(true, false, true), listOf(saved, left, current).map { it.exists() })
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
