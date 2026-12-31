package com.genesisentertainment.plantrecon.ui

import android.graphics.Bitmap
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.LocalIndication
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.offset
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
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material.icons.filled.Warning
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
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
import androidx.compose.ui.draw.drawWithCache
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ColorFilter
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.ImageShader
import androidx.compose.ui.graphics.ShaderBrush
import androidx.compose.ui.graphics.Shape
import androidx.compose.ui.graphics.TileMode
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.luminance
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.res.imageResource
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
import com.genesisentertainment.botanical.safety.Severity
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

enum class Finish { GREEN, PEARL }

/**
 * The app's button finish: a rounded, slightly domed face with an engraved leaf-vein grain, a lit upper edge and a gold rim.
 * One small tile supplies the grain, so it stays sharp at any size.
 */
@Composable
fun Modifier.finish(finish: Finish, shape: Shape, rim: Dp = 1.5.dp): Modifier {
    val dark = MaterialTheme.colorScheme.background.luminance() < 0.5f
    val tile = ImageBitmap.imageResource(R.drawable.texture_leaf)
    val grain = remember(tile) { ShaderBrush(ImageShader(tile, TileMode.Repeated, TileMode.Repeated)) }
    val green = finish == Finish.GREEN
    return this.shadow(5.dp, shape, ambientColor = ShadowTint, spotColor = ShadowTint)
        .clip(shape)
        .drawWithCache {
            val light = Brush.verticalGradient(0f to Color.White.copy(alpha = if (green) 0.30f else 0.5f), 0.12f to Color.White.copy(alpha = 0.10f), 0.5f to Color.Transparent)
            val shade = Brush.verticalGradient(0.72f to Color.Transparent, 1f to Color.Black.copy(alpha = if (green) 0.24f else 0.07f))
            onDrawBehind {
                drawRect(if (green) Brand.button else if (dark) Brand.pearlDark else Brand.pearl)
                if (green || dark) drawRect(grain, alpha = 0.13f) else drawRect(grain, alpha = 0.10f, colorFilter = ColorFilter.tint(Color(0xFF1E6239)))
                drawRect(light)
                drawRect(shade)
            }
        }
        .border(rim, Brand.goldRim, shape)
}

/** The main action on a screen. */
@Composable
fun PrimaryButton(text: String, onClick: () -> Unit, modifier: Modifier = Modifier, icon: ImageVector? = null, enabled: Boolean = true) =
    BrandButton(text, onClick, modifier, icon, enabled, Finish.GREEN)

/** A supporting action. */
@Composable
fun QuietButton(text: String, onClick: () -> Unit, modifier: Modifier = Modifier, icon: ImageVector? = null, enabled: Boolean = true) =
    BrandButton(text, onClick, modifier, icon, enabled, Finish.PEARL)

@Composable
private fun BrandButton(text: String, onClick: () -> Unit, modifier: Modifier, icon: ImageVector?, enabled: Boolean, finish: Finish) {
    val press = remember { MutableInteractionSource() }
    val pressed by press.collectIsPressedAsState()
    val scale by animateFloatAsState(if (pressed) 0.975f else 1f, label = "press")
    val content = if (finish == Finish.GREEN) Color.White else MaterialTheme.colorScheme.primary
    Row(
        modifier.graphicsLayer { scaleX = scale; scaleY = scale; alpha = if (enabled) 1f else 0.5f }
            .finish(finish, MaterialTheme.shapes.medium)
            .clickable(press, LocalIndication.current, enabled = enabled, role = Role.Button, onClick = onClick).heightIn(min = 56.dp).padding(horizontal = 14.dp, vertical = 10.dp),
        horizontalArrangement = Arrangement.Center,
        verticalAlignment = Alignment.CenterVertically,
    ) {
        if (icon != null) {
            Icon(icon, contentDescription = null, tint = if (finish == Finish.GREEN) Color(0xFFF6E3A1) else content, modifier = Modifier.size(22.dp))
            Spacer(Modifier.width(9.dp))
        }
        Text(text, color = content, textAlign = TextAlign.Center, style = MaterialTheme.typography.titleMedium)
    }
}

/** Round button with the same finish, for actions that float over a picture or a list. */
@Composable
fun RoundButton(icon: ImageVector, description: String, onClick: () -> Unit, modifier: Modifier = Modifier, size: Dp = 60.dp, enabled: Boolean = true, finish: Finish = Finish.GREEN) {
    val press = remember { MutableInteractionSource() }
    val pressed by press.collectIsPressedAsState()
    val scale by animateFloatAsState(if (pressed) 0.93f else 1f, label = "press")
    Box(
        modifier.size(size).graphicsLayer { scaleX = scale; scaleY = scale; alpha = if (enabled) 1f else 0.5f }.finish(finish, CircleShape, 2.dp)
            .clickable(press, LocalIndication.current, enabled = enabled, role = Role.Button, onClick = onClick).semantics { contentDescription = description },
        contentAlignment = Alignment.Center,
    ) { Icon(icon, contentDescription = null, tint = if (finish == Finish.GREEN) Color.White else MaterialTheme.colorScheme.primary, modifier = Modifier.size(size * 0.45f)) }
}

/** Tab heading with settings, shown on every main tab that is not the camera. */
@Composable
fun TabHeader(title: String, subtitle: String?, onSettings: () -> Unit, extra: @Composable () -> Unit = {}) {
    Row(Modifier.fillMaxWidth().padding(top = 14.dp), verticalAlignment = Alignment.CenterVertically) {
        Column(Modifier.weight(1f)) {
            // Very large text would push the title onto a second line in the middle of a word.
            val style = MaterialTheme.typography.headlineMedium
            Text(
                title, style = style, fontSize = style.fontSize * minOf(1f, 1.15f / LocalDensity.current.fontScale), maxLines = 1, softWrap = false,
                color = MaterialTheme.colorScheme.primary, modifier = Modifier.semantics { heading() },
            )
            if (subtitle != null) Muted(subtitle)
        }
        extra()
        IconButton(onClick = onSettings) { Icon(Icons.Filled.Settings, contentDescription = "Settings", tint = MaterialTheme.colorScheme.primary) }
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
fun Verdict(eyebrow: String, title: String, subtitle: String? = null, tone: Tone = Tone.MATCH, scientific: Boolean = false, chance: String? = null) {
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
        if (chance != null) Text(chance, Modifier.clip(CircleShape).background(Brand.gold).padding(horizontal = 16.dp, vertical = 5.dp), style = MaterialTheme.typography.titleLarge, color = Color(0xFF2A2006))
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
fun SectionCard(title: String? = null, modifier: Modifier = Modifier, icon: ImageVector? = null, warning: Boolean = false, content: @Composable ColumnScope.() -> Unit) {
    Panel(modifier) {
        if (title != null) Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            if (icon != null) IconBadge(icon, warning, 38.dp)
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
    photo: Bitmap? = null,
    note: (@Composable () -> Unit)? = null,
) {
    Row(
        modifier.fillMaxWidth().clip(MaterialTheme.shapes.medium).clickable(role = Role.Button, onClick = onClick).heightIn(min = 64.dp).padding(vertical = 8.dp, horizontal = inset),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        if (photo == null) {
            IconBadge(leading ?: if (warning) Icons.Filled.Warning else icon(R.drawable.ic_leaf), warning = warning, size = if (inset > 4.dp) 56.dp else 44.dp)
        } else {
            Box {
                Image(photo.asImageBitmap(), contentDescription = null, contentScale = ContentScale.Crop, modifier = Modifier.size(56.dp).clip(MaterialTheme.shapes.medium))
                if (warning) Box(Modifier.align(Alignment.BottomEnd).offset(5.dp, 5.dp)) { IconBadge(Icons.Filled.Warning, warning = true, size = 24.dp) }
            }
        }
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
            Icon(Icons.Filled.Info, contentDescription = null, tint = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.size(18.dp))
            Spacer(Modifier.width(10.dp))
            SmallPrint(n.message)
        }
        return
    }
    val mild = !critical && n.severity == Severity.LOW
    val groupOnly = n.kind == com.genesisentertainment.botanical.safety.NoticeKind.GROUP_HAZARD
    val bg = if (critical && !groupOnly) MaterialTheme.colorScheme.errorContainer else if (mild) Hue.SUN.color().copy(alpha = 0.12f) else MaterialTheme.colorScheme.tertiaryContainer
    val fg = if (critical && !groupOnly) MaterialTheme.colorScheme.onErrorContainer else if (mild) MaterialTheme.colorScheme.onSurface else MaterialTheme.colorScheme.onTertiaryContainer
    Surface(color = bg, contentColor = fg, shape = MaterialTheme.shapes.medium, modifier = Modifier.fillMaxWidth()) {
        Row(Modifier.padding(12.dp), verticalAlignment = Alignment.Top) {
            Icon(if (mild) Icons.Filled.Info else Icons.Filled.Warning, contentDescription = null, modifier = Modifier.size(20.dp))
            Spacer(Modifier.width(10.dp))
            Text(
                (if (critical && n.kind == com.genesisentertainment.botanical.safety.NoticeKind.DANGEROUS_CANDIDATE_POSSIBLE) "Possible danger: " else if (critical && n.kind == com.genesisentertainment.botanical.safety.NoticeKind.GROUP_HAZARD) "" else if (critical) "Danger: " else "") + n.message,
                style = MaterialTheme.typography.bodyMedium,
                fontWeight = if (critical) FontWeight.SemiBold else FontWeight.Normal,
            )
        }
    }
}
