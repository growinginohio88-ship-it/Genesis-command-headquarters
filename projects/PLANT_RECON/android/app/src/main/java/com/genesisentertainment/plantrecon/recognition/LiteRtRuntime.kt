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
class LiteRtRuntime internal constructor(inputWidth: Int, inputHeight: Int, modelBytes: ByteArray) : InferenceRuntime {
    constructor(manifest: ModelManifest, modelBytes: ByteArray) : this(manifest.inputWidth, manifest.inputHeight, modelBytes)

    private val interpreter: Interpreter
    private val inputBuffer: ByteBuffer
    private val outputBuffer: Array<FloatArray>

    init {
        val buffer = ByteBuffer.allocateDirect(modelBytes.size).order(ByteOrder.nativeOrder())
        buffer.put(modelBytes).rewind()
        interpreter = Interpreter(buffer, Interpreter.Options().setNumThreads(4))
        try {
            require(interpreter.inputTensorCount == 1 && interpreter.outputTensorCount == 1) { "Expected one input and one output" }
            val input = interpreter.getInputTensor(0)
            require(input.dataType() == DataType.FLOAT32) { "Only float32 input models are supported in GF-001" }
            val shape = input.shape()
            require(shape.contentEquals(intArrayOf(1, inputHeight, inputWidth, 3))) {
                "Model input shape ${shape.contentToString()} does not match manifest"
            }
            val output = interpreter.getOutputTensor(0)
            require(output.dataType() == DataType.FLOAT32 && output.shape().size == 2 && output.shape()[0] == 1 && output.shape()[1] > 0) { "Expected float32 [1, classes] output" }
            inputBuffer = ByteBuffer.allocateDirect(input.numBytes()).order(ByteOrder.nativeOrder())
            outputBuffer = Array(1) { FloatArray(output.shape().last()) }
        } catch (e: Exception) {
            interpreter.close()
            throw e
        }
    }

    override val runtimeName: String = "litert"
    override val outputSize: Int = interpreter.getOutputTensor(0).shape().last()

    @Synchronized
    override fun infer(input: FloatArray): FloatArray {
        require(input.size == interpreter.getInputTensor(0).numElements()) { "Incorrect input length" }
        inputBuffer.rewind()
        inputBuffer.asFloatBuffer().put(input)
        inputBuffer.rewind()
        interpreter.run(inputBuffer, outputBuffer)
        return outputBuffer[0].copyOf()
    }

    @Synchronized
    override fun close() = interpreter.close()

    companion object {
        val FACTORY = RuntimeFactory { manifest, bytes ->
            require(manifest.runtime == "litert") { "Manifest runtime '${manifest.runtime}' is not available in this build" }
            LiteRtRuntime(manifest, bytes)
        }
    }
}
