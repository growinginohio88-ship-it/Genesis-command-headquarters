package com.genesisentertainment.plantrecon.ui.screens

import android.Manifest
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Info
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.Warning
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.onClick
import androidx.compose.ui.semantics.role
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.genesisentertainment.plantrecon.AppContainer
import com.genesisentertainment.plantrecon.BuildConfig
import com.genesisentertainment.plantrecon.ThemeMode
import com.genesisentertainment.plantrecon.data.ContentDbState
import com.genesisentertainment.plantrecon.monetization.findActivity
import com.genesisentertainment.plantrecon.ui.BackTopBar
import com.genesisentertainment.plantrecon.ui.ExpandablePanel
import com.genesisentertainment.plantrecon.ui.Muted
import com.genesisentertainment.plantrecon.ui.Panel
import com.genesisentertainment.plantrecon.ui.PlantRow
import com.genesisentertainment.plantrecon.ui.ScreenPadding
import com.genesisentertainment.plantrecon.ui.SectionCard

@Composable
fun SettingsScreen(container: AppContainer, onBack: () -> Unit, onCredits: () -> Unit, onPremium: () -> Unit) {
    val mode by container.themeMode.collectAsState()
    val premium by container.premium.isPremium.collectAsState()
    val premiumPrice by container.premium.price.collectAsState()
    val privacyOptionsRequired by container.ads.privacyOptionsRequired.collectAsState()
    val context = LocalContext.current
    Column(Modifier.fillMaxSize()) {
        BackTopBar("Settings", onBack)
        Column(Modifier.verticalScroll(rememberScrollState()).padding(ScreenPadding), verticalArrangement = Arrangement.spacedBy(16.dp)) {
            SectionCard("Appearance") {
                val colors = MaterialTheme.colorScheme
                Row(
                    Modifier.fillMaxWidth().clip(MaterialTheme.shapes.large).background(colors.primaryContainer).padding(5.dp).selectableGroup(),
                    horizontalArrangement = Arrangement.spacedBy(4.dp),
                ) {
                    ThemeMode.entries.forEach { m ->
                        val on = mode == m
                        Box(
                            Modifier.weight(1f).clip(MaterialTheme.shapes.medium).background(if (on) colors.primary else Color.Transparent)
                                .selectable(on, role = Role.RadioButton) { container.setThemeMode(m) }.heightIn(min = 48.dp).padding(horizontal = 4.dp),
                            contentAlignment = Alignment.Center,
                        ) {
                            Text(
                                when (m) { ThemeMode.SYSTEM -> "Auto"; ThemeMode.LIGHT -> "Light"; ThemeMode.DARK -> "Dark" },
                                style = MaterialTheme.typography.labelLarge, color = if (on) colors.onPrimary else colors.onPrimaryContainer, maxLines = 1, softWrap = false,
                                overflow = TextOverflow.Ellipsis,
                            )
                        }
                    }
                }
                Muted("Auto follows your phone.")
            }
            LocationSetting(container)
            SectionCard("Plant Recon Premium", icon = Icons.Filled.Lock) {
                PlantRow(
                    if (premium) "Premium unlocked" else "Unlock Journal + remove ads",
                    if (premium) "Your personal journal is unlocked" else "One-time purchase · ${premiumPrice ?: "$1.99"}",
                    onPremium, scientific = false, leading = Icons.Filled.Lock,
                )
            }
            if (privacyOptionsRequired) {
                SectionCard("Privacy choices", icon = Icons.Filled.Lock) {
                    PlantRow(
                        "Manage advertising choices", "Review or change your consent",
                        { context.findActivity()?.let { container.ads.showPrivacyOptions(it) } },
                        scientific = false, leading = Icons.Filled.Lock,
                    )
                }
            }
            SectionCard("Privacy", icon = Icons.Filled.Lock) {
                Muted("Lite identification remains available at will. When online, Lite shows a banner at the bottom of most pages and may show an interstitial after every second successful identification when you start another scan. Ads never appear over the live camera or on a scan result with a danger warning. Google may process ad/device identifiers, IP address and approximate location. Plant Recon does not attach plant photos, results, searches, journal entries or GPS coordinates to ad requests.")
            }
            val policy = remember { context.assets.open("legal/PRIVACY.txt").bufferedReader().use { it.readText().trim() } }
            ExpandablePanel("Privacy policy", "Plant data, ads and purchases") {
                policy.split("\n\n").forEach { part ->
                    if ('\n' in part) Text(part.substringBefore('\n'), style = MaterialTheme.typography.titleMedium, color = MaterialTheme.colorScheme.primary)
                    Muted(part.substringAfter('\n'))
                }
            }
            Panel {
                PlantRow("Licenses & Credits", "Photographers, plant data and software", onCredits, scientific = false, leading = Icons.Filled.Info)
            }
            SectionCard("Coverage and safety", icon = Icons.Filled.Warning) {
                Muted("Coverage varies by group. Results are possible matches to compare, never a confirmed identification or proof that a plant is safe.")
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

/** Off by default. An approximate position ranks plants that grow nearby; it is used on the phone and never stored or sent. */
@Composable
private fun LocationSetting(container: AppContainer) {
    val on by container.useLocation.collectAsState()
    val permission = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { container.setUseLocation(it) }
    Panel {
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            Column(Modifier.weight(1f)) {
                Text("Use my approximate location", style = MaterialTheme.typography.titleMedium, color = MaterialTheme.colorScheme.primary)
                Muted("Helps rank plants that grow near you. Never stored or sent.")
            }
            Switch(
                checked = on,
                onCheckedChange = { want ->
                    if (!want || container.approximateLocation.permitted()) container.setUseLocation(want) else permission.launch(Manifest.permission.ACCESS_COARSE_LOCATION)
                },
                modifier = Modifier.semantics { contentDescription = "Use my approximate location" },
            )
        }
    }
}
