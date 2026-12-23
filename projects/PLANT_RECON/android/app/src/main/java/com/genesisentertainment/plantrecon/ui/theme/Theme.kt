package com.genesisentertainment.plantrecon.ui.theme

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.genesisentertainment.plantrecon.ThemeMode

// Ivory and forest-green field-guide palette with consistent, soft corner radii.
private val Ivory = Color(0xFFFBF8EF)
private val IvoryDeep = Color(0xFFF1ECDD)
private val Forest = Color(0xFF1F4D2B)
private val ForestLight = Color(0xFF3E7A4B)
private val Moss = Color(0xFFDCE8D2)
private val Ink = Color(0xFF1B1F1A)
private val Danger = Color(0xFFB3261E)

private val LightColors = lightColorScheme(
    primary = Forest, onPrimary = Color.White, primaryContainer = Moss, onPrimaryContainer = Color(0xFF0F2A16),
    secondary = ForestLight, onSecondary = Color.White, background = Ivory, onBackground = Ink,
    surface = Ivory, onSurface = Ink, surfaceVariant = IvoryDeep, onSurfaceVariant = Color(0xFF44493F),
    error = Danger, onError = Color.White, errorContainer = Color(0xFFF9DEDC), onErrorContainer = Color(0xFF410E0B),
    outline = Color(0xFF75796E),
)

private val DarkColors = darkColorScheme(
    primary = Color(0xFF9CCB9F), onPrimary = Color(0xFF07381A), primaryContainer = Color(0xFF1F4D2B),
    onPrimaryContainer = Color(0xFFD6EED3), secondary = Color(0xFFB4CDB0), background = Color(0xFF101511),
    onBackground = Color(0xFFE3E6DE), surface = Color(0xFF101511), onSurface = Color(0xFFE3E6DE),
    surfaceVariant = Color(0xFF283028), onSurfaceVariant = Color(0xFFC3C8BC), error = Color(0xFFF2B8B5),
    onError = Color(0xFF601410), errorContainer = Color(0xFF8C1D18), onErrorContainer = Color(0xFFF9DEDC),
)

private val FieldGuideShapes = Shapes(
    extraSmall = RoundedCornerShape(8.dp),
    small = RoundedCornerShape(12.dp),
    medium = RoundedCornerShape(16.dp),
    large = RoundedCornerShape(20.dp),
    extraLarge = RoundedCornerShape(28.dp),
)

private val Serif = FontFamily.Serif

private val AppTypography = Typography().let { t ->
    t.copy(
        displaySmall = t.displaySmall.copy(fontFamily = Serif, fontWeight = FontWeight.SemiBold),
        headlineMedium = t.headlineMedium.copy(fontFamily = Serif, fontWeight = FontWeight.SemiBold),
        headlineSmall = t.headlineSmall.copy(fontFamily = Serif, fontWeight = FontWeight.SemiBold),
        titleLarge = t.titleLarge.copy(fontFamily = Serif, fontWeight = FontWeight.SemiBold),
        bodyLarge = t.bodyLarge.copy(fontSize = 17.sp, lineHeight = 25.sp),
        bodyMedium = t.bodyMedium.copy(fontSize = 15.sp, lineHeight = 22.sp),
    )
}

@Composable
fun PlantReconTheme(mode: ThemeMode, content: @Composable () -> Unit) {
    val dark = when (mode) {
        ThemeMode.SYSTEM -> isSystemInDarkTheme()
        ThemeMode.LIGHT -> false
        ThemeMode.DARK -> true
    }
    MaterialTheme(colorScheme = if (dark) DarkColors else LightColors, typography = AppTypography, shapes = FieldGuideShapes, content = content)
}
