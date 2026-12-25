package com.genesisentertainment.plantrecon.ui.screens

import android.content.Context
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.text.selection.SelectionContainer
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.produceState
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.onClick
import androidx.compose.ui.unit.dp
import com.genesisentertainment.plantrecon.ui.BackTopBar
import com.genesisentertainment.plantrecon.ui.Muted
import com.genesisentertainment.plantrecon.ui.ScreenPadding
import com.genesisentertainment.plantrecon.ui.SectionCard
import java.text.NumberFormat
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

private data class Credits(val sections: List<Pair<String, String>>, val contributors: List<Pair<String, List<String>>>)

/** "# Heading" lines split a bundled legal file into sections. */
internal fun legalSections(text: String): List<Pair<String, String>> =
    text.replace("\r\n", "\n").split(Regex("(?m)^# ")).drop(1).map { it.substringBefore('\n').trim() to it.substringAfter('\n', "").trim() }

private fun Context.legal(name: String) = assets.open("legal/$name").bufferedReader().use { it.readText() }

private fun loadCredits(context: Context) = Credits(
    legalSections(context.legal("CREDITS.txt")),
    legalSections(context.legal("PHOTO_CONTRIBUTORS.txt")).map { (title, names) -> title to names.lines().filter { it.isNotBlank() } },
)

/** Every credit and license text the app ships, readable offline. */
@Composable
fun CreditsScreen(onBack: () -> Unit) {
    val context = LocalContext.current
    val loaded by produceState<Result<Credits>?>(null) { value = withContext(Dispatchers.IO) { runCatching { loadCredits(context) } } }
    var showNames by rememberSaveable { mutableStateOf(false) }
    var showLicense by rememberSaveable { mutableStateOf(false) }
    val license by produceState("", showLicense) {
        if (showLicense) value = withContext(Dispatchers.IO) { runCatching { context.legal("APACHE-2.0.txt") }.getOrDefault("License text is unavailable.") }
    }
    Column(Modifier.fillMaxSize()) {
        BackTopBar("Licenses & Credits", onBack)
        val result = loaded ?: return@Column
        val credits = result.getOrNull()
            ?: return@Column Text("License information is unavailable in this build. Please contact Genesis Entertainment.", Modifier.padding(ScreenPadding))
        SelectionContainer {
            LazyColumn(Modifier.fillMaxSize().padding(horizontal = ScreenPadding), verticalArrangement = Arrangement.spacedBy(14.dp)) {
                items(credits.sections) { (title, body) ->
                    SectionCard(title) { Muted(body) }
                }
                item {
                    val total = credits.contributors.sumOf { it.second.size }
                    OutlinedButton(onClick = { showNames = !showNames }, modifier = Modifier.fillMaxWidth().heightIn(min = 48.dp)) {
                        Text(if (showNames) "Hide photographers" else "Show all ${NumberFormat.getIntegerInstance().format(total)} photographers")
                    }
                }
                if (showNames) credits.contributors.forEach { (title, names) ->
                    item { Text(title, style = MaterialTheme.typography.titleMedium) }
                    items(names.chunked(40)) { Muted(it.joinToString("  ·  ")) }
                }
                item {
                    OutlinedButton(onClick = { showLicense = !showLicense }, modifier = Modifier.fillMaxWidth().heightIn(min = 48.dp)) {
                        Text(if (showLicense) "Hide Apache License 2.0" else "Show Apache License 2.0")
                    }
                }
                if (showLicense) items(license.split("\n\n").filter { it.isNotBlank() }) { Text(it.trimEnd(), style = MaterialTheme.typography.bodySmall) }
                item { Spacer(Modifier.height(24.dp)) }
            }
        }
    }
}
