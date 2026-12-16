package com.genesisentertainment.botanical.recognition

import com.genesisentertainment.botanical.evidence.RgbImage
import java.security.MessageDigest
import org.junit.Test
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Assert.assertThrows

class Gf003ResearchModelTest {
    private fun sha(b: ByteArray) = MessageDigest.getInstance("SHA-256").digest(b).joinToString("") { "%02x".format(it) }
    private fun model(): ByteArray {
        fun line(id: String, name: String, bias: Double) =
            (listOf(id,name,bias.toString()) + List(88) { "0.0" }).joinToString("\t")
        return ("PRGF003\t1\t88\t2\n" + line("pr_gbif_1","Acer rubrum",.2) + "\n" +
            line("pr_gbif_2","Pinus strobus",.4) + "\n").toByteArray()
    }
    @Test fun blackFeatures() {
        val f = Gf003ResearchModel.features(RgbImage(64,64,IntArray(4096)))
        assertEquals(88,f.size)
        for (i in listOf(0,8,16,24,32)) assertTrue(kotlin.math.abs(f[i]-1.0)<1e-9)
        for (i in f.indices.filter { it !in listOf(0,8,16,24,32) }) assertEquals(0.0,f[i],0.0)
    }
    @Test fun modelIntegrityAndRanking() {
        val b=model()
        val m=Gf003ResearchModel.parse(b,sha(b))
        assertEquals("Pinus strobus",m.compare(RgbImage(32,32,IntArray(1024))).first().name)
        assertThrows(IllegalArgumentException::class.java) { Gf003ResearchModel.parse(b,"0".repeat(64)) }
        assertThrows(IllegalArgumentException::class.java) { m.compare(RgbImage(2,2,IntArray(4))) }
        val corrupt=b.toString(Charsets.UTF_8).replace("0.4","NaN").toByteArray()
        assertThrows(IllegalArgumentException::class.java) { Gf003ResearchModel.parse(corrupt,sha(corrupt)) }
    }
}
