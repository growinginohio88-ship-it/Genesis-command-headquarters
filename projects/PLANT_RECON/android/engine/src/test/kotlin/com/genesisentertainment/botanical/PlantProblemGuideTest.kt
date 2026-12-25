package com.genesisentertainment.botanical

import com.genesisentertainment.botanical.diagnosis.PlantProblemGuide
import com.genesisentertainment.botanical.diagnosis.PlantSign
import com.genesisentertainment.botanical.diagnosis.SoilFeel
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class PlantProblemGuideTest {
    private fun ids(soil: SoilFeel, vararg signs: PlantSign) = PlantProblemGuide.match(signs.toSet(), soil).map { it.problem.id }

    @Test fun soilSeparatesThirstFromTooMuchWater() {
        assertEquals("underwatering", ids(SoilFeel.DRY, PlantSign.WILTING).first())
        assertFalse("overwatering" in ids(SoilFeel.DRY, PlantSign.WILTING))
        assertEquals("overwatering", ids(SoilFeel.SOGGY, PlantSign.WILTING).first())
        assertFalse("underwatering" in ids(SoilFeel.SOGGY, PlantSign.WILTING))
        assertEquals("wilt_disease", ids(SoilFeel.MOIST, PlantSign.WILTING).first())
        // Without the soil both stay on the list.
        assertTrue(ids(SoilFeel.UNKNOWN, PlantSign.WILTING).containsAll(listOf("underwatering", "overwatering")))
    }

    @Test fun commonProblemsRankFirstOnTheirUsualSigns() {
        val cases = mapOf(
            "aphids" to setOf(PlantSign.SMALL_SOFT_BUGS, PlantSign.STICKY, PlantSign.CURLED),
            "spider_mites" to setOf(PlantSign.WEBBING, PlantSign.PALE_DOTS),
            "whiteflies" to setOf(PlantSign.WHITE_FLIES),
            "mealybugs" to setOf(PlantSign.COTTON),
            "slugs" to setOf(PlantSign.HOLES, PlantSign.SLIME),
            "caterpillars" to setOf(PlantSign.HOLES, PlantSign.CATERPILLARS),
            "iron" to setOf(PlantSign.NEW_YELLOW),
            "powdery_mildew" to setOf(PlantSign.WHITE_POWDER),
            "rust" to setOf(PlantSign.ORANGE_POWDER, PlantSign.SPOTS),
            "blossom_end_rot" to setOf(PlantSign.FRUIT_BOTTOM),
        )
        for ((id, signs) in cases) assertEquals(id, PlantProblemGuide.match(signs).first().problem.id)
        assertTrue("nitrogen" in ids(SoilFeel.MOIST, PlantSign.OLD_YELLOW))
    }

    @Test fun everySignLeadsSomewhereExceptTheOnesThatAreTooVague() {
        assertEquals(setOf(PlantSign.STUNTED, PlantSign.CURLED), PlantSign.entries.filter { PlantProblemGuide.match(setOf(it)).isEmpty() }.toSet())
        assertTrue(PlantProblemGuide.match(emptySet()).isEmpty())
    }

    @Test fun everyProblemHasStepsAndASecureSource() {
        assertEquals(PlantProblemGuide.PROBLEMS.size, PlantProblemGuide.PROBLEMS.map { it.id }.toSet().size)
        for (p in PlantProblemGuide.PROBLEMS) {
            assertTrue(p.id, p.steps.isNotEmpty() && p.check.isNotBlank() && p.strong.isNotEmpty())
            assertTrue(p.id, p.sources.isNotEmpty() && p.sources.all { it.url.startsWith("https://") })
            assertTrue(p.id, p.strong.intersect(p.supporting).isEmpty())
        }
    }
}
