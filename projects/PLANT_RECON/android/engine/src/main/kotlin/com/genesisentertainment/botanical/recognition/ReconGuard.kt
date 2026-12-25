package com.genesisentertainment.botanical.recognition

import com.genesisentertainment.botanical.safety.*
import com.genesisentertainment.botanical.taxonomy.*

/**
 * Internal candidate evidence from a checked model and its exact label map.
 * Construct using independently evaluated thresholds, never UI percentages.
 * Safety specialists may use a different label map. Their outputs are NOT fused as probabilities.
 */
class GuardEvidence private constructor(val candidates: List<Candidate>, val aggregateHazardAlert: Boolean = false) {
    internal fun filter(allowed: (TaxonId) -> Boolean) = GuardEvidence(candidates.filter { allowed(it.taxonId) }, aggregateHazardAlert)

    companion object {
        /** Aggregate alert has no calibrated species identity. Never invent one. */
        fun fromAggregateHazardAlert(alert: Boolean) = GuardEvidence(emptyList(), alert)

        /** Danger check with the dangerous species that hold a real share of the probability, if any. */
        internal fun fromDangerCheck(suspects: List<Candidate>, alert: Boolean) = GuardEvidence(suspects, alert)

        internal fun merge(inputs: List<GuardEvidence>): GuardEvidence? = if (inputs.isEmpty()) null else
            GuardEvidence(inputs.flatMap { it.candidates }.groupBy { it.taxonId }.values.map { cs -> cs.maxBy { it.rawScore } }
                .sortedByDescending { it.rawScore }, inputs.any { it.aggregateHazardAlert })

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
            // The aggregate warning can coexist with rejection, but cannot name a species.
            val conflictingSignal = (baseline is RecognitionOutcome.NotAPlant || baseline is RecognitionOutcome.Unsupported) &&
                specialistEvidence?.aggregateHazardAlert == true
            if (conflictingSignal) notices += SafetyNotice(NoticeLevel.WARNING, NoticeKind.UNCERTAIN_IDENTIFICATION,
                "The image could not be identified, but the research safety check detected a possible hazard. Avoid touching or eating it. Take another photo from a safe distance.")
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
        // Cache only within this scan: no stale catalog data or retained photos.
        val (missingCatalog, all) = rawCandidates.partition { taxonomy.taxon(it.taxonId) == null }
        val hazardByTaxon = all.associate { it.taxonId to hazardNotices(it.taxonId) }
        val hazards = all.flatMap { candidate -> hazardByTaxon.getValue(candidate.taxonId) } +
            missingCatalog.map { candidate ->
                SafetyNotice(
                    NoticeLevel.WARNING, NoticeKind.NO_SAFETY_DATA,
                    "No encyclopedia safety record is available for ${candidate.taxonId.value}. Missing information does not mean it is safe.",
                    candidate.taxonId,
                )
            }
        val identified = baseline as? RecognitionOutcome.Identified
        val conflictingHazards = all.filter { it.taxonId != identified?.primary?.taxonId &&
            hazardByTaxon.getValue(it.taxonId).isNotEmpty() } +
            missingCatalog.filter { it.taxonId != identified?.primary?.taxonId }
        // Do not compare numeric scores across models, or put a new species into the
        // recognition result from a safety-only model. Withholding is deliberately conservative.
        val aggregateAlert = specialistEvidence?.aggregateHazardAlert == true
        val withheld = identified != null && (conflictingHazards.isNotEmpty() ||
            (aggregateAlert && hazardByTaxon[identified.primary.taxonId].orEmpty().isEmpty()))
        val outcome = if (withheld && identified != null)
            RecognitionOutcome.Inconclusive(listOf(identified.primary) + identified.alternatives)
        else baseline
        val aggregateNotices = if (aggregateAlert) listOf(SafetyNotice(NoticeLevel.WARNING,
            NoticeKind.UNCERTAIN_IDENTIFICATION,
            "Research safety check detected a possible hazard but cannot confirm which plant it is. Avoid touching or eating it.")) else emptyList()
        val notices = advisor.forOutcome(outcome) + hazards + aggregateNotices +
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
