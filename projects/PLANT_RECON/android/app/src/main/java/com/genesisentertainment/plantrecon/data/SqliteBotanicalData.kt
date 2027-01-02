package com.genesisentertainment.plantrecon.data

import android.database.Cursor
import android.database.sqlite.SQLiteDatabase
import com.genesisentertainment.botanical.diagnosis.CauseType
import com.genesisentertainment.botanical.diagnosis.DiseaseAssociation
import com.genesisentertainment.botanical.encyclopedia.Category
import com.genesisentertainment.botanical.encyclopedia.DistributionEntry
import com.genesisentertainment.botanical.encyclopedia.EncyclopediaQuery
import com.genesisentertainment.botanical.encyclopedia.EncyclopediaRepository
import com.genesisentertainment.botanical.encyclopedia.QueryCompiler
import com.genesisentertainment.botanical.encyclopedia.SearchHit
import com.genesisentertainment.botanical.encyclopedia.Sightings
import com.genesisentertainment.botanical.encyclopedia.SourceRef
import com.genesisentertainment.botanical.encyclopedia.SpeciesProfile
import com.genesisentertainment.botanical.recognition.DistributionLookup
import com.genesisentertainment.botanical.safety.AffectedGroup
import com.genesisentertainment.botanical.safety.ExposureRoute
import com.genesisentertainment.botanical.safety.Hazard
import com.genesisentertainment.botanical.safety.HazardStatus
import com.genesisentertainment.botanical.safety.Lookalike
import com.genesisentertainment.botanical.safety.LookalikeRisk
import com.genesisentertainment.botanical.safety.ReviewStatus
import com.genesisentertainment.botanical.safety.SafetyProfile
import com.genesisentertainment.botanical.safety.SafetyRepository
import com.genesisentertainment.botanical.safety.Severity
import com.genesisentertainment.botanical.taxonomy.Kingdom
import com.genesisentertainment.botanical.taxonomy.NameKind
import com.genesisentertainment.botanical.taxonomy.Rank
import com.genesisentertainment.botanical.taxonomy.RecognitionCoverage
import com.genesisentertainment.botanical.taxonomy.Taxon
import com.genesisentertainment.botanical.taxonomy.TaxonId
import com.genesisentertainment.botanical.taxonomy.TaxonName
import com.genesisentertainment.botanical.taxonomy.TaxonomyRepository

/** Read-only SQLite implementation of the engine's data interfaces (schema v1). */
class SqliteBotanicalData(private val db: SQLiteDatabase) :
    EncyclopediaRepository, TaxonomyRepository, SafetyRepository, DistributionLookup {

    private val taxonCache = HashMap<TaxonId, Taxon?>()

    /** Catalogs built before 2026-12-27 have no sighting table. */
    private val hasSightings: Boolean by lazy { query("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'sighting'") { true }.isNotEmpty() }

    private inline fun <T> query(sql: String, args: Array<String> = emptyArray(), map: (Cursor) -> T): List<T> =
        db.rawQuery(sql, args).use { c -> buildList { while (c.moveToNext()) add(map(c)) } }

    private fun Cursor.str(i: Int): String? = if (isNull(i)) null else getString(i)

    private fun ids(csv: String?): List<String> = csv.orEmpty().split(',').filter { it.isNotBlank() }

    override fun search(query: EncyclopediaQuery): List<SearchHit> {
        if (query.isEmpty) return emptyList()
        return searchHits(QueryCompiler.compile(query, hasSightings))
    }

    fun searchExactName(input: String): List<SearchHit> =
        QueryCompiler.exactName(input, hasSightings)?.let(::searchHits).orEmpty()

    private fun searchHits(q: com.genesisentertainment.botanical.encyclopedia.SqlQuery): List<SearchHit> =
        query(q.sql, q.args.toTypedArray()) { c ->
            SearchHit(
                taxonId = TaxonId(c.getString(0)),
                scientificName = c.getString(1),
                commonName = c.str(2),
                recognitionSupported = c.getString(3) == RecognitionCoverage.RECOGNITION_SUPPORTED.dbValue,
                hazardStatus = c.str(4)?.let(HazardStatus::fromDb),
            )
        }

    @Synchronized
    override fun taxon(id: TaxonId): Taxon? = taxonCache.getOrPut(id) {
        query(
            "SELECT taxon_id, scientific_name, rank, kingdom, parent_id, primary_common_name, coverage FROM taxon WHERE taxon_id = ?",
            arrayOf(id.value),
        ) { c ->
            Taxon(
                TaxonId(c.getString(0)), c.getString(1), Rank.fromDb(c.getString(2)), Kingdom.fromDb(c.getString(3)),
                c.str(4)?.let(::TaxonId), c.str(5), RecognitionCoverage.fromDb(c.getString(6)),
            )
        }.firstOrNull()
    }

    override fun isRecorded(taxonId: TaxonId, regionCode: String): Boolean? {
        val any = query("SELECT region_code FROM distribution WHERE taxon_id = ?", arrayOf(taxonId.value)) { it.getString(0) }
        if (any.isEmpty()) return null
        return regionCode in any
    }

    override fun safetyFor(id: TaxonId): SafetyProfile? {
        val row = query("SELECT hazard_status, review_status FROM safety WHERE taxon_id = ?", arrayOf(id.value)) { c ->
            HazardStatus.fromDb(c.getString(0)) to ReviewStatus.fromDb(c.getString(1))
        }.firstOrNull() ?: return null
        val hazards = query("SELECT hazard_id, summary, severity, parts, source_ids FROM hazard WHERE taxon_id = ? ORDER BY hazard_id", arrayOf(id.value)) { c ->
            val hid = c.getLong(0).toString()
            Hazard(
                summary = c.getString(1),
                severity = Severity.fromDb(c.getString(2)),
                routes = query("SELECT route FROM hazard_route WHERE hazard_id = ?", arrayOf(hid)) { ExposureRoute.fromDb(it.getString(0)) }.toSet(),
                affected = query("SELECT affected FROM hazard_affected WHERE hazard_id = ?", arrayOf(hid)) { AffectedGroup.fromDb(it.getString(0)) }.toSet(),
                parts = c.str(3),
                sourceIds = ids(c.getString(4)),
            )
        }
        val lookalikes = query(
            "SELECT lookalike_taxon_id, lookalike_name, risk, distinguishing, source_ids FROM lookalike WHERE taxon_id = ? ORDER BY risk, lookalike_name",
            arrayOf(id.value),
        ) { c -> Lookalike(c.str(0)?.let(::TaxonId), c.getString(1), LookalikeRisk.fromDb(c.getString(2)), c.getString(3), ids(c.getString(4))) }
        return SafetyProfile(id, row.first, hazards, lookalikes, row.second)
    }

    override fun profile(id: TaxonId): SpeciesProfile? {
        val taxon = taxon(id) ?: return null
        val review = query("SELECT review_status FROM taxon WHERE taxon_id = ?", arrayOf(id.value)) { ReviewStatus.fromDb(it.getString(0)) }.first()
        val names = query("SELECT name, kind FROM taxon_name WHERE taxon_id = ? ORDER BY kind, name", arrayOf(id.value)) { c ->
            TaxonName(id, c.getString(0), NameKind.entries.first { k -> k.dbValue == c.getString(1) })
        }
        val categories = query("SELECT category FROM taxon_category WHERE taxon_id = ?", arrayOf(id.value)) { c ->
            Category.entries.first { it.dbValue == c.getString(0) }
        }.toSet()
        val distribution = query("SELECT region_code, status FROM distribution WHERE taxon_id = ? ORDER BY region_code", arrayOf(id.value)) {
            DistributionEntry(it.getString(0), it.getString(1))
        }
        val traits = query("SELECT trait, value FROM trait WHERE taxon_id = ? ORDER BY trait, value", arrayOf(id.value)) { it.getString(0) to it.getString(1) }
            .groupBy({ it.first }, { it.second })
        val habitats = query("SELECT habitat FROM habitat WHERE taxon_id = ? ORDER BY habitat", arrayOf(id.value)) { it.getString(0) }
        val seasons = query("SELECT event, season FROM seasonality WHERE taxon_id = ?", arrayOf(id.value)) { it.getString(0) to it.getString(1) }
            .groupBy({ it.first }, { it.second })
        val sections = query("SELECT section, body FROM profile_text WHERE taxon_id = ?", arrayOf(id.value)) { it.getString(0) to it.getString(1) }.toMap()
        val diseases = query(
            "SELECT cause_name, cause_scientific_name, cause_type, symptom_summary, management_summary, symptom_codes, source_ids FROM disease_association WHERE host_taxon_id = ? ORDER BY assoc_id",
            arrayOf(id.value),
        ) { c ->
            DiseaseAssociation(id, c.getString(0), c.str(1), CauseType.fromDb(c.getString(2)), c.getString(3), c.getString(4), ids(c.getString(5)).toSet(), ids(c.getString(6)))
        }
        val safety = safetyFor(id)
        val sightings = if (!hasSightings) null else query("SELECT seen, states, months FROM sighting WHERE taxon_id = ?", arrayOf(id.value)) { c ->
            val months = c.getString(2).split('-').mapNotNull { it.toIntOrNull() }.takeIf { it.size == 2 }
            Sightings(c.getInt(0), c.getString(1).split(' ').filter { it.isNotEmpty() }, months?.first(), months?.last())
        }.firstOrNull()
        val sourceIds = LinkedHashSet<String>()
        listOf(
            "SELECT source_ids FROM profile_text WHERE taxon_id = ?", "SELECT source_ids FROM distribution WHERE taxon_id = ?",
            "SELECT source_ids FROM habitat WHERE taxon_id = ?", "SELECT source_ids FROM trait WHERE taxon_id = ?",
            "SELECT source_ids FROM seasonality WHERE taxon_id = ?",
        ).forEach { sql -> query(sql, arrayOf(id.value)) { it.str(0) }.forEach { sourceIds += ids(it) } }
        safety?.hazards?.forEach { sourceIds += it.sourceIds }
        safety?.lookalikes?.forEach { sourceIds += it.sourceIds }
        diseases.forEach { sourceIds += it.sourceIds }
        if (sightings != null) sourceIds += "inat_open"
        val sources = sourceIds.mapNotNull { sid ->
            query("SELECT source_id, title, publisher, url, license FROM source WHERE source_id = ?", arrayOf(sid)) { c ->
                SourceRef(c.getString(0), c.getString(1), c.getString(2), c.str(3), c.getString(4))
            }.firstOrNull()
        }
        return SpeciesProfile(
            taxon = taxon, family = ancestorAt(id, Rank.FAMILY)?.scientificName, names = names, categories = categories,
            distribution = distribution, traits = traits, habitats = habitats, seasonality = seasons, sections = sections,
            safety = safety, diseases = diseases, sources = sources, review = review, sightings = sightings,
        )
    }

    fun sourceCount(): Int = query("SELECT COUNT(*) FROM source") { it.getInt(0) }.first()

    fun speciesCount(): Int = query("SELECT COUNT(*) FROM taxon WHERE rank = 'species'") { it.getInt(0) }.first()
}
