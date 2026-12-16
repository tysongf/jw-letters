package app.letters.writer.ui

import android.content.Context
import android.content.Intent
import android.content.res.Configuration
import android.net.Uri
import android.os.Bundle
import android.os.LocaleList
import android.view.WindowManager
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.runtime.*
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.material3.*
import app.letters.writer.data.FlagIndex
import app.letters.writer.data.RefData
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.util.Locale

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        // The letter holds the user's name and contact details: keep it out of screenshots and the recent-apps preview.
        window.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
        setContent {
            val colors = if (isSystemInDarkTheme()) {
                darkColorScheme(
                    primary = Color(0xFF6FB3EE),
                    onPrimary = Color(0xFF0A244D),
                    primaryContainer = Color(0xFF1D438A),
                    onPrimaryContainer = Color(0xFFD9EAFA),
                    secondary = Color(0xFFDFB963),
                    onSecondary = Color(0xFF3A2905),
                    tertiary = Color(0xFFB58AE6),
                    background = Color(0xFF0C1426),
                    surface = Color(0xFF131D36),
                    surfaceVariant = Color(0xFF1C2A4A),
                )
            } else {
                lightColorScheme(
                    primary = Color(0xFF1450A8),
                    onPrimary = Color.White,
                    primaryContainer = Color(0xFFDDEAF9),
                    onPrimaryContainer = Color(0xFF1450A8),
                    secondary = Color(0xFFD5A64C),
                    onSecondary = Color(0xFF13203D),
                    tertiary = Color(0xFF541892),
                    background = Color(0xFFF3F6FC),
                    surface = Color.White,
                    surfaceVariant = Color(0xFFEAF2FC),
                )
            }
            MaterialTheme(colorScheme = colors) {
                val ctx = LocalContext.current
                val loaded by produceState<Pair<RefData, FlagIndex>?>(null) {
                    value = withContext(Dispatchers.IO) { RefData.open(ctx) to FlagIndex.load(ctx) }
                }
                loaded?.let { (data, flags) -> LettersApp(data, flags) }
            }
        }
    }
}

/** A context whose resources use [lang], so the in-app language picker works independently of the device language. */
internal fun Context.forLang(lang: String): Context {
    val cfg = Configuration(resources.configuration)
    cfg.setLocale(Locale(lang))
    return createConfigurationContext(cfg)
}

internal fun deviceLanguageTags(): List<String> {
    val l = LocaleList.getDefault()
    return (0 until l.size()).map { l[it].toLanguageTag() }
}

internal fun Context.view(url: String) = startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
