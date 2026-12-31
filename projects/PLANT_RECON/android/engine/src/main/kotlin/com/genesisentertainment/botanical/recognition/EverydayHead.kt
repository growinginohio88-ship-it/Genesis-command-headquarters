package com.genesisentertainment.botanical.recognition

import java.nio.ByteBuffer
import java.nio.ByteOrder
import kotlin.math.abs
import kotlin.math.exp
import kotlin.math.floor
import kotlin.math.ln
import kotlin.math.max
import kotlin.math.sqrt

/** int8 matrix with one scale per row. */
internal class ByteMatrix(val rows: Int, val cols: Int, private val scale: FloatArray, private val data: ByteArray, private val bias: FloatArray?) {
    /** out = M x + bias */
    fun times(x: FloatArray): FloatArray {
        require(x.size == cols)
        return FloatArray(rows) { r ->
            var sum = 0f
            var at = r * cols
            for (v in x) sum += data[at++] * v
            sum * scale[r] + (bias?.get(r) ?: 0f)
        }
    }

    companion object {
        fun read(b: ByteBuffer): ByteMatrix {
            val rows = b.int
            val cols = b.int
            val hasBias = b.int
            require(rows in 1..20_000 && cols in 1..20_000 && hasBias in 0..1) { "model head: bad matrix" }
            return ByteMatrix(rows, cols, b.floats(rows), ByteArray(rows * cols).also { b.get(it) }, if (hasBias == 1) b.floats(rows) else null)
        }
    }
}

private fun ByteBuffer.floats(n: Int) = FloatArray(n) { float }

/**
 * Everything the app decides after the image network, for one photo: species scores, the place, month and
 * abundance prior, organism gate and the Recon Guard warning mass. A line-by-line port of training/train_roster2.py;
 * training/export_everyday.py writes the file and the parity fixture the tests check against.
 */
class EverydayHead private constructor(
    val speciesCount: Int,
    private val temperature: Float,
    private val placeWeight: Float,
    private val monthWeight: Float,
    private val commonWeight: Float,
    val nonPlantMax: Float,
    val speciesMin: Float,
    val unknownMax: Float,
    val genusMin: Float,
    val genusUnknownMax: Float,
    /** How much a dangerous plant that people rarely meet adds to the danger score; everyday dangers count in full. */
    private val otherDanger: Float,
    private val alarmWithPlace: Alarm,
    private val alarmWithoutPlace: Alarm,
    private val gateMinimum: Float,
    private val gateMargin: Float,
    private val mean: FloatArray,
    private val std: FloatArray,
    private val gateW: FloatArray,
    private val gateB: FloatArray,
    private val linear: ByteMatrix,
    private val a: ByteMatrix,
    private val b: ByteMatrix,
    private val c: ByteMatrix,
    private val total: IntArray,
    private val common: FloatArray,
    private val genus: IntArray,
    private val season: Array<FloatArray>,
    private val cells: Map<Int, IntArray>,
    private val severe: ByteArray,
    private val kingdom: ByteArray,
) {
    /**
     * [located] ranks species; [plain] ignores place, month and abundance, so location can never talk the app out of a warning.
     * [placed] is true when a location was used.
     */
    class Reading(val located: FloatArray, val plain: FloatArray, val kind: OrganismKind, val placed: Boolean = false)

    /** Danger scores from which a warning is shown, and from which a harmless name is kept back as well. */
    internal class Alarm(val warn: Float, val hold: Float)

    fun isSevere(species: Int) = severe[species] != 0.toByte()
    fun warns(r: Reading) = dangerScore(r) >= alarm(r).warn
    fun holdsBack(r: Reading) = dangerScore(r) >= alarm(r).hold
    private fun alarm(r: Reading) = if (r.placed) alarmWithPlace else alarmWithoutPlace
    fun genusOf(species: Int) = genus[species]
    fun kindOf(species: Int) = if (kingdom[species].toInt() == 0) OrganismKind.PLANT else OrganismKind.FUNGUS_OR_LICHEN

    fun read(embedding: FloatArray, location: GeoPoint?, month: Int?): Reading {
        require(embedding.size == DIM && embedding.all { it.isFinite() }) { "bad embedding" }
        val logits = scores(embedding)
        val base = Preprocessor.softmax(FloatArray(logits.size) { logits[it] / temperature })
        val known = (0 until speciesCount).sumOf { base[it].toDouble() }.toFloat()
        fun posterior(bonus: (Int) -> Float): FloatArray {
            val species = Preprocessor.softmax(FloatArray(speciesCount) { logits[it] / temperature + bonus(it) })
            // The prior reorders species; it must not change how much mass goes to unsupported or non-plant.
            return FloatArray(base.size) { if (it < speciesCount) species[it] * known else base[it] }
        }
        val near = location?.let(::placeScores)
        val time = month?.takeIf { it in 1..12 }?.let { season[it - 1] }
        val plain = posterior { 0f }
        val located = posterior { (near?.get(it) ?: 0f) * placeWeight + (time?.get(it) ?: 0f) * monthWeight + common[it] * commonWeight }
        return Reading(located, plain, gate(embedding), location != null)
    }

    /** Log-odds of the weighted probability on seriously dangerous species. */
    fun dangerScore(r: Reading): Float {
        fun mass(p: FloatArray, level: Int): Double { var s = 0.0; for (i in 0 until speciesCount) if (severe[i].toInt() == level) s += p[i]; return s }
        fun most(level: Int) = max(mass(r.located, level), mass(r.plain, level))
        val m = (most(EVERYDAY) + otherDanger * most(OTHER)).coerceIn(1e-9, 1 - 1e-7)
        return (ln(m) - ln(1 - m)).toFloat()
    }

    private fun scores(x: FloatArray): FloatArray {
        val z = FloatArray(DIM) { (x[it] - mean[it]) / std[it] }
        val h = a.times(z)
        for (i in h.indices) h[i] = gelu(h[i])
        val out = linear.times(z)
        val extra = c.times(b.times(h))
        for (i in out.indices) out[i] += extra[i]
        return out
    }

    private fun gate(x: FloatArray): OrganismKind {
        val p = Preprocessor.softmax(FloatArray(4) { k -> var s = gateB[k]; for (i in 0 until DIM) s += x[i] * gateW[i * 4 + k]; s })
        val ranked = p.indices.sortedByDescending { p[it] }
        return if (p[ranked[0]] < gateMinimum || p[ranked[0]] - p[ranked[1]] < gateMargin) OrganismKind.UNKNOWN else OrganismKind.entries[ranked[0]]
    }

    private fun near(cell: Int, reach: Int): FloatArray {
        val row = cell / COLS
        val col = cell % COLS
        val out = FloatArray(speciesCount)
        for (dr in -reach..reach) for (dc in -reach..reach) {
            if (row + dr !in 0 until ROWS) continue
            val packed = cells[(row + dr) * COLS + Math.floorMod(col + dc, COLS)] ?: continue
            val weight = 1f / (1 + max(abs(dr), abs(dc)))
            for (v in packed) out[v ushr 16] += (v and 0xFFFF) * weight
        }
        return out
    }

    private fun placeScores(p: GeoPoint): FloatArray {
        val cell = floor((p.latitude + 90) / CELL).toInt().coerceIn(0, ROWS - 1) * COLS +
            floor((p.longitude + 180) / CELL).toInt().coerceIn(0, COLS - 1)
        val local = near(cell, 1)
        val wide = near(cell, 4)
        val average = (wide.sumOf { it.toDouble() } / speciesCount).toFloat()
        return FloatArray(speciesCount) {
            ln((local[it] + .05f * (wide[it] + .02f) / (average + .02f)) / (total[it] + 1) + 1e-5f)
        }
    }

    companion object {
        const val DIM = 768
        private const val CELL = 2.0
        private const val ROWS = 90
        private const val COLS = 180
        private const val OTHER = 1
        private const val EVERYDAY = 2
        private val MAGIC = "PREV0003".toByteArray(Charsets.US_ASCII)

        /** Exact GELU, x * Phi(x), with the Numerical Recipes erfc (relative error below 1.2e-7). */
        internal fun gelu(x: Float): Float {
            val v = x / sqrt(2.0)
            val t = 1 / (1 + 0.5 * abs(v))
            val e = t * exp(-v * v - 1.26551223 + t * (1.00002368 + t * (0.37409196 + t * (0.09678418 + t * (-0.18628806 +
                t * (0.27886807 + t * (-1.13520398 + t * (1.48851587 + t * (-0.82215223 + t * 0.17087277)))))))))
            return (x * (if (v >= 0) 2 - e else e) / 2).toFloat()
        }

        fun parse(bytes: ByteArray): EverydayHead {
            val f = ByteBuffer.wrap(bytes).order(ByteOrder.LITTLE_ENDIAN)
            require(ByteArray(8).also { f.get(it) }.contentEquals(MAGIC)) { "model head: bad header" }
            val n = f.int
            require(n in 1..20_000 && f.int == DIM) { "model head: bad size" }
            val s = f.floats(16)
            require(s.all { it.isFinite() } && s[0] > 0 && s[9] in 0f..1f && s[11] >= s[10] && s[13] >= s[12]) { "model head: bad settings" }
            val mean = f.floats(DIM)
            val std = f.floats(DIM)
            val gateW = f.floats(DIM * 4)
            val gateB = f.floats(4)
            val linear = ByteMatrix.read(f)
            val a = ByteMatrix.read(f)
            val b = ByteMatrix.read(f)
            val c = ByteMatrix.read(f)
            require(linear.rows == n + 2 && linear.cols == DIM && a.cols == DIM && b.cols == a.rows && c.cols == b.rows && c.rows == n + 2) { "model head: shapes" }
            val total = IntArray(n) { f.int }
            val common = f.floats(n)
            require(common.all { it.isFinite() }) { "model head: abundance" }
            val genus = IntArray(n) { f.short.toInt() and 0xFFFF }
            val raw = Array(12) { FloatArray(n) { (f.short.toInt() and 0xFFFF).toFloat() } }
            // Each month counts itself plus half of its neighbours; compared with the species' average month.
            val smooth = Array(12) { m -> FloatArray(n) { raw[m][it] + .5f * (raw[(m + 11) % 12][it] + raw[(m + 1) % 12][it]) } }
            val year = FloatArray(n) { i -> smooth.sumOf { it[i].toDouble() }.toFloat() }
            val season = Array(12) { m -> FloatArray(n) { ln((smooth[m][it] + 1) / (year[it] / 12 + 1)) } }
            val cells = HashMap<Int, IntArray>()
            repeat(f.int) {
                val cell = f.short.toInt() and 0xFFFF
                cells[cell] = IntArray(f.short.toInt() and 0xFFFF) {
                    val species = f.short.toInt() and 0xFFFF
                    require(species < n) { "model head: species out of range" }
                    (species shl 16) or (f.short.toInt() and 0xFFFF)
                }
            }
            val severe = ByteArray(n).also { f.get(it) }
            require(severe.all { it in 0..EVERYDAY }) { "model head: danger levels" }
            val kingdom = ByteArray(n).also { f.get(it) }
            require(!f.hasRemaining()) { "model head: trailing bytes" }
            return EverydayHead(n, s[0], s[1], s[2], s[3], s[4], s[5], s[6], s[7], s[8], s[9], Alarm(s[10], s[11]), Alarm(s[12], s[13]), s[14], s[15], mean, std, gateW, gateB,
                linear, a, b, c, total, common, genus, season, cells, severe, kingdom)
        }
    }
}
