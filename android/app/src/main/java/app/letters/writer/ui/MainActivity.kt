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
import app.letters.writer.data.SavedLettersStore
import app.letters.writer.domain.SavedLetter
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.util.Locale

private data class AppStateData(val data: RefData, val flags: FlagIndex, val store: SavedLettersStore, val saved: List<SavedLetter>)

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        // The letter holds the user's name and contact details: keep it out of screenshots and the recent-apps preview.
        window.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
        setContent {
            val colors = if (isSystemInDarkTheme()) {
                darkColorScheme(
                    primary = Color(0xFF6BA6E8),
                    onPrimary = Color(0xFF002D5A),
                    secondary = Color(0xFF8EC5FC),
                )
            } else {
                lightColorScheme(
                    primary = Color(0xFF1F5FA8),
                    onPrimary = Color.White,
                )
            }
            MaterialTheme(colorScheme = colors) {
                val ctx = LocalContext.current
                val loaded by produceState<AppStateData?>(null) {
                    value = withContext(Dispatchers.IO) {
                        val store = SavedLettersStore(ctx)
                        AppStateData(RefData.open(ctx), FlagIndex.load(ctx), store, store.load())
                    }
                }
                loaded?.let { state -> LettersApp(state.data, state.flags, state.store, state.saved) }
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
