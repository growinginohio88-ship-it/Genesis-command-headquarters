package com.genesisentertainment.botanical

import com.genesisentertainment.botanical.recognition.*
import com.genesisentertainment.botanical.safety.*
import com.genesisentertainment.botanical.taxonomy.TaxonId
import org.junit.Assert.*
import org.junit.Test

class HazardPhotoReviewTest {
    private val toxic = TaxonId("conium_maculatum")
    private val other = TaxonId("daucus_carota")
    private val model = ModelInfo("test", "1", "1", "test", false)
    private val notice = SafetyNotice(NoticeLevel.CRITICAL, NoticeKind.DOCUMENTED_HAZARD, "Documented hazard", toxic)
    private fun scan(id: TaxonId, notices: List<SafetyNotice> = emptyList(), research: Boolean = false,
        strong: Boolean = true, signal: Boolean = false) = ScanReport(ScanMode.QUICK,
        RecognitionOutcome.Identified(Candidate(id, .98f),
            if (strong) MatchStrength.CLOSE_MATCH else MatchStrength.POSSIBLE_MATCH, emptyList()),
        emptyList(), model.copy(researchOnly = research), 1, guardNotices = notices, guardHazardSignal = signal)
    @Test fun reviewedStrongHazardNeedsNoExtraPhoto() {
        val (state, report) = HazardPhotoReview().update(scan(toxic, listOf(notice)), 1) { it == toxic }
        assertEquals(HazardPhotoAction.STRONG_HAZARD_MATCH, state.action)
        assertTrue(report.outcome is RecognitionOutcome.Identified)
    }
    @Test fun possibleHazardRequestsTwoThenStopsWithoutErasingWarning() {
        val (one, first) = HazardPhotoReview().update(scan(toxic, listOf(notice), strong = false), 1) { true }
        assertEquals(HazardPhotoAction.ASK_SECOND, one.action)
        assertTrue(first.outcome is RecognitionOutcome.Inconclusive)
        val (repeat, _) = one.update(scan(other), 1) { false }
        assertEquals(HazardPhotoAction.ASK_SECOND, repeat.action)
        val (two, _) = repeat.update(scan(other), 2) { false }
        assertEquals(HazardPhotoAction.ASK_THIRD, two.action)
        val (three, last) = two.update(scan(other), 3) { false }
        assertEquals(HazardPhotoAction.WARN_STOP, three.action)
        assertTrue(last.outcome is RecognitionOutcome.Inconclusive)
        assertTrue(last.guardNotices!!.contains(notice))
    }
    @Test fun researchCannotSkipVerificationEvenWithStrongMatch() {
        assertEquals(HazardPhotoAction.ASK_SECOND,
            HazardPhotoReview().update(scan(toxic, listOf(notice), research = true), 1) { true }.first.action)
    }
    @Test fun unreviewedHazardKeepsItsNameAndStillAsksForAnotherPhoto() {
        val (state, report) = HazardPhotoReview().update(scan(toxic, listOf(notice)), 1) { false }
        assertEquals(HazardPhotoAction.ASK_SECOND, state.action)
        assertTrue(report.outcome is RecognitionOutcome.Identified)
        // A later harmless-looking answer is never shown as a match.
        assertTrue(state.update(scan(other), 1) { false }.second.outcome is RecognitionOutcome.Inconclusive)
    }
    @Test fun aggregateOnlyTriggersAndNormalMatchDoesNot() {
        assertEquals(HazardPhotoAction.ASK_SECOND, HazardPhotoReview().update(scan(other, signal = true), 1) { false }.first.action)
        assertEquals(HazardPhotoAction.NORMAL, HazardPhotoReview().update(scan(other), 1) { false }.first.action)
    }
}
