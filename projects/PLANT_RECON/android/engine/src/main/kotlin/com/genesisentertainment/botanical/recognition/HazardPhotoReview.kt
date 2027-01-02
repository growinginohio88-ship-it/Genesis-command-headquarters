package com.genesisentertainment.botanical.recognition

import com.genesisentertainment.botanical.safety.NoticeKind
import com.genesisentertainment.botanical.safety.NoticeLevel
import com.genesisentertainment.botanical.safety.SafetyNotice
import com.genesisentertainment.botanical.taxonomy.TaxonId

enum class HazardPhotoAction {
    NORMAL, ASK_SECOND, ASK_THIRD, WARN_STOP,
    /** The answer is itself a dangerous plant or group, so its name is the warning. */
    NAMED_HAZARD,
    /** The same, from a released model and an expert-reviewed record. */
    STRONG_HAZARD_MATCH,
}

/** Session-local warning memory. An additional photo can never establish safety. */
data class HazardPhotoReview(
    val action: HazardPhotoAction = HazardPhotoAction.NORMAL,
    val notices: List<SafetyNotice> = emptyList(),
) {
    val active: Boolean get() = action != HazardPhotoAction.NORMAL

    fun update(report: ScanReport, distinctUsablePhotos: Int, reviewedDirectHazard: (TaxonId) -> Boolean): Pair<HazardPhotoReview, ScanReport> {
        val current = report.guardNotices.orEmpty()
        // A possible match stays on the screen too, but only a firm name can settle whether there is a danger.
        val named = when (val o = report.outcome) {
            is RecognitionOutcome.Identified -> o.primary.takeIf { o.strength == MatchStrength.CLOSE_MATCH }
            is RecognitionOutcome.GroupLevel -> o.contributors.firstOrNull()
            else -> null
        }
        // Milder hazards, lookalike notes and the general mushroom warning are shown beside the name; only a
        // seriously dangerous candidate starts this review.
        val serious = current.filter { it.level == NoticeLevel.CRITICAL && it.kind in SERIOUS }
        val namesTheHazard = named != null && serious.any { it.kind != NoticeKind.DANGEROUS_CANDIDATE_POSSIBLE }
        // Recon Guard has already lowered any harmless name the danger check does not back.
        val possible = if (named != null) namesTheHazard else serious.isNotEmpty() || report.guardHazardSignal
        if (!active && !possible) return this to report
        val alert = SafetyNotice(NoticeLevel.WARNING, NoticeKind.DANGEROUS_CANDIDATE_POSSIBLE,
            "A possible hazard was detected during this scan. Don't touch or eat this plant.")
        val retained = (notices + serious + alert).distinct()
        val strong = namesTheHazard && report.model?.let { !it.researchOnly && !it.synthetic } == true &&
            report.outcome is RecognitionOutcome.Identified && reviewedDirectHazard(report.outcome.primary.taxonId)
        val next = when {
            strong -> HazardPhotoAction.STRONG_HAZARD_MATCH
            namesTheHazard -> HazardPhotoAction.NAMED_HAZARD
            distinctUsablePhotos >= 3 -> HazardPhotoAction.WARN_STOP
            distinctUsablePhotos >= 2 -> HazardPhotoAction.ASK_THIRD
            else -> HazardPhotoAction.ASK_SECOND
        }
        // A conflicting follow-up keeps its name, but never as a firm match while the warning stands.
        val outcome = when (val o = report.outcome) {
            is RecognitionOutcome.Identified -> if (namesTheHazard) o else o.copy(strength = MatchStrength.POSSIBLE_MATCH)
            is RecognitionOutcome.GroupLevel -> if (namesTheHazard) o else RecognitionOutcome.Inconclusive(o.contributors)
            else -> o
        }
        return HazardPhotoReview(next, retained) to report.copy(outcome = outcome,
            guardNotices = (current + retained).distinct().sortedBy { it.level.ordinal })
    }

    private companion object {
        val SERIOUS = setOf(NoticeKind.DOCUMENTED_HAZARD, NoticeKind.GROUP_HAZARD, NoticeKind.DANGEROUS_CANDIDATE_POSSIBLE)
    }
}
