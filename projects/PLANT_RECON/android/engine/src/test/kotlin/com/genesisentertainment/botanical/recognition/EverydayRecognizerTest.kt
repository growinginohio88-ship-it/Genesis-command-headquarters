package com.genesisentertainment.botanical.recognition

import com.genesisentertainment.botanical.evidence.EvidenceBundle
import com.genesisentertainment.botanical.evidence.EvidenceImage
import com.genesisentertainment.botanical.evidence.RgbImage
import com.genesisentertainment.botanical.taxonomy.InMemoryTaxonomy
import com.genesisentertainment.botanical.taxonomy.Kingdom
import com.genesisentertainment.botanical.taxonomy.LabelMap
import com.genesisentertainment.botanical.taxonomy.Rank
import com.genesisentertainment.botanical.taxonomy.Taxon
import com.genesisentertainment.botanical.taxonomy.TaxonId
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertThrows
import org.junit.Assert.assertTrue
import org.junit.Test
import kotlin.math.abs

/** Parity with training/export_everyday.py on a synthetic model, and the decisions built on top of it. */
class EverydayRecognizerTest {
    private class Case(val where: GeoPoint?, val month: Int?, val x: FloatArray, val located: FloatArray, val plain: FloatArray, val danger: Float, val kind: Int)

    private val bytes = resource("everyday_head.bin")
    private val head = EverydayHead.parse(bytes)
    private val cases = String(resource("everyday_head.txt")).trim().lines().chunked(5).map { l ->
        fun row(i: Int) = l[i].split(' ').map { it.toFloat() }.toFloatArray()
        val (lat, lon, month) = l[0].split(' ')
        val (danger, kind) = l[4].split(' ')
        Case(lat.toDoubleOrNull()?.let { GeoPoint(it, lon.toDouble()) }, month.toInt().takeIf { it > 0 }, row(1), row(2), row(3), danger.toFloat(), kind.toInt())
    }

    private fun resource(name: String) = requireNotNull(javaClass.getResourceAsStream("/golden/$name")).use { it.readBytes() }

    @Test fun matchesTheTrainingCode() {
        assertEquals(6, cases.size)
        for (c in cases) {
            val r = head.read(c.x, c.where, c.month)
            for (i in c.located.indices) {
                assertEquals(c.located[i], r.located[i], 2e-4f)
                assertEquals(c.plain[i], r.plain[i], 2e-4f)
            }
            assertEquals(c.danger, head.dangerScore(r), 2e-3f)
            assertEquals(OrganismKind.entries[c.kind], r.kind)
        }
        assertTrue("fixture must exercise the prior", cases.any { c -> c.located.indices.any { abs(c.located[it] - c.plain[it]) > .05f } })
    }

    @Test fun refusesDamagedFiles() {
        assertThrows(Exception::class.java) { EverydayHead.parse(bytes.copyOf(bytes.size - 1)) }
        assertThrows(Exception::class.java) { EverydayHead.parse(bytes + 0) }
        assertThrows(Exception::class.java) { EverydayHead.parse(bytes.copyOf().also { it[0] = 0 }) }
    }

    @Test fun geluMatchesKnownValues() {
        assertEquals(0f, EverydayHead.gelu(0f), 0f)
        assertEquals(0.8413447f, EverydayHead.gelu(1f), 1e-6f)
        assertEquals(-0.1586553f, EverydayHead.gelu(-1f), 1e-6f)
        assertEquals(1.9544997f, EverydayHead.gelu(2f), 1e-6f)
    }

    @Test fun centreSquareKeepsFlatColourAndCropsTheSides() {
        // Red outside the centre square, so any leak shows up.
        val image = RgbImage(900, 500, IntArray(900 * 500) { val x = it % 900; if (x in 200 until 700) 0xFF336699.toInt() else 0xFFFF0000.toInt() })
        val out = CentreSquare.of(image, 336)
        assertEquals(336 * 336 * 3, out.size)
        for (i in out.indices) assertEquals(floatArrayOf(0x33 / 255f, 0x66 / 255f, 0x99 / 255f)[i % 3], out[i], 1e-4f)
        assertEquals(1f, CentreSquare.of(RgbImage(10, 10, IntArray(100) { 0xFFFFFFFF.toInt() }), 14).average().toFloat(), 1e-4f)
    }

    // Decisions --------------------------------------------------------------------------------------------------

    private val labels = LabelMap.parse("#plant-recon-labelmap format=1 version=t\n" +
        (0 until 24).joinToString("") { "$it\tSpecies $it\ttaxon:s$it\n" } + "24\tunsupported\tunsupported\n25\tnonplant\tnonplant:other\n")
    private val info = ModelInfo("t", "1", "t", "test", false, locationPrior = true)

    /** Species 0 to 23 sit in the genera the synthetic model was written with. */
    private val taxonomy = InMemoryTaxonomy((0 until 24).map { head.genusOf(it) }.distinct().map { Taxon(TaxonId("genus$it"), "Genus $it", Rank.GENUS, Kingdom.PLANTAE, null, null) } +
        (0 until 24).map { Taxon(TaxonId("s$it"), "Species $it", Rank.SPECIES, Kingdom.PLANTAE, TaxonId("genus${head.genusOf(it)}"), null) })

    /** Photos carry their description in the first pixel, so each test picks what the network "sees". */
    private fun recognizer(seen: List<FloatArray>, pages: InMemoryTaxonomy? = null) = EverydayRecognizer(object : PhotoEmbedder {
        override val runtimeName = "test"
        override fun embed(image: RgbImage) = seen[image.argb[0] and 0xFF]
    }, head, labels, info, pages, month = { 6 })

    private fun photo(k: Int): EvidenceImage {
        val random = java.util.Random(k.toLong())
        return EvidenceImage(RgbImage(320, 320, IntArray(320 * 320) { val v = 60 + random.nextInt(130); (0xFF shl 24) or (v shl 16) or (v shl 8) or v }.also { it[0] = (it[0] and 0xFF.inv()) or k }))
    }

    /** Search the synthetic model for descriptions with a wanted property. */
    private fun find(want: (EverydayHead.Reading, Int) -> Boolean): FloatArray {
        val random = java.util.Random(5)
        repeat(20_000) {
            val base = cases[it % cases.size].x
            val x = FloatArray(base.size) { i -> base[i] + (random.nextGaussian() * 1.5).toFloat() }
            val r = head.read(x, null, 6)
            if (want(r, (0 until 24).maxByOrNull { i -> r.located[i] }!!)) return x
        }
        error("no such description")
    }

    private fun sure(r: EverydayHead.Reading, top: Int) = r.located[top] >= head.speciesMin && r.kind == head.kindOf(top) &&
        r.located[24] < head.unknownMax && r.located[25] < head.nonPlantMax

    @Test fun namesASpeciesOnlyAboveTheThresholdAndOfTheRightKingdom() {
        val good = find { r, t -> sure(r, t) && head.dangerScore(r) < head.warnAt }
        val named = recognizer(listOf(good)).quickScan(photo(0))
        val top = (0 until 24).maxByOrNull { head.read(good, null, 6).located[it] }!!
        assertEquals("s$top", (named.outcome as RecognitionOutcome.Identified).primary.taxonId.value)
        assertFalse(named.guardEvidence!!.sharedHazard!!.aggregateHazardAlert)
        val weak = find { r, t -> r.located[t] < head.speciesMin && r.located[t] > r.located[25] && r.kind == OrganismKind.PLANT }
        val list = recognizer(listOf(weak)).quickScan(photo(0)).outcome as RecognitionOutcome.Inconclusive
        assertTrue(list.possibilities.size in 1..5)
        val fungus = find { r, t -> r.located[t] >= head.speciesMin && r.kind != OrganismKind.UNKNOWN && r.kind != OrganismKind.NON_TARGET && r.kind != head.kindOf(t) }
        assertTrue(recognizer(listOf(fungus)).quickScan(photo(0)).outcome is RecognitionOutcome.Inconclusive)
    }

    private fun genusShare(r: EverydayHead.Reading, genus: Int) = (0 until 24).filter { head.genusOf(it) == genus }.map { r.located[it] }.sum()

    @Test fun answersWithTheGenusWhenOnlyTheSpeciesIsUnclear() {
        val oak = find { r, t -> !sure(r, t) && genusShare(r, head.genusOf(t)) >= head.genusMin + .01f && r.kind == head.kindOf(t) &&
            r.located[24] < head.genusUnknownMax && r.located[25] < head.nonPlantMax && r.located[t] < head.speciesMin }
        val r = head.read(oak, null, 6)
        val top = (0 until 24).maxByOrNull { r.located[it] }!!
        val answer = recognizer(listOf(oak), taxonomy).quickScan(photo(0)).outcome as RecognitionOutcome.GroupLevel
        assertEquals("genus${head.genusOf(top)}", answer.group.id.value)
        assertEquals("s$top", answer.contributors.first().taxonId.value)
        assertTrue(answer.contributors.all { head.genusOf(it.taxonId.value.drop(1).toInt()) == head.genusOf(top) })
        assertTrue(recognizer(listOf(oak)).quickScan(photo(0)).outcome is RecognitionOutcome.Inconclusive)
    }

    @Test fun onlyAStrongAlarmHoldsAHarmlessName() {
        fun hold(x: FloatArray) = recognizer(listOf(x)).quickScan(photo(0)).guardEvidence!!.sharedHazard!!.let { it.aggregateHazardAlert to it.hold }
        assertEquals(true to false, hold(find { r, t -> sure(r, t) && !head.isSevere(t) && head.dangerScore(r) >= head.warnAt && head.dangerScore(r) < head.holdAt }))
        assertEquals(true to true, hold(find { r, t -> sure(r, t) && !head.isSevere(t) && head.dangerScore(r) >= head.holdAt }))
        assertEquals(true to false, hold(find { r, t -> sure(r, t) && head.isSevere(t) && head.dangerScore(r) >= head.holdAt }))
    }

    @Test fun dangerCheckRunsOnRejectedPhotosAndSecondPhotosNeverCancelIt() {
        val rejected = find { r, _ -> r.kind == OrganismKind.NON_TARGET && head.dangerScore(r) >= head.warnAt }
        val report = recognizer(listOf(rejected)).quickScan(photo(0))
        assertEquals(RecognitionOutcome.NotAPlant, report.outcome)
        assertTrue(report.guardEvidence!!.sharedHazard!!.aggregateHazardAlert)
        val danger = find { r, _ -> r.kind == OrganismKind.PLANT && head.dangerScore(r) >= head.warnAt }
        val calm = find { r, t -> sure(r, t) && head.dangerScore(r) < head.warnAt }
        val both = recognizer(listOf(danger, calm)).deepScan(EvidenceBundle(listOf(photo(0), photo(1))))
        assertTrue(both.guardEvidence!!.sharedHazard!!.aggregateHazardAlert)
        assertTrue(both.guardEvidence!!.sharedHazard!!.candidates.isNotEmpty())
    }

    @Test fun repeatedPhotosAreNotASecondView() {
        val x = cases[0].x
        assertTrue(recognizer(listOf(x)).deepScan(EvidenceBundle(listOf(photo(0), photo(0)))).outcome is RecognitionOutcome.DeepScanUnavailable)
    }

    @Test fun aFailedNetworkNeverGuesses() {
        val broken = EverydayRecognizer(object : PhotoEmbedder {
            override val runtimeName = "test"
            override fun embed(image: RgbImage): FloatArray = error("out of memory")
        }, head, labels, info)
        val report = broken.quickScan(photo(0))
        assertEquals(RecognitionOutcome.Inconclusive(emptyList()), report.outcome)
        assertEquals(SpecialistState.UNAVAILABLE, report.guardEvidence!!.sharedState)
    }
}
