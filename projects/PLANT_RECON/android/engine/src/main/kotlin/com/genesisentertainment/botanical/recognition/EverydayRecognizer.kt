package com.genesisentertainment.botanical.recognition

import com.genesisentertainment.botanical.evidence.EvidenceBundle
import com.genesisentertainment.botanical.evidence.EvidenceImage
import com.genesisentertainment.botanical.evidence.ImageQualityAnalyzer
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
 * The 336 px recognizer. It names a species only above the tuned threshold, otherwise it offers up to five
 * possibilities. Recon Guard's danger check runs on every photo the network can read, including photos
 * the organism gate rejects, and its result always reaches [GuardedRecognizer].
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
        val clear = images.zip(checks).filter { it.second.usable }.map { it.first.image }
        // A repeat of the same shot is not independent evidence.
        val views = DeepFusion.distinctIndices(clear).map { clear[it] }
        fun report(o: RecognitionOutcome, evidence: ScanGuardEvidence? = null) =
            ScanReport(mode, o, checks, modelInfo, clock() - start, guardEvidence = evidence)
        if (views.isEmpty()) return report(RecognitionOutcome.InsufficientEvidence(checks.flatMap { it.issues }.filter { it.blocking }.toSet()))
        if (mode == ScanMode.DEEP && views.size < 2) return report(RecognitionOutcome.DeepScanUnavailable("Add at least two different, clear photos."))
        val readings = try {
            views.map { head.read(embedder.embed(it), location, month) }
        } catch (_: Exception) {
            return report(RecognitionOutcome.Inconclusive(emptyList()), ScanGuardEvidence(null, null, null, SpecialistState.UNAVAILABLE))
        }
        return report(decide(readings), guard(readings))
    }

    private fun candidate(i: Int, score: Float) = Candidate((labels.entries[i].target as LabelTarget.TaxonLabel).taxonId, score)

    private fun decide(readings: List<EverydayHead.Reading>): RecognitionOutcome {
        val n = head.speciesCount
        val kinds = readings.map { it.kind }
        if (kinds.all { it == OrganismKind.NON_TARGET }) return RecognitionOutcome.NotAPlant
        if (kinds.any { it == OrganismKind.NON_TARGET }) return RecognitionOutcome.Inconclusive(emptyList())
        val p = FloatArray(n + 2)
        for (r in readings) for (i in p.indices) p[i] += r.located[i] / readings.size
        val ranked = (0 until n).sortedByDescending { p[it] }.take(5)
        val top = ranked.first()
        val tops = readings.map { r -> (0 until n).maxByOrNull { r.located[it] }!! to r }
        // Two photos that each point firmly at a different species probably show two plants.
        val firm = tops.filter { (i, r) -> r.located[i] >= head.speciesMin }.map { it.first }.distinct()
        val sure = p[top] >= head.speciesMin && p[n] < head.unknownMax && p[n + 1] < head.nonPlantMax &&
            kinds.all { it == head.kindOf(top) } && firm.size <= 1
        if (sure) {
            return RecognitionOutcome.Identified(candidate(top, p[top]), MatchStrength.CLOSE_MATCH,
                ranked.drop(1).filter { p[it] >= ALTERNATIVE_MIN }.take(3).map { candidate(it, p[it]) })
        }
        if (p[n + 1] >= p[top] || kinds.all { it == OrganismKind.UNKNOWN } && p[top] < POSSIBILITY_MIN) return RecognitionOutcome.Inconclusive(emptyList())
        return RecognitionOutcome.Inconclusive(ranked.filter { p[it] >= POSSIBILITY_MIN }.map { candidate(it, p[it]) })
    }

    /** One photo above the danger threshold is enough; another photo can never cancel it. */
    private fun guard(readings: List<EverydayHead.Reading>): ScanGuardEvidence {
        val alarming = readings.filter { head.dangerScore(it) >= head.warnAt }
        val suspects = alarming.flatMap { r ->
            (0 until head.speciesCount).filter { head.isSevere(it) && maxOf(r.located[it], r.plain[it]) >= SUSPECT_MIN }
                .map { candidate(it, maxOf(r.located[it], r.plain[it])) }
        }.groupBy { it.taxonId }.values.map { same -> same.maxBy { it.rawScore } }.sortedByDescending { it.rawScore }.take(3)
        return ScanGuardEvidence(null, null, GuardEvidence.fromDangerCheck(suspects, alarming.isNotEmpty()), SpecialistState.EVALUATED)
    }

    companion object {
        /** Shown as "could also be" beside a named species. */
        const val ALTERNATIVE_MIN = .03f
        /** Shown in the list of possibilities when no species is named. */
        const val POSSIBILITY_MIN = .02f
        /** A dangerous species is named in the warning only when it holds a real share of the probability. */
        const val SUSPECT_MIN = .05f
    }
}
