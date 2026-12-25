package com.genesisentertainment.plantrecon.ui.screens

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.Warning
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.produceState
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.onClick
import androidx.compose.ui.unit.dp
import com.genesisentertainment.botanical.diagnosis.PlantProblemGuide
import com.genesisentertainment.botanical.diagnosis.PlantSign
import com.genesisentertainment.botanical.diagnosis.SignGroup
import com.genesisentertainment.botanical.diagnosis.SoilFeel
import com.genesisentertainment.botanical.encyclopedia.GrowingNeeds
import com.genesisentertainment.botanical.encyclopedia.SpeciesProfile
import com.genesisentertainment.botanical.taxonomy.TaxonId
import com.genesisentertainment.plantrecon.AppContainer
import com.genesisentertainment.plantrecon.ui.BackTopBar
import com.genesisentertainment.plantrecon.ui.EmptyState
import com.genesisentertainment.plantrecon.ui.ExpandablePanel
import com.genesisentertainment.plantrecon.ui.Muted
import com.genesisentertainment.plantrecon.ui.PrimaryButton
import com.genesisentertainment.plantrecon.ui.QuietButton
import com.genesisentertainment.plantrecon.ui.ScreenPadding
import com.genesisentertainment.plantrecon.ui.SectionCard
import com.genesisentertainment.plantrecon.ui.StatusTag
import com.genesisentertainment.plantrecon.ui.TipChip
import com.genesisentertainment.plantrecon.ui.theme.Brand
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

/** Tap what you see, answer one question about the soil, and get likely causes to check. Works offline. */
@OptIn(ExperimentalLayoutApi::class)
@Composable
fun PlantHealthScreen(container: AppContainer, taxonId: String?, onBack: () -> Unit) {
    val data = container.data
    val plant by produceState<SpeciesProfile?>(null, taxonId) {
        if (taxonId != null) value = withContext(Dispatchers.IO) { runCatching { data?.profile(TaxonId(taxonId)) }.getOrNull() }
    }
    var picked by rememberSaveable { mutableStateOf(listOf<String>()) }
    var soil by rememberSaveable { mutableStateOf(SoilFeel.UNKNOWN) }
    var showing by rememberSaveable { mutableStateOf(false) }
    val signs = remember(picked) { picked.map(PlantSign::valueOf).toSet() }
    BackHandler(enabled = showing) { showing = false }
    Column(Modifier.fillMaxSize()) {
        BackTopBar(if (showing) "Likely causes" else "What's wrong with my plant?", { if (showing) showing = false else onBack() })
        val hazards = plant?.safety?.hazards.orEmpty()
        // A fresh scroll position for each step.
        key(showing) {
            Column(
                Modifier.verticalScroll(rememberScrollState()).padding(start = ScreenPadding, end = ScreenPadding, bottom = 24.dp),
                verticalArrangement = Arrangement.spacedBy(14.dp),
            ) {
                plant?.let { Text(it.taxon.displayName, style = MaterialTheme.typography.titleMedium, color = MaterialTheme.colorScheme.tertiary) }
                if (hazards.isNotEmpty()) TipChip("This plant has known hazards. Read its Safety section before you handle it.", Icons.Filled.Warning)
                val usual = remember(plant) { plant?.let { GrowingNeeds.from(it.traits) } }
                if (showing && usual != null) {
                    val facts = listOfNotNull(usual.water, usual.light, usual.dislikes.takeIf { it.isNotEmpty() }?.joinToString(prefix = "Dislikes: "))
                    if (facts.isNotEmpty()) SectionCard("What this plant likes") { Text(facts.joinToString(". ") + ".") }
                }
                if (showing) Causes(signs, soil, onChange = { showing = false }) else {
                    Muted("Tap everything you can see.")
                    SignGroup.entries.forEach { group ->
                        SectionCard(group.label) {
                            FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                                PlantSign.entries.filter { it.group == group }.forEach { sign ->
                                    Choice(sign.label, sign.name in picked) { picked = if (sign.name in picked) picked - sign.name else picked + sign.name }
                                }
                            }
                        }
                    }
                    if (PlantProblemGuide.soilMatters(signs)) {
                        SectionCard("How does the soil feel?") {
                            Muted("Push a finger about two inches down.")
                            FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                                SoilFeel.entries.sortedBy { it == SoilFeel.UNKNOWN }.forEach { feel -> Choice(feel.label, soil == feel) { soil = feel } }
                            }
                        }
                    }
                    PrimaryButton("See likely causes", { showing = true }, Modifier.fillMaxWidth(), enabled = signs.isNotEmpty())
                }
            }
        }
    }
}

@Composable
private fun Choice(label: String, selected: Boolean, onClick: () -> Unit) {
    FilterChip(
        selected, onClick, label = { Text(label, Modifier.padding(vertical = 8.dp)) },
        leadingIcon = if (selected) ({ Icon(Icons.Filled.Check, contentDescription = null, modifier = Modifier.size(18.dp)) }) else null,
        shape = MaterialTheme.shapes.medium,
        colors = FilterChipDefaults.filterChipColors(
            selectedContainerColor = MaterialTheme.colorScheme.primary, selectedLabelColor = MaterialTheme.colorScheme.onPrimary, selectedLeadingIconColor = MaterialTheme.colorScheme.onPrimary,
        ),
        border = FilterChipDefaults.filterChipBorder(enabled = true, selected = selected, borderColor = MaterialTheme.colorScheme.outline, selectedBorderColor = Brand.gold, selectedBorderWidth = 1.5.dp),
    )
}

@Composable
private fun Causes(signs: Set<PlantSign>, soil: SoilFeel, onChange: () -> Unit) {
    // Soil only counts while its question is on screen.
    val causes = remember(signs, soil) { PlantProblemGuide.match(signs, if (PlantProblemGuide.soilMatters(signs)) soil else SoilFeel.UNKNOWN) }
    if (causes.isEmpty()) {
        EmptyState(Icons.Filled.Search, "Not enough to go on", "Those signs fit many problems. Look closely, including under the leaves, and pick anything else you see.") {
            PrimaryButton("Change what I picked", onChange, Modifier.fillMaxWidth())
        }
        return
    }
    Muted("Possible causes to check, not a diagnosis.")
    val clear = causes.size == 1 || causes[0].score > causes[1].score
    causes.forEachIndexed { i, c ->
        SectionCard(c.problem.name) {
            if (i == 0 && clear) StatusTag("Fits best")
            Muted("Because of: " + (c.matched.map { it.label.lowercase() } + listOfNotNull("${soil.label.lowercase()} soil".takeIf { c.soilFits })).joinToString(", "))
            Text("How to check", style = MaterialTheme.typography.titleSmall, color = MaterialTheme.colorScheme.primary)
            Text(c.problem.check)
            Text("What to do", style = MaterialTheme.typography.titleSmall, color = MaterialTheme.colorScheme.primary)
            c.problem.steps.forEach { step ->
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    Icon(Icons.Filled.Check, contentDescription = null, tint = Brand.gold, modifier = Modifier.size(20.dp))
                    Text(step, Modifier.weight(1f))
                }
            }
        }
    }
    QuietButton("Change what I picked", onChange, Modifier.fillMaxWidth())
    ExpandablePanel("Sources", "University extension services") {
        causes.flatMap { it.problem.sources }.distinct().forEach { Text("${it.title}. ${it.url}", style = MaterialTheme.typography.bodySmall) }
    }
    Muted("Follow the label on any spray, keep it off open flowers that bees visit, and check that it is allowed on plants you plan to eat. Your local extension office can confirm a problem from a sample.")
}
