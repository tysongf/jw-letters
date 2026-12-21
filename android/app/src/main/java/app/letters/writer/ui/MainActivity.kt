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
import androidx.compose.runtime.getValue
import androidx.compose.runtime.produceState
import androidx.compose.ui.platform.LocalContext
import app.letters.writer.data.FlagIndex
import app.letters.writer.data.RefData
import app.letters.writer.ui.theme.LettersTheme
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.util.Locale

/** Single-activity host for the Compose wizard. */
class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        // The letter contains personal contact details: block screenshots and recent-apps previews.
        window.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
        setContent {
            LettersTheme {
                val context = LocalContext.current
                val loadedAssets by produceState<Pair<RefData, FlagIndex>?>(null) {
                    value = withContext(Dispatchers.IO) {
                        RefData.open(context) to FlagIndex.load(context)
                    }
                }
                loadedAssets?.let { (referenceData, flags) ->
                    LettersApp(referenceData = referenceData, flags = flags)
                }
            }
        }
    }
}

/** Returns a context configured for [languageCode] so the in-app language picker stays decoupled from OS settings. */
internal fun Context.forLanguage(languageCode: String): Context {
    val configuration = Configuration(resources.configuration)
    configuration.setLocale(Locale(languageCode))
    return createConfigurationContext(configuration)
}

/** Returns the device's ordered BCP-47 language tags without storing or transmitting them. */
internal fun deviceLanguageTags(): List<String> {
    val locales = LocaleList.getDefault()
    return (0 until locales.size()).map { index -> locales[index].toLanguageTag() }
}

/** Opens an external web link in the user's browser or mail handler. */
internal fun Context.openExternalUrl(url: String) {
    startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
}
