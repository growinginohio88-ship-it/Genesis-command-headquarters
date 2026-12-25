package com.genesisentertainment.plantrecon.ui.theme

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.luminance
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.em
import androidx.compose.ui.unit.sp
import com.genesisentertainment.plantrecon.R
import com.genesisentertainment.plantrecon.ThemeMode

// The Genesis light botanical palette: white, deep green and gold.
// Every role is set, so no Material default (purple) shows through.
private val Green = Color(0xFF28573B)
private val GreenDeep = Color(0xFF204831)
private val GreenSoft = Color(0xFFE4ECDD)
private val Ink = Color(0xFF26352A)

private val LightColors = lightColorScheme(
    primary = GreenDeep, onPrimary = Color.White, primaryContainer = GreenSoft, onPrimaryContainer = GreenDeep,
    inversePrimary = Color(0xFF9CCB9F),
    secondary = Green, onSecondary = Color.White, secondaryContainer = GreenSoft, onSecondaryContainer = GreenDeep,
    tertiary = Color(0xFF765313), onTertiary = Color.White, tertiaryContainer = Color(0xFFFAF0D9), onTertiaryContainer = Color(0xFF5E410C),
    background = Color.White, onBackground = Ink, surface = Color.White, onSurface = Ink,
    surfaceVariant = Color(0xFFF5F7EF), onSurfaceVariant = Color(0xFF4A5D4C), surfaceTint = Green,
    surfaceContainerLowest = Color.White, surfaceContainerLow = Color.White, surfaceContainer = Color.White,
    surfaceContainerHigh = Color.White, surfaceContainerHighest = Color(0xFFE4ECDD),
    inverseSurface = GreenDeep, inverseOnSurface = Color(0xFFF4F1E6),
    error = Color(0xFF8F3A1A), onError = Color.White, errorContainer = Color(0xFFF9E3D8), onErrorContainer = Color(0xFF6E2A10),
    outline = Color(0xFF8CA88C), outlineVariant = Color(0xFFE3DCC2),
)

private val DarkColors = darkColorScheme(
    primary = Color(0xFFBFE0BE), onPrimary = Color(0xFF07381A), primaryContainer = Color(0xFF274534), onPrimaryContainer = Color(0xFFD9EDD5),
    inversePrimary = Green,
    secondary = Color(0xFFB4CDB0), onSecondary = Color(0xFF1F3722), secondaryContainer = Color(0xFF274534), onSecondaryContainer = Color(0xFFD9EDD5),
    tertiary = Color(0xFFE5C580), onTertiary = Color(0xFF402D00), tertiaryContainer = Color(0xFF42351A), onTertiaryContainer = Color(0xFFF6E2B4),
    background = Color(0xFF101A14), onBackground = Color(0xFFE7EBE1), surface = Color(0xFF101A14), onSurface = Color(0xFFE7EBE1),
    surfaceVariant = Color(0xFF1F2C24), onSurfaceVariant = Color(0xFFBCC8BA), surfaceTint = Color(0xFF9CCB9F),
    surfaceContainerLowest = Color(0xFF18241C), surfaceContainerLow = Color(0xFF18241C), surfaceContainer = Color(0xFF16211A),
    surfaceContainerHigh = Color(0xFF1F2C24), surfaceContainerHighest = Color(0xFF2B3A30),
    inverseSurface = Color(0xFFE7EBE1), inverseOnSurface = Color(0xFF26352A),
    error = Color(0xFFF3B49A), onError = Color(0xFF55200B), errorContainer = Color(0xFF5E2812), onErrorContainer = Color(0xFFFCE3D8),
    outline = Color(0xFF6F8A74), outlineVariant = Color(0xFF2E3D33),
)

/** Brand touches that Material has no role for. */
object Brand {
    val gold = Color(0xFFC9A03C)
    val goldRim = Brush.linearGradient(listOf(Color(0xFFF6E3A1), Color(0xFFB98C2A), Color(0xFFEBCD78), Color(0xFFA87C22)))
    val goldRing = Brush.sweepGradient(listOf(Color(0xFFF6E3A1), Color(0xFFB98C2A), Color(0xFFF3DC94), Color(0xFFA87C22), Color(0xFFEBCD78), Color(0xFFB98C2A), Color(0xFFF6E3A1)))
    val button = Brush.verticalGradient(listOf(Color(0xFF2F8050), Color(0xFF1E6239), Color(0xFF134527)))
    val pearl = Brush.verticalGradient(listOf(Color.White, Color(0xFFF4F8F1), Color(0xFFDDE9DA)))
    val pearlDark = Brush.verticalGradient(listOf(Color(0xFF2B3F33), Color(0xFF213228), Color(0xFF17241C)))
    val bar = Color(0xFF12402A)
    val danger = Brush.linearGradient(listOf(Color(0xFF7C2D12), Color(0xFF9A3412)))
    val caption = Brush.verticalGradient(listOf(Color.Transparent, Color(0xE60E2818)))
    val camera = Color(0xFF14231A)

    @Composable
    fun page(): Brush = Brush.linearGradient(
        if (MaterialTheme.colorScheme.background.luminance() < 0.5f) listOf(Color(0xFF101A14), Color(0xFF14231A)) else listOf(Color.White, Color(0xFFF1F7EF)),
    )
}

private val BrandShapes = Shapes(
    extraSmall = RoundedCornerShape(8.dp),
    small = RoundedCornerShape(12.dp),
    medium = RoundedCornerShape(14.dp),
    large = RoundedCornerShape(20.dp),
    extraLarge = RoundedCornerShape(22.dp),
)

private val Archivo = FontFamily(
    Font(R.font.archivo_medium, FontWeight.Medium),
    Font(R.font.archivo_bold, FontWeight.Bold),
    Font(R.font.archivo_extrabold, FontWeight.ExtraBold),
)

private val AppTypography = Typography().let { t ->
    fun TextStyle.body(size: Int, line: Int) = copy(fontFamily = Archivo, fontWeight = FontWeight.Medium, fontSize = size.sp, lineHeight = line.sp, letterSpacing = 0.sp)
    fun TextStyle.head(size: Int, line: Int) = copy(fontFamily = Archivo, fontWeight = FontWeight.ExtraBold, fontSize = size.sp, lineHeight = line.sp, letterSpacing = (-0.02).em)
    fun TextStyle.label(size: Int, line: Int) = copy(fontFamily = Archivo, fontWeight = FontWeight.Bold, fontSize = size.sp, lineHeight = line.sp, letterSpacing = 0.sp)
    t.copy(
        displaySmall = t.displaySmall.head(34, 40),
        headlineLarge = t.headlineLarge.head(30, 36), headlineMedium = t.headlineMedium.head(27, 32), headlineSmall = t.headlineSmall.head(25, 30),
        titleLarge = t.titleLarge.head(20, 26), titleMedium = t.titleMedium.label(17, 23), titleSmall = t.titleSmall.label(15, 20),
        bodyLarge = t.bodyLarge.body(16, 24), bodyMedium = t.bodyMedium.body(15, 22), bodySmall = t.bodySmall.body(13, 18),
        labelLarge = t.labelLarge.label(15, 20), labelMedium = t.labelMedium.label(13, 17), labelSmall = t.labelSmall.label(12, 16),
    )
}

@Composable
fun PlantReconTheme(mode: ThemeMode, content: @Composable () -> Unit) {
    val dark = when (mode) {
        ThemeMode.SYSTEM -> isSystemInDarkTheme()
        ThemeMode.LIGHT -> false
        ThemeMode.DARK -> true
    }
    MaterialTheme(colorScheme = if (dark) DarkColors else LightColors, typography = AppTypography, shapes = BrandShapes, content = content)
}
