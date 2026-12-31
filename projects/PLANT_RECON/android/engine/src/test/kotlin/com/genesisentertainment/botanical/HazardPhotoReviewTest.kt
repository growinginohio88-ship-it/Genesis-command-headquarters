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
        assertEquals(toxic, first.outcome.matches.first().taxonId)
        val (repeat, _) = one.update(scan(other), 1) { false }
        assertEquals(HazardPhotoAction.ASK_SECOND, repeat.action)
        val (two, _) = repeat.update(scan(other), 2) { false }
        assertEquals(HazardPhotoAction.ASK_THIRD, two.action)
        val (three, last) = two.update(scan(other), 3) { false }
        assertEquals(HazardPhotoAction.WARN_STOP, three.action)
        assertEquals(MatchStrength.POSSIBLE_MATCH, (last.outcome as RecognitionOutcome.Identified).strength)
        assertTrue(last.guardNotices!!.contains(notice))
    }
    @Test fun aDangerousNameIsKeptAsTheWarningAndNotOverturnedLater() {
        for (research in listOf(true, false)) {
            val (state, report) = HazardPhotoReview().update(scan(toxic, listOf(notice), research = research), 1) { false }
            assertEquals(HazardPhotoAction.NAMED_HAZARD, state.action)
            assertTrue(report.outcome is RecognitionOutcome.Identified)
            // A later harmless-looking answer is never shown as a firm match.
            assertEquals(MatchStrength.POSSIBLE_MATCH, (state.update(scan(other), 2) { false }.second.outcome as RecognitionOutcome.Identified).strength)
        }
        assertEquals(HazardPhotoAction.NAMED_HAZARD,
            HazardPhotoReview().update(scan(toxic, listOf(notice), research = true), 1) { true }.first.action)
    }
    @Test fun dangerousGroupKeepsItsName() {
        val group = RecognitionOutcome.GroupLevel(Fixtures.taxonomy.taxon(TaxonId("amanita"))!!, listOf(Candidate(TaxonId("amanita_ocreata"), .4f)))
        val warning = SafetyNotice(NoticeLevel.CRITICAL, NoticeKind.GROUP_HAZARD, "Amanita includes dangerous species", TaxonId("amanita"))
        val (state, report) = HazardPhotoReview().update(scan(other).copy(outcome = group, guardNotices = listOf(warning)), 1) { false }
        assertEquals(HazardPhotoAction.RELATED_GROUP_HAZARD, state.action)
        assertEquals(group, report.outcome)
    }
    @Test fun milderHazardsLookalikesAndMushroomAdviceDoNotStartAReview() {
        val mild = listOf(SafetyNotice(NoticeLevel.WARNING, NoticeKind.DOCUMENTED_HAZARD, "Mild rash", other),
            SafetyNotice(NoticeLevel.CRITICAL, NoticeKind.DANGEROUS_LOOKALIKE, "Dangerous lookalike", toxic),
            SafetyNotice(NoticeLevel.CRITICAL, NoticeKind.WILD_MUSHROOM, "Never eat a wild mushroom"))
        val (state, report) = HazardPhotoReview().update(scan(other, mild), 1) { false }
        assertEquals(HazardPhotoAction.NORMAL, state.action)
        assertTrue(report.outcome is RecognitionOutcome.Identified)
        assertEquals(mild, report.guardNotices)
    }
    @Test fun alarmWithoutANameStartsTheReviewAndNormalMatchDoesNot() {
        val list = scan(other, signal = true).copy(outcome = RecognitionOutcome.Inconclusive(listOf(Candidate(other, .4f))))
        assertEquals(HazardPhotoAction.ASK_SECOND, HazardPhotoReview().update(list, 1) { false }.first.action)
        assertEquals(HazardPhotoAction.ASK_SECOND, HazardPhotoReview().update(scan(other, strong = false, signal = true), 1) { false }.first.action)
        // A model alarm is not cancelled by a close name when the catalog has no corresponding hazard.
        val (review, report) = HazardPhotoReview().update(scan(other, signal = true), 1) { false }
        assertEquals(HazardPhotoAction.ASK_SECOND, review.action)
        assertEquals(MatchStrength.POSSIBLE_MATCH, (report.outcome as RecognitionOutcome.Identified).strength)
        assertTrue(report.guardNotices!!.any { it.kind == NoticeKind.DANGEROUS_CANDIDATE_POSSIBLE })
        assertEquals(HazardPhotoAction.NORMAL, HazardPhotoReview().update(scan(other), 1) { false }.first.action)
    }
}
