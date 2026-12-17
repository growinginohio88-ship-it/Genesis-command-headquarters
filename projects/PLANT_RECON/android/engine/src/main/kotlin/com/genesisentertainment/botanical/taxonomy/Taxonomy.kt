package com.genesisentertainment.botanical.taxonomy

/**
 * Stable, opaque taxon identifier. IDs are lowercase slugs owned by the Genesis Botanical
 * Engine dataset (for example `conium_maculatum`). They never change when a name changes;
 * renamed taxa keep their ID and gain a synonym.
 */
@JvmInline
value class TaxonId(val value: String) {
    init {
        require(PATTERN.matches(value)) { "Invalid taxon id '$value'" }
    }

    override fun toString(): String = value

    companion object {
        private val PATTERN = Regex("^[a-z0-9][a-z0-9_.-]{1,63}$")
    }
}

enum class Rank(val dbValue: String, val depth: Int) {
    KINGDOM("kingdom", 0),
    PHYLUM("phylum", 1),
    CLASS("class", 2),
    ORDER("order", 3),
    FAMILY("family", 4),
    GENUS("genus", 5),
    SPECIES("species", 6),
    INFRASPECIES("infraspecies", 7);

    companion object {
        fun fromDb(value: String): Rank = entries.firstOrNull { it.dbValue == value }
            ?: throw IllegalArgumentException("Unknown rank '$value'")
    }
}

enum class Kingdom(val dbValue: String) {
    PLANTAE("plantae"),
    FUNGI("fungi");

    companion object {
        fun fromDb(value: String): Kingdom = entries.firstOrNull { it.dbValue == value }
            ?: throw IllegalArgumentException("Unknown kingdom '$value'")
    }
}

/** Whether a taxon can be returned by the on-device recognizer, or only browsed. */
enum class RecognitionCoverage(val dbValue: String) {
    RECOGNITION_SUPPORTED("recognition_supported"),
    ENCYCLOPEDIA_ONLY("encyclopedia_only");

    companion object {
        fun fromDb(value: String): RecognitionCoverage = entries.firstOrNull { it.dbValue == value }
            ?: throw IllegalArgumentException("Unknown coverage '$value'")
    }
}

data class Taxon(
    val id: TaxonId,
    val scientificName: String,
    val rank: Rank,
    val kingdom: Kingdom,
    val parentId: TaxonId?,
    val primaryCommonName: String?,
    val coverage: RecognitionCoverage = RecognitionCoverage.ENCYCLOPEDIA_ONLY,
) {
    val displayName: String get() = primaryCommonName ?: scientificName
}

enum class NameKind(val dbValue: String) { ACCEPTED("accepted"), SYNONYM("synonym"), COMMON("common") }

data class TaxonName(val taxonId: TaxonId, val name: String, val kind: NameKind)

interface TaxonomyRepository {
    fun taxon(id: TaxonId): Taxon?

    /** Ancestors from immediate parent up to the root. Never includes the taxon itself. */
    fun ancestors(id: TaxonId): List<Taxon> {
        val out = ArrayList<Taxon>()
        var cursor = taxon(id)?.parentId
        val seen = HashSet<TaxonId>()
        while (cursor != null && seen.add(cursor)) {
            val t = taxon(cursor) ?: break
            out += t
            cursor = t.parentId
        }
        return out
    }

    fun ancestorAt(id: TaxonId, rank: Rank): Taxon? {
        val self = taxon(id) ?: return null
        if (self.rank == rank) return self
        return ancestors(id).firstOrNull { it.rank == rank }
    }
}

class InMemoryTaxonomy(taxa: Collection<Taxon>) : TaxonomyRepository {
    private val byId: Map<TaxonId, Taxon> = taxa.associateBy { it.id }

    init {
        require(byId.size == taxa.size) { "Duplicate taxon ids" }
    }

    override fun taxon(id: TaxonId): Taxon? = byId[id]

    val all: Collection<Taxon> get() = byId.values
}
