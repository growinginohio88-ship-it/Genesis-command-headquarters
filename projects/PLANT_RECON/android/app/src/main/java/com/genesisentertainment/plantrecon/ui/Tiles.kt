package com.genesisentertainment.plantrecon.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.Close
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.luminance
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.unit.dp
import com.genesisentertainment.botanical.encyclopedia.GrowingNeeds
import com.genesisentertainment.plantrecon.R

/** Icon colours for tiles, each readable on light and dark cards. */
enum class Hue(private val light: Color, private val dark: Color) {
    WATER(Color(0xFF2C78A6), Color(0xFF8CC8EC)), SUN(Color(0xFFB07A0A), Color(0xFFF2C65A)), SOIL(Color(0xFF8A5A34), Color(0xFFDCAE86)),
    LEAF(Color(0xFF2F7443), Color(0xFF9CCB9F)), COLD(Color(0xFF4A72A8), Color(0xFFA9C6F0)), DANGER(Color(0xFF9A3412), Color(0xFFF3B49A));

    @Composable
    fun color() = if (MaterialTheme.colorScheme.background.luminance() < 0.5f) dark else light
}

data class Tile(val icon: ImageVector, val label: String, val value: String, val hue: Hue, val level: Int? = null)

/** True when two columns would squeeze the words. */
@Composable
fun oneColumn() = LocalDensity.current.fontScale > 1.15f || LocalConfiguration.current.screenWidthDp < 360

/** Facts as picture tiles, two across. An odd last tile takes the full width. */
@Composable
fun TileGrid(tiles: List<Tile>) {
    val across = if (oneColumn()) 1 else 2
    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
        tiles.chunked(across).forEach { row ->
            Row(Modifier.height(IntrinsicSize.Min), horizontalArrangement = Arrangement.spacedBy(10.dp)) { row.forEach { TileFace(it, Modifier.weight(1f).fillMaxHeight()) } }
        }
    }
}

@Composable
private fun TileFace(tile: Tile, modifier: Modifier) {
    val color = tile.hue.color()
    Column(
        modifier.clip(MaterialTheme.shapes.medium).background(color.copy(alpha = 0.10f)).padding(12.dp).semantics(mergeDescendants = true) { tile.level?.let { stateDescription = "$it of 3" } },
        verticalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
            Box(Modifier.size(38.dp).clip(CircleShape).background(color.copy(alpha = 0.18f)), contentAlignment = Alignment.Center) {
                Icon(tile.icon, contentDescription = null, tint = color, modifier = Modifier.size(22.dp))
            }
            Spacer(Modifier.weight(1f))
            tile.level?.let { level ->
                Row(horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                    for (i in 1..3) Box(Modifier.size(width = 14.dp, height = 7.dp).clip(CircleShape).background(if (i <= level) color else color.copy(alpha = 0.22f)))
                }
            }
        }
        Column {
            Text(tile.label, style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
            Text(tile.value, style = MaterialTheme.typography.titleSmall)
        }
    }
}

/** Short words as chips under one small heading. */
@OptIn(ExperimentalLayoutApi::class)
@Composable
fun ChipGroup(title: String, words: List<String>, icon: ImageVector? = null, hue: Hue = Hue.LEAF) {
    if (words.isEmpty()) return
    val color = hue.color()
    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
        Text(title, style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
        FlowRow(horizontalArrangement = Arrangement.spacedBy(7.dp), verticalArrangement = Arrangement.spacedBy(7.dp)) {
            words.forEach { word ->
                Row(
                    Modifier.clip(CircleShape).background(color.copy(alpha = 0.10f)).border(1.dp, color.copy(alpha = 0.35f), CircleShape).heightIn(min = 32.dp).padding(horizontal = 12.dp, vertical = 5.dp),
                    verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp),
                ) {
                    if (icon != null) Icon(icon, contentDescription = null, tint = color, modifier = Modifier.size(16.dp))
                    Text(word, style = MaterialTheme.typography.labelMedium)
                }
            }
        }
    }
}

@Composable
private fun GrowingNeeds.tiles() = listOfNotNull(
    water?.let { Tile(icon(R.drawable.ic_drop), "Water", it.removeSuffix(" water"), Hue.WATER, waterLevel) },
    light?.let { Tile(icon(R.drawable.ic_sun), "Light", if (it == "Grows well in shade") "Shade is fine" else it, Hue.SUN, lightLevel) },
    soil?.let { Tile(icon(R.drawable.ic_soil), "Soil", it, Hue.SOIL) },
    feeding?.let { Tile(icon(R.drawable.ic_feed), "Feeding", it, Hue.LEAF, feedingLevel) },
    cold?.let { Tile(icon(R.drawable.ic_cold), "Cold", it, Hue.COLD) },
)

/** What a plant likes and dislikes, for gardeners. USDA levels are estimates, so the card says so. */
@Composable
fun NeedsCard(needs: GrowingNeeds?) {
    SectionCard("Growing needs", icon = icon(R.drawable.ic_feed)) {
        if (needs == null) {
            Muted("We don't have reliable growing information for this plant yet.")
            return@SectionCard
        }
        TileGrid(needs.tiles())
        ChipGroup("Avoid", needs.dislikes, Icons.Filled.Close, Hue.DANGER)
        ChipGroup("Handles well", needs.copesWith, Icons.Filled.Check)
        SmallPrint(if (needs.fromUsda) "USDA estimates for established plants. Pots and young plants need more attention." else "From university extension guides. Pots and young plants need more attention.")
    }
}

/** The same facts, small, beside a problem. */
@Composable
fun NeedsStrip(needs: GrowingNeeds) {
    val two = needs.tiles().take(2)
    if (two.isEmpty()) return
    SectionCard("What this plant likes", icon = icon(R.drawable.ic_feed)) {
        TileGrid(two)
        ChipGroup("Avoid", needs.dislikes, Icons.Filled.Close, Hue.DANGER)
    }
}

@Composable
fun SmallPrint(text: String, modifier: Modifier = Modifier) =
    Text(text, modifier, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)

/** Numbered instruction. */
@Composable
fun Step(number: Int, text: String) {
    Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
        Box(Modifier.size(28.dp).clip(CircleShape).background(com.genesisentertainment.plantrecon.ui.theme.Brand.gold), contentAlignment = Alignment.Center) {
            Text("$number", style = MaterialTheme.typography.labelMedium, color = Color(0xFF2A2006))
        }
        Text(text, Modifier.weight(1f).padding(top = 3.dp))
    }
}
