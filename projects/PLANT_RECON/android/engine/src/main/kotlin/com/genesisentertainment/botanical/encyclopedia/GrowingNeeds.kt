package com.genesisentertainment.botanical.encyclopedia

import kotlin.math.roundToInt

/** What a plant likes, dislikes and puts up with, worded from the need_* traits of its page. */
data class GrowingNeeds(
    val water: String?,
    val light: String?,
    val soil: String?,
    val feeding: String?,
    val cold: String?,
    val dislikes: List<String>,
    val copesWith: List<String>,
    val fromUsda: Boolean = true,
    /** 1 to 3 for a simple meter; null where the source gives words only. Light runs from shade to full sun. */
    val waterLevel: Int? = null,
    val lightLevel: Int? = null,
    val feedingLevel: Int? = null,
) {
    companion object {
        const val PREFIX = "need_"

        /** Null when the source has nothing for this plant; a gap is never filled from a relative. */
        fun from(traits: Map<String, List<String>>): GrowingNeeds? {
            fun level(name: String) = traits[PREFIX + name]?.singleOrNull()
            if (traits.keys.none { it.startsWith(PREFIX) }) return null
            // Garden plants carry a short note from an extension guide where wild plants carry a USDA level.
            fun note(name: String) = level("note_$name")
            val shade = level("shade"); val drought = level("drought"); val wet = level("wet_soil"); val lime = level("lime")
            val textures = traits[PREFIX + "soil"].orEmpty()
            val soil = listOfNotNull(
                listOf("coarse" to "sandy", "medium" to "loamy", "fine" to "clay").filter { it.first in textures }.map { it.second }
                    .takeIf { it.isNotEmpty() }?.let { if (it.size == 3) "Most soils, from sandy to clay" else it.joinToString(" or ").replaceFirstChar(Char::uppercase) + " soil" },
                level("ph")?.let { "pH ${it.replace("-", " to ")}" },
            )
            fun steps(level: String?, vararg order: String) = order.indexOf(level).takeIf { it >= 0 }?.plus(1)
            return GrowingNeeds(
                water = note("water") ?: when (level("water")) { "low" -> "Little water"; "medium" -> "Moderate water"; "high" -> "Plenty of water"; else -> null },
                light = note("light") ?: when (shade) { "low" -> "Full sun"; "medium" -> "Sun or part shade"; "high" -> "Grows well in shade"; else -> null },
                soil = soil.takeIf { it.isNotEmpty() }?.joinToString(", "),
                feeding = note("feeding") ?: when (level("fertility")) { "low" -> "Fine in poor soil"; "medium" -> "Average fertility"; "high" -> "Rich, fertile soil"; else -> null },
                // The table lists frost-free tropical plants at 32 F and above.
                cold = note("cold") ?: level("coldest_f")?.toDoubleOrNull()?.roundToInt()?.let { if (it >= 32) "Needs frost-free weather" else "Down to about $it °F" },
                dislikes = note("dislikes")?.split(", ") ?: listOfNotNull(
                    "Drying out".takeIf { drought == "none" || drought == "low" },
                    "Soggy soil".takeIf { wet == "none" },
                    "Deep shade".takeIf { shade == "low" },
                    "Limey, chalky soil".takeIf { lime == "none" || lime == "low" },
                ),
                waterLevel = if (note("water") == null) steps(level("water"), "low", "medium", "high") else null,
                lightLevel = if (note("light") == null) steps(shade, "high", "medium", "low") else null,
                feedingLevel = if (note("feeding") == null) steps(level("fertility"), "low", "medium", "high") else null,
                fromUsda = traits.keys.none { it.startsWith(PREFIX + "note_") },
                copesWith = listOfNotNull(
                    "Dry spells".takeIf { drought == "high" },
                    "Wet, waterlogged soil".takeIf { wet == "high" },
                    "Limey, chalky soil".takeIf { lime == "high" },
                ),
            )
        }
    }
}
