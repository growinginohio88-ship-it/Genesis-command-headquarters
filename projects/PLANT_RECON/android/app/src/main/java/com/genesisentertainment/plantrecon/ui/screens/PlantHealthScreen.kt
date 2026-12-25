package com.genesisentertainment.plantrecon.ui.screens

import androidx.activity.compose.BackHandler
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.toggleable
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.KeyboardArrowDown
import androidx.compose.material.icons.filled.KeyboardArrowUp
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.Warning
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
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import com.genesisentertainment.botanical.diagnosis.PlantProblem
import com.genesisentertainment.botanical.diagnosis.PlantProblemGuide
import com.genesisentertainment.botanical.diagnosis.PlantSign
import com.genesisentertainment.botanical.diagnosis.PossibleProblem
import com.genesisentertainment.botanical.diagnosis.SignGroup
import com.genesisentertainment.botanical.diagnosis.SoilFeel
import com.genesisentertainment.botanical.encyclopedia.GrowingNeeds
import com.genesisentertainment.botanical.encyclopedia.SpeciesProfile
import com.genesisentertainment.botanical.taxonomy.TaxonId
import com.genesisentertainment.plantrecon.AppContainer
import com.genesisentertainment.plantrecon.R
import com.genesisentertainment.plantrecon.ui.BackTopBar
import com.genesisentertainment.plantrecon.ui.CardSurface
import com.genesisentertainment.plantrecon.ui.EmptyState
import com.genesisentertainment.plantrecon.ui.ExpandablePanel
import com.genesisentertainment.plantrecon.ui.Muted
import com.genesisentertainment.plantrecon.ui.NeedsStrip
import com.genesisentertainment.plantrecon.ui.PrimaryButton
import com.genesisentertainment.plantrecon.ui.QuietButton
import com.genesisentertainment.plantrecon.ui.ScreenPadding
import com.genesisentertainment.plantrecon.ui.SignArt
import com.genesisentertainment.plantrecon.ui.SmallPrint
import com.genesisentertainment.plantrecon.ui.SoilArt
import com.genesisentertainment.plantrecon.ui.Step
import com.genesisentertainment.plantrecon.ui.TipChip
import com.genesisentertainment.plantrecon.ui.icon
import com.genesisentertainment.plantrecon.ui.oneColumn
import com.genesisentertainment.plantrecon.ui.theme.Brand
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

private enum class Stage(val title: String) { SIGNS("What do you see?"), SOIL("How does the soil feel?"), CAUSES("Likely causes") }

/** Tap pictures of what you see, answer one question about the soil when it matters, and get likely causes to check. Works offline. */
@Composable
fun PlantHealthScreen(container: AppContainer, taxonId: String?, onBack: () -> Unit) {
    val data = container.data
    val plant by produceState<SpeciesProfile?>(null, taxonId) {
        if (taxonId != null) value = withContext(Dispatchers.IO) { runCatching { data?.profile(TaxonId(taxonId)) }.getOrNull() }
    }
    var picked by rememberSaveable { mutableStateOf(listOf<String>()) }
    var group by rememberSaveable { mutableStateOf(SignGroup.LEAVES) }
    var soil by rememberSaveable { mutableStateOf(SoilFeel.UNKNOWN) }
    var stage by rememberSaveable { mutableStateOf(Stage.SIGNS) }
    val signs = remember(picked) { picked.map(PlantSign::valueOf).toSet() }
    val askSoil = PlantProblemGuide.soilMatters(signs)
    val back = { if (stage == Stage.CAUSES && askSoil) stage = Stage.SOIL else if (stage != Stage.SIGNS) stage = Stage.SIGNS else onBack() }
    BackHandler(enabled = stage != Stage.SIGNS) { back() }
    Column(Modifier.fillMaxSize()) {
        BackTopBar(stage.title, back)
        if (stage == Stage.SIGNS) Box(Modifier.padding(start = ScreenPadding, end = ScreenPadding, bottom = 12.dp)) { GroupTabs(group, signs) { group = it } }
        // A fresh scroll position for each step and tab.
        key(stage, group) {
            Column(
                Modifier.weight(1f).verticalScroll(rememberScrollState()).padding(start = ScreenPadding, end = ScreenPadding, bottom = 20.dp),
                verticalArrangement = Arrangement.spacedBy(14.dp),
            ) {
                plant?.let { Text(it.taxon.displayName, style = MaterialTheme.typography.titleMedium, color = MaterialTheme.colorScheme.tertiary) }
                if (plant?.safety?.hazards.orEmpty().isNotEmpty()) TipChip("This plant has known hazards. Read its Safety section before you handle it.", Icons.Filled.Warning)
                when (stage) {
                    Stage.SIGNS -> {
                        PictureGrid(PlantSign.entries.filter { it.group == group }) { sign, modifier ->
                            PictureTile(sign.label, sign.name in picked, modifier, many = true, onClick = { picked = if (sign.name in picked) picked - sign.name else picked + sign.name }) { SignArt(sign, it) }
                        }
                    }
                    Stage.SOIL -> {
                        Muted("Push a finger about two inches down.")
                        PictureGrid(listOf(SoilFeel.DRY, SoilFeel.MOIST, SoilFeel.SOGGY)) { feel, modifier ->
                            PictureTile(feel.label, soil == feel, modifier, many = false, onClick = { soil = feel; stage = Stage.CAUSES }) { SoilArt(feel, it) }
                        }
                        QuietButton(SoilFeel.UNKNOWN.label, { soil = SoilFeel.UNKNOWN; stage = Stage.CAUSES }, Modifier.fillMaxWidth())
                    }
                    Stage.CAUSES -> Causes(signs, if (askSoil) soil else SoilFeel.UNKNOWN, remember(plant) { plant?.let { GrowingNeeds.from(it.traits) } }) { stage = Stage.SIGNS }
                }
            }
        }
        // Always in reach, so nobody has to scroll past every picture to go on.
        if (stage == Stage.SIGNS) {
            Box(Modifier.fillMaxWidth().background(MaterialTheme.colorScheme.surface).padding(horizontal = ScreenPadding, vertical = 12.dp)) {
                val text = when (signs.size) { 0 -> "Tap everything you see"; 1 -> "Next, 1 sign picked"; else -> "Next, ${signs.size} signs picked" }
                PrimaryButton(text, { stage = if (askSoil) Stage.SOIL else Stage.CAUSES }, Modifier.fillMaxWidth(), enabled = signs.isNotEmpty())
            }
        }
    }
}

/** Where on the plant, with a count of what is already picked there. */
@Composable
private fun GroupTabs(current: SignGroup, picked: Set<PlantSign>, onPick: (SignGroup) -> Unit) {
    val colors = MaterialTheme.colorScheme
    Row(Modifier.fillMaxWidth().height(IntrinsicSize.Min).clip(MaterialTheme.shapes.large).background(colors.primaryContainer).padding(5.dp), horizontalArrangement = Arrangement.spacedBy(4.dp)) {
        SignGroup.entries.forEach { g ->
            val on = g == current
            val count = picked.count { it.group == g }
            val (label, image) = when (g) {
                SignGroup.WHOLE -> "Plant" to R.drawable.ic_feed
                SignGroup.LEAVES -> "Leaves" to R.drawable.ic_leaf
                SignGroup.BUGS -> "Bugs" to R.drawable.ic_bug
                SignGroup.STEMS_FRUIT -> "Stems" to R.drawable.ic_stem
            }
            val content = if (on) colors.onPrimary else colors.onPrimaryContainer
            Column(
                Modifier.weight(1f).fillMaxHeight().clip(MaterialTheme.shapes.medium).background(if (on) colors.primary else Color.Transparent)
                    .selectable(on, role = Role.Tab) { onPick(g) }.heightIn(min = 60.dp).padding(vertical = 8.dp, horizontal = 2.dp),
                horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(3.dp, Alignment.CenterVertically),
            ) {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                    Icon(icon(image), contentDescription = null, tint = content, modifier = Modifier.size(22.dp))
                    if (count > 0) Box(Modifier.heightIn(min = 18.dp).clip(CircleShape).background(Brand.gold).padding(horizontal = 6.dp), contentAlignment = Alignment.Center) {
                        Text("$count", style = MaterialTheme.typography.labelSmall, color = Color(0xFF2A2006))
                    }
                }
                Text(label, style = if (oneColumn()) MaterialTheme.typography.labelSmall else MaterialTheme.typography.labelMedium, color = content, maxLines = 1, softWrap = false)
            }
        }
    }
}

@Composable
private fun <T> PictureGrid(items: List<T>, tile: @Composable (T, Modifier) -> Unit) {
    val across = if (oneColumn()) 1 else if (items.size == 3) 3 else 2
    items.chunked(across).forEach { row ->
        Row(Modifier.height(IntrinsicSize.Min), horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            row.forEach { tile(it, Modifier.weight(1f).fillMaxHeight()) }
            repeat(across - row.size) { Spacer(Modifier.weight(1f)) }
        }
    }
}

/** A drawing with its name. Picked tiles turn green with a gold rim and a tick, so colour is never the only cue. */
@Composable
private fun PictureTile(label: String, picked: Boolean, modifier: Modifier, many: Boolean, onClick: () -> Unit, art: @Composable (Modifier) -> Unit) {
    val colors = MaterialTheme.colorScheme
    val shape = MaterialTheme.shapes.large
    val tap = if (many) Modifier.toggleable(picked, role = Role.Checkbox) { onClick() } else Modifier.selectable(picked, role = Role.RadioButton, onClick = onClick)
    val face = modifier.clip(shape).background(if (picked) colors.primaryContainer else colors.surfaceContainerLowest)
        .border(if (picked) 2.5.dp else 1.dp, if (picked) Brand.gold else colors.outlineVariant, shape).then(tap)
    val name: @Composable (Modifier, TextAlign) -> Unit = { m, align -> Text(label, m, style = MaterialTheme.typography.labelLarge, textAlign = align, color = if (picked) colors.onPrimaryContainer else colors.onSurface) }
    if (oneColumn()) {
        Row(face.padding(12.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(14.dp)) {
            art(Modifier.size(64.dp)); name(Modifier.weight(1f), TextAlign.Start); if (picked) Tick()
        }
    } else Box(face) {
        Column(Modifier.fillMaxWidth().padding(horizontal = 10.dp, vertical = 14.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(10.dp)) {
            art(Modifier.size(84.dp)); name(Modifier, TextAlign.Center)
        }
        if (picked) Box(Modifier.align(Alignment.TopEnd).padding(9.dp)) { Tick() }
    }
}

@Composable
private fun Tick() = Box(Modifier.size(26.dp).clip(CircleShape).background(MaterialTheme.colorScheme.primary), contentAlignment = Alignment.Center) {
    Icon(Icons.Filled.Check, contentDescription = null, tint = MaterialTheme.colorScheme.onPrimary, modifier = Modifier.size(18.dp))
}

@Composable
private fun Causes(signs: Set<PlantSign>, soil: SoilFeel, likes: GrowingNeeds?, onChange: () -> Unit) {
    val causes = remember(signs, soil) { PlantProblemGuide.match(signs, soil) }
    if (causes.isEmpty()) {
        EmptyState(Icons.Filled.Search, "Not enough to go on", "Those signs fit many problems. Look closely, including under the leaves, and pick anything else you see.") {
            PrimaryButton("Change what I picked", onChange, Modifier.fillMaxWidth())
        }
        return
    }
    val clear = causes.size == 1 || causes[0].score > causes[1].score
    var open by rememberSaveable { mutableStateOf(causes.first().problem.id) }
    causes.forEachIndexed { i, cause ->
        CauseCard(cause, if (i == 0 && clear) "Fits best" else null, open == cause.problem.id) { open = if (open == cause.problem.id) "" else cause.problem.id }
    }
    SmallPrint("Possible causes to check, not a diagnosis.")
    likes?.let { NeedsStrip(it) }
    QuietButton("Change what I picked", onChange, Modifier.fillMaxWidth())
    ExpandablePanel("Before you spray", "Bees, food plants and labels") {
        Text("Follow the label, keep sprays off open flowers that bees visit, and check that the product is allowed on plants you plan to eat.")
        Text("Your local extension office can confirm a problem from a sample.")
    }
    ExpandablePanel("Sources", "University extension services") {
        causes.flatMap { it.problem.sources }.distinct().forEach { Text("${it.title}. ${it.url}", style = MaterialTheme.typography.bodySmall) }
    }
}

/** One cause: a green header with its picture, then one check and a few numbered steps when open. */
@Composable
private fun CauseCard(cause: PossibleProblem, badge: String?, open: Boolean, onToggle: () -> Unit) {
    val problem: PlantProblem = cause.problem
    val colors = MaterialTheme.colorScheme
    val ink = if (open) Color.White else colors.onSurface
    CardSurface(Modifier.fillMaxWidth()) {
        Column {
            Row(
                Modifier.fillMaxWidth().then(if (open) Modifier.background(Brand.button) else Modifier)
                    .toggleable(open, role = Role.Button) { onToggle() }.padding(14.dp),
                verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(14.dp),
            ) {
                Box(Modifier.size(if (open) 76.dp else 56.dp).clip(MaterialTheme.shapes.medium).background(if (open) Color(0xFFF3F7EE) else colors.primaryContainer), contentAlignment = Alignment.Center) {
                    SignArt(cause.matched.firstOrNull { it in problem.strong } ?: problem.strong.first(), Modifier.size(if (open) 62.dp else 44.dp))
                }
                Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(5.dp)) {
                    if (badge != null) Text(badge, Modifier.clip(CircleShape).background(Brand.gold).padding(horizontal = 10.dp, vertical = 3.dp), style = MaterialTheme.typography.labelSmall, color = Color(0xFF2A2006))
                    Text(problem.name, style = if (open) MaterialTheme.typography.titleLarge else MaterialTheme.typography.titleMedium, color = ink, modifier = Modifier.semantics { heading() })
                }
                Icon(if (open) Icons.Filled.KeyboardArrowUp else Icons.Filled.KeyboardArrowDown, contentDescription = if (open) "Close" else "Open", tint = if (open) Color.White else Brand.gold)
            }
            AnimatedVisibility(open) {
                Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    Block(Icons.Filled.Search, "Check first") { Text(problem.check) }
                    Text("Then", style = MaterialTheme.typography.titleSmall, color = colors.primary)
                    problem.steps.forEachIndexed { i, step -> Step(i + 1, step) }
                }
            }
        }
    }
}

@Composable
private fun Block(image: androidx.compose.ui.graphics.vector.ImageVector, title: String, content: @Composable () -> Unit) {
    val colors = MaterialTheme.colorScheme
    Row(Modifier.fillMaxWidth().clip(MaterialTheme.shapes.medium).background(colors.tertiaryContainer).padding(12.dp), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
        Icon(image, contentDescription = null, tint = colors.onTertiaryContainer, modifier = Modifier.size(20.dp))
        Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
            Text(title, style = MaterialTheme.typography.titleSmall, color = colors.onTertiaryContainer)
            content()
        }
    }
}
