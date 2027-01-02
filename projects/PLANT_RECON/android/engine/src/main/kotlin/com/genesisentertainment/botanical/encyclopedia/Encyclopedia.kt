package com.genesisentertainment.botanical.encyclopedia

import com.genesisentertainment.botanical.diagnosis.DiseaseAssociation
import com.genesisentertainment.botanical.safety.AffectedGroup
import com.genesisentertainment.botanical.safety.ExposureRoute
import com.genesisentertainment.botanical.safety.HazardStatus
import com.genesisentertainment.botanical.safety.ReviewStatus
import com.genesisentertainment.botanical.safety.SafetyProfile
import com.genesisentertainment.botanical.safety.Severity
import com.genesisentertainment.botanical.taxonomy.Taxon
import com.genesisentertainment.botanical.taxonomy.TaxonId
import com.genesisentertainment.botanical.taxonomy.TaxonName

enum class Category(val dbValue: String) {
    TREE("tree"), SHRUB("shrub"), WILDFLOWER("wildflower"), WEED("weed"), GRASS("grass"), FERN("fern"),
    MOSS("moss"), LICHEN("lichen"), MUSHROOM("mushroom"), AQUATIC("aquatic"), CROP("crop"), VINE("vine"),
}

enum class Region(val dbValue: String, val label: String) {
    NORTH_AMERICA("NA", "North America"), UK_IRELAND("UK_IE", "UK & Ireland"), EUROPE("EU", "Europe"),
    AUSTRALIA_NZ("AU_NZ", "Australia & New Zealand"), ASIA("ASIA", "Asia"), AFRICA("AFRICA", "Africa"),
    SOUTH_AMERICA("S_AM", "South America"),
}

/** US states, Canadian provinces and territories, and Mexico: where a species has been recorded growing wild. */
object Places {
    val names: Map<String, String> = linkedMapOf(
        "AL" to "Alabama", "AK" to "Alaska", "AB" to "Alberta", "AZ" to "Arizona", "AR" to "Arkansas", "BC" to "British Columbia",
        "CA" to "California", "CO" to "Colorado", "CT" to "Connecticut", "DE" to "Delaware", "FL" to "Florida", "GA" to "Georgia",
        "HI" to "Hawaii", "ID" to "Idaho", "IL" to "Illinois", "IN" to "Indiana", "IA" to "Iowa", "KS" to "Kansas", "KY" to "Kentucky",
        "LA" to "Louisiana", "ME" to "Maine", "MB" to "Manitoba", "MD" to "Maryland", "MA" to "Massachusetts", "MX" to "Mexico",
        "MI" to "Michigan", "MN" to "Minnesota", "MS" to "Mississippi", "MO" to "Missouri", "MT" to "Montana", "NE" to "Nebraska",
        "NV" to "Nevada", "NB" to "New Brunswick", "NH" to "New Hampshire", "NJ" to "New Jersey", "NM" to "New Mexico", "NY" to "New York",
        "NL" to "Newfoundland and Labrador", "NC" to "North Carolina", "ND" to "North Dakota", "NT" to "Northwest Territories",
        "NS" to "Nova Scotia", "NU" to "Nunavut", "OH" to "Ohio", "OK" to "Oklahoma", "ON" to "Ontario", "OR" to "Oregon",
        "PA" to "Pennsylvania", "PE" to "Prince Edward Island", "QC" to "Quebec", "RI" to "Rhode Island", "SK" to "Saskatchewan",
        "SC" to "South Carolina", "SD" to "South Dakota", "TN" to "Tennessee", "TX" to "Texas", "UT" to "Utah", "VT" to "Vermont",
        "VA" to "Virginia", "WA" to "Washington", "DC" to "Washington, D.C.", "WV" to "West Virginia", "WI" to "Wisconsin", "WY" to "Wyoming",
        "YT" to "Yukon",
    )
    internal val byName: Map<String, String> = names.entries.associate { it.value.lowercase().replace(Regex("[^a-z ]"), "") to it.key } + ("newfoundland" to "NL")
}

/** How often people record a species in the US and Canada, wild or planted, and where and when it grows wild. */
data class Sightings(val seen: Int, val states: List<String>, val firstMonth: Int?, val lastMonth: Int?) {
    val howOften: String
        get() = when {
            seen >= 20_000 -> "Seen very often"
            seen >= 2_000 -> "Seen often"
            seen >= 100 -> "Seen now and then"
            else -> "Rarely recorded"
        }
}

enum class Habitat(val dbValue: String) {
    WETLAND("wetland"), WOODLAND("woodland"), OPEN_DISTURBED("open_disturbed"), LAWN_GARDEN("lawn_garden"),
    GRASSLAND("grassland"), CULTIVATED("cultivated"),
}

enum class Season(val dbValue: String) { SPRING("spring"), SUMMER("summer"), AUTUMN("autumn"), WINTER("winter") }

data class HazardFilter(
    val minSeverity: Severity? = null,
    val route: ExposureRoute? = null,
    val affected: AffectedGroup? = null,
)

/** Structured, deterministic form of a plain-language query. */
data class EncyclopediaQuery(
    val nameText: String? = null,
    val categories: Set<Category> = emptySet(),
    val hazard: HazardFilter? = null,
    val region: Region? = null,
    val habitat: Habitat? = null,
    val flowerColor: String? = null,
    val floweringSeason: Season? = null,
    /** A key of [Places.names]. */
    val place: String? = null,
    val limit: Int = 200,
) {
    val isEmpty: Boolean
        get() = nameText == null && categories.isEmpty() && hazard == null && region == null &&
            habitat == null && flowerColor == null && floweringSeason == null && place == null
}

/**
 * Lightweight rule-based parser: longest phrase match against fixed vocabularies, stopword
 * removal, remainder becomes a name search. No network, no model, same input -> same output.
 */
object QueryParser {
    private val categoryWords: Map<String, Category> = mapOf(
        "tree" to Category.TREE, "trees" to Category.TREE,
        "shrub" to Category.SHRUB, "shrubs" to Category.SHRUB, "bush" to Category.SHRUB, "bushes" to Category.SHRUB,
        "wildflower" to Category.WILDFLOWER, "wildflowers" to Category.WILDFLOWER,
        "weed" to Category.WEED, "weeds" to Category.WEED,
        "grass" to Category.GRASS, "grasses" to Category.GRASS,
        "fern" to Category.FERN, "ferns" to Category.FERN,
        "moss" to Category.MOSS, "mosses" to Category.MOSS,
        "lichen" to Category.LICHEN, "lichens" to Category.LICHEN,
        "mushroom" to Category.MUSHROOM, "mushrooms" to Category.MUSHROOM,
        "fungus" to Category.MUSHROOM, "fungi" to Category.MUSHROOM, "toadstool" to Category.MUSHROOM, "toadstools" to Category.MUSHROOM,
        "aquatic" to Category.AQUATIC, "aquatics" to Category.AQUATIC,
        "crop" to Category.CROP, "crops" to Category.CROP, "vegetable" to Category.CROP, "vegetables" to Category.CROP,
        "vine" to Category.VINE, "vines" to Category.VINE,
    )

    private val regionPhrases: Map<String, Region> = mapOf(
        "north america" to Region.NORTH_AMERICA, "north american" to Region.NORTH_AMERICA,
        "united states" to Region.NORTH_AMERICA, "usa" to Region.NORTH_AMERICA,
        "america" to Region.NORTH_AMERICA, "canada" to Region.NORTH_AMERICA, "mexico" to Region.NORTH_AMERICA,
        "uk" to Region.UK_IRELAND, "britain" to Region.UK_IRELAND, "great britain" to Region.UK_IRELAND,
        "england" to Region.UK_IRELAND, "scotland" to Region.UK_IRELAND, "wales" to Region.UK_IRELAND,
        "ireland" to Region.UK_IRELAND, "europe" to Region.EUROPE, "european" to Region.EUROPE,
        "australia" to Region.AUSTRALIA_NZ, "new zealand" to Region.AUSTRALIA_NZ,
        "asia" to Region.ASIA, "africa" to Region.AFRICA, "south america" to Region.SOUTH_AMERICA,
    )

    private val habitatPhrases: Map<String, Habitat> = mapOf(
        "wetland" to Habitat.WETLAND, "wetlands" to Habitat.WETLAND, "marsh" to Habitat.WETLAND, "marshes" to Habitat.WETLAND,
        "swamp" to Habitat.WETLAND, "pond" to Habitat.WETLAND, "ponds" to Habitat.WETLAND, "stream" to Habitat.WETLAND,
        "streams" to Habitat.WETLAND, "ditch" to Habitat.WETLAND, "ditches" to Habitat.WETLAND, "wet" to Habitat.WETLAND,
        "woods" to Habitat.WOODLAND, "woodland" to Habitat.WOODLAND, "woodlands" to Habitat.WOODLAND,
        "forest" to Habitat.WOODLAND, "forests" to Habitat.WOODLAND,
        "roadside" to Habitat.OPEN_DISTURBED, "roadsides" to Habitat.OPEN_DISTURBED, "field" to Habitat.OPEN_DISTURBED,
        "fields" to Habitat.OPEN_DISTURBED, "disturbed" to Habitat.OPEN_DISTURBED,
        "lawn" to Habitat.LAWN_GARDEN, "lawns" to Habitat.LAWN_GARDEN, "yard" to Habitat.LAWN_GARDEN,
        "yards" to Habitat.LAWN_GARDEN, "garden" to Habitat.LAWN_GARDEN, "gardens" to Habitat.LAWN_GARDEN,
        "meadow" to Habitat.GRASSLAND, "meadows" to Habitat.GRASSLAND, "prairie" to Habitat.GRASSLAND, "grassland" to Habitat.GRASSLAND,
    )

    private val colors = setOf("white", "yellow", "purple", "pink", "red", "blue", "green", "orange", "brown")

    private val seasonWords: Map<String, Season> = mapOf(
        "spring" to Season.SPRING, "summer" to Season.SUMMER, "autumn" to Season.AUTUMN,
        "fall" to Season.AUTUMN, "winter" to Season.WINTER,
    )

    private val affectedWords: Map<String, AffectedGroup> = mapOf(
        "dog" to AffectedGroup.DOGS, "dogs" to AffectedGroup.DOGS, "cat" to AffectedGroup.CATS, "cats" to AffectedGroup.CATS,
        "horse" to AffectedGroup.HORSES, "horses" to AffectedGroup.HORSES, "livestock" to AffectedGroup.LIVESTOCK,
        "cattle" to AffectedGroup.LIVESTOCK, "people" to AffectedGroup.HUMANS, "humans" to AffectedGroup.HUMANS,
        "children" to AffectedGroup.HUMANS, "kids" to AffectedGroup.HUMANS,
    )

    private val placeWords = setOf("in", "from", "near", "around", "of")
    private val hazardWords = setOf("poisonous", "toxic", "dangerous", "harmful", "hazardous", "poison")
    private val deadlyWords = setOf("deadly", "fatal", "lethal")
    private val skinPhrases = listOf("skin rash", "rash", "itchy", "itch", "irritant", "irritating", "blisters", "blister")

    private val stopwords = setOf(
        "show", "me", "find", "list", "all", "the", "a", "an", "that", "which", "are", "is", "in", "with", "plants",
        "plant", "species", "of", "near", "grow", "grows", "growing", "found", "what", "and", "to", "for", "have",
        "has", "by", "on", "my", "any", "some", "can", "cause", "causes", "flowers", "flower", "flowering",
        "bloom", "blooms", "blooming", "native", "common", "around", "here", "where", "i", "do", "does", "it",
        "they", "them", "from", "like", "look", "looks", "kind", "kinds", "type", "types", "or", "nonnative", "live",
    )

    /** Requests for safety clearance cannot be inferred from absent hazard records. */
    fun requestsSafetyClearance(input: String): Boolean {
        val words = normalize(input).joinToString(" ")
        return Regex("\\b(safe|safest|harmless|edible|nontoxic|non toxic|non poisonous|not toxic|not poisonous|eat|eating|foraging)\\b").containsMatchIn(words)
    }

    fun parse(input: String): EncyclopediaQuery {
        val tokens = normalize(input)
        val consumed = BooleanArray(tokens.size)
        val categories = LinkedHashSet<Category>()
        var region: Region? = null
        var habitat: Habitat? = null
        var color: String? = null
        var season: Season? = null
        var anyHazard = false
        var minSeverity: Severity? = null
        var route: ExposureRoute? = null
        var affected: AffectedGroup? = null

        fun matchPhrase(phrase: String): Int? {
            val parts = phrase.split(' ')
            outer@ for (i in 0..tokens.size - parts.size) {
                for (j in parts.indices) if (consumed[i + j] || tokens[i + j] != parts[j]) continue@outer
                return i
            }
            return null
        }
        fun consumeAll(phrases: Collection<String>, onHit: (String) -> Unit) {
            for (p in phrases.sortedByDescending { it.count { c -> c == ' ' } }) {
                while (true) {
                    val at = matchPhrase(p) ?: break
                    for (k in 0 until p.split(' ').size) consumed[at + k] = true
                    onHit(p)
                }
            }
        }

        // "in Ohio" is a place; the Ohio in "Ohio buckeye" and the Virginia in "Virginia creeper" are not.
        var place: String? = null
        for ((name, code) in Places.byName.entries.sortedByDescending { it.key.length }) {
            val at = if (place == null) matchPhrase(name) else null
            if (at != null && at > 0 && tokens[at - 1] in placeWords) {
                place = code
                for (k in 0 until name.split(' ').size) consumed[at + k] = true
            }
        }
        consumeAll(skinPhrases) { anyHazard = true; route = ExposureRoute.SKIN_CONTACT }
        consumeAll(regionPhrases.keys) { region = region ?: regionPhrases.getValue(it) }
        consumeAll(habitatPhrases.keys) { habitat = habitat ?: habitatPhrases.getValue(it) }
        consumeAll(categoryWords.keys) { categories += categoryWords.getValue(it) }
        consumeAll(hazardWords) { anyHazard = true }
        consumeAll(deadlyWords) { anyHazard = true; minSeverity = Severity.POTENTIALLY_FATAL }
        if (anyHazard) consumeAll(affectedWords.keys) { affected = affected ?: affectedWords.getValue(it) }
        for (i in tokens.indices) {
            if (consumed[i]) continue
            val t = tokens[i]
            if (t in colors && color == null) { color = t; consumed[i] = true }
            else if (t in seasonWords && season == null) { season = seasonWords.getValue(t); consumed[i] = true }
        }
        val rest = tokens.filterIndexed { i, t -> !consumed[i] && t !in stopwords && t.length > 1 }
        var name = rest.joinToString(" ").takeIf { it.isNotBlank() }
        // "Ohio trees": nothing but a place is left beside a group.
        if (place == null && name in Places.byName && (categories.isNotEmpty() || anyHazard || habitat != null || color != null)) {
            place = Places.byName[name]
            name = null
        }
        val hazard = if (anyHazard) HazardFilter(minSeverity, route, affected) else null
        return EncyclopediaQuery(
            nameText = name,
            categories = categories, hazard = hazard, region = region, habitat = habitat,
            flowerColor = color, floweringSeason = season, place = place,
        )
    }

    private fun normalize(input: String): List<String> =
        input.lowercase()
            .replace("'s", "")
            .replace(Regex("[^a-z0-9 ]"), " ")
            .split(Regex("\\s+"))
            .filter { it.isNotEmpty() }
}

data class SqlQuery(val sql: String, val args: List<String>)

/** Compiles a query into parameterised SQL for schema v1 (see docs/DATA_SCHEMA.md). */
object QueryCompiler {
    private val FTS_KEYWORDS = setOf("or", "and", "not", "near")

    fun ftsExpression(text: String): String? {
        val terms = text.lowercase().split(Regex("[^a-z0-9]+"))
            .filter { it.length > 1 && it !in FTS_KEYWORDS }.take(6)
        if (terms.isEmpty()) return null
        return terms.joinToString(" ") { "$it*" }
    }

    /** Full common/scientific/synonym name match before interpreting feature words. */
    fun exactName(input: String, sightings: Boolean = false): SqlQuery? {
        val name = input.trim().replace('’', '\'').replace(Regex("\\s+"), " ")
        if (name.isBlank() || name.length > 200) return null
        val fts = ftsExpression(name)
        val ftsFilter = if (fts == null) "" else
            " AND n.name_id IN (SELECT docid FROM name_fts WHERE name_fts MATCH ?)"
        val sql = "SELECT DISTINCT t.taxon_id, t.scientific_name, t.primary_common_name, t.coverage, s.hazard_status " +
            "FROM taxon t JOIN taxon_name n ON n.taxon_id = t.taxon_id LEFT JOIN safety s ON s.taxon_id = t.taxon_id " + (if (sightings) MOST_SEEN else "") +
            "WHERE t.rank IN ('species','infraspecies') AND n.name = ? COLLATE NOCASE" + ftsFilter +
            " ORDER BY " + (if (sightings) "COALESCE(g.seen, 0) DESC, " else "") + "COALESCE(t.primary_common_name, t.scientific_name) COLLATE NOCASE LIMIT 200"
        return SqlQuery(sql, if (fts == null) listOf(name) else listOf(name, fts))
    }

    private const val MOST_SEEN = "LEFT JOIN sighting g ON g.taxon_id = t.taxon_id "

    /** [sightings]: the catalog has a sighting table, so what people meet most comes first and places can be searched. */
    fun compile(q: EncyclopediaQuery, sightings: Boolean = false): SqlQuery {
        val where = ArrayList<String>()
        val args = ArrayList<String>()
        where += "t.rank IN ('species','infraspecies')"
        q.nameText?.let { text ->
            ftsExpression(text)?.let {
                where += "t.taxon_id IN (SELECT n.taxon_id FROM taxon_name n JOIN name_fts f ON f.docid = n.name_id WHERE name_fts MATCH ?)"
                args += it
            }
        }
        for (c in q.categories.sortedBy { it.ordinal }) {
            where += "EXISTS (SELECT 1 FROM taxon_category c WHERE c.taxon_id = t.taxon_id AND c.category = ?)"
            args += c.dbValue
        }
        q.hazard?.let { h ->
            val sub = StringBuilder("EXISTS (SELECT 1 FROM hazard h WHERE h.taxon_id = t.taxon_id")
            h.minSeverity?.let { min ->
                val allowed = Severity.entries.filter { it.rank >= min.rank }
                sub.append(" AND h.severity IN (").append(allowed.joinToString(",") { "?" }).append(")")
                args += allowed.map { it.dbValue }
            }
            h.route?.let {
                sub.append(" AND EXISTS (SELECT 1 FROM hazard_route r WHERE r.hazard_id = h.hazard_id AND r.route IN (?, ?))")
                args += ExposureRoute.SKIN_CONTACT.dbValue
                args += ExposureRoute.SKIN_CONTACT_WITH_SUNLIGHT.dbValue
            }
            h.affected?.let {
                sub.append(" AND EXISTS (SELECT 1 FROM hazard_affected a WHERE a.hazard_id = h.hazard_id AND a.affected = ?)")
                args += it.dbValue
            }
            sub.append(")")
            where += sub.toString()
        }
        q.region?.let {
            where += "EXISTS (SELECT 1 FROM distribution d WHERE d.taxon_id = t.taxon_id AND d.region_code = ?)"
            args += it.dbValue
        }
        q.habitat?.let {
            where += "EXISTS (SELECT 1 FROM habitat hb WHERE hb.taxon_id = t.taxon_id AND hb.habitat = ?)"
            args += it.dbValue
        }
        q.flowerColor?.let {
            where += "EXISTS (SELECT 1 FROM trait tr WHERE tr.taxon_id = t.taxon_id AND tr.trait = 'flower_color' AND tr.value = ?)"
            args += it
        }
        q.floweringSeason?.let {
            where += "EXISTS (SELECT 1 FROM seasonality se WHERE se.taxon_id = t.taxon_id AND se.event = 'flowering' AND se.season = ?)"
            args += it.dbValue
        }
        if (sightings) q.place?.let {
            where += "g.states LIKE ?"
            args += "% $it %"
        }
        val sql = "SELECT t.taxon_id, t.scientific_name, t.primary_common_name, t.coverage, s.hazard_status " +
            "FROM taxon t LEFT JOIN safety s ON s.taxon_id = t.taxon_id " + (if (sightings) MOST_SEEN else "") + "WHERE " + where.joinToString(" AND ") +
            " ORDER BY " + (if (sightings) "COALESCE(g.seen, 0) DESC, " else "") + "COALESCE(t.primary_common_name, t.scientific_name) COLLATE NOCASE LIMIT ${q.limit.coerceIn(1, 200)}"
        return SqlQuery(sql, args)
    }
}

data class SearchHit(
    val taxonId: TaxonId,
    val scientificName: String,
    val commonName: String?,
    val recognitionSupported: Boolean,
    /** null = no safety record (treated as not assessed). */
    val hazardStatus: HazardStatus?,
)

data class SourceRef(val id: String, val title: String, val publisher: String, val url: String?, val license: String)

data class DistributionEntry(val region: String, val status: String)

data class SpeciesProfile(
    val taxon: Taxon,
    val family: String?,
    val names: List<TaxonName>,
    val categories: Set<Category>,
    val distribution: List<DistributionEntry>,
    val traits: Map<String, List<String>>,
    val habitats: List<String>,
    val seasonality: Map<String, List<String>>,
    val sections: Map<String, String>,
    val safety: SafetyProfile?,
    val diseases: List<DiseaseAssociation>,
    val sources: List<SourceRef>,
    val review: ReviewStatus,
    val sightings: Sightings? = null,
)

/** Stable interface the app and later work orders code against. */
interface EncyclopediaRepository {
    fun search(query: EncyclopediaQuery): List<SearchHit>
    fun profile(id: TaxonId): SpeciesProfile?
}
