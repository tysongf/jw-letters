package app.letters.writer.ui.theme

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color

// Brand palette derived from the Letters icon (cerulean, cobalt, violet, and warm gold).
private val BrandCeruleanLight = Color(0xFF6FB3EE)
private val BrandCobalt = Color(0xFF1450A8)
private val BrandCobaltDeep = Color(0xFF0A244D)
private val BrandCobaltContainerDark = Color(0xFF1D438A)
private val BrandCobaltContainerLight = Color(0xFFDDEAF9)
private val BrandIce = Color(0xFFD9EAFA)
private val BrandGold = Color(0xFFD5A64C)
private val BrandGoldLight = Color(0xFFDFB963)
private val BrandGoldDark = Color(0xFF3A2905)
private val BrandInk = Color(0xFF13203D)
private val BrandViolet = Color(0xFF541892)
private val BrandVioletLight = Color(0xFFB58AE6)

private val DarkColors = darkColorScheme(
    primary = BrandCeruleanLight,
    onPrimary = BrandCobaltDeep,
    primaryContainer = BrandCobaltContainerDark,
    onPrimaryContainer = BrandIce,
    secondary = BrandGoldLight,
    onSecondary = BrandGoldDark,
    tertiary = BrandVioletLight,
    background = Color(0xFF0C1426),
    surface = Color(0xFF131D36),
    surfaceVariant = Color(0xFF1C2A4A),
)

private val LightColors = lightColorScheme(
    primary = BrandCobalt,
    onPrimary = Color.White,
    primaryContainer = BrandCobaltContainerLight,
    onPrimaryContainer = BrandCobalt,
    secondary = BrandGold,
    onSecondary = BrandInk,
    tertiary = BrandViolet,
    background = Color(0xFFF3F6FC),
    surface = Color.White,
    surfaceVariant = Color(0xFFEAF2FC),
)

/** Applies the app's Material 3 light or dark color scheme based on the system setting. */
@Composable
fun LettersTheme(
    useDarkTheme: Boolean = isSystemInDarkTheme(),
    content: @Composable () -> Unit,
) {
    MaterialTheme(
        colorScheme = if (useDarkTheme) DarkColors else LightColors,
        content = content,
    )
}

