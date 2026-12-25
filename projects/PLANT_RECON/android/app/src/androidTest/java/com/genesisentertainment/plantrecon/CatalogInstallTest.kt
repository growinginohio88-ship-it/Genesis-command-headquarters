package com.genesisentertainment.plantrecon

import android.database.DatabaseUtils
import android.os.SystemClock
import android.util.Log
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import com.genesisentertainment.plantrecon.data.ContentDatabase
import com.genesisentertainment.plantrecon.data.ContentDbState
import java.io.File
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith

/** The bundled catalog installs from scratch on this Android version's own SQLite, whatever its packaging format. */
@RunWith(AndroidJUnit4::class)
class CatalogInstallTest {
    @Test
    fun installsAndRestoresTheWholeCatalog() {
        val context = InstrumentationRegistry.getInstrumentation().targetContext
        File(context.noBackupFilesDir, "content").deleteRecursively()
        val start = SystemClock.elapsedRealtime()
        val state = ContentDatabase.open(context)
        Log.i("CatalogInstall", "first open took ${SystemClock.elapsedRealtime() - start} ms")
        assertTrue(state.toString(), state is ContentDbState.Ready)
        val db = (state as ContentDbState.Ready).db
        db.use {
            assertTrue(DatabaseUtils.longForQuery(db, "SELECT COUNT(*) FROM taxon WHERE rank='species'", null) >= 61506)
            assertEquals(
                DatabaseUtils.queryNumEntries(db, "taxon_name"),
                DatabaseUtils.longForQuery(db, "SELECT COUNT(*) FROM name_fts", null),
            )
            assertEquals(0L, DatabaseUtils.longForQuery(db, "SELECT COUNT(*) FROM sqlite_master WHERE name LIKE 'expand_%' OR name LIKE 'c\\_%' ESCAPE '\\'", null))
            assertEquals("ok", DatabaseUtils.stringForQuery(db, "PRAGMA integrity_check", null))
            assertEquals(
                "Aakia tuerckheimii is a plant that lives for many years in the Poaceae family. " +
                    "It grows wild in Central America and Mexico. It is native there.",
                DatabaseUtils.stringForQuery(db, "SELECT body FROM profile_text WHERE taxon_id='aakia_tuerckheimii' AND section='summary'", null),
            )
            assertTrue(
                DatabaseUtils.longForQuery(
                    db,
                    "SELECT COUNT(*) FROM taxon_name n JOIN name_fts f ON f.docid=n.name_id JOIN hazard h ON h.taxon_id=n.taxon_id " +
                        "WHERE name_fts MATCH 'conium*'",
                    null,
                ) > 0,
            )
        }
        val again = ContentDatabase.open(context)
        assertTrue(again is ContentDbState.Ready)
        (again as ContentDbState.Ready).db.close()
    }
}
