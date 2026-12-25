package com.genesisentertainment.plantrecon.ui.screens

import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.Info
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material.icons.filled.Star
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.RadioButton
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.produceState
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.onClick
import androidx.compose.ui.semantics.role
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.genesisentertainment.botanical.recognition.ModelInfo
import com.genesisentertainment.plantrecon.AppContainer
import com.genesisentertainment.plantrecon.BuildConfig
import com.genesisentertainment.plantrecon.R
import com.genesisentertainment.plantrecon.ThemeMode
import com.genesisentertainment.plantrecon.data.ContentDbState
import com.genesisentertainment.plantrecon.ui.BackTopBar
import com.genesisentertainment.plantrecon.ui.ButtonPair
import com.genesisentertainment.plantrecon.ui.CardSurface
import com.genesisentertainment.plantrecon.ui.ExpandablePanel
import com.genesisentertainment.plantrecon.ui.Footnote
import com.genesisentertainment.plantrecon.ui.Muted
import com.genesisentertainment.plantrecon.ui.Panel
import com.genesisentertainment.plantrecon.ui.PhotoHero
import com.genesisentertainment.plantrecon.ui.PlantRow
import com.genesisentertainment.plantrecon.ui.PrimaryButton
import com.genesisentertainment.plantrecon.ui.QuietButton
import com.genesisentertainment.plantrecon.ui.ScreenPadding
import com.genesisentertainment.plantrecon.ui.SectionCard
import com.genesisentertainment.plantrecon.ui.StatusTag
import com.genesisentertainment.plantrecon.ui.TipChip
import com.genesisentertainment.plantrecon.ui.icon
import com.genesisentertainment.plantrecon.ui.theme.Brand
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

@Composable
fun HomeScreen(
    container: AppContainer,
    onIdentify: () -> Unit,
    onBrowse: () -> Unit,
    onSearch: (String) -> Unit,
    onSettings: () -> Unit,
) {
    val model by produceState<Pair<Boolean, ModelInfo?>?>(null, container) {
        value = withContext(Dispatchers.Default) { (container.modelStatus != null) to container.recognizer.modelInfo }
    }
    Column(
        Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(horizontal = ScreenPadding, vertical = 14.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(13.dp)) {
            Image(painterResource(R.drawable.brand_emblem), contentDescription = null, modifier = Modifier.size(60.dp))
            Column(Modifier.weight(1f)) {
                Text("PLANT RECON", style = MaterialTheme.typography.titleLarge, letterSpacing = 0.5.sp, color = MaterialTheme.colorScheme.primary, modifier = Modifier.semantics { heading() })
                Text("by Genesis Entertainment", style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.tertiary)
            }
            IconButton(onClick = onSettings) { Icon(Icons.Filled.Settings, contentDescription = "Settings", tint = MaterialTheme.colorScheme.primary) }
        }
        PhotoHero(R.drawable.photo_hero, "What plant is this?", "Take a photo. No signal needed.")
        Row(Modifier.height(IntrinsicSize.Max), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Step(R.drawable.ic_camera, "1 photo", "of one plant")
            Step(R.drawable.ic_shield, "Recon Guard", "checks danger")
            Step(R.drawable.ic_leaf, "Answer", "on your phone")
        }
        Panel {
            PrimaryButton("Identify a plant", onIdentify, Modifier.fillMaxWidth(), icon(R.drawable.ic_camera))
            ButtonPair(
                { QuietButton("Field guide", onBrowse, it, icon(R.drawable.ic_book)) },
                { QuietButton("Poisonous", { onSearch("poisonous plants") }, it, icon(R.drawable.ic_shield)) },
            )
        }
        if (model == null || model?.first == true || model?.second?.researchOnly == true) {
            Column(Modifier.fillMaxWidth(), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(8.dp)) {
                TipChip("Research build")
                Footnote(
                    when {
                        model == null -> "Checking offline recognition assets..."
                        model?.second?.researchOnly == true -> "Photo ID is a preview. Results are possible matches to compare, never a confirmed identification or a safety verdict."
                        else -> "Photo identification is not available in this build, so the app will not guess. Search and plant pages work."
                    },
                )
            }
        }
        Footnote("Coverage varies by group. Your photos and searches stay on this phone.")
    }
}

@Composable
private fun RowScope.Step(icon: Int, title: String, note: String) {
    CardSurface(Modifier.weight(1f).fillMaxHeight()) {
        Column(horizontalAlignment = Alignment.CenterHorizontally) {
            Box(Modifier.fillMaxWidth().height(3.dp).background(Brand.gold))
            Column(Modifier.padding(horizontal = 4.dp, vertical = 11.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                Icon(icon(icon), contentDescription = null, tint = MaterialTheme.colorScheme.primary, modifier = Modifier.padding(bottom = 6.dp).size(28.dp))
                Text(title, style = MaterialTheme.typography.labelMedium, textAlign = TextAlign.Center)
                Text(note, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant, textAlign = TextAlign.Center)
            }
        }
    }
}

@Composable
fun SettingsScreen(container: AppContainer, onBack: () -> Unit, onPremium: () -> Unit, onCredits: () -> Unit) {
    val mode by container.themeMode.collectAsState()
    val ent by container.entitlements.entitlement.collectAsState()
    Column(Modifier.fillMaxSize()) {
        BackTopBar("Settings", onBack)
        Column(Modifier.verticalScroll(rememberScrollState()).padding(ScreenPadding), verticalArrangement = Arrangement.spacedBy(16.dp)) {
            SectionCard("Appearance") {
                Column(Modifier.selectableGroup()) {
                    ThemeMode.entries.forEach { m ->
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(12.dp),
                            modifier = Modifier.fillMaxWidth().selectable(mode == m, role = Role.RadioButton) { container.setThemeMode(m) }.heightIn(min = 48.dp),
                        ) {
                            RadioButton(selected = mode == m, onClick = null)
                            Text(when (m) { ThemeMode.SYSTEM -> "Match my phone"; ThemeMode.LIGHT -> "Light"; ThemeMode.DARK -> "Dark" })
                        }
                    }
                }
            }
            SectionCard("Privacy") {
                Muted("Plant Recon has no internet access. Photos, searches and journal entries stay on this phone.")
            }
            Panel {
                PlantRow("Premium", if (ent.premium) "Active" else "Identification and safety are always free", onPremium, scientific = false, leading = Icons.Filled.Star)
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
                PlantRow("Licenses & Credits", "Photographers, plant data and software", onCredits, scientific = false, leading = Icons.Filled.Info)
            }
            ExpandablePanel("About this build", "Version ${BuildConfig.VERSION_NAME} by Genesis Entertainment") {
                Muted("Build ${BuildConfig.VERSION_CODE}")
                when (val c = container.content) {
                    is ContentDbState.Ready -> Muted("Plant database: schema ${c.info.schemaVersion}, data ${c.info.dataVersion}, ${container.data?.speciesCount() ?: 0} species, ${container.data?.sourceCount() ?: 0} cited sources")
                    is ContentDbState.Failed -> Text("Plant database unavailable: ${c.reason}")
                }
                val m = container.recognizer.modelInfo
                Muted(if (m == null) "Recognition model: none installed (${container.modelStatus?.reason?.name?.lowercase()})" else "Recognition model: ${m.modelId} ${m.modelVersion}, labels ${m.labelMapVersion}, ${m.runtime}")
            }
        }
    }
}

@Composable
fun PremiumScreen(container: AppContainer, onBack: () -> Unit) {
    val ent by container.entitlements.entitlement.collectAsState()
    Column(Modifier.fillMaxSize()) {
        BackTopBar("Premium", onBack)
        Column(Modifier.verticalScroll(rememberScrollState()).padding(ScreenPadding), verticalArrangement = Arrangement.spacedBy(16.dp)) {
            Panel {
                Text("One-time \$1.99", style = MaterialTheme.typography.headlineSmall, color = MaterialTheme.colorScheme.primary)
                Muted("No subscription.")
                listOf("Journal: save your identifications", "No ads").forEach { CheckLine(it) }
            }
            SectionCard("Always free") {
                listOf("Unlimited plant identification", "The full field guide", "All poison and safety warnings").forEach { CheckLine(it) }
            }
            Panel {
                StatusTag("Not available in this prototype", warning = true)
                Muted("Purchases are not connected yet. No payment can be made from this build.")
                if (ent.premium) Muted("Premium is currently simulated by a debug setting.")
            }
        }
    }
}

@Composable
private fun CheckLine(text: String) {
    Row(horizontalArrangement = Arrangement.spacedBy(12.dp), verticalAlignment = Alignment.CenterVertically) {
        Icon(Icons.Filled.Check, contentDescription = null, tint = MaterialTheme.colorScheme.primary)
        Text(text)
    }
}
