package com.genesisentertainment.botanical

import com.genesisentertainment.botanical.recognition.ReferenceIndex
import org.junit.Assert.*
import org.junit.Test
import java.io.ByteArrayOutputStream
import java.io.DataOutputStream
import java.security.MessageDigest

class ReferenceIndexTest {
    private fun hash(data:ByteArray) = MessageDigest.getInstance("SHA-256").digest(data).joinToString(""){"%02x".format(it)}
    private fun pack(vararg rows:Pair<String,Int>):ByteArray {
        val b=ByteArrayOutputStream()
        DataOutputStream(b).use { o ->
            o.writeInt(0x50525631); o.writeShort(16); o.writeInt(rows.size)
            for((id,axis) in rows) {
                val bytes=id.toByteArray()
                o.writeShort(bytes.size); o.write(bytes)
                o.write(ByteArray(16){if(it==axis)127.toByte() else 0})
            }
        }
        return b.toByteArray()
    }
    private val bytes=pack("oak" to 0,"oak" to 2,"maple" to 1)
    private val index=ReferenceIndex.parse(bytes,16,hash(bytes))
    @Test fun speciesViewsAreMerged() {
        assertEquals(3,index.referenceCount);assertEquals(2,index.taxonCount)
        val good=index.search(FloatArray(16){if(it==0)1f else 0f},.8,.2)
        assertTrue(good.passes);assertEquals("oak",good.matches[0].taxon)
        assertEquals(2,good.matches.size)
    }
    @Test fun ambiguityAndNovelVectorsAreRejected() {
        assertFalse(index.search(FloatArray(16){if(it==0||it==1)1f else 0f},.6,.2).passes)
        assertFalse(index.search(FloatArray(16){if(it==4)1f else 0f},.8,.2).passes)
    }
    @Test fun invalidPackRejected() {
        assertTrue(runCatching { ReferenceIndex.parse(bytes,16,"0".repeat(64)) }.isFailure)
        val truncated=bytes.copyOf(bytes.size-1)
        assertTrue(runCatching { ReferenceIndex.parse(truncated,16,hash(truncated)) }.isFailure)
        val duplicate=pack("oak" to 0,"oak" to 0)
        assertTrue(runCatching { ReferenceIndex.parse(duplicate,16,hash(duplicate)) }.isFailure)
    }
    @Test fun invalidQueryRejected() {
        assertTrue(runCatching { index.search(FloatArray(16),.8,.2) }.isFailure)
        assertTrue(runCatching { index.search(FloatArray(16){Float.NaN},.8,.2) }.isFailure)
    }
}
