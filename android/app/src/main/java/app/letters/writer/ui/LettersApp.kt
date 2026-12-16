package app.letters.writer.ui

import android.content.ActivityNotFoundException
import android.content.Intent
import android.net.Uri
import androidx.compose.foundation.Image
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.toggleable
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalClipboardManager
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.unit.dp
import app.letters.writer.BuildConfig
import app.letters.writer.R
import app.letters.writer.data.FlagIndex
import app.letters.writer.data.RefData
import app.letters.writer.domain.*
import coil.compose.AsyncImage
import coil.decode.SvgDecoder
import coil.request.ImageRequest
import java.util.Locale

private val LANG_NAMES = mapOf("en" to "English", "fr" to "Français", "de" to "Deutsch", "es" to "Español")
private val LANG_FLAG = mapOf("en" to "GB", "fr" to "FR", "de" to "DE", "es" to "ES") // convention, always with the name

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun LettersApp(data: RefData, flags: FlagIndex) {
    val baseCtx = LocalContext.current
    val tags = remember { deviceLanguageTags() }
    val countries = remember { data.countries() }
    val concerns = remember { data.concerns() }
    val templates = remember { data.templates() }

    var lang by remember { mutableStateOf(Detect.language(tags)) }
    var country by remember { mutableStateOf(Detect.country(tags, java.util.TimeZone.getDefault().id, countries.map { it.code }) ?: "") }
    var region by remember { mutableStateOf("") }
    var concernCode by remember { mutableStateOf(concerns.concerns.first().code) }
    var selected by remember { mutableStateOf(setOf<String>()) }
    var name by remember { mutableStateOf("") }
    var email by remember { mutableStateOf("") }
    var phone by remember { mutableStateOf("") }
    var about by remember { mutableStateOf(false) }

    val regions = remember(country) { if (country.isEmpty()) emptyList() else data.regions(country) }
    val reps = remember(country, region) { if (region.isEmpty()) emptyList() else data.reps(country, region) }
    val concern = concerns.concerns.first { it.code == concernCode }
    fun countryName(cc: String) = Locale("", cc).getDisplayCountry(Locale(lang)).ifEmpty { cc }

    CompositionLocalProvider(LocalContext provides remember(lang) { baseCtx.forLang(lang) }) {
        val ctx = LocalContext.current
        val clipboard = LocalClipboardManager.current
        var copied by remember { mutableStateOf("") }

        val chosen = reps.filter { it.id in selected }
        val ready = name.isNotBlank() && chosen.isNotEmpty()
        val phRecipient = stringResource(R.string.ph_recipient)
        val sender = Sender(name.ifBlank { stringResource(R.string.ph_name) }, email, phone)
        val regionLabel = regions.firstOrNull { it.code == region }?.name ?: stringResource(R.string.ph_region)
        val countryLabel = if (country.isEmpty()) stringResource(R.string.ph_country) else countryName(country)
        fun letterFor(rep: Rep?) = LetterBuilder.build(
            templates, concern, lang,
            rep?.let { RepForLetter(it.name, it.familyName, it.gender, it.category, it.level) } ?: RepForLetter(phRecipient, phRecipient, null),
            sender, regionLabel, countryLabel,
        )
        val preview = letterFor(chosen.firstOrNull())

        Scaffold { pad ->
            Column(
                Modifier.padding(pad).verticalScroll(rememberScrollState()).padding(16.dp).fillMaxWidth(),
                verticalArrangement = Arrangement.spacedBy(16.dp),
            ) {
                Picker(stringResource(R.string.language), LANG_NAMES.keys.toList(), lang, { LANG_NAMES.getValue(it) }, flags.country(LANG_FLAG.getValue(lang))) { lang = it }
                Text(stringResource(R.string.title), style = MaterialTheme.typography.headlineMedium, modifier = Modifier.semantics { heading() })
                Text(stringResource(R.string.tagline))
                Card { Text(stringResource(R.string.privacy), Modifier.padding(12.dp)) }

                Section(R.string.step1) {
                    Picker(
                        stringResource(R.string.country), countries.map { it.code }.sortedBy { countryName(it) }, country.ifEmpty { null },
                        { countryName(it) }, if (country.isEmpty()) null else flags.country(country),
                    ) { country = it; region = ""; selected = emptySet() }
                    Picker(
                        stringResource(R.string.region), regions.map { it.code }, region.ifEmpty { null },
                        { c -> regions.first { it.code == c }.name }, if (region.isEmpty()) null else flags.region(country, region), enabled = regions.isNotEmpty(),
                    ) { region = it; selected = emptySet() }
                }

                Section(R.string.step2) {
                    val concernFlag = flags.country(concernCode) // null for CRIMEA on purpose: a disputed territory gets the pin, not a flag
                    Picker(stringResource(R.string.concern), concerns.concerns.map { it.code }, concernCode, { c -> concerns.concerns.first { it.code == c }.name.getValue(lang) }, concernFlag, pinFallback = concernFlag == null) { concernCode = it }
                    Text(stringResource(R.string.as_of, concerns.asOf), style = MaterialTheme.typography.bodyMedium)
                }

                if (region.isNotEmpty()) {
                    Section(R.string.step3) {
                        Text(stringResource(R.string.selected, selected.size), Modifier.semantics { liveRegion = LiveRegionMode.Polite })
                        reps.groupBy { if (it.category == "executive") "executive" else it.level }.forEach { (g, items) ->
                            Text(stringResource(when (g) { "executive" -> R.string.executive; "national" -> R.string.national; else -> R.string.regional }),
                                style = MaterialTheme.typography.titleSmall, modifier = Modifier.semantics { heading() })
                            items.forEach { r ->
                                Row(
                                    Modifier.fillMaxWidth().toggleable(r.id in selected, role = Role.Checkbox) {
                                        selected = if (r.id in selected) selected - r.id else selected + r.id
                                    }.padding(vertical = 6.dp),
                                    verticalAlignment = Alignment.Top,
                                ) {
                                    Checkbox(r.id in selected, null)
                                    Spacer(Modifier.width(8.dp))
                                    Column {
                                        Text(r.name)
                                        Text(listOfNotNull(r.role, r.district, r.party).joinToString(" · "), style = MaterialTheme.typography.bodyMedium)
                                    }
                                }
                            }
                        }
                    }
                    Section(R.string.step4) {
                        OutlinedTextField(name, { name = it }, Modifier.fillMaxWidth(), singleLine = true,
                            label = { Text("${stringResource(R.string.name)} (${stringResource(R.string.required)})") })
                        OutlinedTextField(email, { email = it }, Modifier.fillMaxWidth(), singleLine = true,
                            label = { Text("${stringResource(R.string.email)} (${stringResource(R.string.optional)})") })
                        OutlinedTextField(phone, { phone = it }, Modifier.fillMaxWidth(), singleLine = true,
                            label = { Text("${stringResource(R.string.phone)} (${stringResource(R.string.optional)})") })
                    }
                }

                Section(R.string.step5) {
                    Text(stringResource(if (ready) R.string.preview_for else R.string.need_name, chosen.firstOrNull()?.name ?: ""))
                    Card(Modifier.fillMaxWidth()) {
                        Text(preview.text.substringBefore("\n${preview.sourcesLabel}\n"), Modifier.padding(12.dp)) // sources are listed separately below
                    }
                    if (ready) {
                        OutlinedButton({ clipboard.setText(AnnotatedString(letterFor(chosen.first()).text)); copied = "0" }) { Text(stringResource(R.string.copy)) }
                        if (copied.isNotEmpty()) Text(stringResource(R.string.copied), Modifier.semantics { liveRegion = LiveRegionMode.Polite })
                        Text(stringResource(R.string.send), style = MaterialTheme.typography.titleMedium, modifier = Modifier.semantics { heading() })
                        chosen.forEach { rep ->
                            val letter = letterFor(rep)
                            Column(Modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                                Text("${rep.name} · ${rep.role}")
                                when {
                                    rep.email != null -> Button({ sendEmail(ctx, rep.email, letter) { clipboard.setText(AnnotatedString(letter.text)) } }) { Text(stringResource(R.string.email_them)) }
                                    rep.contactUrl != null || rep.website != null -> {
                                        OutlinedButton({ clipboard.setText(AnnotatedString(letter.text)); copied = rep.id }) { Text(stringResource(R.string.copy)) }
                                        Button({ ctx.view((rep.contactUrl ?: rep.website)!!) }) { Text(stringResource(if (rep.contactUrl != null) R.string.contact_form else R.string.website)) }
                                        Text(stringResource(R.string.contact_form_hint), style = MaterialTheme.typography.bodyMedium)
                                    }
                                    else -> Text(stringResource(R.string.no_contact))
                                }
                            }
                        }
                        Text(stringResource(R.string.sources), style = MaterialTheme.typography.titleSmall)
                        concern.sources.forEach { s -> TextButton({ ctx.view(s.url) }) { Text(s.label) } }
                    }
                }

                if (BuildConfig.SHARE_URL.isNotBlank()) {
                    OutlinedButton({
                        // Shares the tool's address only, never the letter.
                        ctx.startActivity(Intent.createChooser(Intent(Intent.ACTION_SEND).setType("text/plain")
                            .putExtra(Intent.EXTRA_TEXT, "${ctx.getString(R.string.share_text)} ${BuildConfig.SHARE_URL}"), null))
                    }) { Text(stringResource(R.string.share_native)) }
                }

                Section(R.string.about_title) {
                    Text(stringResource(R.string.about_independent))
                    Text(stringResource(R.string.about_privacy))
                    Text(stringResource(R.string.about_facts, concerns.asOf))
                    val date = countries.firstOrNull { it.code == country }?.generatedAt?.take(10) ?: ""
                    if (date.isNotEmpty()) Text(stringResource(R.string.data_note, date), style = MaterialTheme.typography.bodyMedium)
                    TextButton({ about = true }) { Text(stringResource(R.string.flag_credits)) }
                }
            }
        }
        if (about) FlagCredits { about = false }
    }
}

@Composable
private fun Section(title: Int, content: @Composable ColumnScope.() -> Unit) {
    Card(Modifier.fillMaxWidth()) {
        Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Text(stringResource(title), style = MaterialTheme.typography.titleMedium, modifier = Modifier.semantics { heading() })
            content()
        }
    }
}

/** A native dropdown with a flat flag beside the value. The flag is decorative: the choice is always written out. */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun <T> Picker(
    label: String, items: List<T>, selected: T?, text: (T) -> String, flag: String?,
    enabled: Boolean = true, pinFallback: Boolean = false, onPick: (T) -> Unit,
) {
    var open by remember { mutableStateOf(false) }
    ExposedDropdownMenuBox(open && enabled, { open = it }) {
        OutlinedTextField(
            value = selected?.let(text) ?: "", onValueChange = {}, readOnly = true, enabled = enabled, label = { Text(label) },
            leadingIcon = { Flag(flag, pinFallback) },
            trailingIcon = { ExposedDropdownMenuDefaults.TrailingIcon(open) },
            modifier = Modifier.menuAnchor().fillMaxWidth(),
        )
        ExposedDropdownMenu(open, { open = false }) {
            items.forEach { DropdownMenuItem({ Text(text(it)) }, { onPick(it); open = false }) }
        }
    }
}

@Composable
private fun Flag(path: String?, pinFallback: Boolean) {
    when {
        path != null -> AsyncImage(
            model = ImageRequest.Builder(LocalContext.current).data("file:///android_asset/$path").decoderFactory(SvgDecoder.Factory()).build(),
            contentDescription = null, // decorative
            modifier = Modifier.size(28.dp, 21.dp),
        )
        pinFallback -> Image(painterResource(R.drawable.ic_pin), null, Modifier.size(24.dp))
    }
}

@Composable
private fun FlagCredits(onDismiss: () -> Unit) {
    val ctx = LocalContext.current
    val text = remember { runCatching { ctx.assets.open("flags/ATTRIBUTION.md").bufferedReader().use { it.readText() } }.getOrDefault("") }
    AlertDialog(
        onDismissRequest = onDismiss, confirmButton = { TextButton(onDismiss) { Text("OK") } },
        title = { Text(stringResource(R.string.flag_credits)) },
        text = { Column(Modifier.verticalScroll(rememberScrollState())) { Text(text) } },
    )
}

private fun sendEmail(ctx: android.content.Context, to: String, letter: Letter, fallbackCopy: () -> Unit) {
    val intent = Intent(Intent.ACTION_SENDTO, Uri.parse("mailto:")).putExtra(Intent.EXTRA_EMAIL, arrayOf(to))
        .putExtra(Intent.EXTRA_SUBJECT, letter.subject).putExtra(Intent.EXTRA_TEXT, letter.text)
    try { ctx.startActivity(intent) } catch (_: ActivityNotFoundException) { fallbackCopy() } // no mail app: the letter is on the clipboard
}
