package com.genesisentertainment.botanical.recognition

import com.genesisentertainment.botanical.evidence.EvidenceBundle
import com.genesisentertainment.botanical.evidence.EvidenceImage
import com.genesisentertainment.botanical.evidence.ImageQualityAnalyzer
import com.genesisentertainment.botanical.evidence.QualityIssue
import com.genesisentertainment.botanical.evidence.RgbImage
import com.genesisentertainment.botanical.taxonomy.LabelMap
import com.genesisentertainment.botanical.taxonomy.LabelTarget

/** Image network: one square photo in, a [EverydayHead.DIM]-number description out. */
interface PhotoEmbedder : AutoCloseable {
    val runtimeName: String
    fun embed(image: RgbImage): FloatArray
    override fun close() {}
}

/**
 * The 336 px recognizer. It always answers with its most likely species and the runners-up, each with its share of the
 * probability (owner decision, 2026-12-29). Above the tuned threshold the answer is a [MatchStrength.CLOSE_MATCH], below
 * it a [MatchStrength.POSSIBLE_MATCH]. Only a blank photo or one that clearly shows no plant gets no species. Recon Guard's
 * danger check runs on every photo the network can read, and its result always reaches [GuardedRecognizer].
 */
class EverydayRecognizer(
    private val embedder: PhotoEmbedder,
    private val head: EverydayHead,
    private val labels: LabelMap,
    override val modelInfo: ModelInfo,
    private val quality: ImageQualityAnalyzer = ImageQualityAnalyzer(),
    /** Current month (1 to 12), used offline to favour plants seen at this time of year. */
    private val month: () -> Int? = { null },
    private val clock: () -> Long = System::currentTimeMillis,
    /** Optional, separately validated head sharing the exact same image embedding. */
    private val nonPlantHead: MiniNonPlantHead? = null,
) : BotanicalRecognizer {
    override val unavailable: RecognitionOutcome.ModelUnavailable? = null

    init {
        require(labels.size == head.speciesCount + 2) { "label map does not match the model" }
        require((0 until head.speciesCount).all { labels.entries[it].index == it && labels.entries[it].target is LabelTarget.TaxonLabel }) { "label map order" }
    }

    override fun quickScan(image: EvidenceImage, regionCode: String?, location: GeoPoint?): ScanReport =
        scan(ScanMode.QUICK, listOf(image), location, month())

    override fun deepScan(bundle: EvidenceBundle): ScanReport {
        val c = bundle.context
        val where = c.latitude?.let { lat -> c.longitude?.let { lon -> GeoPoint(lat, lon) } }
        return scan(ScanMode.DEEP, bundle.images, where, c.month ?: month())
    }

    private fun scan(mode: ScanMode, images: List<EvidenceImage>, location: GeoPoint?, month: Int?): ScanReport {
        val start = clock()
        val checks = images.map { quality.analyze(it.image) }
        // A poor photo still gets an answer when there is no better one. A blank one, such as a covered lens, does not.
        val sharp = images.zip(checks).filter { it.second.usable }.map { it.first.image }
        // Even a blurry view may carry danger evidence. Rank sharp views first, but evaluate every nonblank view.
        val clear = sharp + images.zip(checks).filter { !it.second.usable && QualityIssue.LOW_CONTRAST !in it.second.issues }.map { it.first.image }
        // A repeat of the same shot is not independent evidence.
        val views = DeepFusion.distinctIndices(clear).map { clear[it] }
        fun report(o: RecognitionOutcome, evidence: ScanGuardEvidence? = null) =
            ScanReport(mode, o, checks, modelInfo, clock() - start, guardEvidence = evidence)
        if (views.isEmpty()) return report(RecognitionOutcome.InsufficientEvidence(checks.flatMap { it.issues }.filter { it.blocking }.toSet()))
        // One failed view must not discard a successful view's danger signal. A partial
        // scan may suggest a species, but cannot promote it to a close match.
        val readings = views.mapNotNull { view ->
            try {
                val embedding = embedder.embed(view)
                val reading = head.read(embedding, location, month)
                // Never let an auxiliary failure erase the original reading or its hazard evidence.
                val auxiliary = nonPlantHead?.let { model ->
                    runCatching { model.shouldReject(embedding, head.warns(reading) || head.holdsBack(reading)) }.getOrNull()
                }
                ViewReading(reading, auxiliary, sharp.any { it === view })
            } catch (_: Exception) { null }
        }
        if (readings.isEmpty()) return report(RecognitionOutcome.Inconclusive(emptyList()),
            ScanGuardEvidence(null, null, null, SpecialistState.UNAVAILABLE))
        val incomplete = readings.size != views.size
        val auxiliaryFailed = nonPlantHead != null && readings.any { it.auxiliaryReject == null }
        val rankingViews = readings.filter { it.sharp }.ifEmpty { readings }
        val outcome = decideIntegrated(rankingViews, rankingViews.any { it.sharp } && !incomplete && !auxiliaryFailed)
        val evidence = guard(readings.map { it.primary }, outcome)
        return report(outcome, if (incomplete) evidence.copy(sharedState = SpecialistState.UNAVAILABLE) else evidence)
    }

    internal data class ViewReading(val primary: EverydayHead.Reading, val auxiliaryReject: Boolean?, val sharp: Boolean = true)

    /**
     * The shared-feature head can veto weak object-like views, but cannot overrule
     * an organism-gate botanical match or a positive danger signal. Disagreement lowers
     * confidence; auxiliary scores are never averaged into species probabilities.
     * Original readings always reach the separate hazard aggregation.
     */
    internal fun decideIntegrated(views: List<ViewReading>, sharp: Boolean): RecognitionOutcome {
        val retained = views.filter { view ->
            val r = view.primary
            val botanical = r.kind == OrganismKind.PLANT || r.kind == OrganismKind.FUNGUS_OR_LICHEN
            view.auxiliaryReject != true || botanical || head.warns(r) || head.holdsBack(r)
        }
        if (retained.isEmpty()) return RecognitionOutcome.NotAPlant
        return decide(retained.map { it.primary }, sharp && views.none { it.auxiliaryReject == true })
    }

    private fun candidate(i: Int, score: Float) = Candidate((labels.entries[i].target as LabelTarget.TaxonLabel).taxonId, score)

    internal fun decide(all: List<EverydayHead.Reading>, sharp: Boolean): RecognitionOutcome {
        val n = head.speciesCount
        // A view without a plant in it says nothing about which plant the other views show.
        val readings = all.filter { it.kind != OrganismKind.NON_TARGET && it.located[n + 1] < NOT_A_PLANT_MIN }.ifEmpty { all }
        val kinds = readings.map { it.kind }
        val p = FloatArray(n + 2)
        for (r in readings) for (i in p.indices) p[i] += r.located[i] / readings.size
        val ranked = (0 until n).sortedByDescending { p[it] }.take(5)
        val top = ranked.first()
        val nonPlant = p[n + 1]
        // The organism gate and species head are independent checks. A confident
        // non-target verdict must not be outvoted by a forced species ranking.
        // Mixed deep scans retain botanical views above, so an object beside a
        // real plant does not erase the plant's answer.
        if (kinds.all { it == OrganismKind.NON_TARGET } || nonPlant >= NOT_A_PLANT_MIN) {
            return RecognitionOutcome.NotAPlant
        }
        val tops = readings.map { r -> (0 until n).maxByOrNull { r.located[it] }!! to r }
        // Two photos that each point firmly at a different species probably show two plants.
        val firm = tops.filter { (i, r) -> r.located[i] >= head.speciesMin }.map { it.first }.distinct()
        val sure = sharp && readings.size == all.size && p[top] >= head.speciesMin && p[n] < head.unknownMax && nonPlant < head.nonPlantMax &&
            kinds.all { it == head.kindOf(top) } && firm.size <= 1
        val strength = if (sure) MatchStrength.CLOSE_MATCH else MatchStrength.POSSIBLE_MATCH
        // The runners-up are always there to compare. Any further species is kept only for its danger warning.
        val others = ranked.drop(1).take(if (sure) 3 else 4).filterIndexed { i, s -> i < SHOWN_ALTERNATIVES || p[s] >= strength.warningShare }
        return RecognitionOutcome.Identified(candidate(top, p[top]), strength, others.map { candidate(it, p[it]) })
    }

    /**
     * One photo above the danger threshold is enough; another photo can never cancel it. A lower-level alarm warns beside
     * the name; a strong one puts the danger warning above a harmless name. The name of a dangerous plant is itself the warning.
     */
    private fun guard(readings: List<EverydayHead.Reading>, outcome: RecognitionOutcome): ScanGuardEvidence {
        val named = outcome.matches.firstOrNull()?.taxonId
        val hold = readings.any(head::holdsBack) &&
            (0 until head.speciesCount).none { head.isSevere(it) && candidate(it, 0f).taxonId == named }
        val alarming = readings.filter(head::warns)
        val suspects = alarming.flatMap { r ->
            (0 until head.speciesCount).filter { head.isSevere(it) && maxOf(r.located[it], r.plain[it]) >= SUSPECT_MIN }
                .map { candidate(it, maxOf(r.located[it], r.plain[it])) }
        }.groupBy { it.taxonId }.values.map { same -> same.maxBy { it.rawScore } }.sortedByDescending { it.rawScore }.take(3)
        return ScanGuardEvidence(null, null, GuardEvidence.fromDangerCheck(suspects, alarming.isNotEmpty(), hold), SpecialistState.EVALUATED)
    }

    companion object {
        /** The second and third choices are part of every answer. */
        const val SHOWN_ALTERNATIVES = 2
        /** Reject when at least half the species head's probability belongs to non-plants. */
        const val NOT_A_PLANT_MIN = .5f
        /** A dangerous species is named in the warning only when it holds a real share of the probability. */
        const val SUSPECT_MIN = .05f
    }
}
