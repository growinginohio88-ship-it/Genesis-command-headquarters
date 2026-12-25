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
) {
    companion object {
        const val PREFIX = "need_"

        /** Null when the source has nothing for this plant; a gap is never filled from a relative. */
        fun from(traits: Map<String, List<String>>): GrowingNeeds? {
            fun level(name: String) = traits[PREFIX + name]?.singleOrNull()
            if (traits.keys.none { it.startsWith(PREFIX) }) return null
            val shade = level("shade"); val drought = level("drought"); val wet = level("wet_soil"); val lime = level("lime")
            val textures = traits[PREFIX + "soil"].orEmpty()
            val soil = listOfNotNull(
                listOf("coarse" to "sandy", "medium" to "loamy", "fine" to "clay").filter { it.first in textures }.map { it.second }
                    .takeIf { it.isNotEmpty() }?.let { if (it.size == 3) "Most soils, from sandy to clay" else it.joinToString(" or ").replaceFirstChar(Char::uppercase) + " soil" },
                level("ph")?.let { "pH ${it.replace("-", " to ")}" },
            )
            return GrowingNeeds(
                water = when (level("water")) { "low" -> "Little water"; "medium" -> "Moderate water"; "high" -> "Plenty of water"; else -> null },
                light = when (shade) { "low" -> "Full sun"; "medium" -> "Sun or part shade"; "high" -> "Grows well in shade"; else -> null },
                soil = soil.takeIf { it.isNotEmpty() }?.joinToString(", "),
                feeding = when (level("fertility")) { "low" -> "Fine in poor soil"; "medium" -> "Average fertility"; "high" -> "Rich, fertile soil"; else -> null },
                // The table lists frost-free tropical plants at 32 F and above.
                cold = level("coldest_f")?.toDoubleOrNull()?.roundToInt()?.let { if (it >= 32) "Needs frost-free weather" else "Down to about $it °F" },
                dislikes = listOfNotNull(
                    "Drying out".takeIf { drought == "none" || drought == "low" },
                    "Soggy soil".takeIf { wet == "none" },
                    "Deep shade".takeIf { shade == "low" },
                    "Limey, chalky soil".takeIf { lime == "none" || lime == "low" },
                ),
                copesWith = listOfNotNull(
                    "Dry spells".takeIf { drought == "high" },
                    "Wet, waterlogged soil".takeIf { wet == "high" },
                    "Limey, chalky soil".takeIf { lime == "high" },
                ),
            )
        }
    }
}
