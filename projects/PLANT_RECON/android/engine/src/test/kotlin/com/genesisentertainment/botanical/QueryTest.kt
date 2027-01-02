package com.genesisentertainment.botanical

import com.genesisentertainment.botanical.encyclopedia.Category
import com.genesisentertainment.botanical.encyclopedia.Habitat
import com.genesisentertainment.botanical.encyclopedia.QueryCompiler
import com.genesisentertainment.botanical.encyclopedia.QueryParser
import com.genesisentertainment.botanical.encyclopedia.Region
import com.genesisentertainment.botanical.encyclopedia.Season
import com.genesisentertainment.botanical.safety.AffectedGroup
import com.genesisentertainment.botanical.safety.ExposureRoute
import com.genesisentertainment.botanical.safety.Severity
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.File

class QueryTest {

    @Test fun nameLookupKeepsNameText() {
        val q = QueryParser.parse("Queen Anne's lace")
        assertEquals("queen anne lace", q.nameText)
        assertTrue(q.categories.isEmpty())
        assertNull(q.hazard)
    }

    @Test fun compoundQueryIsFullyStructured() {
        val q = QueryParser.parse("Show me poisonous plants with white flowers that grow in wetlands in North America")
        assertNull(q.nameText)
        assertEquals(Region.NORTH_AMERICA, q.region)
        assertEquals(Habitat.WETLAND, q.habitat)
        assertEquals("white", q.flowerColor)
        assertTrue(q.hazard != null && q.hazard!!.minSeverity == null)
    }

    @Test fun deadlyToDogsAndSkinRash() {
        val dogs = QueryParser.parse("deadly mushrooms toxic to dogs")
        assertEquals(setOf(Category.MUSHROOM), dogs.categories)
        assertEquals(Severity.POTENTIALLY_FATAL, dogs.hazard!!.minSeverity)
        assertEquals(AffectedGroup.DOGS, dogs.hazard!!.affected)
        val rash = QueryParser.parse("vines that cause a skin rash")
        assertEquals(ExposureRoute.SKIN_CONTACT, rash.hazard!!.route)
        assertEquals(setOf(Category.VINE), rash.categories)
    }

    @Test fun affectedWordsWithoutHazardAreNotHazardFilters() {
        assertNull(QueryParser.parse("dog fennel").hazard)
    }

    @Test fun seasonAndColor() {
        val q = QueryParser.parse("yellow flowers in spring lawn weeds")
        assertEquals("yellow", q.flowerColor)
        assertEquals(Season.SPRING, q.floweringSeason)
        assertEquals(Habitat.LAWN_GARDEN, q.habitat)
        assertEquals(setOf(Category.WEED), q.categories)
    }

    @Test fun ftsExpressionIsSanitised() {
        assertEquals("hemlock* water*", QueryCompiler.ftsExpression("hemlock\" OR water)--"))
        assertNull(QueryCompiler.ftsExpression("' ; "))
    }

    @Test fun exactNamePreservesFeatureWordsAndApostrophes() {
        val names = listOf("Christmas fern", "Eastern white pine", "Poison ivy", "Queen Anne’s lace")
        val expected = listOf("Christmas fern", "Eastern white pine", "Poison ivy", "Queen Anne's lace")
        for ((name, value) in names.zip(expected)) {
            val query = requireNotNull(QueryCompiler.exactName(name))
            assertEquals(listOf(value, requireNotNull(QueryCompiler.ftsExpression(value))), query.args)
            assertTrue(query.sql.contains("n.name = ? COLLATE NOCASE"))
            assertTrue(query.sql.contains("name_fts MATCH ?"))
            assertTrue(!query.sql.contains(value))
        }
        assertNull(QueryCompiler.exactName(" "))
        assertNull(QueryCompiler.exactName("x".repeat(201)))
        val reservedOnly = requireNotNull(QueryCompiler.exactName("and or"))
        assertEquals(listOf("and or"), reservedOnly.args)
        assertTrue(!reservedOnly.sql.contains("name_fts MATCH ?"))
    }

    @Test fun safetyClearanceIsNotAHazardSearch() {
        for (s in listOf("safe plants for dogs", "non-toxic plants", "edible mushrooms", "not poisonous", "can I eat this")) {
            assertTrue(s, QueryParser.requestsSafetyClearance(s))
        }
        assertTrue(!QueryParser.requestsSafetyClearance("poisonous trees in woodland"))
    }

    @Test fun placesAreOnlyReadAsPlaces() {
        assertEquals("OH", QueryParser.parse("poisonous plants in Ohio").place)
        assertEquals("NM", QueryParser.parse("cactus in new mexico").place)
        assertEquals("WV", QueryParser.parse("ferns in West Virginia").place)
        assertEquals("OH", QueryParser.parse("Ohio trees").let { q -> assertNull(q.nameText); q.place })
        for (name in listOf("Ohio buckeye", "Virginia creeper vine", "Carolina jessamine", "Pennsylvania sedge")) {
            val q = QueryParser.parse(name)
            assertNull(name, q.place)
            assertTrue(name, q.nameText!!.contains(' ') || q.nameText!!.isNotEmpty())
        }
    }

    @Test fun mostSeenComeFirstOnlyWhenTheCatalogKnows() {
        val q = QueryParser.parse("trees in Ohio")
        val plain = QueryCompiler.compile(q)
        assertFalse(plain.sql.contains("sighting"))
        val ranked = QueryCompiler.compile(q, sightings = true)
        assertTrue(ranked.sql.contains("LEFT JOIN sighting g") && ranked.sql.contains("ORDER BY COALESCE(g.seen, 0) DESC"))
        assertEquals("% OH %", ranked.args.last())
        assertEquals(ranked.args.size, ranked.sql.count { it == '?' })
        assertTrue(QueryCompiler.exactName("red maple", sightings = true)!!.sql.contains("g.seen"))
    }

    @Test fun parserIsDeterministic() {
        val s = "Poisonous trees in UK woodland"
        assertEquals(QueryParser.parse(s), QueryParser.parse(s))
    }

    /**
     * Golden contract shared with data/tests/test_sample_db.py: this test proves the parser +
     * compiler emit exactly the recorded SQL; the Python test proves that SQL returns the
     * expected taxa from the real sample database. Run with UPDATE_GOLDEN=1 to regenerate.
     */
    @Test fun goldenQueriesMatch() {
        val file = goldenFile()
        val cases = parseGolden(file.readText())
        assertTrue(cases.size >= 6)
        val update = System.getenv("UPDATE_GOLDEN") == "1"
        val out = StringBuilder("# Golden encyclopedia queries. Shared by QueryTest.kt and data/tests/test_sample_db.py.\n")
        for (c in cases) {
            val compiled = QueryCompiler.compile(QueryParser.parse(c.getValue("query")))
            if (!update) {
                assertEquals("sql for ${c["id"]}", c["sql"], compiled.sql)
                assertEquals("args for ${c["id"]}", c["args"], compiled.args.joinToString("\t"))
            }
            out.append("\n### ").append(c["id"]).append('\n')
                .append("query: ").append(c["query"]).append('\n')
                .append("expect: ").append(c["expect"].orEmpty()).append('\n')
                .append("sql: ").append(compiled.sql).append('\n')
                .append("args: ").append(compiled.args.joinToString("\t")).append('\n')
        }
        if (update) file.writeText(out.toString())
    }

    private fun goldenFile(): File {
        val candidates = listOf("src/test/resources/golden/encyclopedia_queries.txt", "engine/src/test/resources/golden/encyclopedia_queries.txt")
        return candidates.map(::File).firstOrNull { it.exists() }
            ?: File(System.getProperty("golden.file") ?: error("golden file not found"))
    }

    private fun parseGolden(text: String): List<Map<String, String>> {
        val out = ArrayList<MutableMap<String, String>>()
        for (line in text.lines()) {
            when {
                line.startsWith("### ") -> out += mutableMapOf("id" to line.removePrefix("### ").trim())
                line.isBlank() || line.startsWith("#") -> Unit
                else -> {
                    val k = line.substringBefore(":")
                    out.last()[k] = line.substringAfter(":").removePrefix(" ")
                }
            }
        }
        return out
    }
}
