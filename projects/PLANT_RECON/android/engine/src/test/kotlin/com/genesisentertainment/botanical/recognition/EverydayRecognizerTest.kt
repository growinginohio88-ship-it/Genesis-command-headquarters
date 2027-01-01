package com.genesisentertainment.botanical.recognition

import com.genesisentertainment.botanical.evidence.EvidenceBundle
import com.genesisentertainment.botanical.evidence.EvidenceImage
import com.genesisentertainment.botanical.evidence.RgbImage
import com.genesisentertainment.botanical.taxonomy.LabelMap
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

    /** Photos carry their description in the first pixel, so each test picks what the network "sees". */
    private fun recognizer(seen: List<FloatArray>, auxiliary: MiniNonPlantHead? = null, onEmbed: () -> Unit = {}) = EverydayRecognizer(object : PhotoEmbedder {
        override val runtimeName = "test"
        override fun embed(image: RgbImage): FloatArray { onEmbed(); return seen[image.argb[0] and 0xFF] }
    }, head, labels, info, month = { 6 }, nonPlantHead = auxiliary)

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

    @Test fun isFirmOnlyAboveTheThresholdAndForTheRightKingdom() {
        val good = find { r, t -> sure(r, t) && !head.warns(r) }
        val named = recognizer(listOf(good)).quickScan(photo(0))
        val top = (0 until 24).maxByOrNull { head.read(good, null, 6).located[it] }!!
        assertEquals("s$top", (named.outcome as RecognitionOutcome.Identified).primary.taxonId.value)
        assertEquals(MatchStrength.CLOSE_MATCH, answer(good).strength)
        assertFalse(named.guardEvidence!!.sharedHazard!!.aggregateHazardAlert)
        val weak = find { r, t -> r.located[t] < head.speciesMin && r.located[t] > r.located[25] && r.kind == OrganismKind.PLANT }
        assertEquals(MatchStrength.POSSIBLE_MATCH, answer(weak).strength)
        val fungus = find { r, t -> r.located[t] >= head.speciesMin && r.kind != OrganismKind.UNKNOWN && r.kind != OrganismKind.NON_TARGET && r.kind != head.kindOf(t) }
        assertEquals(MatchStrength.POSSIBLE_MATCH, answer(fungus).strength)
    }

    private fun answer(x: FloatArray) = recognizer(listOf(x)).quickScan(photo(0)).outcome as RecognitionOutcome.Identified

    @Test fun everyPlantPhotoGetsItsThreeMostLikelySpeciesWithTheirChances() {
        val random = java.util.Random(9)
        var weak = 0
        repeat(500) {
            val base = cases[it % cases.size].x
            val x = FloatArray(base.size) { i -> base[i] + (random.nextGaussian() * 2).toFloat() }
            val r = head.read(x, null, 6)
            if (r.kind != OrganismKind.PLANT && r.kind != OrganismKind.FUNGUS_OR_LICHEN) return@repeat
            if (r.located[25] >= EverydayRecognizer.NOT_A_PLANT_MIN) return@repeat
            val order = (0 until 24).sortedByDescending { i -> r.located[i] }
            val shown = answer(x).matches
            assertEquals(order.take(3).map { i -> "s$i" }, shown.take(3).map { c -> c.taxonId.value })
            for ((c, i) in shown.zip(order)) assertEquals(r.located[i], c.rawScore, 0f)
            if (r.located[order[0]] < .3f) weak++
        }
        assertTrue("must include photos the model is unsure about", weak > 0)
    }

    @Test fun chancesReadAsWholePercentages() {
        fun chance(p: Float) = Candidate(TaxonId("s0"), p).chance
        assertEquals(listOf("99%", "62%", "1%", "Under 1%", "Under 1%"), listOf(.9999f, .617f, .0051f, .004f, 0f).map(::chance))
    }

    @Test fun aBlurryPhotoIsAnsweredButNeverFirmlyAndABlankOneIsNot() {
        val good = find { r, t -> sure(r, t) }
        val blurry = EvidenceImage(RgbImage(320, 320, IntArray(320 * 320) { val v = 60 + (it % 320) / 3; (0xFF shl 24) or (v shl 16) or (v shl 8) or v }.also { it[0] = it[0] and 0xFF.inv() }))
        val report = recognizer(listOf(good)).quickScan(blurry)
        assertFalse(report.quality.single().usable)
        assertEquals(MatchStrength.POSSIBLE_MATCH, (report.outcome as RecognitionOutcome.Identified).strength)
        val blank = EvidenceImage(RgbImage(320, 320, IntArray(320 * 320) { 0xFF000000.toInt() }))
        assertTrue(recognizer(listOf(good)).quickScan(blank).outcome is RecognitionOutcome.InsufficientEvidence)
    }

    @Test fun aViewWithoutThePlantDoesNotHideTheAnswer() {
        val good = find { r, t -> sure(r, t) }
        val other = find { r, t -> r.kind == OrganismKind.NON_TARGET && r.located[25] >= r.located[t] }
        assertEquals(RecognitionOutcome.NotAPlant, recognizer(listOf(other)).quickScan(photo(0)).outcome)
        val both = recognizer(listOf(good, other)).deepScan(EvidenceBundle(listOf(photo(0), photo(1)))).outcome as RecognitionOutcome.Identified
        assertEquals(answer(good).primary, both.primary)
        assertEquals(MatchStrength.POSSIBLE_MATCH, both.strength)
    }

    private fun reading(kind: OrganismKind, species: Float, nonPlant: Float): EverydayHead.Reading {
        val scores = FloatArray(26)
        scores[0] = species
        scores[24] = 1f - species - nonPlant
        scores[25] = nonPlant
        return EverydayHead.Reading(scores, scores.copyOf(), kind)
    }

    @Test fun aConfidentNonTargetGateCannotBeOverruledByASpeciesGuess() {
        val r = recognizer(emptyList())
        // Previously this returned Species 0, despite an independent non-target verdict.
        assertEquals(RecognitionOutcome.NotAPlant,
            r.decide(listOf(reading(OrganismKind.NON_TARGET, .85f, .10f)), true))
    }

    @Test fun aNonPlantMajorityRejectsEvenWhenTheGateSaysPlant() {
        assertEquals(RecognitionOutcome.NotAPlant,
            recognizer(emptyList()).decide(listOf(reading(OrganismKind.PLANT, .30f, .60f)), true))
    }

    @Test fun aNonTargetViewDoesNotChangeTheRankingOfABotanicalView() {
        val plant = reading(OrganismKind.PLANT, .85f, .05f)
        val objectView = reading(OrganismKind.NON_TARGET, .90f, .05f)
        val r = recognizer(emptyList())
        val single = r.decide(listOf(plant), true) as RecognitionOutcome.Identified
        val mixed = r.decide(listOf(plant, objectView), true) as RecognitionOutcome.Identified
        assertEquals(single.primary, mixed.primary)
        assertEquals(MatchStrength.POSSIBLE_MATCH, mixed.strength)
    }

    @Test fun onlyAStrongAlarmHoldsAHarmlessName() {
        fun hold(x: FloatArray) = recognizer(listOf(x)).quickScan(photo(0)).guardEvidence!!.sharedHazard!!.let { it.aggregateHazardAlert to it.hold }
        assertEquals(true to false, hold(find { r, t -> sure(r, t) && !head.isSevere(t) && head.warns(r) && !head.holdsBack(r) }))
        assertEquals(true to true, hold(find { r, t -> sure(r, t) && !head.isSevere(t) && head.holdsBack(r) }))
        assertEquals(true to false, hold(find { r, t -> sure(r, t) && head.isSevere(t) && head.holdsBack(r) }))
    }

    @Test fun dangerCheckRunsOnRejectedPhotosAndSecondPhotosNeverCancelIt() {
        val rejected = find { r, t -> r.kind == OrganismKind.NON_TARGET && r.located[25] >= r.located[t] && head.warns(r) }
        val report = recognizer(listOf(rejected)).quickScan(photo(0))
        assertEquals(RecognitionOutcome.NotAPlant, report.outcome)
        assertTrue(report.guardEvidence!!.sharedHazard!!.aggregateHazardAlert)
        val danger = find { r, _ -> r.kind == OrganismKind.PLANT && head.warns(r) }
        val calm = find { r, t -> sure(r, t) && !head.warns(r) }
        val both = recognizer(listOf(danger, calm)).deepScan(EvidenceBundle(listOf(photo(0), photo(1))))
        assertTrue(both.guardEvidence!!.sharedHazard!!.aggregateHazardAlert)
        assertTrue(both.guardEvidence!!.sharedHazard!!.candidates.isNotEmpty())
    }

    private fun rejectingAuxiliary(): MiniNonPlantHead {
        val f = java.nio.ByteBuffer.allocate(MiniNonPlantHead.FILE_BYTES).order(java.nio.ByteOrder.LITTLE_ENDIAN)
        f.put("PRNP0001".toByteArray(Charsets.US_ASCII))
        f.putInt(768).putFloat(.7f).putFloat(10f)
        repeat(768) { f.putFloat(0f) }
        repeat(768) { f.putFloat(1f) }
        repeat(768) { f.putFloat(0f) }
        return MiniNonPlantHead.parse(f.array())
    }

    @Test fun auxiliaryCannotEraseBotanicalEvidenceOrPromoteConfidence() {
        val good = find { r, t -> sure(r, t) && !head.warns(r) }
        var calls = 0
        val report = recognizer(listOf(good), rejectingAuxiliary()) { calls++ }.quickScan(photo(0))
        val named = report.outcome as RecognitionOutcome.Identified
        assertEquals(answer(good).primary, named.primary)
        assertEquals(MatchStrength.POSSIBLE_MATCH, named.strength)
        assertEquals(1, calls)
    }

    @Test fun auxiliaryRejectsUnknownWithoutHazard() {
        val x = find { r, _ -> r.kind == OrganismKind.UNKNOWN && r.located[25] < .5f && !head.warns(r) }
        assertTrue(recognizer(listOf(x)).quickScan(photo(0)).outcome is RecognitionOutcome.Identified)
        assertEquals(RecognitionOutcome.NotAPlant, recognizer(listOf(x), rejectingAuxiliary()).quickScan(photo(0)).outcome)
    }

    @Test fun positiveHazardSurvivesAuxiliaryAndMixedViews() {
        val danger = find { r, _ -> r.kind == OrganismKind.PLANT && head.warns(r) }
        val other = find { r, _ -> r.kind == OrganismKind.NON_TARGET && !head.warns(r) }
        val report = recognizer(listOf(danger, other), rejectingAuxiliary()).deepScan(EvidenceBundle(listOf(photo(0), photo(1))))
        assertTrue(report.guardEvidence!!.sharedHazard!!.aggregateHazardAlert)
        assertTrue(report.outcome is RecognitionOutcome.Identified)
    }

    @Test fun sharpViewDoesNotEraseBlurryHazardEvidence() {
        val calm = find { r, t -> sure(r, t) && !head.warns(r) }
        val danger = find { r, _ -> r.kind == OrganismKind.PLANT && head.warns(r) }
        val blurry = EvidenceImage(RgbImage(320, 320, IntArray(320 * 320) { val v = 60 + (it % 320) / 3; (0xFF shl 24) or (v shl 16) or (v shl 8) or v }.also { it[0] = (it[0] and 0xFF.inv()) or 1 }))
        var calls = 0
        val report = recognizer(listOf(calm, danger), null) { calls++ }.deepScan(EvidenceBundle(listOf(photo(0), blurry)))
        assertFalse(report.quality[1].usable)
        assertEquals(2, calls)
        assertTrue(report.guardEvidence!!.sharedHazard!!.aggregateHazardAlert)
    }

    @Test fun objectMajorityDoesNotDiluteAnotherBotanicalView() {
        val plant = reading(OrganismKind.PLANT, .85f, .05f)
        val objectView = reading(OrganismKind.UNKNOWN, .05f, .90f)
        val r = recognizer(emptyList())
        val single = r.decide(listOf(plant), true) as RecognitionOutcome.Identified
        val mixed = r.decide(listOf(plant, objectView), true) as RecognitionOutcome.Identified
        assertEquals(single.primary, mixed.primary)
        assertEquals(MatchStrength.POSSIBLE_MATCH, mixed.strength)
    }

    @Test fun repeatedPhotosAreNotASecondView() {
        val x = cases[0].x
        assertEquals(recognizer(listOf(x)).quickScan(photo(0)).outcome, recognizer(listOf(x)).deepScan(EvidenceBundle(listOf(photo(0), photo(0)))).outcome)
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
