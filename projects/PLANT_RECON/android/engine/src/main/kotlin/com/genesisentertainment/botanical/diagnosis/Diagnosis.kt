package com.genesisentertainment.botanical.diagnosis

import com.genesisentertainment.botanical.evidence.EvidenceImage
import com.genesisentertainment.botanical.evidence.Organ
import com.genesisentertainment.botanical.recognition.MatchStrength
import com.genesisentertainment.botanical.safety.Severity
import com.genesisentertainment.botanical.taxonomy.TaxonId

enum class CauseType(val dbValue: String) {
    FUNGAL("fungal"), OOMYCETE("oomycete"), BACTERIAL("bacterial"), VIRAL("viral"),
    PEST("pest"), NUTRIENT("nutrient"), ENVIRONMENTAL("environmental");

    companion object {
        fun fromDb(v: String) = entries.firstOrNull { it.dbValue == v } ?: throw IllegalArgumentException("cause_type '$v'")
    }
}

/** Something the user or a photo shows. Kept separate from any suspected cause. */
data class ObservedSymptom(val code: String, val organ: Organ, val note: String? = null)

/** Reference knowledge: a problem documented for a host. Not a diagnosis. */
data class DiseaseAssociation(
    val hostTaxonId: TaxonId,
    val causeName: String,
    val causeScientificName: String?,
    val causeType: CauseType,
    val symptomSummary: String,
    val managementSummary: String,
    val symptomCodes: Set<String>,
    val sourceIds: List<String>,
)

data class SuspectedCause(
    val association: DiseaseAssociation,
    val supportingSymptoms: List<ObservedSymptom>,
    val strength: MatchStrength,
)

sealed interface DiagnosisOutcome {
    data class Unavailable(val reason: String) : DiagnosisOutcome
    data class PossibleCauses(val observed: List<ObservedSymptom>, val causes: List<SuspectedCause>, val severity: Severity?) : DiagnosisOutcome
    data class NoMatch(val observed: List<ObservedSymptom>) : DiagnosisOutcome
}

/** Stable contract for GF Plant Doctor work orders. */
interface PlantDoctor {
    val available: Boolean
    fun diagnose(host: TaxonId?, symptoms: List<ObservedSymptom>, images: List<EvidenceImage>): DiagnosisOutcome
}

/** GF-001 ships no diagnosis model or validated rules; every call is explicitly unavailable. */
object UnavailablePlantDoctor : PlantDoctor {
    override val available: Boolean = false
    override fun diagnose(host: TaxonId?, symptoms: List<ObservedSymptom>, images: List<EvidenceImage>): DiagnosisOutcome =
        DiagnosisOutcome.Unavailable("Plant Doctor analysis is not implemented in the GF-001 prototype.")
}
