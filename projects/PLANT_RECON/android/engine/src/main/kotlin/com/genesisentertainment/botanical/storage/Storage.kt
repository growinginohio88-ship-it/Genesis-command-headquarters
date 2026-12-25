package com.genesisentertainment.botanical.storage

import com.genesisentertainment.botanical.taxonomy.TaxonId

/** Values read from the bundled database's `meta` table. */
data class DatabaseInfo(
    val schemaVersion: Int,
    val dataVersion: String,
    val builtFrom: String,
)

object Compatibility {
    /** Schema versions this engine build can read. */
    val SUPPORTED_SCHEMA_VERSIONS: IntRange = 1..1

    fun checkDatabase(info: DatabaseInfo): String? =
        if (info.schemaVersion in SUPPORTED_SCHEMA_VERSIONS) null
        else "Database schema ${info.schemaVersion} is not supported (engine supports $SUPPORTED_SCHEMA_VERSIONS)."

    fun checkModelAgainstDatabase(minSchema: Int, info: DatabaseInfo): String? =
        checkDatabase(info) ?: if (info.schemaVersion >= minSchema) null
        else "Model requires database schema >= $minSchema but bundled database is ${info.schemaVersion}."
}

/** A saved scan or a post the user wrote. Photos are app-private copies with metadata stripped. */
data class JournalEntry(
    val id: Long? = null,
    val createdAtEpochMs: Long,
    val title: String,
    val taxonId: TaxonId?,
    val outcomeKind: String,
    val photoFile: String?,
    val note: String = "",
    val modelVersion: String?,
    val dataVersion: String,
)

interface JournalStore {
    fun add(entry: JournalEntry): Long
    fun list(): List<JournalEntry>
    /** Changes the words of an entry; its photo, date and scan result stay as saved. */
    fun update(id: Long, title: String, note: String): Boolean
    fun delete(id: Long): Boolean
}

class InMemoryJournalStore : JournalStore {
    private val rows = LinkedHashMap<Long, JournalEntry>()
    private var next = 1L

    @Synchronized
    override fun add(entry: JournalEntry): Long {
        val id = next++
        rows[id] = entry.copy(id = id)
        return id
    }

    @Synchronized
    override fun list(): List<JournalEntry> = rows.values.sortedByDescending { it.createdAtEpochMs }

    @Synchronized
    override fun update(id: Long, title: String, note: String): Boolean {
        rows[id] = (rows[id] ?: return false).copy(title = title, note = note)
        return true
    }

    @Synchronized
    override fun delete(id: Long): Boolean = rows.remove(id) != null
}
