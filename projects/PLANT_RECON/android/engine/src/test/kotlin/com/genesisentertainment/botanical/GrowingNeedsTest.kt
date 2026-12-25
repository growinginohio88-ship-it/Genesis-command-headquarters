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
    }

    @Test fun marshPlantAndMissingValues() {
        val n = needs("water" to "high", "drought" to "none", "wet_soil" to "high", "soil" to "coarse", "soil" to "medium", "soil" to "fine")!!
        assertEquals("Plenty of water", n.water); assertNull(n.light); assertNull(n.cold); assertEquals("Most soils, from sandy to clay", n.soil)
        assertEquals(listOf("Drying out"), n.dislikes); assertEquals(listOf("Wet, waterlogged soil"), n.copesWith)
        assertEquals("Needs frost-free weather", needs("coldest_f" to "32")!!.cold)
    }

    @Test fun noDataStaysEmpty() = assertNull(GrowingNeeds.from(mapOf("growth_habit" to listOf("tree"))))
}
