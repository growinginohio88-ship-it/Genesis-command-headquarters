package com.genesisentertainment.botanical.recognition

import com.genesisentertainment.botanical.evidence.EvidenceBundle
import com.genesisentertainment.botanical.evidence.EvidenceImage
import com.genesisentertainment.botanical.evidence.ImageQualityAnalyzer
import com.genesisentertainment.botanical.evidence.QualityIssue
import com.genesisentertainment.botanical.evidence.QualityReport
import com.genesisentertainment.botanical.evidence.RgbImage
import com.genesisentertainment.botanical.taxonomy.LabelTarget
import com.genesisentertainment.botanical.taxonomy.Rank
import com.genesisentertainment.botanical.taxonomy.Taxon
import com.genesisentertainment.botanical.taxonomy.TaxonId
import com.genesisentertainment.botanical.taxonomy.TaxonomyRepository
import kotlin.math.ceil
import kotlin.math.exp
import kotlin.math.floor
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt

enum class ScanMode { QUICK, DEEP }

/**
 * How firm an answer is. A dangerous runner-up is warned about once its share of the probability reaches [warningShare];
 * these are the shares the danger warnings were measured with (training/train_roster2.py, ALTERNATIVE and POSSIBILITY).
 */
enum class MatchStrength(val warningShare: Float) { CLOSE_MATCH(.03f), POSSIBLE_MATCH(.02f) }

enum class RegionNote { RECORDED_IN_REGION, NOT_RECORDED_IN_REGION, UNKNOWN }

data class Candidate(
    val taxonId: TaxonId,
    /** The model's probability for this species, 0 to 1, with its temperature fitted on held-out photos. */
    val rawScore: Float,
    val regionNote: RegionNote = RegionNote.UNKNOWN,
) {
    /** The chance as people read it. Never 100%, and never a bare zero for a plant that is listed. */
    val chance: String get() = (rawScore * 100).roundToInt().let { if (it < 1) "Under 1%" else "${min(it, 99)}%" }
}

sealed interface RecognitionOutcome {
    data class Identified(val primary: Candidate, val strength: MatchStrength, val alternatives: List<Candidate>) : RecognitionOutcome

    /** Species-level evidence was inadequate but a genus/family was strongly supported. */
    data class GroupLevel(val group: Taxon, val contributors: List<Candidate>) : RecognitionOutcome

    /** No result reached the identification bar; these are only things to compare against. */
    data class Inconclusive(val possibilities: List<Candidate>) : RecognitionOutcome

    data object NotAPlant : RecognitionOutcome

    /** The model's best class is something this dataset does not support. */
    data object Unsupported : RecognitionOutcome

    data class InsufficientEvidence(val issues: Set<QualityIssue>) : RecognitionOutcome

    data class ModelUnavailable(val reason: UnavailableReason, val detail: String) : RecognitionOutcome

    data class DeepScanUnavailable(val detail: String) : RecognitionOutcome
}

/** Only a close species-level match is a successful identification for monetization. */
val RecognitionOutcome.isAcceptedIdentification: Boolean get() =
    this is RecognitionOutcome.Identified && strength == MatchStrength.CLOSE_MATCH

/** Every plant an answer offers, most likely first. */
val RecognitionOutcome.matches: List<Candidate> get() = when (this) {
    is RecognitionOutcome.Identified -> listOf(primary) + alternatives
    is RecognitionOutcome.GroupLevel -> contributors
    is RecognitionOutcome.Inconclusive -> possibilities
    else -> emptyList()
}

data class ScanReport(
    val mode: ScanMode,
    val outcome: RecognitionOutcome,
    val quality: List<QualityReport>,
    val model: ModelInfo?,
    val inferenceMillis: Long?,
    /** Evidence that was received but is not yet used in scoring (e.g. manual traits). */
    val unusedEvidence: List<String> = emptyList(),
    /** Internal evidence for the danger check. */
    val guardEvidence: ScanGuardEvidence? = null,
    val guardNotices: List<com.genesisentertainment.botanical.safety.SafetyNotice>? = null,
    val guardHazardSignal: Boolean = false,
)

fun interface DistributionLookup {
    /** true = recorded, false = not recorded, null = no distribution data. */
    fun isRecorded(taxonId: TaxonId, regionCode: String): Boolean?
}

/** Stable recognition interface consumed by the app. */
interface BotanicalRecognizer {
    val modelInfo: ModelInfo?
    val unavailable: RecognitionOutcome.ModelUnavailable?
    fun quickScan(image: EvidenceImage, regionCode: String? = null, location: GeoPoint? = null): ScanReport
    fun deepScan(bundle: EvidenceBundle): ScanReport
}

object Preprocessor {
    /** Center-crop to the model aspect ratio, bilinear resize, scale to the manifest range. NHWC RGB. */
    fun toInput(image: RgbImage, manifest: ModelManifest): FloatArray {
        val tw = manifest.inputWidth
        val th = manifest.inputHeight
        val targetAspect = tw.toDouble() / th
        val srcAspect = image.width.toDouble() / image.height
        var cropW: Double
        var cropH: Double
        if (srcAspect > targetAspect) {
            cropH = image.height.toDouble(); cropW = cropH * targetAspect
        } else {
            cropW = image.width.toDouble(); cropH = cropW / targetAspect
        }
        cropW *= manifest.cropFraction.toDouble()
        cropH *= manifest.cropFraction.toDouble()
        val x0 = (image.width - cropW) / 2.0
        val y0 = (image.height - cropH) / 2.0
        val out = FloatArray(tw * th * 3)
        var o = 0
        val channels = intArrayOf(16, 8, 0)
        fun scaled(v: Double): Float = when (manifest.inputScaling) {
            InputScaling.ZERO_TO_ONE -> v.toFloat()
            InputScaling.MINUS_ONE_TO_ONE -> (v * 2.0 - 1.0).toFloat()
            InputScaling.ZERO_TO_255 -> (v * 255.0).toFloat()
        }
        val stepX = cropW / tw
        val stepY = cropH / th
        if (stepX >= 1.5 && stepY >= 1.5) {
            // Strong downscale: average each output pixel's source footprint (anti-aliased, like the
            // training pipeline's PIL resize) instead of point-sampling, which aliases fine leaf detail.
            for (y in 0 until th) {
                val ya = floor(y0 + y * stepY).toInt().coerceIn(0, image.height - 1)
                val yb = ceil(y0 + (y + 1) * stepY).toInt().coerceIn(ya + 1, image.height)
                for (x in 0 until tw) {
                    val xa = floor(x0 + x * stepX).toInt().coerceIn(0, image.width - 1)
                    val xb = ceil(x0 + (x + 1) * stepX).toInt().coerceIn(xa + 1, image.width)
                    var r = 0L; var g = 0L; var b = 0L
                    for (yy in ya until yb) {
                        val row = yy * image.width
                        for (xx in xa until xb) {
                            val p = image.argb[row + xx]
                            r += (p shr 16) and 0xFF; g += (p shr 8) and 0xFF; b += p and 0xFF
                        }
                    }
                    val n = ((yb - ya) * (xb - xa)).toDouble() * 255.0
                    out[o++] = scaled(r / n); out[o++] = scaled(g / n); out[o++] = scaled(b / n)
                }
            }
            return out
        }
        for (y in 0 until th) {
            val sy = (y0 + (y + 0.5) * cropH / th - 0.5).coerceIn(0.0, image.height - 1.0)
            val yA = sy.toInt(); val yB = min(yA + 1, image.height - 1); val fy = sy - yA
            for (x in 0 until tw) {
                val sx = (x0 + (x + 0.5) * cropW / tw - 0.5).coerceIn(0.0, image.width - 1.0)
                val xA = sx.toInt(); val xB = min(xA + 1, image.width - 1); val fx = sx - xA
                for (shift in channels) {
                    fun c(px: Int, py: Int) = ((image.argb[py * image.width + px] shr shift) and 0xFF).toDouble()
                    val top = c(xA, yA) * (1 - fx) + c(xB, yA) * fx
                    val bottom = c(xA, yB) * (1 - fx) + c(xB, yB) * fx
                    val v = (top * (1 - fy) + bottom * fy) / 255.0
                    out[o++] = when (manifest.inputScaling) {
                        InputScaling.ZERO_TO_ONE -> v.toFloat()
                        InputScaling.MINUS_ONE_TO_ONE -> (v * 2.0 - 1.0).toFloat()
                        InputScaling.ZERO_TO_255 -> (v * 255.0).toFloat()
                    }
                }
            }
        }
        return out
    }

    fun softmax(logits: FloatArray): FloatArray {
        val m = logits.maxOrNull() ?: 0f
        val e = DoubleArray(logits.size) { exp((logits[it] - m).toDouble()) }
        val s = e.sum()
        return FloatArray(logits.size) { (e[it] / s).toFloat() }
    }
}

/**
 * Turns one score vector into an outcome. Pure and deterministic: identical scores always give
 * identical outcomes. Order of checks: non-plant rejection, unsupported class, species,
 * genus/family fallback, inconclusive possibilities.
 */
class AbstentionPolicy(private val taxonomy: TaxonomyRepository) {

    fun decide(scores: FloatArray, model: LoadedModel): RecognitionOutcome {
        val map = model.labelMap
        val th = model.manifest.thresholds
        require(scores.size == map.size) { "score vector size ${scores.size} != label map ${map.size}" }
        // A damaged or unnormalized vector is not botanical evidence. Never turn it into a guess.
        if (scores.any { !it.isFinite() || it < 0f || it > 1f } || kotlin.math.abs(scores.sum() - 1f) > 0.01f) {
            return RecognitionOutcome.Inconclusive(emptyList())
        }

        var nonPlant = 0f
        var unsupported = 0f
        val plant = ArrayList<Candidate>()
        for (e in map.entries) {
            val s = scores[e.index]
            when (val t = e.target) {
                is LabelTarget.NonPlant -> nonPlant += s
                LabelTarget.Unsupported -> unsupported += s
                is LabelTarget.TaxonLabel -> plant += Candidate(t.taxonId, s)
            }
        }
        plant.sortWith(compareByDescending<Candidate> { it.rawScore }.thenBy { it.taxonId.value })
        val top = plant.firstOrNull()
        val topScore = top?.rawScore ?: 0f

        if (nonPlant >= th.nonPlantRejectScore && nonPlant >= topScore) return RecognitionOutcome.NotAPlant
        if (unsupported > topScore && unsupported >= th.possibilityMinScore) return RecognitionOutcome.Unsupported
        // Unknown/non-plant mass must not be ignored just because it is split across classes.
        if (nonPlant + unsupported >= topScore && nonPlant + unsupported >= th.possibilityMinScore) {
            return RecognitionOutcome.Inconclusive(emptyList())
        }
        if (top == null) return RecognitionOutcome.Inconclusive(emptyList())

        val second = max(plant.getOrNull(1)?.rawScore ?: 0f, max(nonPlant, unsupported))
        val topTaxon = taxonomy.taxon(top.taxonId)
        val speciesLevel = topTaxon != null && topTaxon.rank.depth >= Rank.SPECIES.depth
        if (speciesLevel && top.rawScore >= th.identifyMinScore && top.rawScore - second >= th.identifyMinMargin) {
            val strength = if (top.rawScore >= th.closeMatchMinScore) MatchStrength.CLOSE_MATCH else MatchStrength.POSSIBLE_MATCH
            val alternatives = plant.drop(1).filter { it.rawScore >= th.possibilityMinScore }.take(3)
            return RecognitionOutcome.Identified(top, strength, alternatives)
        }

        for (rank in listOf(Rank.GENUS, Rank.FAMILY)) {
            val grouped = LinkedHashMap<TaxonId, MutableList<Candidate>>()
            for (c in plant) {
                val g = taxonomy.ancestorAt(c.taxonId, rank) ?: continue
                grouped.getOrPut(g.id) { ArrayList() } += c
            }
            val ranked = grouped.entries
                .map { (id, cs) -> Triple(id, cs, cs.fold(0f) { acc, c -> acc + c.rawScore }) }
                .sortedWith(compareByDescending<Triple<TaxonId, MutableList<Candidate>, Float>> { it.third }.thenBy { it.first.value })
            val best = ranked.firstOrNull()
            val runnerUp = ranked.getOrNull(1)?.third ?: 0f
            val unknown = nonPlant + unsupported
            val topInGroup = best?.second?.maxOfOrNull { it.rawScore } ?: 0f
            if (best != null &&
                best.third >= th.groupMinScore &&
                best.third - runnerUp >= th.groupMinMargin &&
                topInGroup >= th.groupMinTopScore &&
                unknown <= th.groupMaxUnknownMass &&
                unknown < best.third
            ) {
                val group = taxonomy.taxon(best.first)!!
                return RecognitionOutcome.GroupLevel(group, best.second.filter { it.rawScore >= th.possibilityMinScore }.take(4))
            }
        }
        return RecognitionOutcome.Inconclusive(plant.filter { it.rawScore >= th.possibilityMinScore }.take(3))
    }
}

/**
 * Recognizer over one verified model, or a typed "unavailable" state when no verified model
 * exists. Never substitutes results.
 */
class EngineRecognizer private constructor(
    private val model: LoadedModel?,
    override val unavailable: RecognitionOutcome.ModelUnavailable?,
    private val taxonomy: TaxonomyRepository,
    private val distribution: DistributionLookup?,
    private val quality: ImageQualityAnalyzer,
    private val clock: () -> Long,
    private val guardThresholds: GuardThresholds?,
) : BotanicalRecognizer {

    private val policy = AbstentionPolicy(taxonomy)

    override val modelInfo: ModelInfo? get() = model?.info

    override fun quickScan(image: EvidenceImage, regionCode: String?, location: GeoPoint?): ScanReport {
        val q = quality.analyze(image.image)
        val m = model ?: return ScanReport(ScanMode.QUICK, unavailable!!, listOf(q), null, null)
        if (!q.usable) return ScanReport(ScanMode.QUICK, RecognitionOutcome.InsufficientEvidence(q.issues.filter { it.blocking }.toSet()), listOf(q), m.info, null)
        val start = clock()
        val kind = gateKind(m, image)
        gateRejection(kind)?.let {
            val warning = rejectedSharedEvidence(m, image)
            return ScanReport(ScanMode.QUICK, it, listOf(q), m.info, clock() - start, guardEvidence = warning)
        }
        val evidence = ArrayList<ScanGuardEvidence>()
        val scores = try { scoresFor(m, image, location, evidence, kind) } catch (_: Exception) {
            return ScanReport(ScanMode.QUICK, RecognitionOutcome.Inconclusive(emptyList()), listOf(q), m.info, null, guardEvidence = ScanGuardEvidence.merge(evidence))
        }
        val elapsed = clock() - start
        val decided = applySupportAgreement(policy.decide(scores.combined, m), scores, m)
        val outcome = annotate(checkKingdom(decided, kind), regionCode)
        return ScanReport(ScanMode.QUICK, outcome, listOf(q), m.info, elapsed,
            guardEvidence = ScanGuardEvidence.merge(evidence))
    }

    /**
     * Genuine multi-image evidence: every usable photo runs through the model and the score
     * vectors are averaged before the same abstention policy is applied. Unusable photos are
     * excluded and reported; fewer than the manifest minimum makes Deep Scan unavailable.
     */
    override fun deepScan(bundle: EvidenceBundle): ScanReport {
        val reports = bundle.images.map { quality.analyze(it.image) }
        val unused = buildList {
            if (bundle.traits.isNotEmpty()) add("Manual traits were recorded but are not used for scoring in this prototype.")
            if (bundle.context.habitat != null || bundle.context.month != null) add("Habitat/season context is recorded but not used for scoring in this prototype.")
        }
        val m = model ?: return ScanReport(ScanMode.DEEP, unavailable!!, reports, null, null, unused)
        val usableAll = bundle.images.zip(reports).filter { it.second.usable }.map { it.first }
        // Repeats of the same shot are not independent evidence: count each distinct photo once.
        val distinct = DeepFusion.distinctIndices(usableAll.map { it.image })
        val usable = distinct.map { usableAll[it] }
        val repeats = usableAll.size - usable.size
        val min = m.manifest.thresholds.deepScanMinImages
        if (usable.size < min) {
            return ScanReport(
                ScanMode.DEEP,
                RecognitionOutcome.DeepScanUnavailable("Deep Scan needs at least $min different, clear photos; ${usable.size} counted" + (if (repeats > 0) " ($repeats repeated photo${if (repeats == 1) "" else "s"} ignored)." else ".")),
                reports, m.info, null, unused,
            )
        }
        val location = bundle.context.latitude?.let { lat -> bundle.context.longitude?.let { lon -> GeoPoint(lat, lon) } }
        val start = clock()
        val sum = FloatArray(m.labelMap.size)
        val individual = ArrayList<RecognitionOutcome>()
        val evidence = ArrayList<ScanGuardEvidence>()
        val kinds = ArrayList<OrganismKind>()
        for (img in usable) {
            val kind = gateKind(m, img)
            if (gateRejection(kind) != null) {
                rejectedSharedEvidence(m, img)?.let { evidence += it }
                return ScanReport(ScanMode.DEEP, RecognitionOutcome.Inconclusive(emptyList()), reports, m.info, clock() - start,
                    unused + "One photo could not be verified as a supported organism.", guardEvidence = ScanGuardEvidence.merge(evidence))
            }
            kind?.let { kinds += it }
            val s = try { scoresFor(m, img, location, evidence, kind) } catch (_: Exception) {
                return ScanReport(ScanMode.DEEP, RecognitionOutcome.Inconclusive(emptyList()), reports, m.info, null, unused, guardEvidence = ScanGuardEvidence.merge(evidence))
            }
            val rawDecision = applySupportAgreement(policy.decide(s.combined, m), s, m)
            val decision = checkKingdom(rawDecision, kind)
            if (rawDecision is RecognitionOutcome.Identified && decision !is RecognitionOutcome.Identified || rawDecision is RecognitionOutcome.GroupLevel && decision !is RecognitionOutcome.GroupLevel) return ScanReport(ScanMode.DEEP, RecognitionOutcome.Inconclusive(emptyList()), reports, m.info, clock() - start, unused, guardEvidence = ScanGuardEvidence.merge(evidence))
            individual += decision
            for (i in sum.indices) sum[i] += s.combined[i]
        }
        // Do not let a valid-looking photo wash out a clear negative or conflicting species.
        if (kinds.distinct().size > 1 || individual.any { it is RecognitionOutcome.NotAPlant || it is RecognitionOutcome.Unsupported } ||
            individual.filterIsInstance<RecognitionOutcome.Identified>().map { it.primary.taxonId }.distinct().size > 1) {
            return ScanReport(ScanMode.DEEP, RecognitionOutcome.Inconclusive(emptyList()), reports, m.info, clock() - start,
                unused + "Photos do not appear to show the same supported organism. Try one specimen at a time.", guardEvidence = ScanGuardEvidence.merge(evidence))
        }
        for (i in sum.indices) sum[i] /= usable.size.toFloat()
        val elapsed = clock() - start
        val outcome = annotate(checkKingdom(policy.decide(sum, m), kinds.firstOrNull()), bundle.context.regionCode)
        return ScanReport(ScanMode.DEEP, outcome, reports, m.info, elapsed, unused,
            guardEvidence = ScanGuardEvidence.merge(evidence))
    }

    private fun applySupportAgreement(outcome: RecognitionOutcome, scores: ScorePass, model: LoadedModel): RecognitionOutcome {
        val support = scores.support ?: return outcome
        if (outcome !is RecognitionOutcome.Identified && outcome !is RecognitionOutcome.GroupLevel) return outcome
        if (SupportFusion.topTaxaAgree(scores.main, support, model.labelMap)) return outcome
        return RecognitionOutcome.Inconclusive(emptyList())
    }

    private fun gateKind(m: LoadedModel, image: EvidenceImage): OrganismKind? {
        val gate = m.gate ?: return if (m.manifest.synthetic) null else OrganismKind.UNKNOWN
        return try { gate.classify(image.image) } catch (_: Exception) { OrganismKind.UNKNOWN }
    }

    private fun gateRejection(kind: OrganismKind?): RecognitionOutcome? = when (kind) {
        OrganismKind.NON_TARGET -> RecognitionOutcome.NotAPlant
        OrganismKind.UNKNOWN -> RecognitionOutcome.Inconclusive(emptyList())
        else -> null
    }

    // Discard species scores on rejection; keep only the checked research hazard signal.
    private fun rejectedSharedEvidence(m: LoadedModel, image: EvidenceImage): ScanGuardEvidence? {
        val runtime = m.runtime as? SharedGuardRuntime ?: return null
        val hazard = runCatching {
            runtime.inferWithGuard(Preprocessor.toInput(image.image, m.manifest)).hazard
        }.getOrNull()
        return ScanGuardEvidence(null, null, hazard,
            if (hazard == null) SpecialistState.UNAVAILABLE else SpecialistState.EVALUATED)
    }

    private fun checkKingdom(outcome: RecognitionOutcome, kind: OrganismKind?): RecognitionOutcome {
        if (kind == null) return outcome
        fun agrees(id: TaxonId): Boolean = when (taxonomy.taxon(id)?.kingdom) {
            com.genesisentertainment.botanical.taxonomy.Kingdom.PLANTAE -> kind == OrganismKind.PLANT
            com.genesisentertainment.botanical.taxonomy.Kingdom.FUNGI -> kind == OrganismKind.FUNGUS_OR_LICHEN
            else -> false
        }
        return when (outcome) {
            is RecognitionOutcome.Identified -> if (agrees(outcome.primary.taxonId)) outcome.copy(alternatives = outcome.alternatives.filter { agrees(it.taxonId) }) else RecognitionOutcome.Inconclusive(emptyList())
            is RecognitionOutcome.GroupLevel -> if (agrees(outcome.group.id)) outcome.copy(contributors = outcome.contributors.filter { agrees(it.taxonId) }) else RecognitionOutcome.Inconclusive(emptyList())
            is RecognitionOutcome.Inconclusive -> outcome.copy(possibilities = outcome.possibilities.filter { agrees(it.taxonId) })
            else -> outcome
        }
    }

    private data class ScorePass(val combined: FloatArray, val main: FloatArray, val support: FloatArray?)

    private fun scoresFor(
        m: LoadedModel,
        image: EvidenceImage,
        location: GeoPoint? = null,
        evidence: MutableList<ScanGuardEvidence>? = null,
        kind: OrganismKind? = null,
    ): ScorePass {
        val input = Preprocessor.toInput(image.image, m.manifest)
        // Shared research graphs return species scores and the same-pass embedding. Never rerun the backbone.
        val shared = (m.runtime as? SharedGuardRuntime)?.inferWithGuard(input)
        // Record the same-pass signal before a later support or identity failure.
        if (shared != null) evidence?.add(ScanGuardEvidence(null, null, shared.hazard,
            if (shared.hazard == null) SpecialistState.UNAVAILABLE else SpecialistState.EVALUATED))
        val raw = shared?.speciesScores ?: m.runtime.infer(input)
        check(raw.size == m.labelMap.size) { "runtime returned ${raw.size} scores" }
        val probs = when (m.manifest.outputActivation) {
            OutputActivation.PROBABILITIES -> raw
            OutputActivation.LOGITS -> Preprocessor.softmax(raw)
        }
        require(probs.all { it.isFinite() && it in 0f..1f } && kotlin.math.abs(probs.sum() - 1f) <= 0.01f) { "Invalid model scores" }
        // Thresholds are calibrated on the configured ensemble. If the support model fails, abstain;
        // never silently fall back to a different score distribution.
        val support = m.support
        val supportProbs = if (support == null) null else {
            val sRaw = support.runtime.infer(Preprocessor.toInput(image.image, support.inputManifest))
            check(sRaw.size == m.labelMap.size) { "support runtime returned ${sRaw.size} scores" }
            val sProbs = when (support.spec.activation) {
                OutputActivation.PROBABILITIES -> sRaw
                OutputActivation.LOGITS -> Preprocessor.softmax(sRaw)
            }
            require(SupportFusion.isValid(sProbs)) { "Invalid support model scores" }
            sProbs
        }
        val combined = if (support == null || supportProbs == null) probs else SupportFusion.combine(probs, supportProbs, support.spec.weight)
        // Capture independently thresholded evidence BEFORE fusion/location can mask a hazard.
        // Disabled unless a matching, independently tuned config is supplied. No extra inference.
        if (evidence != null) {
            guardThresholds?.takeIf { it.matches(m) }?.let { config ->
                fun allowed(id: TaxonId) = when (kind) {
                    OrganismKind.PLANT -> taxonomy.taxon(id)?.kingdom == com.genesisentertainment.botanical.taxonomy.Kingdom.PLANTAE
                    OrganismKind.FUNGUS_OR_LICHEN -> taxonomy.taxon(id)?.kingdom == com.genesisentertainment.botanical.taxonomy.Kingdom.FUNGI
                    null -> m.manifest.synthetic
                    else -> false
                }
                evidence += ScanGuardEvidence(
                    GuardEvidence.fromScores(probs, m.labelMap, config.primaryMinimum).filter(::allowed),
                    supportProbs?.let { s -> config.supportMinimum?.let { minimum ->
                        GuardEvidence.fromScores(s, m.labelMap, minimum).filter(::allowed)
                    } },
                )
            }
        }
        // Location is optional, approximate, rounded to a coarse grid and applied only on-device.
        val located = if (m.geo != null && location != null) m.geo.apply(combined, m.labelMap, location) else combined
        return ScorePass(located, probs, supportProbs)
    }

    private fun annotate(outcome: RecognitionOutcome, region: String?): RecognitionOutcome {
        if (region == null || distribution == null) return outcome
        fun Candidate.note() = copy(
            regionNote = when (distribution.isRecorded(taxonId, region)) {
                true -> RegionNote.RECORDED_IN_REGION
                false -> RegionNote.NOT_RECORDED_IN_REGION
                null -> RegionNote.UNKNOWN
            },
        )
        return when (outcome) {
            is RecognitionOutcome.Identified -> outcome.copy(primary = outcome.primary.note(), alternatives = outcome.alternatives.map { it.note() })
            is RecognitionOutcome.GroupLevel -> outcome.copy(contributors = outcome.contributors.map { it.note() })
            is RecognitionOutcome.Inconclusive -> outcome.copy(possibilities = outcome.possibilities.map { it.note() })
            else -> outcome
        }
    }

    companion object {
        fun create(
            load: ModelLoadResult,
            taxonomy: TaxonomyRepository,
            distribution: DistributionLookup? = null,
            quality: ImageQualityAnalyzer = ImageQualityAnalyzer(),
            clock: () -> Long = System::currentTimeMillis,
            guardThresholds: GuardThresholds? = null,
        ): EngineRecognizer = when (load) {
            is ModelLoadResult.Ready -> EngineRecognizer(load.model, null, taxonomy, distribution, quality, clock, guardThresholds)
            is ModelLoadResult.Unavailable -> EngineRecognizer(
                null, RecognitionOutcome.ModelUnavailable(load.reason, load.detail), taxonomy, distribution, quality, clock, guardThresholds,
            )
        }
    }
}
