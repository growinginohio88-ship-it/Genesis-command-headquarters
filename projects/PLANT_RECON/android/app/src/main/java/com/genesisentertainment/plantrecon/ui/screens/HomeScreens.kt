package com.genesisentertainment.plantrecon.ui.screens

import androidx.compose.foundation.Image
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material3.Button
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.RadioButton
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.produceState
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.unit.dp
import com.genesisentertainment.botanical.recognition.ModelInfo
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import com.genesisentertainment.plantrecon.AppContainer
import com.genesisentertainment.plantrecon.BuildConfig
import com.genesisentertainment.plantrecon.R
import com.genesisentertainment.plantrecon.ThemeMode
import com.genesisentertainment.plantrecon.data.ContentDbState
import com.genesisentertainment.plantrecon.ui.BackTopBar
import com.genesisentertainment.plantrecon.ui.Routes
import com.genesisentertainment.plantrecon.ui.ScreenHeading
import com.genesisentertainment.plantrecon.ui.SectionCard
import com.genesisentertainment.plantrecon.ui.StatusTag

@Composable
fun HomeScreen(
    container: AppContainer,
    onIdentify: () -> Unit,
    onSearch: (String) -> Unit,
    onOpen: (String) -> Unit,
    onSettings: () -> Unit,
) {
    var query by rememberSaveable { mutableStateOf("") }
    val model by produceState<Pair<Boolean, ModelInfo?>?>(null, container) {
        value = withContext(Dispatchers.Default) { (container.modelStatus != null) to container.recognizer.modelInfo }
    }
    val photoStatus = when {
        model == null -> "Checking photo tools"
        model?.second?.researchOnly == true -> "Photo comparison is experimental"
        model?.second == null -> "Photo comparison is not available"
        else -> "On-device photo tools"
    }
    val photoWarning = model?.second?.researchOnly == true || (model != null && model?.second == null)

    Column(
        Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(horizontal = 18.dp, vertical = 20.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp),
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Image(painterResource(R.drawable.ic_launcher_foreground), contentDescription = null, modifier = Modifier.size(60.dp))
            Spacer(Modifier.width(10.dp))
            Column(Modifier.weight(1f)) {
                Text("YOUR OFFLINE FIELD GUIDE", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.secondary)
                ScreenHeading("Plant Recon")
                Text("North American catalog · coverage in progress", style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
            IconButton(onClick = onSettings) { Icon(Icons.Filled.Settings, contentDescription = "Settings") }
        }

        SectionCard {
            StatusTag("CLOSED BETA", warning = true)
            Text("Know what’s growing.", style = MaterialTheme.typography.headlineSmall, color = MaterialTheme.colorScheme.primary)
            Text(
                "Search the offline catalog or add a photo. Coverage varies by group, and many records are still being reviewed.",
                style = MaterialTheme.typography.bodyLarge,
            )
            Text(
                "Please test offline browsing, search and photo intake. Photo comparisons are experimental, not confirmed identifications.",
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
            Button(onClick = onIdentify, modifier = Modifier.fillMaxWidth().heightIn(min = 56.dp)) {
                Text("Explore a photo", style = MaterialTheme.typography.titleMedium)
            }
        }

        SectionCard("Search the field guide") {
            Text("Look up a name or describe what you can see. Not every species has a complete profile.")
            OutlinedTextField(
                value = query,
                onValueChange = { query = it },
                modifier = Modifier.fillMaxWidth(),
                singleLine = true,
                label = { Text("What are you looking for?") },
                placeholder = { Text("Try maple or poison hemlock") },
                leadingIcon = { Icon(Icons.Filled.Search, contentDescription = null) },
                keyboardOptions = KeyboardOptions(imeAction = ImeAction.Search),
                keyboardActions = KeyboardActions(onSearch = { if (query.isNotBlank()) onSearch(query.trim()) }),
            )
            OutlinedButton(
                onClick = { onSearch(query.trim()) },
                enabled = query.isNotBlank(),
                modifier = Modifier.fillMaxWidth().heightIn(min = 48.dp),
            ) {
                Text("Search offline catalog")
            }
        }

        Text("Quick access", style = MaterialTheme.typography.titleMedium, color = MaterialTheme.colorScheme.primary)
        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            OutlinedButton(onClick = { onOpen(Routes.DOCTOR) }, modifier = Modifier.weight(1f).heightIn(min = 56.dp)) {
                Text("Plant Doctor")
            }
            OutlinedButton(onClick = { onOpen(Routes.JOURNAL) }, modifier = Modifier.weight(1f).heightIn(min = 56.dp)) {
                Text("My Journal")
            }
        }

        SectionCard("A careful field guide") {
            StatusTag(photoStatus, warning = photoWarning)
            Text(
                when {
                    model == null -> "Checking the photo tools available in this build."
                    model?.second?.researchOnly == true -> "Photo results are experimental comparisons, not confirmed identifications. The model covers only a limited set of species."
                    model?.second == null -> "Photo identification is not ready in this build. You can still search and browse the offline catalog."
                    else -> "Photo tools run on this device. Results can still be wrong or incomplete."
                },
                style = MaterialTheme.typography.bodyMedium,
            )
            Text(
                "Never eat, touch or handle a plant or mushroom based on a photo result. Check trusted sources and get expert help when needed.",
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
            Text("The field guide works offline. Photos and searches stay on this device.", style = MaterialTheme.typography.bodySmall)
        }
    }
}
@Composable
fun SettingsScreen(container: AppContainer, onBack: () -> Unit, onPremium: () -> Unit) {
    val mode by container.themeMode.collectAsState()
    val ent by container.entitlements.entitlement.collectAsState()
    Column(Modifier.fillMaxSize()) {
        BackTopBar("Settings", onBack)
        Column(Modifier.verticalScroll(rememberScrollState()).padding(20.dp), verticalArrangement = Arrangement.spacedBy(16.dp)) {
            SectionCard("Appearance") {
                ThemeMode.entries.forEach { m ->
                    Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.fillMaxWidth().heightIn(min = 48.dp)) {
                        RadioButton(selected = mode == m, onClick = { container.setThemeMode(m) })
                        Text(when (m) { ThemeMode.SYSTEM -> "Follow system"; ThemeMode.LIGHT -> "Light"; ThemeMode.DARK -> "Dark" })
                    }
                }
            }
            SectionCard("Premium") {
                Text(if (ent.premium) "Premium active (${ent.source.name.lowercase().replace('_', ' ')})." else "Free. All identification, encyclopedia and safety features are free.")
                OutlinedButton(onClick = onPremium) { Text("About Premium") }
                if (container.entitlements.supportsDebugOverride) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Column(Modifier.weight(1f)) {
                            Text("Debug: simulate premium")
                            StatusTag("Debug build only", warning = true)
                        }
                        Switch(
                            checked = ent.premium,
                            onCheckedChange = { container.entitlements.setDebugPremium(it) },
                            modifier = Modifier.semantics { contentDescription = "Simulate premium" },
                        )
                    }
                }
            }
            SectionCard("Privacy") {
                Text("This build has no internet permission. Photos, searches and journal entries stay in app-private storage on this device.")
            }
            SectionCard("About this build") {
                Text("Version ${BuildConfig.VERSION_NAME} (${BuildConfig.VERSION_CODE})")
                when (val c = container.content) {
                    is ContentDbState.Ready -> Text("Botanical database: schema ${c.info.schemaVersion}, data ${c.info.dataVersion}, ${container.data?.speciesCount() ?: 0} species, ${container.data?.sourceCount() ?: 0} cited sources")
                    is ContentDbState.Failed -> Text("Botanical database unavailable: ${c.reason}")
                }
                val m = container.recognizer.modelInfo
                Text(if (m == null) "Recognition model: none installed (${container.modelStatus?.reason?.name?.lowercase()})" else "Recognition model: ${m.modelId} ${m.modelVersion}, labels ${m.labelMapVersion}, ${m.runtime}")
                Text("Developer: Genesis Entertainment")
            }
        }
    }
}

@Composable
fun PremiumScreen(container: AppContainer, onBack: () -> Unit) {
    val ent by container.entitlements.entitlement.collectAsState()
    Column(Modifier.fillMaxSize()) {
        BackTopBar("Premium", onBack)
        Column(Modifier.verticalScroll(rememberScrollState()).padding(20.dp), verticalArrangement = Arrangement.spacedBy(16.dp)) {
            SectionCard("One-time \$1.99") {
                Text("Removes ads and unlocks the Journal (saved identification history). No subscription.")
                Text("Identification, the encyclopedia and all safety information stay free and unlimited.")
            }
            SectionCard {
                StatusTag("Not available in this prototype", warning = true)
                Text("Purchasing and restoring through Google Play are not implemented yet. No payment can be made from this build.")
                if (ent.premium) Text("Premium is currently simulated by a debug setting.")
            }
        }
    }
}
