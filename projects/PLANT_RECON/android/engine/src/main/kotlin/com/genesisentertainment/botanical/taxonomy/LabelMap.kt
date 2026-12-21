package com.genesisentertainment.botanical.taxonomy

/** What a model output index means in Genesis taxonomy terms. */
sealed interface LabelTarget {
    /** The output maps to a stable taxon (any rank). */
    data class TaxonLabel(val taxonId: TaxonId) : LabelTarget

    /** Explicit "not a plant/fungus" class used for non-plant rejection. */
    data class NonPlant(val description: String) : LabelTarget

    /** The model knows this class but the dataset does not support it (no profile/safety data). */
    data object Unsupported : LabelTarget
}

data class LabelEntry(val index: Int, val rawLabel: String, val target: LabelTarget)

/**
 * Versioned mapping from model output indices to taxa. A label map is only ever used with the
 * model whose manifest names its exact version and SHA-256 (see `ModelLoader`).
 *
 * Text format (UTF-8, tab separated, `#` comments):
 * ```
 * #plant-recon-labelmap format=1 version=<version>
 * 0	<raw model label>	taxon:<taxon_id> | nonplant:<description> | unsupported
 * ```
 */
data class LabelMap(val version: String, val entries: List<LabelEntry>) {
    val size: Int get() = entries.size

    operator fun get(index: Int): LabelEntry = entries[index]

    val nonPlantIndices: List<Int> get() = entries.filter { it.target is LabelTarget.NonPlant }.map { it.index }

    companion object {
        private const val HEADER = "#plant-recon-labelmap"

        fun parse(text: String): LabelMap {
            val lines = text.lines()
            val header = lines.firstOrNull()?.trim().orEmpty()
            require(header.startsWith(HEADER)) { "Label map header missing" }
            val attrs = header.removePrefix(HEADER).trim().split(Regex("\\s+"))
                .mapNotNull { part -> part.split('=', limit = 2).takeIf { it.size == 2 }?.let { it[0] to it[1] } }
                .toMap()
            require(attrs["format"] == "1") { "Unsupported label map format '${attrs["format"]}'" }
            val version = requireNotNull(attrs["version"]?.takeIf { it.isNotBlank() }) { "Label map version missing" }
            val entries = ArrayList<LabelEntry>()
            for ((lineNo, raw) in lines.withIndex().drop(1)) {
                val line = raw.trimEnd()
                if (line.isBlank() || line.startsWith("#")) continue
                val cols = line.split('\t')
                require(cols.size == 3) { "Label map line ${lineNo + 1}: expected 3 columns" }
                val index = cols[0].toIntOrNull() ?: throw IllegalArgumentException("Label map line ${lineNo + 1}: bad index")
                entries += LabelEntry(index, cols[1], parseTarget(cols[2].trim(), lineNo + 1))
            }
            require(entries.isNotEmpty()) { "Label map is empty" }
            entries.sortBy { it.index }
            entries.forEachIndexed { i, e -> require(e.index == i) { "Label map indices must be contiguous from 0 (missing $i)" } }
            return LabelMap(version, entries)
        }

        private fun parseTarget(spec: String, line: Int): LabelTarget = when {
            spec.startsWith("taxon:") -> LabelTarget.TaxonLabel(TaxonId(spec.removePrefix("taxon:")))
            spec.startsWith("nonplant:") -> LabelTarget.NonPlant(spec.removePrefix("nonplant:"))
            spec == "unsupported" -> LabelTarget.Unsupported
            else -> throw IllegalArgumentException("Label map line $line: unknown target '$spec'")
        }
    }
}

object LabelMapValidator {
    /** Returns human-readable problems; an empty list means the map is consistent with [taxonomy]. */
    fun validate(map: LabelMap, taxonomy: TaxonomyRepository): List<String> {
        val problems = ArrayList<String>()
        for (e in map.entries) {
            val t = e.target
            if (t is LabelTarget.TaxonLabel) {
                val taxon = taxonomy.taxon(t.taxonId)
                if (taxon == null) {
                    problems += "index ${e.index} maps to unknown taxon ${t.taxonId}"
                } else if (taxon.coverage != RecognitionCoverage.RECOGNITION_SUPPORTED) {
                    problems += "index ${e.index} maps to ${t.taxonId}, which is not flagged recognition_supported"
                }
            }
        }
        if (map.nonPlantIndices.isEmpty()) {
            problems += "label map has no nonplant classes; non-plant rejection would be impossible"
        }
        return problems
    }
}
