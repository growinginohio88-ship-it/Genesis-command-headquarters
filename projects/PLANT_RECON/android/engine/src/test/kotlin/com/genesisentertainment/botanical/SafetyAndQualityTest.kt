package com.genesisentertainment.botanical

import com.genesisentertainment.botanical.Fixtures.id
import com.genesisentertainment.botanical.diagnosis.DiagnosisOutcome
import com.genesisentertainment.botanical.diagnosis.UnavailablePlantDoctor
import com.genesisentertainment.botanical.evidence.ImageQualityAnalyzer
import com.genesisentertainment.botanical.evidence.QualityIssue
import com.genesisentertainment.botanical.recognition.Candidate
import com.genesisentertainment.botanical.recognition.MatchStrength
import com.genesisentertainment.botanical.recognition.RecognitionOutcome
import com.genesisentertainment.botanical.safety.NoticeKind
import com.genesisentertainment.botanical.safety.NoticeLevel
import com.genesisentertainment.botanical.safety.SafetyAdvisor
import com.genesisentertainment.botanical.safety.SafetyNotice
import com.genesisentertainment.botanical.safety.forDisplay
import com.genesisentertainment.botanical.storage.Compatibility
import com.genesisentertainment.botanical.storage.DatabaseInfo
import com.genesisentertainment.botanical.storage.InMemoryJournalStore
import com.genesisentertainment.botanical.storage.JournalEntry
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class SafetyAndQualityTest {
    private val advisor = SafetyAdvisor(Fixtures.taxonomy, Fixtures.safety)
    private fun kinds(n: List<com.genesisentertainment.botanical.safety.SafetyNotice>) = n.map { it.kind }.toSet()

    @Test fun missingSafetyRecordIsNeverTreatedAsSafe() {
        val n = advisor.forProfile(id("acer_saccharum"))
        assertTrue(NoticeKind.NO_SAFETY_DATA in kinds(n))
        assertTrue(n.first { it.kind == NoticeKind.NO_SAFETY_DATA }.message.contains("does not mean it is safe"))
    }

    @Test fun noHazardFoundIsDistinctFromMissingAndStillNotSafe() {
        val n = advisor.forProfile(id("taraxacum_officinale"))
        assertTrue(NoticeKind.NO_HAZARD_FOUND_IS_NOT_SAFE in kinds(n))
        assertFalse(NoticeKind.NO_SAFETY_DATA in kinds(n))
        assertTrue(n.first { it.kind == NoticeKind.NO_HAZARD_FOUND_IS_NOT_SAFE }.message.contains("does not mean it is safe"))
    }

    @Test fun dangerousLookalikeIsCriticalEvenWhenToxicityNotAssessed() {
        val n = advisor.forProfile(id("daucus_carota"))
        assertTrue(NoticeKind.NO_SAFETY_DATA in kinds(n))
        val look = n.first { it.kind == NoticeKind.DANGEROUS_LOOKALIKE }
        assertEquals(NoticeLevel.CRITICAL, look.level)
        assertEquals(NoticeLevel.CRITICAL, n.first().level)
    }

    @Test fun dangerousAlternativeCandidateIsSurfaced() {
        val o = RecognitionOutcome.Identified(Candidate(id("daucus_carota"), 0.6f), MatchStrength.POSSIBLE_MATCH, listOf(Candidate(id("conium_maculatum"), 0.2f)))
        val n = advisor.forOutcome(o)
        assertTrue(NoticeKind.DANGEROUS_CANDIDATE_POSSIBLE in kinds(n))
        assertTrue(NoticeKind.UNCERTAIN_IDENTIFICATION in kinds(n))
    }

    @Test fun aDangerousRunnerUpWarnsOnlyFromItsMeasuredShare() {
        fun warns(share: Float) = NoticeKind.DANGEROUS_CANDIDATE_POSSIBLE in kinds(advisor.forOutcome(
            RecognitionOutcome.Identified(Candidate(id("daucus_carota"), .4f), MatchStrength.POSSIBLE_MATCH, listOf(Candidate(id("conium_maculatum"), share)))))
        assertTrue(warns(.02f))
        assertFalse(warns(.01f))
    }

    @Test fun theScreenShowsDangersAndNoDisclaimers() {
        val maple = RecognitionOutcome.Identified(Candidate(id("acer_saccharum"), .4f), MatchStrength.POSSIBLE_MATCH, emptyList())
        assertTrue(advisor.forOutcome(maple).forDisplay().isEmpty())
        assertTrue(advisor.forProfile(id("taraxacum_officinale")).forDisplay().isEmpty())
        assertTrue(NoticeKind.DOCUMENTED_HAZARD in kinds(advisor.forProfile(id("conium_maculatum")).forDisplay()))
        assertTrue(NoticeKind.DANGEROUS_LOOKALIKE in kinds(advisor.forProfile(id("daucus_carota")).forDisplay()))
        assertTrue(NoticeKind.WILD_MUSHROOM in kinds(advisor.forProfile(id("amanita_ocreata")).forDisplay()))
    }

    @Test fun anAlarmWithoutANameIsSaidOnce() {
        val alarm = SafetyNotice(NoticeLevel.WARNING, NoticeKind.POSSIBLE_HAZARD, "alarm")
        val again = SafetyNotice(NoticeLevel.WARNING, NoticeKind.DANGEROUS_CANDIDATE_POSSIBLE, "alarm again")
        val named = SafetyNotice(NoticeLevel.CRITICAL, NoticeKind.DANGEROUS_CANDIDATE_POSSIBLE, "could be hemlock", id("conium_maculatum"))
        assertEquals(listOf(alarm), listOf(alarm, again).forDisplay())
        assertEquals(listOf(named), listOf(named, alarm).forDisplay())
        assertTrue(listOf(alarm).forDisplay(dangerPanel = true).isEmpty())
        assertEquals(listOf(named), listOf(named, alarm).forDisplay(dangerPanel = true))
    }

    @Test fun anyFungusCandidateTriggersWildMushroomWarning() {
        val o = RecognitionOutcome.Inconclusive(listOf(Candidate(id("amanita_phalloides"), 0.2f)))
        val n = advisor.forOutcome(o)
        assertTrue(NoticeKind.WILD_MUSHROOM in kinds(n))
        assertTrue(NoticeKind.DANGEROUS_CANDIDATE_POSSIBLE in kinds(n))
    }

    @Test fun noNoticeEverAssertsSafety() {
        val outcomes = listOf(
            RecognitionOutcome.Identified(Candidate(id("taraxacum_officinale"), 0.9f), MatchStrength.CLOSE_MATCH, emptyList()),
            RecognitionOutcome.Identified(Candidate(id("acer_saccharum"), 0.9f), MatchStrength.CLOSE_MATCH, emptyList()),
            RecognitionOutcome.Inconclusive(listOf(Candidate(id("daucus_carota"), 0.3f))),
        )
        for (o in outcomes) for (n in advisor.forOutcome(o)) {
            val m = n.message.lowercase()
            if ("safe" in m || "edible" in m) {
                assertTrue("safety wording must be negated: ${n.message}", "not" in m || "cannot" in m || "never" in m)
            }
        }
        assertTrue(outcomes.all { o -> NoticeKind.DO_NOT_CONSUME_ON_APP_ID in kinds(advisor.forOutcome(o)) })
    }

    @Test fun unsupportedSubjectGetsGeneralSafetyWarningButNoSpeciesClaim() {
        assertTrue(advisor.forOutcome(RecognitionOutcome.NotAPlant).isEmpty())
        val notices = advisor.forOutcome(RecognitionOutcome.Unsupported)
        assertTrue(NoticeKind.NO_SAFETY_DATA in kinds(notices))
        assertTrue(NoticeKind.DO_NOT_CONSUME_ON_APP_ID in kinds(notices))
        assertTrue(notices.all { it.relatedTaxon == null })
    }

    @Test fun speciesWithoutRecordInheritsDangerousGenusWarning() {
        val n = advisor.forProfile(id("amanita_ocreata"))
        assertTrue(NoticeKind.NO_SAFETY_DATA in kinds(n))
        val g = n.first { it.kind == NoticeKind.GROUP_HAZARD }
        assertEquals(NoticeLevel.CRITICAL, g.level)
        assertTrue(g.message.contains("Amanita"))
        assertTrue(n.none { it.message.startsWith("No safety information") })
        assertTrue(n.indexOf(g) < n.indexOfFirst { it.kind == NoticeKind.NO_SAFETY_DATA })
    }

    @Test fun alternativeWithoutRecordStillFlaggedThroughGenus() {
        val o = RecognitionOutcome.Identified(Candidate(id("acer_saccharum"), 0.7f), MatchStrength.POSSIBLE_MATCH, listOf(Candidate(id("amanita_ocreata"), 0.1f)))
        assertTrue(NoticeKind.DANGEROUS_CANDIDATE_POSSIBLE in kinds(advisor.forOutcome(o)))
    }

    @Test fun genusLevelAnswerShowsGenusHazards() {
        val o = RecognitionOutcome.GroupLevel(Fixtures.taxonomy.taxon(id("amanita"))!!, listOf(Candidate(id("amanita_ocreata"), 0.4f)))
        val n = advisor.forOutcome(o)
        assertTrue(n.any { it.kind == NoticeKind.GROUP_HAZARD && it.level == NoticeLevel.CRITICAL })
        assertTrue(NoticeKind.WILD_MUSHROOM in kinds(n))
    }

    @Test fun qualityAnalyzerFlagsSyntheticDefects() {
        val q = ImageQualityAnalyzer()
        assertTrue(q.analyze(Fixtures.checkerboard()).usable)
        assertTrue(QualityIssue.TOO_DARK in q.analyze(Fixtures.flat(rgb = 0x0A0A0A)).issues)
        assertTrue(QualityIssue.TOO_BRIGHT in q.analyze(Fixtures.flat(rgb = 0xFEFEFE)).issues)
        val flat = q.analyze(Fixtures.flat())
        assertTrue(QualityIssue.TOO_BLURRY in flat.issues && QualityIssue.LOW_CONTRAST in flat.issues)
        assertTrue(QualityIssue.TOO_SMALL in q.analyze(Fixtures.checkerboard(120, 400)).issues)
    }

    @Test fun plantDoctorIsExplicitlyUnavailable() {
        assertFalse(UnavailablePlantDoctor.available)
        assertTrue(UnavailablePlantDoctor.diagnose(null, emptyList(), emptyList()) is DiagnosisOutcome.Unavailable)
    }

    @Test fun databaseCompatibility() {
        assertNull(Compatibility.checkDatabase(DatabaseInfo(1, "x", "x")))
        assertNotNull(Compatibility.checkDatabase(DatabaseInfo(2, "x", "x")))
    }

    @Test fun journalStorePersistsAndOrders() {
        val s = InMemoryJournalStore()
        val a = s.add(JournalEntry(createdAtEpochMs = 1, title = "A", taxonId = null, outcomeKind = "inconclusive", photoFile = null, modelVersion = null, dataVersion = "1"))
        s.add(JournalEntry(createdAtEpochMs = 2, title = "B", taxonId = id("daucus_carota"), outcomeKind = "identified", photoFile = "p.jpg", modelVersion = "m", dataVersion = "1"))
        assertEquals(listOf("B", "A"), s.list().map { it.title })
        assertTrue(s.delete(a))
        assertEquals(1, s.list().size)
    }
}
