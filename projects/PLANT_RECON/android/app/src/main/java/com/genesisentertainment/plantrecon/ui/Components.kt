package com.genesisentertainment.plantrecon.ui

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.automirrored.filled.KeyboardArrowRight
import androidx.compose.material.icons.filled.Info
import androidx.compose.material.icons.filled.KeyboardArrowDown
import androidx.compose.material.icons.filled.KeyboardArrowUp
import androidx.compose.material.icons.filled.Warning
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.vectorResource
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import com.genesisentertainment.botanical.safety.NoticeLevel
import com.genesisentertainment.botanical.safety.SafetyNotice
import com.genesisentertainment.plantrecon.R
import com.genesisentertainment.plantrecon.ui.theme.Brand

/** Consistent page margins. */
val ScreenPadding = 16.dp

@Composable
fun icon(id: Int): ImageVector = ImageVector.vectorResource(id)

/** Back button and page title, at the top of every page that is not a main tab. */
@Composable
fun BackTopBar(title: String, onBack: () -> Unit) {
    Column(Modifier.padding(start = ScreenPadding, end = ScreenPadding, top = 14.dp, bottom = 12.dp), verticalArrangement = Arrangement.spacedBy(14.dp)) {
        Surface(
            onClick = onBack,
            shape = MaterialTheme.shapes.small,
            color = MaterialTheme.colorScheme.surfaceVariant,
            contentColor = MaterialTheme.colorScheme.primary,
            border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline.copy(alpha = 0.6f)),
            modifier = Modifier.semantics { contentDescription = "Back" },
        ) {
            Row(Modifier.heightIn(min = 44.dp).padding(horizontal = 14.dp).clearAndSetSemantics {}, verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = null, modifier = Modifier.size(18.dp))
                Text("Back", style = MaterialTheme.typography.labelLarge)
            }
        }
        if (title.isNotEmpty()) ScreenHeading(title)
    }
}

/** The main action on a screen. */
@Composable
fun PrimaryButton(text: String, onClick: () -> Unit, modifier: Modifier = Modifier, icon: ImageVector? = null, enabled: Boolean = true) =
    BrandButton(text, onClick, modifier, icon, enabled, Color.White, Modifier.shadow(if (enabled) 4.dp else 0.dp, MaterialTheme.shapes.medium, ambientColor = ShadowTint, spotColor = ShadowTint).background(Brand.button, MaterialTheme.shapes.medium))

/** A supporting action, on soft green. */
@Composable
fun QuietButton(text: String, onClick: () -> Unit, modifier: Modifier = Modifier, icon: ImageVector? = null, enabled: Boolean = true) =
    BrandButton(
        text, onClick, modifier, icon, enabled, MaterialTheme.colorScheme.onPrimaryContainer,
        Modifier.background(MaterialTheme.colorScheme.primaryContainer, MaterialTheme.shapes.medium).border(1.dp, MaterialTheme.colorScheme.outline.copy(alpha = 0.5f), MaterialTheme.shapes.medium),
    )

/** An alternative to the main action, outlined. */
@Composable
fun GhostButton(text: String, onClick: () -> Unit, modifier: Modifier = Modifier, icon: ImageVector? = null, enabled: Boolean = true) =
    BrandButton(
        text, onClick, modifier, icon, enabled, MaterialTheme.colorScheme.primary,
        Modifier.background(MaterialTheme.colorScheme.surfaceContainerLowest, MaterialTheme.shapes.medium).border(1.5.dp, MaterialTheme.colorScheme.outline, MaterialTheme.shapes.medium),
    )

@Composable
private fun BrandButton(text: String, onClick: () -> Unit, modifier: Modifier, icon: ImageVector?, enabled: Boolean, content: Color, face: Modifier) {
    Row(
        modifier.alpha(if (enabled) 1f else 0.5f).then(face).clip(MaterialTheme.shapes.medium)
            .clickable(enabled = enabled, role = Role.Button, onClick = onClick).heightIn(min = 54.dp).padding(horizontal = 14.dp, vertical = 10.dp),
        horizontalArrangement = Arrangement.Center,
        verticalAlignment = Alignment.CenterVertically,
    ) {
        if (icon != null) {
            Icon(icon, contentDescription = null, tint = content, modifier = Modifier.size(21.dp))
            Spacer(Modifier.width(9.dp))
        }
        Text(text, color = content, textAlign = TextAlign.Center, style = MaterialTheme.typography.titleMedium)
    }
}

/** Two buttons side by side, stacked when the text is large or the screen narrow so labels stay on one line. */
@Composable
fun ButtonPair(first: @Composable (Modifier) -> Unit, second: @Composable (Modifier) -> Unit) {
    if (LocalDensity.current.fontScale > 1.15f || LocalConfiguration.current.screenWidthDp < 360) {
        first(Modifier.fillMaxWidth())
        second(Modifier.fillMaxWidth())
    } else {
        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            first(Modifier.weight(1f))
            second(Modifier.weight(1f))
        }
    }
}

/** Small centred print at the foot of a screen. */
@Composable
fun Footnote(text: String) {
    Text(text, Modifier.fillMaxWidth().padding(horizontal = 12.dp), style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant, textAlign = TextAlign.Center)
}

/** A photo with its title over the bottom edge. */
@Composable
fun PhotoHero(photo: Int, title: String, subtitle: String, modifier: Modifier = Modifier, height: Dp = 230.dp) {
    val shape = MaterialTheme.shapes.large
    Box(
        modifier.fillMaxWidth().shadow(4.dp, shape, ambientColor = ShadowTint, spotColor = ShadowTint).clip(shape)
            .background(Brand.camera).border(1.dp, Brand.gold.copy(alpha = 0.55f), shape),
    ) {
        Image(painterResource(photo), contentDescription = null, contentScale = ContentScale.Crop, modifier = Modifier.fillMaxWidth().height(height))
        Column(Modifier.align(Alignment.BottomStart).fillMaxWidth().background(Brand.caption).padding(start = 16.dp, end = 16.dp, top = 44.dp, bottom = 14.dp)) {
            Text(title, style = MaterialTheme.typography.headlineSmall, color = Color.White, modifier = Modifier.semantics { heading() })
            Text(subtitle, style = MaterialTheme.typography.bodyMedium, color = Color(0xFFE3ECD4))
        }
    }
}

/** Short tip on soft gold. */
@Composable
fun TipChip(text: String, icon: ImageVector = Icons.Filled.Info, modifier: Modifier = Modifier) {
    Surface(modifier, shape = CircleShape, color = MaterialTheme.colorScheme.tertiaryContainer, contentColor = MaterialTheme.colorScheme.onTertiaryContainer) {
        Row(Modifier.padding(horizontal = 14.dp, vertical = 8.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Icon(icon, contentDescription = null, modifier = Modifier.size(18.dp))
            Text(text, style = MaterialTheme.typography.labelMedium)
        }
    }
}

enum class Tone { MATCH, DANGER, UNSURE }

/** The answer, first and largest. */
@Composable
fun Verdict(eyebrow: String, title: String, subtitle: String? = null, tone: Tone = Tone.MATCH, scientific: Boolean = false) {
    val shape = MaterialTheme.shapes.large
    val colors = MaterialTheme.colorScheme
    val content = if (tone == Tone.UNSURE) colors.onTertiaryContainer else Color(0xFFFDF6E0)
    val face = when (tone) {
        Tone.MATCH -> Modifier.background(Brand.button, shape)
        Tone.DANGER -> Modifier.background(Brand.danger, shape)
        Tone.UNSURE -> Modifier.background(colors.tertiaryContainer, shape)
    }
    Column(
        Modifier.fillMaxWidth().then(face).border(1.5.dp, Brand.gold, shape).padding(horizontal = 16.dp, vertical = 20.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(6.dp),
    ) {
        Text(eyebrow, style = MaterialTheme.typography.labelMedium, color = content.copy(alpha = 0.85f), textAlign = TextAlign.Center)
        Text(title, style = MaterialTheme.typography.headlineMedium, color = content, textAlign = TextAlign.Center, modifier = Modifier.semantics { heading(); liveRegion = LiveRegionMode.Polite })
        if (subtitle != null) Text(subtitle, style = MaterialTheme.typography.bodyLarge, fontStyle = if (scientific) FontStyle.Italic else FontStyle.Normal, color = content.copy(alpha = 0.92f), textAlign = TextAlign.Center)
    }
}

/** Small, reusable help control. The dialog is available without leaving the current screen. */
@Composable
fun InfoHelpButton(title: String, message: String) {
    var showHelp by remember { mutableStateOf(false) }
    IconButton(onClick = { showHelp = true }) {
        Icon(Icons.Filled.Info, contentDescription = "Help about $title", tint = MaterialTheme.colorScheme.primary)
    }
    if (showHelp) {
        AlertDialog(
            onDismissRequest = { showHelp = false },
            title = { Text(title) },
            text = { Text(message) },
            confirmButton = {
                TextButton(onClick = { showHelp = false }) { Text("Got it") }
            },
        )
    }
}

@Composable
fun ScreenHeading(text: String, modifier: Modifier = Modifier) {
    Text(
        text,
        style = MaterialTheme.typography.headlineMedium,
        color = MaterialTheme.colorScheme.primary,
        modifier = modifier.semantics { heading() },
    )
}

@Composable
fun SectionCard(title: String? = null, modifier: Modifier = Modifier, content: @Composable ColumnScope.() -> Unit) {
    Panel(modifier) {
        if (title != null) {
            Text(title, style = MaterialTheme.typography.titleLarge, color = MaterialTheme.colorScheme.primary, modifier = Modifier.semantics { heading() })
        }
        content()
    }
}

private val ShadowTint = Color(0x66244029)

/** The one card style used across the app: warm white, hairline edge, soft shadow. */
@Composable
fun CardSurface(modifier: Modifier = Modifier, content: @Composable () -> Unit) {
    val shape = MaterialTheme.shapes.large
    Surface(
        modifier = modifier.shadow(4.dp, shape, ambientColor = ShadowTint, spotColor = ShadowTint),
        shape = shape,
        color = MaterialTheme.colorScheme.surfaceContainerLowest,
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
        content = content,
    )
}

/** A padded card. */
@Composable
fun Panel(modifier: Modifier = Modifier, content: @Composable ColumnScope.() -> Unit) {
    CardSurface(modifier.fillMaxWidth()) {
        Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp), content = content)
    }
}

/** A card that opens to show secondary detail, so the main screen stays short. */
@Composable
fun ExpandablePanel(title: String, summary: String? = null, content: @Composable ColumnScope.() -> Unit) {
    var open by rememberSaveable(title) { mutableStateOf(false) }
    CardSurface(Modifier.fillMaxWidth()) {
        Column {
            Row(
                Modifier
                    .fillMaxWidth()
                    .clickable(onClickLabel = if (open) "Hide" else "Show", role = Role.Button) { open = !open }
                    .semantics { stateDescription = if (open) "Expanded" else "Collapsed" }
                    .padding(16.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Column(Modifier.weight(1f)) {
                    Text(title, style = MaterialTheme.typography.titleMedium, color = MaterialTheme.colorScheme.primary)
                    if (summary != null) Muted(summary)
                }
                Icon(if (open) Icons.Filled.KeyboardArrowUp else Icons.Filled.KeyboardArrowDown, contentDescription = null, tint = Brand.gold)
            }
            if (open) Column(Modifier.padding(start = 16.dp, end = 16.dp, bottom = 16.dp), verticalArrangement = Arrangement.spacedBy(10.dp), content = content)
        }
    }
}

@Composable
fun Muted(text: String, modifier: Modifier = Modifier) {
    Text(text, modifier = modifier, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
}

/** Round icon badge that leads rows, tiles and empty states. */
@Composable
fun IconBadge(icon: ImageVector, warning: Boolean = false, size: Dp = 44.dp) {
    val colors = MaterialTheme.colorScheme
    Box(
        Modifier.size(size).clip(CircleShape).background(if (warning) colors.errorContainer else colors.primaryContainer),
        contentAlignment = Alignment.Center,
    ) {
        Icon(icon, contentDescription = null, tint = if (warning) colors.onErrorContainer else colors.onPrimaryContainer, modifier = Modifier.size(size / 2))
    }
}

/** One tappable species or destination. */
@Composable
fun PlantRow(
    title: String,
    subtitle: String?,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    scientific: Boolean = true,
    warning: Boolean = false,
    leading: ImageVector? = null,
    inset: Dp = 4.dp,
    note: (@Composable () -> Unit)? = null,
) {
    Row(
        modifier.fillMaxWidth().clip(MaterialTheme.shapes.medium).clickable(role = Role.Button, onClick = onClick).heightIn(min = 64.dp).padding(vertical = 8.dp, horizontal = inset),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        IconBadge(leading ?: if (warning) Icons.Filled.Warning else icon(R.drawable.ic_leaf), warning = warning)
        Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
            Text(title, style = MaterialTheme.typography.titleMedium)
            if (subtitle != null) {
                Text(
                    subtitle,
                    style = MaterialTheme.typography.bodyMedium,
                    fontStyle = if (scientific) FontStyle.Italic else FontStyle.Normal,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            }
            note?.invoke()
        }
        Icon(Icons.AutoMirrored.Filled.KeyboardArrowRight, contentDescription = null, tint = MaterialTheme.colorScheme.onSurfaceVariant)
    }
}

/** Centered message for a screen or list with nothing to show yet. */
@Composable
fun EmptyState(icon: ImageVector, title: String, message: String, action: (@Composable () -> Unit)? = null) {
    CardSurface(Modifier.fillMaxWidth()) { Column(
        Modifier.fillMaxWidth().padding(vertical = 26.dp, horizontal = 16.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        IconBadge(icon, size = 80.dp)
        Text(title, style = MaterialTheme.typography.titleLarge, textAlign = TextAlign.Center, color = MaterialTheme.colorScheme.primary, modifier = Modifier.semantics { heading() })
        Text(message, style = MaterialTheme.typography.bodyLarge, textAlign = TextAlign.Center, color = MaterialTheme.colorScheme.onSurfaceVariant)
        action?.invoke()
    } }
}

/** Clearly visible label for prototype-only or unavailable features. */
@Composable
fun StatusTag(text: String, warning: Boolean = false) {
    Surface(
        color = if (warning) MaterialTheme.colorScheme.errorContainer else MaterialTheme.colorScheme.primaryContainer,
        contentColor = if (warning) MaterialTheme.colorScheme.onErrorContainer else MaterialTheme.colorScheme.onPrimaryContainer,
        shape = MaterialTheme.shapes.small,
    ) {
        Text(text, style = MaterialTheme.typography.labelMedium, modifier = Modifier.heightIn(min = 28.dp).padding(horizontal = 10.dp, vertical = 5.dp))
    }
}

@Composable
fun SafetyNoticeList(notices: List<SafetyNotice>) {
    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        notices.forEach { n -> NoticeRow(n) }
    }
}

@Composable
private fun NoticeRow(n: SafetyNotice) {
    val critical = n.level == NoticeLevel.CRITICAL
    val warning = n.level == NoticeLevel.WARNING
    if (!critical && !warning) {
        // General cautions stay visible but quiet, so real warnings stand out.
        Row(Modifier.padding(horizontal = 12.dp, vertical = 2.dp), verticalAlignment = Alignment.Top) {
            Icon(Icons.Filled.Info, contentDescription = null, tint = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.size(20.dp))
            Spacer(Modifier.width(10.dp))
            Muted(n.message)
        }
        return
    }
    val bg = if (critical) MaterialTheme.colorScheme.errorContainer else MaterialTheme.colorScheme.tertiaryContainer
    val fg = if (critical) MaterialTheme.colorScheme.onErrorContainer else MaterialTheme.colorScheme.onTertiaryContainer
    Surface(color = bg, contentColor = fg, shape = MaterialTheme.shapes.medium, modifier = Modifier.fillMaxWidth()) {
        Row(Modifier.padding(12.dp), verticalAlignment = Alignment.Top) {
            Icon(Icons.Filled.Warning, contentDescription = null, modifier = Modifier.size(20.dp))
            Spacer(Modifier.width(10.dp))
            Text(
                (if (critical) "Danger: " else "") + n.message,
                style = MaterialTheme.typography.bodyMedium,
                fontWeight = if (critical) FontWeight.SemiBold else FontWeight.Normal,
            )
        }
    }
}
