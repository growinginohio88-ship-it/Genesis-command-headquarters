package com.genesisentertainment.botanical

import com.genesisentertainment.botanical.encyclopedia.GrowingNeeds
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class GrowingNeedsTest {
    private fun needs(vararg t: Pair<String, String>) = GrowingNeeds.from(t.groupBy({ "need_" + it.first }, { it.second }))

    @Test fun sunLovingDryPlant() {
        val n = needs("water" to "low", "shade" to "low", "drought" to "high", "wet_soil" to "none", "fertility" to "low", "lime" to "medium",
            "soil" to "coarse", "soil" to "medium", "ph" to "4.8-6.8", "coldest_f" to "-33")!!
        assertEquals("Little water", n.water); assertEquals("Full sun", n.light); assertEquals("Sandy or loamy soil, pH 4.8 to 6.8", n.soil)
        assertEquals("Fine in poor soil", n.feeding); assertEquals("Down to about -33 °F", n.cold)
        assertEquals(listOf("Soggy soil", "Deep shade"), n.dislikes); assertEquals(listOf("Dry spells"), n.copesWith)
        assertEquals(listOf(1, 3, 1), listOf(n.waterLevel, n.lightLevel, n.feedingLevel))
    }

    @Test fun marshPlantAndMissingValues() {
        val n = needs("water" to "high", "drought" to "none", "wet_soil" to "high", "soil" to "coarse", "soil" to "medium", "soil" to "fine")!!
        assertEquals("Plenty of water", n.water); assertNull(n.light); assertNull(n.cold); assertEquals("Most soils, from sandy to clay", n.soil)
        assertEquals(listOf("Drying out"), n.dislikes); assertEquals(listOf("Wet, waterlogged soil"), n.copesWith)
        assertEquals("Needs frost-free weather", needs("coldest_f" to "32")!!.cold)
    }

    @Test fun gardenNotesAreShownAsWritten() {
        val n = needs("note_water" to "1 to 2 inches a week, rain included", "note_cold" to "Killed by frost", "note_dislikes" to "Uneven watering, Shade", "ph" to "5.5-7.5")!!
        assertEquals("1 to 2 inches a week, rain included", n.water); assertEquals("Killed by frost", n.cold); assertEquals("pH 5.5 to 7.5", n.soil)
        assertEquals(listOf("Uneven watering", "Shade"), n.dislikes); assertNull(n.light); assertEquals(false, n.fromUsda)
        assertNull("words from a guide are not turned into a level", n.waterLevel)
    }

    @Test fun noDataStaysEmpty() = assertNull(GrowingNeeds.from(mapOf("growth_habit" to listOf("tree"))))
}
