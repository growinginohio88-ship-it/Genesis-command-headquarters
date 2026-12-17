package com.genesisentertainment.plantrecon.recognition

import android.os.Bundle
import android.widget.Button
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import androidx.activity.ComponentActivity
import androidx.activity.result.contract.ActivityResultContracts
import com.genesisentertainment.botanical.evidence.ImageQualityAnalyzer
import com.genesisentertainment.botanical.recognition.Gf003ResearchModel
import com.genesisentertainment.plantrecon.platform.PhotoStore

/** Private debug-only comparison lab. No confirmed identification, journal, or safety claims. */
class Gf003ResearchActivity : ComponentActivity() {
    private var model: Gf003ResearchModel? = null
    private lateinit var output: TextView
    private lateinit var photo: Button
    private val chooseModel = registerForActivityResult(ActivityResultContracts.OpenDocument()) { uri ->
        if (uri == null) return@registerForActivityResult
        model = null
        photo.isEnabled = false
        runCatching {
            val bytes = requireNotNull(contentResolver.openInputStream(uri)).use { stream ->
                val result = java.io.ByteArrayOutputStream()
                val buffer = ByteArray(4096)
                while (true) {
                    val n = stream.read(buffer)
                    if (n < 0) break
                    require(result.size() + n <= 1_000_000) { "Model too large" }
                    result.write(buffer, 0, n)
                }
                result.toByteArray()
            }
            val digest = java.security.MessageDigest.getInstance("SHA-256").digest(bytes).joinToString("") { "%02x".format(it) }
            require(digest in APPROVED_RESEARCH_MODELS) { "Unapproved research model" }
            Gf003ResearchModel.parse(bytes, digest)
        }.onSuccess {
            model = it
            photo.isEnabled = true
            output.text = "Research model loaded. Select a plant photo."
        }.onFailure { output.text = "Model rejected. Select an approved private GF-003 model.tsv file." }
    }
    private val choosePhoto = registerForActivityResult(ActivityResultContracts.OpenDocument()) { uri ->
        if (uri == null) return@registerForActivityResult
        val current = model ?: return@registerForActivityResult
        output.text = "Comparing locally..."
        runCatching {
            val bmp = requireNotNull(PhotoStore(this).decodeUri(uri, 1024))
            try {
                val rgb = PhotoStore.toRgbImage(bmp, 1024)
                val quality = ImageQualityAnalyzer().analyze(rgb)
                if (!quality.usable) "Photo not usable for comparison. " + quality.issues.joinToString(" ") { it.advice }
                else "Identification: Unknown — no validated match.\n\nExperimental comparisons only (not identification):\n\n" +
                    current.compare(rgb).take(3).mapIndexed { i, match -> "${i+1}. ${match.name}" }.joinToString("\n") +
                    "\n\nThis model compares only ${current.speciesCount} species. It cannot reliably recognize unfamiliar plants or non-plants. Do not eat or handle a specimen based on these results."
            } finally { bmp.recycle() }
        }.onSuccess { output.text = it }.onFailure { output.text = "Photo comparison failed. Try a different image." }
    }
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val body = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; setPadding(24,24,24,24) }
        val heading = TextView(this).apply { text = "Plant Recon — Private GF-003 Lab"; textSize = 22f }
        val warning = TextView(this).apply { text = "Limited research experiment. All photos remain unidentified until independent recognition and rejection testing passes. No safety advice."; textSize = 16f }
        val load = Button(this).apply { text = "Load research model"; setOnClickListener { chooseModel.launch(arrayOf("*/*")) } }
        photo = Button(this).apply { text = "Choose plant photo"; isEnabled = false; setOnClickListener { choosePhoto.launch(arrayOf("image/*")) } }
        output = TextView(this).apply { text = "Select the private model.tsv file to start."; textSize = 18f; setTextIsSelectable(true) }
        listOf(heading,warning,load,photo,output).forEach { body.addView(it) }
        setContentView(ScrollView(this).apply { addView(body) })
    }
    companion object {
        private val APPROVED_RESEARCH_MODELS = setOf(
            "85a60997444fd3ec23ef020a7de43837c26222ef914b85dab46ffeb66763ce9e",
            "4dddc24343dfd79617cf908f262cfa07a4b48a47dc9ffc6e1dc1c94cc07149bd",
            "0cfb768933b066b944f1ada597dbbe5aa48da51b5990fdba1c77e253b896dd86",
            "dc2094562e93e0819e08049ffab5116f3925fa6ec8bea1eb109f6c9413318afe"
        )
    }
}
