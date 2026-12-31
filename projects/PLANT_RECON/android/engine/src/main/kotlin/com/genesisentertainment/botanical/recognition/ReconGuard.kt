package com.genesisentertainment.botanical.recognition

import com.genesisentertainment.botanical.safety.*
import com.genesisentertainment.botanical.taxonomy.*

/**
 * Internal candidate evidence from a checked model and its exact label map.
 * Construct using independently evaluated thresholds, never UI percentages.
 * Safety specialists may use a different label map. Their outputs are NOT fused as probabilities.
 */
class GuardEvidence private constructor(
    val candidates: List<Candidate>,
    val aggregateHazardAlert: Boolean = false,
    /** A calibrated danger check decides by itself whether a harmless name must be kept back. Null: it has no such threshold. */
    internal val hold: Boolean? = null,
) {
    internal fun filter(allowed: (TaxonId) -> Boolean) = GuardEvidence(candidates.filter { allowed(it.taxonId) }, aggregateHazardAlert, hold)

    companion object {
        /** Aggregate alert has no calibrated species identity. Never invent one. */
        fun fromAggregateHazardAlert(alert: Boolean) = GuardEvidence(emptyList(), alert)

        /** Danger check with the dangerous species that hold a real share of the probability, if any. */
        internal fun fromDangerCheck(suspects: List<Candidate>, alert: Boolean, hold: Boolean) = GuardEvidence(suspects, alert, hold)

        internal fun merge(inputs: List<GuardEvidence>): GuardEvidence? = if (inputs.isEmpty()) null else
            GuardEvidence(inputs.flatMap { it.candidates }.groupBy { it.taxonId }.values.map { cs -> cs.maxBy { it.rawScore } }
                .sortedByDescending { it.rawScore }, inputs.any { it.aggregateHazardAlert },
                inputs.mapNotNull { it.hold }.takeIf { it.size == inputs.size }?.any { it })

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
    /** The danger check does not back this harmless name, so it is only a possible match with a warning. */
    val withheldSpecies: Boolean,
)

/**
 * Recon Guard: conservative, offline adjudication beside the current recognizer.
 * Does not change model assets, calibrated fusion weights, or label maps.
 * A specialist can only flag hazards or lower a name to a possible match, never promote one. The name always stays.
 * An absent or silent specialist is not evidence of safety.
 * Only seriously dangerous species compete with a name. Milder hazards are shown with their own species.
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
        // A runner-up with a negligible share is shown to compare, but only the danger check can raise an alarm for it.
        val existing = if (baseline is RecognitionOutcome.Identified) {
            listOf(baseline.primary) + baseline.alternatives.filter { it.rawScore >= baseline.strength.warningShare }
        } else baseline.matches
        // Never override organism rejection, insufficient images, missing model or unsupported status.
        val eligible = baseline is RecognitionOutcome.Identified ||
            baseline is RecognitionOutcome.GroupLevel || baseline is RecognitionOutcome.Inconclusive
        if (!eligible) {
            val notices = advisor.forOutcome(baseline).toMutableList()
            // The aggregate warning can coexist with rejection, but cannot name a species.
            val conflictingSignal = (baseline is RecognitionOutcome.NotAPlant || baseline is RecognitionOutcome.Unsupported) &&
                specialistEvidence?.aggregateHazardAlert == true
            if (conflictingSignal) notices += SafetyNotice(NoticeLevel.WARNING, NoticeKind.POSSIBLE_HAZARD,
                "No plant was recognized, but this could be a possible hazard. Don't touch or eat it.")
            if (baseline !is RecognitionOutcome.NotAPlant || conflictingSignal) {
                notices += generalCaution()
            }
            return GuardResult(baseline, ordered(notices), specialistState, false)
        }
        val rawCandidates = (existing + listOfNotNull(primaryEvidence, supportEvidence, specialistEvidence)
            .flatMap { it.candidates })
            .distinctBy { it.taxonId }
        // A recognition class missing from the encyclopedia cannot inherit a catalog warning.
        // Treat that gap as uncertain rather than dropping the candidate silently.
        val (missingCatalog, all) = rawCandidates.partition { taxonomy.taxon(it.taxonId) == null }
        val dangerous = all.associate { it.taxonId to advisor.forCandidate(it) }
        val listed = existing.map { it.taxonId }.toSet()
        val hazards = all.filter { it.taxonId !in listed }.flatMap { dangerous.getValue(it.taxonId) } +
            missingCatalog.map { candidate ->
                SafetyNotice(
                    NoticeLevel.WARNING, NoticeKind.NO_SAFETY_DATA,
                    "No encyclopedia safety record is available for ${candidate.taxonId.value}. Missing information does not mean it is safe.",
                    candidate.taxonId,
                )
            }
        val named = when (baseline) {
            is RecognitionOutcome.Identified -> baseline.primary
            is RecognitionOutcome.GroupLevel -> baseline.contributors.firstOrNull()
            else -> null
        }
        // Do not compare numeric scores across models, or put a new species into the
        // recognition result from a safety-only model. Withholding is deliberately conservative.
        val aggregateAlert = specialistEvidence?.aggregateHazardAlert == true
        val withheld = named != null && (specialistEvidence?.hold ?: (dangerous[named.taxonId].isNullOrEmpty() &&
            (aggregateAlert || (all + missingCatalog).any { it.taxonId != named.taxonId && dangerous[it.taxonId]?.isEmpty() != true })))
        val outcome = when {
            !withheld -> baseline
            baseline is RecognitionOutcome.Identified -> baseline.copy(strength = MatchStrength.POSSIBLE_MATCH)
            else -> RecognitionOutcome.Inconclusive(existing)
        }
        // Naming a dangerous plant already says more than the general alarm does.
        val aggregateNotices = if (aggregateAlert && (withheld || named == null || dangerous[named.taxonId].isNullOrEmpty()))
            listOf(SafetyNotice(NoticeLevel.WARNING, NoticeKind.POSSIBLE_HAZARD,
                "The photo model detected a possible hazard: a risk signal, not a confirmed toxic plant. Don't touch or eat it.")) else emptyList()
        val notices = advisor.forOutcome(outcome) + hazards + aggregateNotices +
            generalCaution() + if (withheld) listOf(SafetyNotice(
                NoticeLevel.WARNING, NoticeKind.POSSIBLE_HAZARD,
                if (aggregateAlert) "The photo model detected a possible hazard and cannot rule out a dangerous plant. Don't touch or eat it."
                else "The available safety records or candidate information do not rule out a dangerous plant. This is not a confirmed toxicity finding. Don't touch or eat it.",
            )) else emptyList()
        return GuardResult(outcome, ordered(notices), specialistState, withheld)
    }

    private fun generalCaution() = SafetyNotice(NoticeLevel.CAUTION,
        NoticeKind.DO_NOT_CONSUME_ON_APP_ID,
        "Do not eat, touch or use a specimen as medicine based on Plant Recon.")

    private fun ordered(notices: List<SafetyNotice>) = notices.distinctBy {
        Triple(it.kind, it.relatedTaxon, it.message)
    }.sortedBy { it.level.ordinal }
}

/** Thresholds belong to the exact primary, support and label assets, not a generic model family. */
data class GuardThresholds(
    val modelSha256: String, val labelsSha256: String, val supportSha256: String?,
    val primaryMinimum: Float, val supportMinimum: Float?,
    val validationEvidence: String,
) {
    init {
        require(primaryMinimum.isFinite() && primaryMinimum > 0f && primaryMinimum <= 1f)
        require(supportMinimum == null || (supportMinimum.isFinite() && supportMinimum > 0f && supportMinimum <= 1f))
        require((supportMinimum == null) == (supportSha256 == null))
        require(validationEvidence.isNotBlank())
    }
    internal fun matches(m: LoadedModel) = m.manifest.modelSha256 == modelSha256 &&
        m.manifest.labelMapSha256 == labelsSha256 && m.support?.spec?.sha256 == supportSha256
}

data class ScanGuardEvidence(val primary: GuardEvidence?, val support: GuardEvidence?,
    val sharedHazard: GuardEvidence? = null, val sharedState: SpecialistState = SpecialistState.NOT_INSTALLED) {
    companion object {
        internal fun merge(inputs: List<ScanGuardEvidence>): ScanGuardEvidence? =
            if (inputs.isEmpty()) null else ScanGuardEvidence(
                GuardEvidence.merge(inputs.mapNotNull { it.primary }),
                GuardEvidence.merge(inputs.mapNotNull { it.support }),
                GuardEvidence.merge(inputs.mapNotNull { it.sharedHazard }),
                when {
                    inputs.any { it.sharedState == SpecialistState.UNAVAILABLE } -> SpecialistState.UNAVAILABLE
                    inputs.any { it.sharedState == SpecialistState.EVALUATED } -> SpecialistState.EVALUATED
                    else -> SpecialistState.NOT_INSTALLED
                },
            )
    }
}

/** One scanner; an optional safety specialist can be plugged in without changing the UI. */
fun interface GuardSpecialist {
    fun evaluate(images: List<com.genesisentertainment.botanical.evidence.EvidenceImage>): GuardEvidence
}

class GuardedRecognizer(
    private val delegate: BotanicalRecognizer,
    private val guard: ReconGuard,
    private val specialist: GuardSpecialist? = null,
) : BotanicalRecognizer {
    override val modelInfo get() = delegate.modelInfo
    override val unavailable get() = delegate.unavailable
    override fun quickScan(image: com.genesisentertainment.botanical.evidence.EvidenceImage,
                           regionCode: String?, location: GeoPoint?): ScanReport =
        inspect(delegate.quickScan(image, regionCode, location), listOf(image))

    override fun deepScan(bundle: com.genesisentertainment.botanical.evidence.EvidenceBundle): ScanReport =
        inspect(delegate.deepScan(bundle), bundle.images)

    private fun inspect(report: ScanReport, images: List<com.genesisentertainment.botanical.evidence.EvidenceImage>): ScanReport {
        val eligible = report.outcome is RecognitionOutcome.Identified ||
            report.outcome is RecognitionOutcome.GroupLevel ||
            (report.outcome is RecognitionOutcome.Inconclusive && report.outcome.possibilities.isNotEmpty())
        // The specialist must not run on rejected or insufficient evidence. Deep scans require
        // every photo to be usable; partial specialist evidence is deliberately withheld.
        val usable = eligible && report.quality.size == images.size && report.quality.all { it.usable }
        val extra = if (usable) specialist?.let { adapter -> runCatching { adapter.evaluate(images) }.getOrNull() } else null
        val evidence = report.guardEvidence
        // Keep any positive shared alert, even if a different usable view failed the head.
        // A failed view with no positive alert must remain explicitly unavailable.
        val shared = evidence?.sharedHazard
        val combined = GuardEvidence.merge(listOfNotNull(shared, extra))
        val failed = evidence?.sharedState == SpecialistState.UNAVAILABLE || (specialist != null && extra == null)
        val usableEvidence = if (failed && combined?.aggregateHazardAlert != true && combined?.candidates.isNullOrEmpty()) null else combined
        val state = when {
            usableEvidence != null -> SpecialistState.EVALUATED
            failed -> SpecialistState.UNAVAILABLE
            else -> SpecialistState.NOT_INSTALLED
        }
        val result = guard.inspect(report.outcome, evidence?.primary, evidence?.support, usableEvidence, state)
        return report.copy(outcome = result.outcome, guardNotices = result.notices,
            guardEvidence = null, guardHazardSignal = combined?.aggregateHazardAlert == true)
    }
}
