package com.genesisentertainment.plantrecon.data

import android.content.Context
import android.database.DatabaseUtils
import android.database.sqlite.SQLiteDatabase
import com.genesisentertainment.botanical.recognition.ModelLoader
import com.genesisentertainment.botanical.storage.Compatibility
import com.genesisentertainment.botanical.storage.DatabaseInfo
import java.io.File
import java.util.Properties

sealed interface ContentDbState {
    data class Ready(val db: SQLiteDatabase, val info: DatabaseInfo) : ContentDbState
    data class Failed(val reason: String) : ContentDbState
}

/**
 * Installs the bundled read-only content database into app-private no-backup storage on first
 * launch (or when the bundled version changes), verifying its SHA-256 against db.properties.
 * Fully offline; no downloads.
 *
 * With db.format=compact-1 the bundled file leaves out indexes and text that follow from other
 * columns. The verified file carries the statements that restore the original schema and rows
 * (data/compact_catalog.py, which proves the round trip at packaging time); they run once here.
 */
object ContentDatabase {
    private const val ASSET_DIR = "db"
    private const val FORMAT_COMPACT = "compact-1"

    /** Mirrors expand() in data/compact_catalog.py. Only ever runs on a file whose SHA-256 was just verified. */
    private fun expand(file: File) {
        val flags = SQLiteDatabase.OPEN_READWRITE or SQLiteDatabase.NO_LOCALIZED_COLLATORS
        SQLiteDatabase.openDatabase(file.path, null, flags).use { db ->
            val steps = ArrayList<String>()
            db.rawQuery("SELECT sql FROM expand_step ORDER BY k", null).use { c -> while (c.moveToNext()) steps += c.getString(0) }
            val checks = LinkedHashMap<String, Long>()
            db.rawQuery("SELECT name, rows FROM expand_check", null).use { c -> while (c.moveToNext()) checks[c.getString(0)] = c.getLong(1) }
            check(steps.isNotEmpty() && checks.isNotEmpty()) { "compact database has no rebuild steps" }
            db.beginTransaction()
            try {
                steps.forEach(db::execSQL)
                for ((table, rows) in checks) {
                    check(DatabaseUtils.queryNumEntries(db, table) == rows) { "wrong number of rows in $table" }
                }
                db.execSQL("DROP TABLE expand_step")
                db.execSQL("DROP TABLE expand_check")
                db.setTransactionSuccessful()
            } finally {
                db.endTransaction()
            }
            db.execSQL("VACUUM")
        }
    }

    fun open(context: Context): ContentDbState {
        return try {
            val props = Properties().apply { context.assets.open("$ASSET_DIR/db.properties").use { load(it) } }
            val fileName = props.getProperty("db.file")
            val expectedSha = props.getProperty("db.sha256")
            val format = props.getProperty("db.format")
            val dataVersion = props.getProperty("db.dataVersion")
            val dir = File(context.noBackupFilesDir, "content").apply { mkdirs() }
            val target = File(dir, fileName)
            val marker = File(dir, "$fileName.sha256")
            if (!target.exists() || !marker.exists() || marker.readText().trim() != expectedSha) {
                val tmp = File(dir, "$fileName.tmp")
                SQLiteDatabase.deleteDatabase(tmp) // leftovers of an interrupted install
                context.assets.open("$ASSET_DIR/$fileName").use { input -> tmp.outputStream().use { input.copyTo(it) } }
                val digest = java.security.MessageDigest.getInstance("SHA-256")
                tmp.inputStream().use { input ->
                    val buf = ByteArray(65536)
                    while (true) {
                        val n = input.read(buf)
                        if (n < 0) break
                        digest.update(buf, 0, n)
                    }
                }
                val actual = digest.digest().joinToString("") { "%02x".format(it.toInt() and 0xff) }
                if (actual != expectedSha) {
                    tmp.delete()
                    return ContentDbState.Failed("Bundled database failed its integrity check.")
                }
                when (format) {
                    null -> Unit
                    FORMAT_COMPACT -> expand(tmp)
                    else -> {
                        tmp.delete()
                        return ContentDbState.Failed("Bundled database has an unknown format.")
                    }
                }
                if (target.exists()) target.delete()
                check(tmp.renameTo(target)) { "could not install database" }
                marker.writeText(expectedSha)
            }
            val db = SQLiteDatabase.openDatabase(target.path, null, SQLiteDatabase.OPEN_READONLY)
            val meta = HashMap<String, String>()
            db.rawQuery("SELECT key, value FROM meta", null).use { c -> while (c.moveToNext()) meta[c.getString(0)] = c.getString(1) }
            val info = DatabaseInfo(
                schemaVersion = meta["schema_version"]?.toIntOrNull() ?: -1,
                dataVersion = meta["data_version"] ?: dataVersion,
                builtFrom = meta["built_from"] ?: "",
            )
            Compatibility.checkDatabase(info)?.let {
                db.close()
                return ContentDbState.Failed(it)
            }
            ContentDbState.Ready(db, info)
        } catch (e: Exception) {
            ContentDbState.Failed("Content database unavailable: ${e.javaClass.simpleName}")
        }
    }
}
