package com.genesisentertainment.plantrecon.recognition

import android.content.Context
import com.genesisentertainment.botanical.evidence.RgbImage
import com.genesisentertainment.botanical.recognition.BotanicalRecognizer
import com.genesisentertainment.botanical.recognition.CentreSquare
import com.genesisentertainment.botanical.recognition.EverydayHead
import com.genesisentertainment.botanical.recognition.EverydayRecognizer
import com.genesisentertainment.botanical.recognition.GuardedRecognizer
import com.genesisentertainment.botanical.recognition.MiniNonPlantHead
import com.genesisentertainment.plantrecon.BuildConfig
import com.genesisentertainment.botanical.recognition.ModelInfo
import com.genesisentertainment.botanical.recognition.ModelLoader
import com.genesisentertainment.botanical.recognition.PhotoEmbedder
import com.genesisentertainment.botanical.recognition.ReconGuard
import com.genesisentertainment.botanical.taxonomy.LabelMap
import com.genesisentertainment.botanical.taxonomy.LabelTarget
import com.genesisentertainment.plantrecon.data.SqliteBotanicalData
import java.util.Calendar
import org.json.JSONObject

/** The image network on LiteRT: a centre square in, its description out. */
internal class LiteRtEmbedder(bytes: ByteArray, private val size: Int) : PhotoEmbedder {
    private val runtime = LiteRtRuntime(size, size, bytes)

    init {
        if (runtime.outputSize != EverydayHead.DIM) { runtime.close(); error("image network output size") }
    }

    override val runtimeName get() = runtime.runtimeName
    override fun embed(image: RgbImage): FloatArray = runtime.infer(CentreSquare.of(image, size))
    override fun close() = runtime.close()
}

/**
 * Loads the 336 px recognizer from assets/everyday, written by training/package_everyday.py. Every file must match
 * its recorded checksum and every label must exist in the bundled catalog, or nothing is loaded.
 */
object EverydayModel {
    const val DIR = "everyday"

    fun create(context: Context, data: SqliteBotanicalData): BotanicalRecognizer? {
        val source = AssetModelSource(context.assets, DIR)
        val spec = JSONObject((source.read("everyday.json") ?: return null).toString(Charsets.UTF_8))
        fun file(key: String): ByteArray {
            val entry = spec.getJSONObject("files").getJSONObject(key)
            val bytes = requireNotNull(source.read(entry.getString("name"))) { "$key missing" }
            require(ModelLoader.sha256Hex(bytes) == entry.getString("sha256")) { "$key checksum" }
            return bytes
        }
        val labels = LabelMap.parse(file("labels").toString(Charsets.UTF_8))
        require(labels.entries.all { val t = it.target; t !is LabelTarget.TaxonLabel || data.taxon(t.taxonId) != null }) { "unknown taxon" }
        val head = EverydayHead.parse(file("head"))
        val imageGraph = file("embedder")
        val auxiliary = if (BuildConfig.UNIFIED_RESEARCH || BuildConfig.UNIFIED_RELEASE) {
            val meta = JSONObject(requireNotNull(source.read("mini_gate_metadata.json")).toString(Charsets.UTF_8))
            for (manifest in listOf(spec, meta)) {
                if (BuildConfig.UNIFIED_RELEASE) {
                    require(!manifest.getBoolean("research_only") && manifest.getBoolean("shipping_allowed")) { "approved release manifest required" }
                    require(manifest.getString("release_approval") == "CEO-2027-01-01-PLANT-RECON-034") { "release approval mismatch" }
                } else {
                    require(manifest.getBoolean("research_only") && !manifest.getBoolean("shipping_allowed")) { "research manifest required" }
                }
            }
            if (BuildConfig.UNIFIED_RELEASE) {
                require(meta.getString("sha256") == "fd19fe251f8c39696b97c736efccb46afb703965cae68317222122aaa17dc0d4") { "release auxiliary identity" }
                require(meta.getString("phone_embedder_sha256") == "4b82214e22e505be4e0f40b7981d5967c210ea7ab4b0752b05f9a1c21a91c823") { "release graph identity" }
                require(meta.getString("species_head_sha256") == "46b3d7f72d45d2ea0d1aa4862edb5654fc9e4bef853a32b8d24773f198b14e66") { "release species identity" }
                require(spec.getJSONObject("files").getJSONObject("labels").getString("sha256") == "5c048694301dafc302aade15b047b3a343b532759547acf79a4e33b81577d9a7") { "release labels identity" }
            }
            require(meta.getInt("feature_dimension") == EverydayHead.DIM && meta.getString("file") == "mini_nonplant_gate.bin") { "auxiliary feature contract" }
            require(meta.getString("phone_embedder_sha256") == ModelLoader.sha256Hex(imageGraph)) { "auxiliary embedder mismatch" }
            require(meta.getString("species_head_sha256") == spec.getJSONObject("files").getJSONObject("head").getString("sha256")) { "auxiliary species head mismatch" }
            val bytes = requireNotNull(source.read("mini_nonplant_gate.bin"))
            require(ModelLoader.sha256Hex(bytes) == meta.getString("sha256")) { "auxiliary checksum" }
            MiniNonPlantHead.parse(bytes)
        } else null
        val embedder = LiteRtEmbedder(imageGraph, spec.getInt("input"))
        return try {
            val info = ModelInfo(
                modelId = "genesis-everyday", modelVersion = spec.getString("version"), labelMapVersion = labels.version,
                runtime = embedder.runtimeName, synthetic = false, researchOnly = spec.getBoolean("research_only"), locationPrior = true,
            )
            GuardedRecognizer(
                EverydayRecognizer(embedder, head, labels, info, month = { Calendar.getInstance().get(Calendar.MONTH) + 1 }, nonPlantHead = auxiliary),
                ReconGuard(data, data),
            )
        } catch (e: Exception) {
            embedder.close()
            throw e
        }
    }
}
