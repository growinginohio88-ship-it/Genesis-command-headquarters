package com.genesisentertainment.botanical.recognition

import com.genesisentertainment.botanical.safety.*
import com.genesisentertainment.botanical.taxonomy.*

/**
 * Internal candidate evidence from a checked model and its exact label map.
 * Construct using independently evaluated thresholds, never UI percentages.
 * Safety specialists may use a different label map. Their outputs are NOT fused as probabilities.
 */
class GuardEvidence private constructor(val candidates: List<Candidate>) {
    companion object {
        fun fromScores(scores: FloatArray, labels: LabelMap, minimum: Float): GuardEvidence {
            require(minimum.isFinite() && minimum > 0f && minimum <= 1f)
            require(scores.size == labels.size && SupportFusion.isValid(scores))
            require(labels.entries.withIndex().all { (i, e) -> i == e.index })
            return GuardEvidence(labels.entries.mapNotNull { e ->
                val target = e.target as? LabelTarget.TaxonLabel
                if (target != null && scores[e.index] >= minimum)
                    Candidate(target.taxonId, scores[e.index]) else null
            }.sortedWith(compareByDescending<Candidate> { it.rawScore }.thenBy { it.taxonId.value }))
        }
    }
}

enum class SpecialistState { NOT_INSTALLED, UNAVAILABLE, EVALUATED }

data class GuardResult(
    val outcome: RecognitionOutcome,
    val notices: List<SafetyNotice>,
    val specialistState: SpecialistState,
    val withheldSpecies: Boolean,
)

/**
 * Recon Guard: conservative, offline adjudication beside the current recognizer.
 * Does not change model assets, calibrated fusion weights, or label maps.
 * A specialist can only flag hazards or withhold an identification, never promote one.
 * An absent or silent specialist is not evidence of safety.
 */
class ReconGuard(private val taxonomy: TaxonomyRepository, private val safety: SafetyRepository) {
    private val advisor = SafetyAdvisor(taxonomy, safety)

    fun inspect(
        baseline: RecognitionOutcome,
        primaryEvidence: GuardEvidence? = null,
        supportEvidence: GuardEvidence? = null,
        specialistEvidence: GuardEvidence? = null,
        specialistState: SpecialistState = SpecialistState.NOT_INSTALLED,
    ): GuardResult {
        require((specialistState == SpecialistState.EVALUATED) == (specialistEvidence != null))
        val existing = when (baseline) {
            is RecognitionOutcome.Identified -> listOf(baseline.primary) + baseline.alternatives
            is RecognitionOutcome.GroupLevel -> baseline.contributors
            is RecognitionOutcome.Inconclusive -> baseline.possibilities
            else -> emptyList()
        }
        // Never override organism rejection, insufficient images, missing model or unsupported status.
        val eligible = baseline is RecognitionOutcome.Identified ||
            baseline is RecognitionOutcome.GroupLevel || baseline is RecognitionOutcome.Inconclusive
        if (!eligible) {
            val notices = advisor.forOutcome(baseline).toMutableList()
            if (baseline !is RecognitionOutcome.NotAPlant) {
                notices += generalCaution()
            }
            return GuardResult(baseline, ordered(notices), specialistState, false)
        }
        val all = (existing + listOfNotNull(primaryEvidence, supportEvidence, specialistEvidence)
            .flatMap { it.candidates })
            .filter { taxonomy.taxon(it.taxonId) != null }
            .distinctBy { it.taxonId }
        val hazards = all.flatMap { candidate -> hazardNotices(candidate.taxonId) }
        val identified = baseline as? RecognitionOutcome.Identified
        val conflictingHazards = all.filter { it.taxonId != identified?.primary?.taxonId &&
            hazardNotices(it.taxonId).isNotEmpty() }
        // Do not compare numeric scores across models, or put a new species into the
        // recognition result from a safety-only model. Withholding is deliberately conservative.
        val withheld = identified != null && conflictingHazards.isNotEmpty()
        val outcome = if (withheld && identified != null)
            RecognitionOutcome.Inconclusive(listOf(identified.primary) + identified.alternatives)
        else baseline
        val notices = advisor.forOutcome(baseline) + advisor.forOutcome(outcome) + hazards +
            generalCaution() + if (withheld) listOf(SafetyNotice(
                NoticeLevel.WARNING, NoticeKind.UNCERTAIN_IDENTIFICATION,
                "A possible hazardous alternative needs checking. Avoid touching or eating this plant. Take another photo from a safe distance."
            )) else emptyList()
        return GuardResult(outcome, ordered(notices), specialistState, withheld)
    }

    private fun hazardNotices(id: TaxonId): List<SafetyNotice> {
        // Reuse existing catalog and ancestor/lookalike logic, including moderate contact hazards.
        val profileNotices = advisor.forProfile(id)
        val hazard = profileNotices.filter {
            it.kind in setOf(NoticeKind.DOCUMENTED_HAZARD, NoticeKind.GROUP_HAZARD,
                NoticeKind.DANGEROUS_LOOKALIKE, NoticeKind.WILD_MUSHROOM)
        }
        if (hazard.isEmpty()) return emptyList()
        val name = taxonomy.taxon(id)?.displayName ?: id.value
        return hazard.map {
            SafetyNotice(it.level, NoticeKind.DANGEROUS_CANDIDATE_POSSIBLE,
                "Possible match: $name. ${it.message}", it.relatedTaxon ?: id)
        } + profileNotices.filter { it.kind == NoticeKind.UNREVIEWED_DATA }
    }

    private fun generalCaution() = SafetyNotice(NoticeLevel.CAUTION,
        NoticeKind.DO_NOT_CONSUME_ON_APP_ID,
        "Plant Recon cannot tell you whether anything is safe to eat, touch or use as medicine.")

    private fun ordered(notices: List<SafetyNotice>) = notices.distinctBy {
        Triple(it.kind, it.relatedTaxon, it.message)
    }.sortedBy { it.level.ordinal }
}
