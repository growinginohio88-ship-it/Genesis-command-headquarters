package com.genesisentertainment.plantrecon.data

import android.content.ContentValues
import android.content.Context
import android.database.sqlite.SQLiteDatabase
import android.database.sqlite.SQLiteOpenHelper
import com.genesisentertainment.botanical.storage.JournalEntry
import com.genesisentertainment.botanical.storage.JournalStore
import com.genesisentertainment.botanical.taxonomy.TaxonId
import java.io.File

/** Local journal (user data). Separate from the read-only content DB so content updates never touch it. */
class SqliteJournalStore(private val context: Context) :
    SQLiteOpenHelper(context, "journal.db", null, VERSION), JournalStore {

    override fun onCreate(db: SQLiteDatabase) {
        db.execSQL(
            """CREATE TABLE journal (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                created_at INTEGER NOT NULL,
                title TEXT NOT NULL,
                taxon_id TEXT,
                outcome_kind TEXT NOT NULL,
                photo_file TEXT,
                note TEXT NOT NULL DEFAULT '',
                model_version TEXT,
                data_version TEXT NOT NULL
            )""",
        )
    }

    override fun onUpgrade(db: SQLiteDatabase, oldVersion: Int, newVersion: Int) {
        // Explicit, forward-only migrations go here (v1 -> v2 ...). Never drop user data.
        var v = oldVersion
        while (v < newVersion) {
            when (v) {
                else -> error("No migration from journal schema $v")
            }
        }
    }

    override fun add(entry: JournalEntry): Long = writableDatabase.insertOrThrow(
        "journal", null,
        ContentValues().apply {
            put("created_at", entry.createdAtEpochMs)
            put("title", entry.title)
            put("taxon_id", entry.taxonId?.value)
            put("outcome_kind", entry.outcomeKind)
            put("photo_file", entry.photoFile)
            put("note", entry.note)
            put("model_version", entry.modelVersion)
            put("data_version", entry.dataVersion)
        },
    )

    override fun list(): List<JournalEntry> =
        readableDatabase.rawQuery(
            "SELECT id, created_at, title, taxon_id, outcome_kind, photo_file, note, model_version, data_version FROM journal ORDER BY created_at DESC",
            null,
        ).use { c ->
            buildList {
                while (c.moveToNext()) {
                    add(
                        JournalEntry(
                            id = c.getLong(0), createdAtEpochMs = c.getLong(1), title = c.getString(2),
                            taxonId = if (c.isNull(3)) null else TaxonId(c.getString(3)), outcomeKind = c.getString(4),
                            photoFile = if (c.isNull(5)) null else c.getString(5), note = c.getString(6),
                            modelVersion = if (c.isNull(7)) null else c.getString(7), dataVersion = c.getString(8),
                        ),
                    )
                }
            }
        }

    override fun update(id: Long, title: String, note: String): Boolean = writableDatabase.update(
        "journal", ContentValues().apply { put("title", title); put("note", note) }, "id = ?", arrayOf(id.toString()),
    ) > 0

    override fun delete(id: Long): Boolean {
        val photo = readableDatabase.rawQuery("SELECT photo_file FROM journal WHERE id = ?", arrayOf(id.toString())).use { c ->
            if (c.moveToFirst() && !c.isNull(0)) c.getString(0) else null
        }
        val removed = writableDatabase.delete("journal", "id = ?", arrayOf(id.toString())) > 0
        if (removed && photo != null) File(context.filesDir, photo).delete()
        return removed
    }

    companion object {
        const val VERSION = 1
    }
}
