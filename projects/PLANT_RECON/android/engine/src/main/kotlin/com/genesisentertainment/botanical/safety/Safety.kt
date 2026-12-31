package com.genesisentertainment.botanical.safety

import com.genesisentertainment.botanical.recognition.Candidate
import com.genesisentertainment.botanical.recognition.RecognitionOutcome
import com.genesisentertainment.botanical.taxonomy.Kingdom
import com.genesisentertainment.botanical.taxonomy.TaxonId
import com.genesisentertainment.botanical.taxonomy.TaxonomyRepository

/**
 * Three distinct states. There is intentionally no "safe" or "edible" state: the engine never
 * asserts that anything is safe to eat or handle.
 */
enum class HazardStatus(val dbValue: String) {
    DOCUMENTED_HAZARDS("documented_hazards"),
    NO_HAZARD_FOUND_IN_REVIEWED_SOURCES("no_hazard_found_in_reviewed_sources"),
    NOT_ASSESSED("not_assessed");

    companion object {
        fun fromDb(v: String) = entries.firstOrNull { it.dbValue == v } ?: throw IllegalArgumentException("hazard_status '$v'")
    }
}

enum class Severity(val dbValue: String, val rank: Int) {
    LOW("low", 0), MODERATE("moderate", 1), SEVERE("severe", 2), POTENTIALLY_FATAL("potentially_fatal", 3);

    companion object {
        fun fromDb(v: String) = entries.firstOrNull { it.dbValue == v } ?: throw IllegalArgumentException("severity '$v'")
    }
}

enum class ExposureRoute(val dbValue: String) {
    INGESTION("ingestion"), SKIN_CONTACT("skin_contact"), SKIN_CONTACT_WITH_SUNLIGHT("skin_contact_sunlight"),
    EYE_CONTACT("eye_contact"), SMOKE_INHALATION("smoke_inhalation");

    companion object {
        fun fromDb(v: String) = entries.firstOrNull { it.dbValue == v } ?: throw IllegalArgumentException("route '$v'")
    }
}

enum class AffectedGroup(val dbValue: String) {
    HUMANS("humans"), DOGS("dogs"), CATS("cats"), HORSES("horses"), LIVESTOCK("livestock");

    companion object {
        fun fromDb(v: String) = entries.firstOrNull { it.dbValue == v } ?: throw IllegalArgumentException("affected '$v'")
    }
}

enum class ReviewStatus(val dbValue: String) {
    /** Written from cited public sources by engineering; not yet checked by a qualified reviewer. */
    SOURCE_CITED_UNREVIEWED("source_cited_unreviewed"),
    /** No source has been attached yet. Must be labelled as a draft in UI. */
    DRAFT_UNSOURCED("draft_unsourced"),
    EXPERT_REVIEWED("expert_reviewed");

    companion object {
        fun fromDb(v: String) = entries.firstOrNull { it.dbValue == v } ?: throw IllegalArgumentException("review_status '$v'")
    }
}

data class Hazard(
    val summary: String,
    val severity: Severity,
    val routes: Set<ExposureRoute>,
    val affected: Set<AffectedGroup>,
    val parts: String?,
    val sourceIds: List<String>,
)

enum class LookalikeRisk(val dbValue: String) {
    DANGEROUS("dangerous"), CONFUSABLE("confusable");

    companion object {
        fun fromDb(v: String) = entries.firstOrNull { it.dbValue == v } ?: throw IllegalArgumentException("risk '$v'")
    }
}

data class Lookalike(
    val taxonId: TaxonId?,
    val name: String,
    val risk: LookalikeRisk,
    val distinguishing: String,
    val sourceIds: List<String>,
)

data class SafetyProfile(
    val taxonId: TaxonId,
    val status: HazardStatus,
    val hazards: List<Hazard>,
    val lookalikes: List<Lookalike>,
    val review: ReviewStatus,
) {
    val maxSeverity: Severity? get() = hazards.maxByOrNull { it.severity.rank }?.severity
}

interface SafetyRepository {
    /** null means no safety record exists, which is treated exactly like NOT_ASSESSED. */
    fun safetyFor(id: TaxonId): SafetyProfile?
}

enum class NoticeLevel { CRITICAL, WARNING, CAUTION }

enum class NoticeKind {
    DO_NOT_CONSUME_ON_APP_ID,
    WILD_MUSHROOM,
    DOCUMENTED_HAZARD,
    DANGEROUS_CANDIDATE_POSSIBLE,
    DANGEROUS_LOOKALIKE,
    NO_SAFETY_DATA,
    GROUP_HAZARD,
    NO_HAZARD_FOUND_IS_NOT_SAFE,
    UNCERTAIN_IDENTIFICATION,
    UNREVIEWED_DATA,
    /** The danger check raised an alarm without naming a plant. */
    POSSIBLE_HAZARD,
}

data class SafetyNotice(val level: NoticeLevel, val kind: NoticeKind, val message: String, val relatedTaxon: TaxonId? = null, val severity: Severity? = null)

/** Labels are about documented hazards, never a claim that a plant is safe. */
val Severity.displayLabel: String get() = when (this) {
    Severity.LOW -> "Mild hazard / irritation"
    Severity.MODERATE -> "Moderate hazard"
    Severity.SEVERE -> "Serious hazard"
    Severity.POTENTIALLY_FATAL -> "Potentially deadly"
}

fun Hazard.affectedLabel(): String = affected.sortedBy { it.ordinal }.joinToString(", ") { it.dbValue }.ifBlank { "group not specified" }

fun SafetyProfile?.displayLabel(): String = when (this?.status) {
    HazardStatus.DOCUMENTED_HAZARDS -> this.maxSeverity?.displayLabel ?: "Hazard details unavailable"
    HazardStatus.NO_HAZARD_FOUND_IN_REVIEWED_SOURCES -> "No hazards found in reviewed sources; not a safety guarantee"
    else -> "Safety not assessed"
}

private fun Hazard.described(): String = "${severity.displayLabel} (${affectedLabel()}): $summary"

/** What is known about the plant itself. The other kinds only say what the app does not know or cannot promise. */
private val PLANT_FACTS = setOf(
    NoticeKind.WILD_MUSHROOM, NoticeKind.DOCUMENTED_HAZARD, NoticeKind.GROUP_HAZARD, NoticeKind.DANGEROUS_LOOKALIKE,
    NoticeKind.DANGEROUS_CANDIDATE_POSSIBLE, NoticeKind.POSSIBLE_HAZARD,
)

/**
 * The notices worth a place on the screen (owner decision, 2026-12-29): real dangers, without general disclaimers.
 * An alarm that names no plant is dropped when a named danger or the [dangerPanel] above the result already says it.
 */
fun List<SafetyNotice>.forDisplay(dangerPanel: Boolean = false): List<SafetyNotice> {
    val facts = filter { it.kind in PLANT_FACTS }
    fun general(n: SafetyNotice) = n.relatedTaxon == null && n.kind != NoticeKind.WILD_MUSHROOM
    // A named mild/moderate record must not hide an independent danger alarm.
    val said = dangerPanel || facts.any { !general(it) && it.kind in setOf(NoticeKind.DOCUMENTED_HAZARD, NoticeKind.GROUP_HAZARD, NoticeKind.DANGEROUS_CANDIDATE_POSSIBLE) && it.level == NoticeLevel.CRITICAL }
    val alarms = facts.filter(::general)
    val strongest = alarms.minByOrNull { it.level.ordinal }
    return facts.filter { !general(it) || (!said && it == strongest) }
}

/**
 * Converts records + recognition uncertainty into ordered notices. Safety notices are free,
 * offline and never gated. Rules are documented in docs/ENGINE_INTERFACES.md.
 */
class SafetyAdvisor(private val taxonomy: TaxonomyRepository, private val safety: SafetyRepository) {

    fun forProfile(taxonId: TaxonId): List<SafetyNotice> {
        val out = ArrayList<SafetyNotice>()
        out += profileNotices(taxonId, isPrimary = true)
        if (taxonomy.taxon(taxonId)?.kingdom == Kingdom.FUNGI) out += wildMushroom()
        out += doNotConsume()
        return sort(out)
    }

    fun forOutcome(outcome: RecognitionOutcome): List<SafetyNotice> {
        // An unsupported plant or fungus may still be hazardous. Give the user the same general
        // no-consumption warning without inventing a species-specific safety profile.
        if (outcome is RecognitionOutcome.Unsupported) {
            return sort(listOf(
                SafetyNotice(
                    NoticeLevel.WARNING,
                    NoticeKind.NO_SAFETY_DATA,
                    "Plant Recon does not have reviewed safety information for this subject. Missing information does not mean it is safe.",
                ),
                doNotConsume(),
            ))
        }
        val (primary, others, uncertain) = when (outcome) {
            is RecognitionOutcome.Identified -> Triple(outcome.primary, outcome.alternatives.filter { it.rawScore >= outcome.strength.warningShare }, outcome.strength != com.genesisentertainment.botanical.recognition.MatchStrength.CLOSE_MATCH)
            is RecognitionOutcome.GroupLevel -> Triple(null, outcome.contributors, true)
            is RecognitionOutcome.Inconclusive -> Triple(null, outcome.possibilities, true)
            else -> return emptyList()
        }
        val out = ArrayList<SafetyNotice>()
        primary?.let { out += profileNotices(it.taxonId, isPrimary = true, possibleMatch = uncertain) }
        if (outcome is RecognitionOutcome.GroupLevel) {
            val g = outcome.group
            safety.safetyFor(g.id)?.takeIf { it.status == HazardStatus.DOCUMENTED_HAZARDS }?.hazards?.forEach { h ->
                val level = if (h.severity.rank >= Severity.SEVERE.rank) NoticeLevel.CRITICAL else NoticeLevel.WARNING
                out += SafetyNotice(level, NoticeKind.GROUP_HAZARD, "Related group ${g.scientificName} includes species with this hazard; not a species-level confirmation. ${h.described()}", g.id, h.severity)
            }
            out += inheritedNotices(g.id, g.displayName)
        }
        for (c in others) out += candidateDanger(c)
        val all = listOfNotNull(primary) + others
        val groupFungi = (outcome as? RecognitionOutcome.GroupLevel)?.group?.kingdom == Kingdom.FUNGI
        if (groupFungi || all.any { taxonomy.taxon(it.taxonId)?.kingdom == Kingdom.FUNGI }) out += wildMushroom()
        if (uncertain) {
            out += SafetyNotice(
                NoticeLevel.WARNING, NoticeKind.UNCERTAIN_IDENTIFICATION,
                "This identification is uncertain. Do not eat it, and avoid handling it bare-handed until a qualified person confirms what it is.",
            )
        }
        out += doNotConsume()
        return sort(out.distinctBy { Triple(it.kind, it.relatedTaxon, it.message) })
    }

    private fun profileNotices(id: TaxonId, isPrimary: Boolean, possibleMatch: Boolean = false): List<SafetyNotice> {
        val name = taxonomy.taxon(id)?.displayName ?: id.value
        val p = safety.safetyFor(id)
        val out = ArrayList<SafetyNotice>()
        when (p?.status ?: HazardStatus.NOT_ASSESSED) {
            HazardStatus.NOT_ASSESSED -> {
                // A warning about the whole group comes first; the missing record of its own must not read as "nothing known".
                val group = inheritedNotices(id, name)
                out += group
                out += SafetyNotice(
                    NoticeLevel.WARNING, NoticeKind.NO_SAFETY_DATA,
                    (if (group.isEmpty()) "No safety information has been reviewed for $name." else "$name has no safety record of its own, so take the warning for its group seriously.") +
                        " Missing information does not mean it is safe.", id,
                )
            }
            HazardStatus.NO_HAZARD_FOUND_IN_REVIEWED_SOURCES -> out += SafetyNotice(
                NoticeLevel.CAUTION, NoticeKind.NO_HAZARD_FOUND_IS_NOT_SAFE,
                "The sources reviewed list no hazards for $name. That does not mean it is safe to eat or handle.", id,
            )
            HazardStatus.DOCUMENTED_HAZARDS -> for (h in p!!.hazards) {
                val level = if (h.severity.rank >= Severity.SEVERE.rank) NoticeLevel.CRITICAL else NoticeLevel.WARNING
                out += SafetyNotice(level, NoticeKind.DOCUMENTED_HAZARD, "${if (possibleMatch) "If this match is correct: " else ""}$name: ${h.described()}", id, h.severity)
            }
        }
        if (p?.status == HazardStatus.NO_HAZARD_FOUND_IN_REVIEWED_SOURCES) out += inheritedNotices(id, name)
        p?.lookalikes?.filter { it.risk == LookalikeRisk.DANGEROUS }?.forEach { l ->
            out += SafetyNotice(
                NoticeLevel.CRITICAL, NoticeKind.DANGEROUS_LOOKALIKE,
                "Dangerous lookalike: ${l.name}. ${l.distinguishing}", l.taxonId ?: id,
            )
        }
        if (p != null && p.review != ReviewStatus.EXPERT_REVIEWED && isPrimary) {
            out += SafetyNotice(
                NoticeLevel.CAUTION, NoticeKind.UNREVIEWED_DATA,
                "This safety information has not yet been reviewed by a qualified expert.", id,
            )
        }
        return out
    }

    /** Warnings for a seriously dangerous species that was not named; empty for anything milder. */
    internal fun forCandidate(c: Candidate) = candidateDanger(c)

    private fun candidateDanger(c: Candidate): List<SafetyNotice> {
        val name = taxonomy.taxon(c.taxonId)?.displayName ?: c.taxonId.value
        val own = safety.safetyFor(c.taxonId)?.takeIf { it.status == HazardStatus.DOCUMENTED_HAZARDS }
        if (own != null) {
            val worst = own.hazards.maxByOrNull { it.severity.rank } ?: return emptyList()
            if (worst.severity.rank < Severity.SEVERE.rank) return emptyList()
            return listOf(
                SafetyNotice(NoticeLevel.CRITICAL, NoticeKind.DANGEROUS_CANDIDATE_POSSIBLE,
                    "Possible match: $name has a documented hazard if correctly identified. ${worst.described()}", c.taxonId, worst.severity),
            )
        }
        val (group, worst) = inheritedHazard(c.taxonId) ?: return emptyList()
        if (worst.severity.rank < Severity.SEVERE.rank) return emptyList()
        return listOf(
            SafetyNotice(NoticeLevel.CRITICAL, NoticeKind.DANGEROUS_CANDIDATE_POSSIBLE,
                "Possible match: $name belongs to ${group.scientificName}, a group with dangerous species. This is not a confirmed hazard for $name. ${worst.described()}", c.taxonId, worst.severity),
        )
    }

    /** Nearest ancestor (genus, then family) with documented hazards, and its worst hazard. */
    private fun inheritedHazard(id: TaxonId): Pair<com.genesisentertainment.botanical.taxonomy.Taxon, Hazard>? {
        for (anc in taxonomy.ancestors(id)) {
            val p = safety.safetyFor(anc.id) ?: continue
            if (p.status != HazardStatus.DOCUMENTED_HAZARDS) continue
            val worst = p.hazards.maxByOrNull { it.severity.rank } ?: continue
            return anc to worst
        }
        return null
    }

    private fun inheritedNotices(id: TaxonId, name: String): List<SafetyNotice> {
        val (group, worst) = inheritedHazard(id) ?: return emptyList()
        val level = if (worst.severity.rank >= Severity.SEVERE.rank) NoticeLevel.CRITICAL else NoticeLevel.WARNING
        return listOf(
            SafetyNotice(level, NoticeKind.GROUP_HAZARD,
                "Related group warning: $name belongs to ${group.scientificName}, which includes species with this hazard. This is not confirmation for $name. ${worst.described()}", group.id, worst.severity),
        )
    }

    private fun wildMushroom() = SafetyNotice(
        NoticeLevel.CRITICAL, NoticeKind.WILD_MUSHROOM,
        "Some deadly mushrooms look just like edible ones, and cooking does not make them safe. Never eat a wild mushroom from a photo match.",
    )

    private fun doNotConsume() = SafetyNotice(
        NoticeLevel.CAUTION, NoticeKind.DO_NOT_CONSUME_ON_APP_ID,
        "Plant Recon cannot tell you whether anything is safe to eat, touch or use as medicine.",
    )

    private fun sort(list: List<SafetyNotice>) = list.sortedBy { it.level.ordinal }
}
