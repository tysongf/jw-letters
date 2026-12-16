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
import androidx.compose.runtime.*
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
            MaterialTheme {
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
