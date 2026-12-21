package com.genesisentertainment.botanical.recognition

import com.genesisentertainment.botanical.evidence.RgbImage
import java.security.MessageDigest
import kotlin.math.abs

/** Research comparison only. Never returns a confirmed identification or a probability. */
class Gf003ResearchModel private constructor(private val rows: List<Row>) {
    private data class Row(val id: String, val name: String, val bias: Double, val weights: DoubleArray)
    data class Comparison(val taxonId: String, val name: String, val score: Double)
    val speciesCount: Int get() = rows.size
    fun compare(image: RgbImage): List<Comparison> {
        val f = features(image)
        return rows.map { r -> Comparison(r.id, r.name, r.bias + f.indices.sumOf { f[it] * r.weights[it] }) }
            .sortedWith(compareByDescending<Comparison> { it.score }.thenBy { it.name })
    }
    companion object {
        const val DIMENSION = 88
        private const val N = 32
        fun parse(bytes: ByteArray, expectedSha256: String): Gf003ResearchModel {
            require(bytes.size in 1..1_000_000 && expectedSha256.matches(Regex("[a-f0-9]{64}")))
            val actual = MessageDigest.getInstance("SHA-256").digest(bytes).joinToString("") { "%02x".format(it) }
            require(actual == expectedSha256) { "Research model checksum mismatch" }
            val lines = bytes.toString(Charsets.UTF_8).trimEnd('\n').split('\n')
            val header = lines.first().split('\t')
            require(header.size == 4 && header[0] == "PRGF003" && header[1] == "1" && header[2] == DIMENSION.toString())
            val count = header[3].toInt(); require(count in 2..100 && lines.size == count + 1)
            val rows = lines.drop(1).map { line ->
                val p = line.split('\t'); require(p.size == DIMENSION + 3)
                require(p[0].matches(Regex("pr_gbif_[0-9]+")) && p[1].matches(Regex("[A-Z][A-Za-z.-]+ [a-z][A-Za-z.-]+")))
                val v = p.drop(2).map { it.toDouble() }; require(v.all { it.isFinite() && abs(it) <= 10000 })
                Row(p[0], p[1], v[0], v.drop(1).toDoubleArray())
            }
            require(rows.map { it.id }.distinct().size == count && rows.map { it.name }.distinct().size == count)
            return Gf003ResearchModel(rows)
        }
        fun features(image: RgbImage): DoubleArray {
            require(minOf(image.width, image.height) >= N) { "Image too small for research comparison" }
            val side = minOf(image.width, image.height)
            val p = Array(N*N) { IntArray(3) }; val l = IntArray(N*N)
            for (y in 0 until N) for (x in 0 until N) {
                val sx = (image.width-side)/2 + ((2L*x+1)*side/(2*N)).toInt()
                val sy = (image.height-side)/2 + ((2L*y+1)*side/(2*N)).toInt()
                val i=y*N+x; val argb=image.argb[sy*image.width+sx]
                p[i][0]=(argb ushr 16) and 255; p[i][1]=(argb ushr 8) and 255; p[i][2]=argb and 255
                l[i]=(299*p[i][0]+587*p[i][1]+114*p[i][2])/1000
            }
            val f=DoubleArray(DIMENSION)
            for (c in 0..2) for (v in p) f[c*8+v[c]/32]+=1.0/(N*N)
            for (y in 0 until N) for (x in 0 until N) {
                val i=y*N+x
                if (x+1<N) f[24+abs(l[i+1]-l[i])/32]+=1.0/(N*(N-1))
                if (y+1<N) f[32+abs(l[i+N]-l[i])/32]+=1.0/(N*(N-1))
            }
            for (by in 0..3) for (bx in 0..3) for (c in 0..2) {
                var sum=0
                for (y in by*8 until by*8+8) for (x in bx*8 until bx*8+8) sum+=p[y*N+x][c]
                f[40+(by*4+bx)*3+c]=sum/(64.0*255)
            }
            return f
        }
    }
}
