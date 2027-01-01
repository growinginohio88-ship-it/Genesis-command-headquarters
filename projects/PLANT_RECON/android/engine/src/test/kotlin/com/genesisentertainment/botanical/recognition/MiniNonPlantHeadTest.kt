package com.genesisentertainment.botanical.recognition

import java.io.File
import java.nio.ByteBuffer
import java.nio.ByteOrder
import org.junit.Assert.*
import org.junit.Assume.assumeTrue
import org.junit.Test

class MiniNonPlantHeadTest {
    private fun model(bias: Float = 0f): ByteArray {
        val f = ByteBuffer.allocate(MiniNonPlantHead.FILE_BYTES).order(ByteOrder.LITTLE_ENDIAN)
        f.put("PRNP0001".toByteArray(Charsets.US_ASCII))
        f.putInt(768).putFloat(.7f).putFloat(bias)
        repeat(768) { f.putFloat(0f) }
        repeat(768) { f.putFloat(1f) }
        repeat(768) { f.putFloat(if (it == 0) 1f else 0f) }
        return f.array()
    }

    @Test fun knownScoreAndHazardPrecedence() {
        val head = MiniNonPlantHead.parse(model())
        val x = FloatArray(768).also { it[0] = kotlin.math.ln(3.0).toFloat() }
        assertEquals(.75, head.nonPlantProbability(x), 1e-7)
        assertTrue(head.shouldReject(x, hasHazardEvidence = false))
        assertFalse(head.shouldReject(x, hasHazardEvidence = true))
    }

    @Test fun rejectsCorruptFilesAndInputs() {
        val raw = model()
        for (bad in listOf(raw.copyOf(raw.size - 1), raw + 0, raw.copyOf().also { it[0] = 0 })) {
            assertThrows(IllegalArgumentException::class.java) { MiniNonPlantHead.parse(bad) }
        }
        for (offset in listOf(20, 20 + 768 * 8)) {
            val bad = raw.copyOf()
            ByteBuffer.wrap(bad).order(ByteOrder.LITTLE_ENDIAN).putFloat(offset, Float.NaN)
            assertThrows(IllegalArgumentException::class.java) { MiniNonPlantHead.parse(bad) }
        }
        val zeroStd = raw.copyOf()
        ByteBuffer.wrap(zeroStd).order(ByteOrder.LITTLE_ENDIAN).putFloat(20 + 768 * 4, 0f)
        assertThrows(IllegalArgumentException::class.java) { MiniNonPlantHead.parse(zeroStd) }
        val head = MiniNonPlantHead.parse(raw)
        assertThrows(IllegalArgumentException::class.java) { head.nonPlantProbability(FloatArray(2)) }
        assertThrows(IllegalArgumentException::class.java) { head.nonPlantProbability(FloatArray(768) { Float.POSITIVE_INFINITY }) }
    }

    @Test fun extremeLogitsAreStable() {
        assertEquals(1.0, MiniNonPlantHead.parse(model(1000f)).nonPlantProbability(FloatArray(768)), 0.0)
        assertEquals(0.0, MiniNonPlantHead.parse(model(-1000f)).nonPlantProbability(FloatArray(768)), 0.0)
    }


    private fun compactModel(hidden: Int = 2): ByteArray {
        val size = 24 + 4 * (2 * 768 + 768 * hidden + 2 * hidden)
        val f = ByteBuffer.allocate(size).order(ByteOrder.LITTLE_ENDIAN)
        f.put("PRNP0002".toByteArray(Charsets.US_ASCII))
        f.putInt(768).putInt(hidden).putFloat(.7f).putFloat(0f)
        repeat(768) { f.putFloat(0f) }
        repeat(768) { f.putFloat(1f) }
        repeat(hidden) { h -> repeat(768) { i -> f.putFloat(if (i == 0) (if (h == 0) 1f else -1f) else 0f) } }
        repeat(hidden) { f.putFloat(0f) }
        repeat(hidden) { h -> f.putFloat(if (h == 0) 1f else if (h == 1) -1f else 0f) }
        return f.array()
    }

    @Test fun compactReluHeadHandlesBothSignsAndHazardPrecedence() {
        val head = MiniNonPlantHead.parse(compactModel())
        for ((value, expected) in listOf(kotlin.math.ln(3.0).toFloat() to .75, -kotlin.math.ln(3.0).toFloat() to .25)) {
            val x = FloatArray(768).also { it[0] = value }
            assertEquals(expected, head.nonPlantProbability(x), 1e-7)
            assertFalse(head.shouldReject(x, hasHazardEvidence = true))
        }
    }

    @Test fun compactDimensionsAndMatricesAreValidated() {
        val raw = compactModel()
        for (bad in listOf(raw.copyOf(raw.size - 1), raw + 0)) {
            assertThrows(IllegalArgumentException::class.java) { MiniNonPlantHead.parse(bad) }
        }
        for (hidden in listOf(0, MiniNonPlantHead.MAX_HIDDEN + 1)) {
            val bad = raw.copyOf()
            ByteBuffer.wrap(bad).order(ByteOrder.LITTLE_ENDIAN).putInt(12, hidden)
            assertThrows(IllegalArgumentException::class.java) { MiniNonPlantHead.parse(bad) }
        }
        val bad = raw.copyOf()
        ByteBuffer.wrap(bad).order(ByteOrder.LITTLE_ENDIAN).putFloat(24 + 768 * 8, Float.NaN)
        assertThrows(IllegalArgumentException::class.java) { MiniNonPlantHead.parse(bad) }
    }

    @Test fun widerHeadPreservesScoreAndHazardOverride() {
        for (width in listOf(128, MiniNonPlantHead.MAX_HIDDEN)) {
            val raw = compactModel(width)
            assertTrue(raw.size < 1_000_000)
            val head = MiniNonPlantHead.parse(raw)
            val x = FloatArray(768).also { it[0] = kotlin.math.ln(3.0).toFloat() }
            assertEquals(.75, head.nonPlantProbability(x), 1e-7)
            assertTrue(head.shouldReject(x, hasHazardEvidence = false))
            assertFalse(head.shouldReject(x, hasHazardEvidence = true))
        }
    }

    @Test fun trainedCandidateMatchesPython() {
        val directory = System.getenv("MINI_GATE_PARITY_DIR")
        assumeTrue("actual trained candidate is provided by the mini audit job", directory != null)
        val root = File(requireNotNull(directory))
        val head = MiniNonPlantHead.parse(File(root, "mini_nonplant_gate.bin").readBytes())
        val f = ByteBuffer.wrap(File(root, "parity_features.bin").readBytes()).order(ByteOrder.LITTLE_ENDIAN)
        val rows = f.int
        assertEquals(768, f.int)
        assertTrue(rows in 1..256)
        val expected = File(root, "parity_scores.tsv").readLines()
        assertEquals(rows, expected.size)
        repeat(rows) { row ->
            val x = FloatArray(768) { f.float }
            val fields = expected[row].split('\t')
            assertEquals(fields[0].toDouble(), head.nonPlantProbability(x), 1e-7)
            assertEquals(fields[1] == "1", head.shouldReject(x, hasHazardEvidence = false))
            assertFalse(head.shouldReject(x, hasHazardEvidence = true))
        }
        assertFalse(f.hasRemaining())
    }
}
