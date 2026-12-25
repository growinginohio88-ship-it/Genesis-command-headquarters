package com.genesisentertainment.botanical.recognition

import com.genesisentertainment.botanical.safety.NoticeKind
import com.genesisentertainment.botanical.safety.NoticeLevel
import com.genesisentertainment.botanical.safety.SafetyNotice
import com.genesisentertainment.botanical.taxonomy.TaxonId

enum class HazardPhotoAction { NORMAL, ASK_SECOND, ASK_THIRD, WARN_STOP, STRONG_HAZARD_MATCH }

/** Session-local warning memory. An additional photo can never establish safety. */
data class HazardPhotoReview(
    val action: HazardPhotoAction = HazardPhotoAction.NORMAL,
    val notices: List<SafetyNotice> = emptyList(),
) {
    val active: Boolean get() = action != HazardPhotoAction.NORMAL

    fun update(report: ScanReport, distinctUsablePhotos: Int, reviewedDirectHazard: (TaxonId) -> Boolean): Pair<HazardPhotoReview, ScanReport> {
        val current = report.guardNotices.orEmpty()
        val hazardKinds = setOf(NoticeKind.DOCUMENTED_HAZARD, NoticeKind.GROUP_HAZARD,
            NoticeKind.DANGEROUS_LOOKALIKE, NoticeKind.DANGEROUS_CANDIDATE_POSSIBLE, NoticeKind.WILD_MUSHROOM)
        val signals = current.filter { it.kind in hazardKinds }
        if (!active && signals.isEmpty() && !report.guardHazardSignal) return this to report
        val alert = SafetyNotice(NoticeLevel.WARNING, NoticeKind.DANGEROUS_CANDIDATE_POSSIBLE,
            "A possible hazard was detected during this scan. Avoid touching or eating this specimen.")
        val retained = (notices + signals + alert).distinct()
        val identified = report.outcome as? RecognitionOutcome.Identified
        // No raw score shortcuts, no research/synthetic early confirmation, no group-only claims.
        // The named species is itself documented as dangerous and nothing else dangerous competes with it.
        val namesTheHazard = report.model?.let { !it.researchOnly && !it.synthetic } == true &&
            distinctUsablePhotos >= 1 && identified != null &&
            identified.strength == MatchStrength.CLOSE_MATCH &&
            current.any { it.kind == NoticeKind.DOCUMENTED_HAZARD && it.relatedTaxon == identified.primary.taxonId } &&
            retained.none { it.relatedTaxon != null && it.relatedTaxon != identified.primary.taxonId &&
                it.kind in hazardKinds }
        val strong = namesTheHazard && identified != null && reviewedDirectHazard(identified.primary.taxonId)
        val next = when {
            strong -> HazardPhotoAction.STRONG_HAZARD_MATCH
            distinctUsablePhotos >= 3 -> HazardPhotoAction.WARN_STOP
            distinctUsablePhotos >= 2 -> HazardPhotoAction.ASK_THIRD
            else -> HazardPhotoAction.ASK_SECOND
        }
        // Prevent a conflicting follow-up from presenting or saving an apparently harmless match.
        // "This looks like poison ivy" is itself the warning, so that name stays.
        val outcome = if (!namesTheHazard && identified != null)
            RecognitionOutcome.Inconclusive(listOf(identified.primary) + identified.alternatives)
        else if (!strong && report.outcome is RecognitionOutcome.GroupLevel)
            RecognitionOutcome.Inconclusive(report.outcome.contributors)
        else report.outcome
        return HazardPhotoReview(next, retained) to report.copy(outcome = outcome,
            guardNotices = (current + retained).distinct().sortedBy { it.level.ordinal })
    }
}
