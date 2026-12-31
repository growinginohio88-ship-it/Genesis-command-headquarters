package com.genesisentertainment.botanical

import com.genesisentertainment.botanical.Fixtures.id
import com.genesisentertainment.botanical.recognition.*
import com.genesisentertainment.botanical.safety.NoticeKind
import com.genesisentertainment.botanical.taxonomy.LabelMap
import org.junit.Assert.*
import org.junit.Test

class ReconGuardTest {
    private val guard = ReconGuard(Fixtures.taxonomy, Fixtures.safety)
    private val labels = LabelMap.parse(Fixtures.LABELS)
    private val carrot = RecognitionOutcome.Identified(Candidate(id("daucus_carota"), .85f),
        MatchStrength.CLOSE_MATCH, emptyList())
    private val dandelion = RecognitionOutcome.Identified(Candidate(id("taraxacum_officinale"), .9f),
        MatchStrength.CLOSE_MATCH, emptyList())
    private fun hemlock() = GuardEvidence.fromScores(floatArrayOf(.65f,.15f,.03f,.03f,.04f,.05f,.05f), labels, .2f)

    @Test fun retainsExistingResultWithoutNewEvidence() {
        val result = guard.inspect(dandelion)
        assertEquals(dandelion, result.outcome)
        assertFalse(result.withheldSpecies)
        assertEquals(SpecialistState.NOT_INSTALLED, result.specialistState)
        assertTrue(result.notices.any { it.kind == NoticeKind.DO_NOT_CONSUME_ON_APP_ID })
    }

    @Test fun hazardousSupportEvidenceCanWithholdWrongSpecies() {
        val result = guard.inspect(carrot, supportEvidence = hemlock())
        assertTrue(result.withheldSpecies)
        assertTrue(result.notices.any {
            it.relatedTaxon == id("conium_maculatum") &&
                it.kind == NoticeKind.DANGEROUS_CANDIDATE_POSSIBLE
        })
        assertEquals(carrot.copy(strength = MatchStrength.POSSIBLE_MATCH), result.outcome)
    }

    @Test fun specialistCannotPromoteAnUncertainResult() {
        val baseline = RecognitionOutcome.Inconclusive(emptyList())
        val result = guard.inspect(baseline, specialistEvidence = hemlock(),
            specialistState = SpecialistState.EVALUATED)
        assertEquals(baseline, result.outcome)
        assertTrue(result.notices.any { it.relatedTaxon == id("conium_maculatum") })
    }

    @Test fun neverOverridesRejectionOrUnavailableModel() {
        val states = listOf(RecognitionOutcome.NotAPlant, RecognitionOutcome.Unsupported,
            RecognitionOutcome.ModelUnavailable(UnavailableReason.NO_MODEL_INSTALLED, "missing"))
        for (baseline in states) {
            val result = guard.inspect(baseline, specialistEvidence = hemlock(),
                specialistState = SpecialistState.EVALUATED)
            assertEquals(baseline, result.outcome)
            assertFalse(result.withheldSpecies)
            assertTrue(result.notices.none { it.relatedTaxon != null })
        }
    }

    @Test fun specialistFailureDoesNotImplySafety() {
        val result = guard.inspect(dandelion, specialistState = SpecialistState.UNAVAILABLE)
        assertEquals(dandelion, result.outcome)
        assertTrue(result.notices.any { it.kind == NoticeKind.DO_NOT_CONSUME_ON_APP_ID })
    }

    @Test fun rejectsInvalidVectorsAndMissingSpecialistEvidence() {
        val invalid = listOf(floatArrayOf(Float.NaN,0f,0f,0f,0f,0f,1f),
            floatArrayOf(.9f,.9f,0f,0f,0f,0f,0f), floatArrayOf(1f))
        for (scores in invalid) {
            assertTrue(runCatching { GuardEvidence.fromScores(scores, labels, .2f) }.isFailure)
        }
        assertTrue(runCatching { guard.inspect(carrot, specialistState = SpecialistState.EVALUATED) }.isFailure)
    }

    @Test fun pairedEvaluationSeparatesCorrectnessFromAbstention() {
        val e = GuardEvaluation()
        e.add(id("conium_maculatum"), GuardEvaluation.TruthKind.SUPPORTED, true, carrot,
            guard.inspect(carrot, supportEvidence = hemlock()))
        e.add(id("taraxacum_officinale"), GuardEvaluation.TruthKind.SUPPORTED, false, dandelion,
            guard.inspect(dandelion))
        e.add(null, GuardEvaluation.TruthKind.NON_TARGET, false, RecognitionOutcome.NotAPlant,
            guard.inspect(RecognitionOutcome.NotAPlant))
        assertEquals(.5, e.baseline.overallAccuracy!!, .0001)
        assertEquals(.5, e.guarded.overallAccuracy!!, .0001)
        assertEquals(.5, e.baseline.acceptedAccuracy!!, .0001)
        assertEquals(1.0, e.guarded.acceptedAccuracy!!, .0001)
        assertEquals(1.0, e.baseline.dangerousWrongIdRate!!, .0001)
        assertEquals(0.0, e.guarded.dangerousWrongIdRate!!, .0001)
        assertTrue(e.guarded.coverage!! < e.baseline.coverage!!)
        assertNull(e.guarded.unsupportedFalseIdRate)
    }

    @Test fun scannerCapturesHazardEvidenceBeforeCandidateTruncationWithoutExtraInference() {
        val (factory, made) = Fixtures.factory(floatArrayOf(.05f, .01f, .01f, 0f, .90f, .02f, .01f))
        val load = ModelLoader.load(Fixtures.assets(), Fixtures.taxonomy, Fixtures.db, factory)
        val manifest = (load as ModelLoadResult.Ready).model.manifest
        val thresholds = GuardThresholds(manifest.modelSha256, manifest.labelMapSha256, null,
            .04f, null, "synthetic test only")
        val delegate = EngineRecognizer.create(load, Fixtures.taxonomy, guardThresholds = thresholds)
        val scanner = GuardedRecognizer(delegate, guard)
        val report = scanner.quickScan(com.genesisentertainment.botanical.evidence.EvidenceImage(Fixtures.checkerboard()))
        assertEquals(MatchStrength.POSSIBLE_MATCH, (report.outcome as RecognitionOutcome.Identified).strength)
        assertTrue(report.guardNotices!!.any { it.relatedTaxon == id("conium_maculatum") })
        assertEquals(1, made()!!.calls)
        assertNull(report.guardEvidence)
    }

    @Test fun staleThresholdIdentityNeverEnablesRawEvidence() {
        val (factory, _) = Fixtures.factory(floatArrayOf(.05f, .01f, .01f, 0f, .90f, .02f, .01f))
        val load = ModelLoader.load(Fixtures.assets(), Fixtures.taxonomy, Fixtures.db, factory)
        val manifest = (load as ModelLoadResult.Ready).model.manifest
        val thresholds = GuardThresholds("0".repeat(64), manifest.labelMapSha256, null, .04f, null, "synthetic")
        val report = EngineRecognizer.create(load, Fixtures.taxonomy, guardThresholds = thresholds)
            .quickScan(com.genesisentertainment.botanical.evidence.EvidenceImage(Fixtures.checkerboard()))
        assertNull(report.guardEvidence)
        assertTrue(report.outcome is RecognitionOutcome.Identified)
    }

    @Test fun specialistIsNotRunOnRejectedOrLowQualityScan() {
        val (factory, _) = Fixtures.factory(floatArrayOf(0f,0f,0f,0f,0f,1f,0f))
        val load = ModelLoader.load(Fixtures.assets(), Fixtures.taxonomy, Fixtures.db, factory)
        var calls = 0
        val scanner = GuardedRecognizer(EngineRecognizer.create(load, Fixtures.taxonomy), guard,
            GuardSpecialist { calls++; hemlock() })
        val rejected = scanner.quickScan(com.genesisentertainment.botanical.evidence.EvidenceImage(Fixtures.checkerboard()))
        assertEquals(RecognitionOutcome.NotAPlant, rejected.outcome)
        val low = scanner.quickScan(com.genesisentertainment.botanical.evidence.EvidenceImage(Fixtures.flat(rgb=0x050505)))
        assertTrue(low.outcome is RecognitionOutcome.InsufficientEvidence)
        assertEquals(0, calls)
    }

    @Test fun aggregateHazardAlertWithholdsUnsupportedSpeciesClaimWithoutInventingAnId() {
        val result = guard.inspect(dandelion,
            specialistEvidence = GuardEvidence.fromAggregateHazardAlert(true),
            specialistState = SpecialistState.EVALUATED)
        assertTrue(result.withheldSpecies)
        assertTrue(result.notices.any { it.relatedTaxon == null && it.message.contains("possible hazard") })
        assertEquals(dandelion.copy(strength = MatchStrength.POSSIBLE_MATCH), result.outcome)
    }

    @Test fun absentAggregateAlertCannotEstablishSafety() {
        val result = guard.inspect(dandelion,
            specialistEvidence = GuardEvidence.fromAggregateHazardAlert(false),
            specialistState = SpecialistState.EVALUATED)
        assertEquals(dandelion, result.outcome)
        assertTrue(result.notices.any { it.kind == NoticeKind.DO_NOT_CONSUME_ON_APP_ID })
    }

    @Test fun aggregateAlertSurvivesUnsupportedWithoutInventingAnIdentity() {
        val result = guard.inspect(RecognitionOutcome.Unsupported,
            specialistEvidence = GuardEvidence.fromAggregateHazardAlert(true),
            specialistState = SpecialistState.EVALUATED)
        assertEquals(RecognitionOutcome.Unsupported, result.outcome)
        assertFalse(result.withheldSpecies)
        assertTrue(result.notices.any { it.message.contains("possible hazard") && it.relatedTaxon == null })
        assertTrue(result.notices.none { it.relatedTaxon != null })
    }

    @Test fun uncertainGateAlertCannotPromoteSpecies() {
        val unknown = RecognitionOutcome.Inconclusive(emptyList())
        val result = guard.inspect(unknown,
            specialistEvidence = GuardEvidence.fromAggregateHazardAlert(true),
            specialistState = SpecialistState.EVALUATED)
        assertEquals(unknown, result.outcome)
        assertTrue(result.notices.any { it.message.contains("possible hazard") })
    }

    @Test fun clearNonTargetRemainsRejectedButKeepsAggregateCaution() {
        val result = guard.inspect(RecognitionOutcome.NotAPlant,
            specialistEvidence = GuardEvidence.fromAggregateHazardAlert(true),
            specialistState = SpecialistState.EVALUATED)
        assertEquals(RecognitionOutcome.NotAPlant, result.outcome)
        assertTrue(result.notices.any { it.message.contains("possible hazard") && it.relatedTaxon == null })
        assertTrue(result.notices.none { it.relatedTaxon != null })
    }

    @Test fun missingCatalogSafetyIsUncertainNotSafe() {
        val missing = RecognitionOutcome.Identified(
            Candidate(id("lepiota_subincarnata"), .91f), MatchStrength.CLOSE_MATCH, emptyList())
        val result = guard.inspect(missing)
        assertTrue(result.notices.any {
            it.kind == NoticeKind.NO_SAFETY_DATA && it.relatedTaxon == id("lepiota_subincarnata")
        })
        assertTrue(result.notices.any { it.kind == NoticeKind.DO_NOT_CONSUME_ON_APP_ID })
        // SafetyAdvisor explicitly says it CANNOT tell whether anything is safe to eat.
        // A substring check also rejects that required caution, so verify its meaning directly.
        assertTrue(result.notices.any {
            it.kind == NoticeKind.NO_SAFETY_DATA &&
                it.message.contains("Missing information does not mean it is safe.")
        })
        assertTrue(result.notices.any {
            it.kind == NoticeKind.DO_NOT_CONSUME_ON_APP_ID &&
                it.message.contains("Do not eat, touch or use a specimen")
        })
        assertTrue(result.notices.none {
            it.message.contains("safe to eat", ignoreCase = true) &&
                !it.message.contains("cannot tell", ignoreCase = true) &&
                !it.message.contains("does not mean", ignoreCase = true)
        })
    }

    private fun check(alert: Boolean, hold: Boolean, vararg suspects: Candidate) = GuardEvidence.fromDangerCheck(suspects.toList(), alert, hold)

    @Test fun calibratedCheckWarnsBesideANameAndHoldsItOnlyWhenTold() {
        val hemlock = Candidate(id("conium_maculatum"), .06f)
        val warned = guard.inspect(carrot, specialistEvidence = check(true, false, hemlock), specialistState = SpecialistState.EVALUATED)
        assertEquals(carrot, warned.outcome)
        assertTrue(warned.notices.any { it.relatedTaxon == hemlock.taxonId && it.kind == NoticeKind.DANGEROUS_CANDIDATE_POSSIBLE })
        assertTrue(warned.notices.any { it.message.contains("possible hazard") })
        val held = guard.inspect(carrot, specialistEvidence = check(true, true, hemlock), specialistState = SpecialistState.EVALUATED)
        assertTrue(held.withheldSpecies)
        assertEquals(carrot.copy(strength = MatchStrength.POSSIBLE_MATCH), held.outcome)
    }

    @Test fun dangerousNameIsNotBlurredByItsOwnAlarm() {
        val named = RecognitionOutcome.Identified(Candidate(id("conium_maculatum"), .95f), MatchStrength.CLOSE_MATCH, emptyList())
        val result = guard.inspect(named, specialistEvidence = check(true, false, named.primary), specialistState = SpecialistState.EVALUATED)
        assertEquals(named, result.outcome)
        assertTrue(result.notices.any { it.kind == NoticeKind.DOCUMENTED_HAZARD && it.relatedTaxon == named.primary.taxonId })
        assertTrue(result.notices.none { it.kind == NoticeKind.POSSIBLE_HAZARD })
    }

    @Test fun aRunnerUpWithANegligibleShareStillWarnsWhenTheDangerCheckNamesIt() {
        val hemlock = Candidate(id("conium_maculatum"), .004f)
        val listed = carrot.copy(alternatives = listOf(hemlock))
        fun warns(evidence: GuardEvidence) = guard.inspect(listed, specialistEvidence = evidence, specialistState = SpecialistState.EVALUATED)
            .notices.any { it.kind == NoticeKind.DANGEROUS_CANDIDATE_POSSIBLE && it.relatedTaxon == hemlock.taxonId }
        assertFalse(warns(check(false, false)))
        assertTrue(warns(check(true, false, hemlock.copy(rawScore = .06f))))
    }

    @Test fun strongAlarmAlsoHoldsAHarmlessGroup() {
        val group = RecognitionOutcome.GroupLevel(Fixtures.taxonomy.taxon(id("daucus"))!!, listOf(Candidate(id("daucus_carota"), .5f), Candidate(id("daucus_pusillus"), .4f)))
        val result = guard.inspect(group, specialistEvidence = check(true, true), specialistState = SpecialistState.EVALUATED)
        assertEquals(group.contributors, (result.outcome as RecognitionOutcome.Inconclusive).possibilities)
        assertEquals(group, guard.inspect(group, specialistEvidence = check(false, false), specialistState = SpecialistState.EVALUATED).outcome)
    }
}
