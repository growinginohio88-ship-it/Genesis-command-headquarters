package com.genesisentertainment.plantrecon.recognition

import android.content.res.AssetManager
import com.genesisentertainment.botanical.recognition.InferenceRuntime
import com.genesisentertainment.botanical.recognition.ModelAssetSource
import com.genesisentertainment.botanical.recognition.ModelManifest
import com.genesisentertainment.botanical.recognition.RuntimeFactory
import org.tensorflow.lite.DataType
import org.tensorflow.lite.Interpreter
import java.io.FileNotFoundException
import java.io.IOException
import java.nio.ByteBuffer
import java.nio.ByteOrder

/** Reads model files from APK assets under `models/`. Missing files return null (never substituted). */
class AssetModelSource(private val assets: AssetManager, private val dir: String = "models") : ModelAssetSource {
    override fun read(name: String): ByteArray? = try {
        assets.open("$dir/$name").use { it.readBytes() }
    } catch (_: FileNotFoundException) {
        null
    } catch (_: IOException) {
        null
    }
}

/** The single on-device runtime (LiteRT). Prototype supports float32 NHWC input models only. */
class LiteRtRuntime(manifest: ModelManifest, modelBytes: ByteArray) : InferenceRuntime {
    private val interpreter: Interpreter

    init {
        val buffer = ByteBuffer.allocateDirect(modelBytes.size).order(ByteOrder.nativeOrder())
        buffer.put(modelBytes).rewind()
        interpreter = Interpreter(buffer, Interpreter.Options().setNumThreads(4))
        val input = interpreter.getInputTensor(0)
        require(input.dataType() == DataType.FLOAT32) { "Only float32 input models are supported in GF-001" }
        val shape = input.shape()
        require(shape.contentEquals(intArrayOf(1, manifest.inputHeight, manifest.inputWidth, 3))) {
            "Model input shape ${shape.contentToString()} does not match manifest"
        }
    }

    override val runtimeName: String = "litert"
    override val outputSize: Int = interpreter.getOutputTensor(0).shape().last()

    override fun infer(input: FloatArray): FloatArray {
        val inBuf = ByteBuffer.allocateDirect(input.size * 4).order(ByteOrder.nativeOrder())
        inBuf.asFloatBuffer().put(input)
        val out = Array(1) { FloatArray(outputSize) }
        interpreter.run(inBuf, out)
        return out[0]
    }

    override fun close() = interpreter.close()

    companion object {
        val FACTORY = RuntimeFactory { manifest, bytes ->
            require(manifest.runtime == "litert") { "Manifest runtime '${manifest.runtime}' is not available in this build" }
            LiteRtRuntime(manifest, bytes)
        }
    }
}
