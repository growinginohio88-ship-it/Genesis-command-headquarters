package com.genesisentertainment.botanical.recognition

import com.genesisentertainment.botanical.storage.Compatibility
import com.genesisentertainment.botanical.storage.DatabaseInfo
import com.genesisentertainment.botanical.taxonomy.LabelMap
import com.genesisentertainment.botanical.taxonomy.LabelMapValidator
import com.genesisentertainment.botanical.taxonomy.TaxonomyRepository
import java.io.StringReader
import java.security.MessageDigest
import java.util.Properties

enum class InputScaling { ZERO_TO_ONE, MINUS_ONE_TO_ONE, ZERO_TO_255 }

enum class OutputActivation { PROBABILITIES, LOGITS }

/**
 * Decision thresholds shipped *with* a model. They must come from a documented evaluation
 * ([ModelManifest.thresholdEvidence]); the engine refuses manifests without them.
 * Scores are raw model outputs, not calibrated probabilities, and are never shown to users.
 */
data class AbstentionThresholds(
    val identifyMinScore: Float,
    val identifyMinMargin: Float,
    val closeMatchMinScore: Float,
    val groupMinScore: Float,
    val nonPlantRejectScore: Float,
    val possibilityMinScore: Float,
    val deepScanMinImages: Int,
    val groupMinMargin: Float = 0f,
    val groupMinTopScore: Float = 0f,
    val groupMaxUnknownMass: Float = 1f,
) {
    init {
        for ((name, v) in listOf(
            "identifyMinScore" to identifyMinScore, "identifyMinMargin" to identifyMinMargin,
            "closeMatchMinScore" to closeMatchMinScore,
            "nonPlantRejectScore" to nonPlantRejectScore, "possibilityMinScore" to possibilityMinScore,
            "groupMinMargin" to groupMinMargin, "groupMinTopScore" to groupMinTopScore,
            "groupMaxUnknownMass" to groupMaxUnknownMass,
        )) require(v in 0f..1f) { "$name must be within 0..1" }
        require(groupMinScore in 0f..1.01f) { "groupMinScore must be within 0..1.01" }
        require(closeMatchMinScore >= identifyMinScore) { "closeMatchMinScore must be >= identifyMinScore" }
        require(deepScanMinImages >= 2) { "Deep Scan needs at least two images" }
    }
}

data class ModelManifest(
    val modelId: String,
    val modelVersion: String,
    val modelFile: String,
    val modelSha256: String,
    val labelMapFile: String,
    val labelMapVersion: String,
    val labelMapSha256: String,
    val runtime: String,
    val inputWidth: Int,
    val inputHeight: Int,
    val inputScaling: InputScaling,
    val outputActivation: OutputActivation,
    val quantization: String,
    val license: String,
    val provenance: String,
    val minDbSchemaVersion: Int,
    val thresholds: AbstentionThresholds,
    val thresholdEvidence: String,
    /** True only for explicitly synthetic test fixtures. Synthetic models never count as real recognition. */
    val synthetic: Boolean,
    /** Must be explicitly true before a model can be loaded from the shipping assets directory. */
    val licenseReviewed: Boolean = false,
    /** Optional independent organism gate. Required for any non-synthetic deployment. */
    val gate: OrganismGateManifest? = null,
    val cropFraction: Float = 1f,
    /** Optional second species model over the same label map; thresholds then apply to combined scores. */
    val support: SupportModelManifest? = null,
    /** Optional offline presence map; used only after the user opts into approximate location. */
    val geo: GeoPriorManifest? = null,
) {
    companion object {
        /** Parses `model.properties`. Throws [IllegalArgumentException] with the first problem found. */
        fun parse(text: String): ModelManifest {
            val p = Properties().apply { load(StringReader(text)) }
            fun s(key: String): String = p.getProperty(key)?.trim()?.takeIf { it.isNotEmpty() }
                ?: throw IllegalArgumentException("model manifest missing '$key'")
            fun i(key: String): Int = s(key).toIntOrNull() ?: throw IllegalArgumentException("'$key' must be an integer")
            fun f(key: String): Float = s(key).toFloatOrNull() ?: throw IllegalArgumentException("'$key' must be a number")
            fun optF(key: String, default: Float): Float {
                val raw = p.getProperty(key)?.trim()?.takeIf { it.isNotEmpty() } ?: return default
                return raw.toFloatOrNull() ?: throw IllegalArgumentException("'$key' must be a number")
            }
            val sha = Regex("^[0-9a-f]{64}$")
            val manifest = ModelManifest(
                modelId = s("model.id"),
                modelVersion = s("model.version"),
                modelFile = s("model.file"),
                modelSha256 = s("model.sha256").lowercase(),
                labelMapFile = s("labels.file"),
                labelMapVersion = s("labels.version"),
                labelMapSha256 = s("labels.sha256").lowercase(),
                runtime = s("runtime"),
                inputWidth = i("input.width"),
                inputHeight = i("input.height"),
                inputScaling = InputScaling.valueOf(s("input.scaling")),
                outputActivation = OutputActivation.valueOf(s("output.activation")),
                quantization = s("quantization"),
                license = s("license"),
                provenance = s("provenance"),
                minDbSchemaVersion = i("db.minSchemaVersion"),
                thresholds = AbstentionThresholds(
                    identifyMinScore = f("threshold.identifyMinScore"),
                    identifyMinMargin = f("threshold.identifyMinMargin"),
                    closeMatchMinScore = f("threshold.closeMatchMinScore"),
                    groupMinScore = f("threshold.groupMinScore"),
                    nonPlantRejectScore = f("threshold.nonPlantRejectScore"),
                    possibilityMinScore = f("threshold.possibilityMinScore"),
                    deepScanMinImages = i("threshold.deepScanMinImages"),
                    groupMinMargin = optF("threshold.groupMinMargin", 0f),
                    groupMinTopScore = optF("threshold.groupMinTopScore", 0f),
                    groupMaxUnknownMass = optF("threshold.groupMaxUnknownMass", 1f),
                ),
                thresholdEvidence = s("threshold.evidence"),
                synthetic = s("synthetic").toBooleanStrict(),
                licenseReviewed = p.getProperty("production.license_reviewed")?.trim()?.equals("true", ignoreCase = true) ?: false,
                gate = OrganismGateManifest.parseOptional(p),
                cropFraction = p.getProperty("input.cropFraction", "1.0").toFloat(),
                support = SupportModelManifest.parseOptional(p),
                geo = GeoPriorManifest.parseOptional(p),
            )
            require(sha.matches(manifest.modelSha256)) { "model.sha256 must be 64 lowercase hex chars" }
            require(sha.matches(manifest.labelMapSha256)) { "labels.sha256 must be 64 lowercase hex chars" }
            require(manifest.inputWidth in 32..1024 && manifest.inputHeight in 32..1024) { "input size out of range" }
            require(manifest.cropFraction.isFinite() && manifest.cropFraction in 0.5f..1f) { "invalid input crop fraction" }
            require(manifest.synthetic || manifest.gate != null) { "real species models require an independent validated organism gate" }
            return manifest
        }
    }
}

data class ModelInfo(
    val modelId: String,
    val modelVersion: String,
    val labelMapVersion: String,
    val runtime: String,
    val synthetic: Boolean,
    val researchOnly: Boolean = false,
    val locationPrior: Boolean = false,
)

/** One forward pass. Implementations: LiteRT on Android; synthetic fixtures in tests. */
interface InferenceRuntime : AutoCloseable {
    val runtimeName: String
    val outputSize: Int

    /** [input] is NHWC float32, length = width * height * 3. Returns one score per label. */
    fun infer(input: FloatArray): FloatArray

    override fun close() {}
}

fun interface RuntimeFactory {
    fun create(manifest: ModelManifest, modelBytes: ByteArray): InferenceRuntime
}

/** Read-only access to bundled model assets. Returns null when the asset is absent. */
fun interface ModelAssetSource {
    fun read(name: String): ByteArray?
}

enum class UnavailableReason {
    NO_MODEL_INSTALLED,
    LICENSE_NOT_CLEARED,
    MANIFEST_INVALID,
    MODEL_FILE_MISSING,
    MODEL_CHECKSUM_MISMATCH,
    LABEL_MAP_MISSING,
    LABEL_MAP_CHECKSUM_MISMATCH,
    LABEL_MAP_VERSION_MISMATCH,
    LABEL_MAP_INVALID,
    DATABASE_INCOMPATIBLE,
    RUNTIME_INCOMPATIBLE,
}

class LoadedModel(
    val manifest: ModelManifest,
    val labelMap: LabelMap,
    val runtime: InferenceRuntime,
    val gate: OrganismGate? = null,
    val support: LoadedSupportModel? = null,
    val geo: GeoPrior? = null,
) {
    val info: ModelInfo
        get() = ModelInfo(manifest.modelId, manifest.modelVersion, labelMap.version, runtime.runtimeName, manifest.synthetic,
            locationPrior = geo != null)
}

sealed interface ModelLoadResult {
    data class Ready(val model: LoadedModel) : ModelLoadResult
    data class Unavailable(val reason: UnavailableReason, val detail: String) : ModelLoadResult
}

/**
 * Loads exactly the model named by the manifest, verifying model bytes, label map bytes, label map
 * version and database compatibility. Any mismatch is a typed failure; there is no fallback model.
 */
object ModelLoader {
    const val MANIFEST_NAME = "model.properties"

    fun load(
        source: ModelAssetSource,
        taxonomy: TaxonomyRepository,
        database: DatabaseInfo,
        runtimeFactory: RuntimeFactory,
    ): ModelLoadResult {
        val manifestBytes = source.read(MANIFEST_NAME)
            ?: return ModelLoadResult.Unavailable(UnavailableReason.NO_MODEL_INSTALLED, "No recognition model is bundled with this build.")
        val manifest = try {
            ModelManifest.parse(manifestBytes.toString(Charsets.UTF_8))
        } catch (e: IllegalArgumentException) {
            return ModelLoadResult.Unavailable(UnavailableReason.MANIFEST_INVALID, e.message ?: "invalid manifest")
        }
        if (!manifest.licenseReviewed) {
            return ModelLoadResult.Unavailable(UnavailableReason.LICENSE_NOT_CLEARED,
                "Commercial rights review is not cleared for this model and its training data.")
        }
        val dbCheck = Compatibility.checkModelAgainstDatabase(manifest.minDbSchemaVersion, database)
        if (dbCheck != null) return ModelLoadResult.Unavailable(UnavailableReason.DATABASE_INCOMPATIBLE, dbCheck)

        val modelBytes = source.read(manifest.modelFile)
            ?: return ModelLoadResult.Unavailable(UnavailableReason.MODEL_FILE_MISSING, manifest.modelFile)
        if (sha256Hex(modelBytes) != manifest.modelSha256) {
            return ModelLoadResult.Unavailable(UnavailableReason.MODEL_CHECKSUM_MISMATCH, manifest.modelFile)
        }
        val labelBytes = source.read(manifest.labelMapFile)
            ?: return ModelLoadResult.Unavailable(UnavailableReason.LABEL_MAP_MISSING, manifest.labelMapFile)
        if (sha256Hex(labelBytes) != manifest.labelMapSha256) {
            return ModelLoadResult.Unavailable(UnavailableReason.LABEL_MAP_CHECKSUM_MISMATCH, manifest.labelMapFile)
        }
        val labelMap = try {
            LabelMap.parse(labelBytes.toString(Charsets.UTF_8))
        } catch (e: IllegalArgumentException) {
            return ModelLoadResult.Unavailable(UnavailableReason.LABEL_MAP_INVALID, e.message ?: "invalid label map")
        }
        if (labelMap.version != manifest.labelMapVersion) {
            return ModelLoadResult.Unavailable(
                UnavailableReason.LABEL_MAP_VERSION_MISMATCH,
                "manifest expects ${manifest.labelMapVersion}, file is ${labelMap.version}",
            )
        }
        val problems = LabelMapValidator.validate(labelMap, taxonomy)
        if (problems.isNotEmpty()) {
            return ModelLoadResult.Unavailable(UnavailableReason.LABEL_MAP_INVALID, problems.joinToString("; "))
        }
        val gate = try {
            manifest.gate?.let { OrganismGateLoader.load(it, source, runtimeFactory, manifest) }
        } catch (e: Exception) {
            return ModelLoadResult.Unavailable(UnavailableReason.RUNTIME_INCOMPATIBLE, e.message ?: "Organism gate unavailable")
        }
        val runtime = try {
            runtimeFactory.create(manifest, modelBytes)
        } catch (e: Exception) {
            gate?.close()
            return ModelLoadResult.Unavailable(UnavailableReason.RUNTIME_INCOMPATIBLE, e.message ?: e.javaClass.simpleName)
        }
        if (runtime.outputSize != labelMap.size) {
            runtime.close()
            gate?.close()
            return ModelLoadResult.Unavailable(
                UnavailableReason.RUNTIME_INCOMPATIBLE,
                "model outputs ${runtime.outputSize} scores but label map has ${labelMap.size} entries",
            )
        }
        val support = try {
            manifest.support?.let { SupportModelLoader.load(it, source, runtimeFactory, manifest, labelMap.size) }
        } catch (e: Exception) {
            runtime.close()
            gate?.close()
            return ModelLoadResult.Unavailable(UnavailableReason.RUNTIME_INCOMPATIBLE, e.message ?: "Support model unavailable")
        }
        val geo = try {
            manifest.geo?.let { spec ->
                val bytes = source.read(spec.file) ?: error("Geo prior file missing: ${spec.file}")
                require(sha256Hex(bytes) == spec.sha256) { "Geo prior checksum mismatch" }
                GeoPrior.parse(bytes, spec, labelMap)
            }
        } catch (e: Exception) {
            support?.close()
            runtime.close()
            gate?.close()
            return ModelLoadResult.Unavailable(UnavailableReason.MANIFEST_INVALID, e.message ?: "Geo prior invalid")
        }
        return ModelLoadResult.Ready(LoadedModel(manifest, labelMap, runtime, gate, support, geo))
    }

    fun sha256Hex(bytes: ByteArray): String =
        MessageDigest.getInstance("SHA-256").digest(bytes).joinToString("") { "%02x".format(it) }
}
