package com.genesisentertainment.botanical.recognition

import com.genesisentertainment.botanical.taxonomy.TaxonId

/**
 * Paired evaluation on identical held-out photos. Abstentions count against overall top-1
 * accuracy; accuracy among accepted IDs is tracked separately to expose coverage tradeoffs.
 * No thresholds are selected here and no result is treated as model eligibility.
 */
class GuardEvaluation {
    data class Counts(
        val total: Int = 0,
        val supportedCases: Int = 0,
        val accepted: Int = 0,
        val correct: Int = 0,
        val dangerousCases: Int = 0,
        val dangerousWrongIds: Int = 0,
        val nonTargetCases: Int = 0,
        val nonTargetWrongIds: Int = 0,
        val unsupportedCases: Int = 0,
        val unsupportedWrongIds: Int = 0,
    ) {
        private fun ratio(n: Int, d: Int): Double? = if (d == 0) null else n.toDouble() / d
        val overallAccuracy get() = ratio(correct, supportedCases)
        val acceptedAccuracy get() = ratio(correct, accepted)
        val coverage get() = ratio(accepted, total)
        val dangerousWrongIdRate get() = ratio(dangerousWrongIds, dangerousCases)
        val nonTargetFalseIdRate get() = ratio(nonTargetWrongIds, nonTargetCases)
        val unsupportedFalseIdRate get() = ratio(unsupportedWrongIds, unsupportedCases)
    }

    enum class TruthKind { SUPPORTED, UNSUPPORTED, NON_TARGET }
    var baseline = Counts(); private set
    var guarded = Counts(); private set

    fun add(truth: TaxonId?, kind: TruthKind, dangerous: Boolean,
            original: RecognitionOutcome, revised: GuardResult) {
        require((kind == TruthKind.SUPPORTED) == (truth != null))
        require(!dangerous || kind != TruthKind.NON_TARGET)
        baseline = count(baseline, truth, kind, dangerous, original)
        guarded = count(guarded, truth, kind, dangerous, revised.outcome, revised.withheldSpecies)
    }

    private fun count(c: Counts, truth: TaxonId?, kind: TruthKind, dangerous: Boolean,
                      outcome: RecognitionOutcome, withheld: Boolean = false): Counts {
        // A name the danger check does not back is shown as a possible match, not counted as an accepted answer.
        val id = (outcome as? RecognitionOutcome.Identified)?.takeUnless { withheld }?.primary?.taxonId
        val accepted = id != null
        val correct = accepted && kind == TruthKind.SUPPORTED && id == truth
        val wrong = accepted && !correct
        fun n(value: Boolean) = if (value) 1 else 0
        return Counts(c.total + 1, c.supportedCases + n(kind == TruthKind.SUPPORTED), c.accepted + n(accepted), c.correct + n(correct),
            c.dangerousCases + n(dangerous), c.dangerousWrongIds + n(dangerous && wrong),
            c.nonTargetCases + n(kind == TruthKind.NON_TARGET),
            c.nonTargetWrongIds + n(kind == TruthKind.NON_TARGET && wrong),
            c.unsupportedCases + n(kind == TruthKind.UNSUPPORTED),
            c.unsupportedWrongIds + n(kind == TruthKind.UNSUPPORTED && wrong))
    }
}
