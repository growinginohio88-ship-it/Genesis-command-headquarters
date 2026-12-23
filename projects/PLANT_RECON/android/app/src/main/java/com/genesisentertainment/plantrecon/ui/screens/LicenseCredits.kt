package com.genesisentertainment.plantrecon.ui.screens

import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.selection.SelectionContainer
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp

@Composable
internal fun LicenseCreditsButton() {
    var open by rememberSaveable { mutableStateOf(false) }
    OutlinedButton(onClick = { open = true }) { Text("Licenses & Credits") }
    if (open) {
        val context = LocalContext.current
        val credits = remember(context) {
            runCatching {
                context.assets.open("legal/CREDITS.txt").bufferedReader().use { it.readText() } +
                    "\n\n" + context.assets.open("legal/APACHE-2.0.txt").bufferedReader().use { it.readText() }
            }.getOrElse { "License information is unavailable in this build. Please contact Genesis Entertainment." }
        }
        AlertDialog(
            onDismissRequest = { open = false },
            title = { Text("Licenses & Credits") },
            text = {
                SelectionContainer {
                    Text(credits, modifier = Modifier.heightIn(max = 480.dp)
                        .verticalScroll(rememberScrollState()))
                }
            },
            confirmButton = { TextButton(onClick = { open = false }) { Text("Close") } },
        )
    }
}
