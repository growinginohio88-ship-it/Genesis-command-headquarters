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

// Ivory and forest-green field-guide palette. Every role is set, so no Material default (purple) shows through.
private val Forest = Color(0xFF1F4D2B)
private val Ink = Color(0xFF1B1F1A)

private val LightColors = lightColorScheme(
    primary = Forest, onPrimary = Color.White, primaryContainer = Color(0xFFDCE8D2), onPrimaryContainer = Color(0xFF0F2A16),
    inversePrimary = Color(0xFF9CCB9F),
    secondary = Color(0xFF3E6B48), onSecondary = Color.White, secondaryContainer = Color(0xFFDCE8D2), onSecondaryContainer = Color(0xFF0F2A16),
    tertiary = Color(0xFF7A5300), onTertiary = Color.White, tertiaryContainer = Color(0xFFFBE7BF), onTertiaryContainer = Color(0xFF3D2A00),
    background = Color(0xFFFBF8EF), onBackground = Ink, surface = Color(0xFFFBF8EF), onSurface = Ink,
    surfaceVariant = Color(0xFFEFEBDD), onSurfaceVariant = Color(0xFF4A5046), surfaceTint = Forest,
    surfaceContainerLowest = Color(0xFFFFFFFF), surfaceContainerLow = Color(0xFFFFFDF7), surfaceContainer = Color(0xFFF5F1E4),
    surfaceContainerHigh = Color(0xFFF1ECDD), surfaceContainerHighest = Color(0xFFEAE5D5),
    inverseSurface = Color(0xFF2F342D), inverseOnSurface = Color(0xFFF1F2EA),
    error = Color(0xFFB3261E), onError = Color.White, errorContainer = Color(0xFFFBE0DD), onErrorContainer = Color(0xFF5F1410),
    outline = Color(0xFF75796E), outlineVariant = Color(0xFFDDD9CA),
)

private val DarkColors = darkColorScheme(
    primary = Color(0xFF9CCB9F), onPrimary = Color(0xFF07381A), primaryContainer = Color(0xFF274E31), onPrimaryContainer = Color(0xFFD6EED3),
    inversePrimary = Forest,
    secondary = Color(0xFFB4CDB0), onSecondary = Color(0xFF1F3722), secondaryContainer = Color(0xFF2C4632), onSecondaryContainer = Color(0xFFD6EED3),
    tertiary = Color(0xFFEFC36B), onTertiary = Color(0xFF402D00), tertiaryContainer = Color(0xFF4A3812), onTertiaryContainer = Color(0xFFFBE7BF),
    background = Color(0xFF101511), onBackground = Color(0xFFE3E6DE), surface = Color(0xFF101511), onSurface = Color(0xFFE3E6DE),
    surfaceVariant = Color(0xFF283028), onSurfaceVariant = Color(0xFFC3C8BC), surfaceTint = Color(0xFF9CCB9F),
    surfaceContainerLowest = Color(0xFF181E19), surfaceContainerLow = Color(0xFF181E19), surfaceContainer = Color(0xFF171D18),
    surfaceContainerHigh = Color(0xFF222923), surfaceContainerHighest = Color(0xFF2D342D),
    inverseSurface = Color(0xFFE3E6DE), inverseOnSurface = Color(0xFF2F342D),
    error = Color(0xFFF2B8B5), onError = Color(0xFF601410), errorContainer = Color(0xFF6B1F1A), onErrorContainer = Color(0xFFFDE4E1),
    outline = Color(0xFF8D9387), outlineVariant = Color(0xFF333B34),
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
        titleMedium = t.titleMedium.copy(fontSize = 17.sp, lineHeight = 24.sp, fontWeight = FontWeight.SemiBold, letterSpacing = 0.sp),
        bodyLarge = t.bodyLarge.copy(fontSize = 16.sp, lineHeight = 24.sp, letterSpacing = 0.1.sp),
        bodyMedium = t.bodyMedium.copy(fontSize = 15.sp, lineHeight = 22.sp, letterSpacing = 0.1.sp),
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
