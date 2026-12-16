package app.letters.writer.ui

import android.content.ActivityNotFoundException
import android.content.Intent
import android.net.Uri
import androidx.compose.foundation.Image
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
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
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.unit.dp
import app.letters.writer.BuildConfig
import app.letters.writer.R
import app.letters.writer.data.FlagIndex
import app.letters.writer.data.RefData
import app.letters.writer.data.SavedLettersStore
import app.letters.writer.domain.*
import coil.compose.AsyncImage
import coil.decode.SvgDecoder
import coil.request.ImageRequest
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.util.Locale

private val LANG_NAMES = mapOf("en" to "English", "fr" to "Français", "de" to "Deutsch", "es" to "Español")
private val LANG_FLAG = mapOf("en" to "GB", "fr" to "FR", "de" to "DE", "es" to "ES") // convention, always with the name

@OptIn(ExperimentalMaterial3Api::class, ExperimentalLayoutApi::class)
@Composable
fun LettersApp(data: RefData, flags: FlagIndex, store: SavedLettersStore, initialSaved: List<SavedLetter>) {
    val baseCtx = LocalContext.current
    val scope = rememberCoroutineScope()
    val scrollState = rememberScrollState()
    val tags = remember { deviceLanguageTags() }
    val countries = remember { data.countries() }
    val concerns = remember { data.concerns() }
    val templates = remember { data.templates() }

    var lang by remember { mutableStateOf(Detect.language(tags)) }
    var step by remember { mutableIntStateOf(1) }
    var country by remember { mutableStateOf(Detect.country(tags, java.util.TimeZone.getDefault().id, countries.map { it.code }) ?: "") }
    var region by remember { mutableStateOf("") }
    var concernCode by remember { mutableStateOf(concerns.concerns.first().code) }
    var filter by remember { mutableStateOf("") }
    var selectedRepId by remember { mutableStateOf<String?>(null) }
    var name by remember { mutableStateOf("") }
    var email by remember { mutableStateOf("") }
    var phone by remember { mutableStateOf("") }
    var savedLetters by remember { mutableStateOf(initialSaved) }
    var expandedSavedId by remember { mutableStateOf<String?>(null) }
    var about by remember { mutableStateOf(false) }
    var showDataSources by remember { mutableStateOf(false) }

    val regions = remember(country) { if (country.isEmpty()) emptyList() else data.regions(country) }
    val reps = remember(country, region) { if (region.isEmpty()) emptyList() else data.reps(country, region) }
    val filteredReps = remember(reps, filter) {
        val q = filter.trim().lowercase()
        if (q.isEmpty()) reps
        else reps.filter { r -> listOfNotNull(r.name, r.party, r.district, r.role, r.body).any { it.lowercase().contains(q) } }
    }
    val concern = concerns.concerns.first { it.code == concernCode }
    fun countryName(cc: String) = Locale("", cc).getDisplayCountry(Locale(lang)).ifEmpty { cc }

    CompositionLocalProvider(LocalContext provides remember(lang) { baseCtx.forLang(lang) }) {
        val ctx = LocalContext.current
        val clipboard = LocalClipboardManager.current
        var copied by remember { mutableStateOf("") }

        val selectedRep = reps.firstOrNull { it.id == selectedRepId }
        fun siteUrl(page: String) = "${BuildConfig.SITE_URL}/$page${if (lang == "en") "" else "?lang=$lang"}"
        val ready = name.isNotBlank() && selectedRep != null
        val phRecipient = stringResource(R.string.ph_recipient)
        val sender = Sender(name.ifBlank { stringResource(R.string.ph_name) }, email, phone)
        val regionLabel = regions.firstOrNull { it.code == region }?.name ?: stringResource(R.string.ph_region)
        val countryLabel = if (country.isEmpty()) stringResource(R.string.ph_country) else countryName(country)
        fun letterFor(rep: Rep?) = LetterBuilder.build(
            templates, concern, lang,
            rep?.let { RepForLetter(it.name, it.familyName, it.gender, it.category, it.level) } ?: RepForLetter(phRecipient, phRecipient, null),
            sender, regionLabel, countryLabel,
        )
        val preview = letterFor(selectedRep)
        val currentSavedId = selectedRep?.let { "${it.id}:${concern.code}:$lang" }
        val isCurrentSaved = currentSavedId != null && savedLetters.any { it.id == currentSavedId }
        val savedRepIds = remember(savedLetters, concernCode) {
            savedLetters.filter { it.concernCode == concernCode }.map { it.rep.id }.toSet()
        }
        val canNext = when (step) {
            1 -> country.isNotEmpty() && region.isNotEmpty()
            2 -> concernCode.isNotEmpty()
            3 -> selectedRep != null
            4 -> name.isNotBlank()
            else -> false
        }

        fun buildSavedEntry(): SavedLetter? {
            val rep = selectedRep ?: return null
            if (!ready) return null
            return SavedLetter(
                id = "${rep.id}:${concern.code}:$lang",
                savedAt = System.currentTimeMillis(),
                lang = lang,
                country = country,
                concernCode = concern.code,
                concernName = concern.name.getValue(lang),
                rep = SavedRep(rep.id, rep.name, rep.role, rep.body, rep.email, rep.website, rep.contactUrl),
                letter = preview,
            )
        }

        Scaffold { pad ->
            Column(
                Modifier.padding(pad).verticalScroll(scrollState).padding(16.dp).fillMaxWidth(),
                verticalArrangement = Arrangement.spacedBy(16.dp),
            ) {
                Picker(stringResource(R.string.language), LANG_NAMES.keys.toList(), lang, { LANG_NAMES.getValue(it) }, flags.country(LANG_FLAG.getValue(lang))) { lang = it }
                Text(stringResource(R.string.title), style = MaterialTheme.typography.headlineMedium, modifier = Modifier.semantics { heading() })
                Text(stringResource(R.string.tagline))
                Card { Text(stringResource(R.string.privacy), Modifier.padding(12.dp)) }

                Text(stringResource(R.string.step_of, step, 5), style = MaterialTheme.typography.titleSmall)
                LinearProgressIndicator(progress = { step / 5f }, modifier = Modifier.fillMaxWidth())

                when (step) {
                    1 -> Section(R.string.step1) {
                        Picker(
                            stringResource(R.string.country), countries.map { it.code }.sortedBy { countryName(it) }, country.ifEmpty { null },
                            { countryName(it) }, if (country.isEmpty()) null else flags.country(country),
                        ) { country = it; region = ""; selectedRepId = null }
                        Picker(
                            stringResource(R.string.region), regions.map { it.code }, region.ifEmpty { null },
                            { c -> regions.first { it.code == c }.name }, if (region.isEmpty()) null else flags.region(country, region), enabled = regions.isNotEmpty(),
                        ) { region = it; selectedRepId = null; filter = "" }
                        WizardNav(canBack = false, showNext = true, canNext = canNext, onBack = {}, onNext = { step = 2 })
                    }

                    2 -> Section(R.string.step2) {
                        val concernFlag = flags.country(concernCode) // null for CRIMEA on purpose: a disputed territory gets the pin, not a flag
                        Picker(stringResource(R.string.concern), concerns.concerns.map { it.code }, concernCode, { c -> concerns.concerns.first { it.code == c }.name.getValue(lang) }, concernFlag, pinFallback = concernFlag == null) { concernCode = it }
                        Text(stringResource(R.string.as_of, concerns.asOf), style = MaterialTheme.typography.bodyMedium)
                        WizardNav(canBack = true, showNext = true, canNext = canNext, onBack = { step = 1 }, onNext = { step = 3 })
                    }

                    3 -> Section(R.string.step3) {
                        Text(stringResource(R.string.choose_one), style = MaterialTheme.typography.bodyMedium)
                        OutlinedTextField(filter, { filter = it }, Modifier.fillMaxWidth(), singleLine = true, label = { Text(stringResource(R.string.filter)) })
                        if (filteredReps.isEmpty()) {
                            Text(stringResource(R.string.no_reps), style = MaterialTheme.typography.bodyMedium)
                        } else {
                            Column(Modifier.selectableGroup()) {
                                filteredReps.groupBy { if (it.category == "executive") "executive" else it.level }.forEach { (g, items) ->
                                    Text(
                                        stringResource(when (g) { "executive" -> R.string.executive; "national" -> R.string.national; else -> R.string.regional }),
                                        style = MaterialTheme.typography.titleSmall,
                                        modifier = Modifier.padding(top = 8.dp).semantics { heading() },
                                    )
                                    items.forEach { r ->
                                        val isSelected = r.id == selectedRepId
                                        Row(
                                            Modifier.fillMaxWidth().selectable(isSelected, role = Role.RadioButton) { selectedRepId = r.id }.padding(vertical = 6.dp),
                                            verticalAlignment = Alignment.Top,
                                        ) {
                                            RadioButton(selected = isSelected, onClick = null)
                                            Spacer(Modifier.width(8.dp))
                                            Column {
                                                val savedLabel = if (r.id in savedRepIds) " · ${stringResource(R.string.rep_saved_tag)}" else ""
                                                Text("${r.name}$savedLabel")
                                                Text(listOfNotNull(r.role, r.district, r.party).joinToString(" · "), style = MaterialTheme.typography.bodyMedium)
                                            }
                                        }
                                    }
                                }
                            }
                        }
                        val date = countries.firstOrNull { it.code == country }?.generatedAt?.take(10) ?: ""
                        if (date.isNotEmpty()) Text(stringResource(R.string.data_note, date), style = MaterialTheme.typography.bodyMedium)
                        WizardNav(canBack = true, showNext = true, canNext = canNext, onBack = { step = 2 }, onNext = { step = 4 })
                    }

                    4 -> Section(R.string.step4) {
                        OutlinedTextField(name, { name = it }, Modifier.fillMaxWidth(), singleLine = true,
                            label = { Text("${stringResource(R.string.name)} (${stringResource(R.string.required)})") })
                        OutlinedTextField(email, { email = it }, Modifier.fillMaxWidth(), singleLine = true,
                            label = { Text("${stringResource(R.string.email)} (${stringResource(R.string.optional)})") })
                        OutlinedTextField(phone, { phone = it }, Modifier.fillMaxWidth(), singleLine = true,
                            label = { Text("${stringResource(R.string.phone)} (${stringResource(R.string.optional)})") })
                        WizardNav(canBack = true, showNext = true, canNext = canNext, onBack = { step = 3 }, onNext = { step = 5 })
                    }

                    5 -> Section(R.string.step5) {
                        val rep = selectedRep
                        Text(stringResource(if (ready) R.string.preview_for else R.string.need_name, rep?.name ?: ""))
                        Card(Modifier.fillMaxWidth()) {
                            Text(preview.text.substringBefore("\n${preview.sourcesLabel}\n"), Modifier.padding(12.dp)) // sources are listed separately below
                        }
                        if (name.isNotBlank() && rep != null) {
                            Button(
                                onClick = {
                                    buildSavedEntry()?.let { entry ->
                                        scope.launch {
                                            savedLetters = withContext(Dispatchers.IO) { store.save(savedLetters, entry) }
                                            selectedRepId = null
                                            filter = ""
                                            step = 3
                                            scrollState.animateScrollTo(0)
                                        }
                                    }
                                },
                                modifier = Modifier.fillMaxWidth(),
                            ) { Text(stringResource(R.string.save_and_another)) }

                            OutlinedButton(
                                onClick = {
                                    buildSavedEntry()?.let { entry ->
                                        scope.launch {
                                            savedLetters = withContext(Dispatchers.IO) { store.save(savedLetters, entry) }
                                            copied = "saved"
                                        }
                                    }
                                },
                                enabled = !isCurrentSaved,
                                modifier = Modifier.fillMaxWidth(),
                            ) { Text(stringResource(if (isCurrentSaved) R.string.saved else R.string.save_letter)) }

                            OutlinedButton({ clipboard.setText(AnnotatedString(preview.text)); copied = "0" }) { Text(stringResource(R.string.copy)) }
                            if (copied.isNotEmpty()) Text(stringResource(if (copied == "saved") R.string.saved else R.string.copied), Modifier.semantics { liveRegion = LiveRegionMode.Polite })

                            Text(stringResource(R.string.send_single), style = MaterialTheme.typography.titleMedium, modifier = Modifier.semantics { heading() })
                            Text("${rep.name} · ${rep.role}")
                            when {
                                rep.email != null -> Button({ sendEmail(ctx, rep.email, preview) { clipboard.setText(AnnotatedString(preview.text)) } }) { Text(stringResource(R.string.email_them)) }
                                rep.contactUrl != null || rep.website != null -> {
                                    OutlinedButton({ clipboard.setText(AnnotatedString(preview.text)); copied = rep.id }) { Text(stringResource(R.string.copy)) }
                                    Button({ ctx.view((rep.contactUrl ?: rep.website)!!) }) { Text(stringResource(if (rep.contactUrl != null) R.string.contact_form else R.string.website)) }
                                    Text(stringResource(R.string.contact_form_hint), style = MaterialTheme.typography.bodyMedium)
                                }
                                else -> Text(stringResource(R.string.no_contact))
                            }
                            Text(stringResource(R.string.sources), style = MaterialTheme.typography.titleSmall)
                            concern.sources.forEach { s -> TextButton({ ctx.view(s.url) }) { Text(s.label) } }
                        }
                        WizardNav(canBack = true, showNext = false, canNext = false, onBack = { step = 4 }, onNext = {})
                    }
                }

                if (savedLetters.isNotEmpty()) {
                    Card(Modifier.fillMaxWidth()) {
                        Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            Text(stringResource(R.string.saved_letters_title, savedLetters.size), style = MaterialTheme.typography.titleMedium, modifier = Modifier.semantics { heading() })
                            Text(stringResource(R.string.saved_letters_note), style = MaterialTheme.typography.bodyMedium)
                            OutlinedButton({
                                scope.launch { savedLetters = withContext(Dispatchers.IO) { store.clear() } }
                            }) { Text(stringResource(R.string.clear_all)) }

                            savedLetters.forEach { item ->
                                HorizontalDivider()
                                Text(item.rep.name, style = MaterialTheme.typography.titleSmall)
                                Text("${item.rep.role} · ${item.concernName}", style = MaterialTheme.typography.bodyMedium)
                                FlowRow(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                    when {
                                        item.rep.email != null -> Button({ sendEmail(ctx, item.rep.email, item.letter) { clipboard.setText(AnnotatedString(item.letter.text)) } }) { Text(stringResource(R.string.email_them)) }
                                        item.rep.contactUrl != null || item.rep.website != null -> Button({ ctx.view((item.rep.contactUrl ?: item.rep.website)!!) }) {
                                            Text(stringResource(if (item.rep.contactUrl != null) R.string.contact_form else R.string.website))
                                        }
                                    }
                                    OutlinedButton({ clipboard.setText(AnnotatedString(item.letter.text)); copied = item.id }) { Text(stringResource(R.string.copy)) }
                                    TextButton({
                                        scope.launch { savedLetters = withContext(Dispatchers.IO) { store.delete(savedLetters, item.id) } }
                                    }) { Text(stringResource(R.string.delete_letter)) }
                                }
                                TextButton({ expandedSavedId = if (expandedSavedId == item.id) null else item.id }) { Text(stringResource(R.string.view_letter)) }
                                if (expandedSavedId == item.id) {
                                    Text(item.letter.text, style = MaterialTheme.typography.bodyMedium)
                                }
                            }
                        }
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
                    FlowRow(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        TextButton({ ctx.view(siteUrl("privacy.html")) }) { Text(stringResource(R.string.privacy_policy)) }
                        TextButton({ ctx.view(siteUrl("terms.html")) }) { Text(stringResource(R.string.terms_of_use)) }
                        TextButton({ ctx.view(siteUrl("support.html")) }) { Text(stringResource(R.string.support_faq)) }
                        TextButton({ showDataSources = true }) { Text(stringResource(R.string.sources_attributions)) }
                        TextButton({ about = true }) { Text(stringResource(R.string.flag_credits)) }
                    }
                }
            }
        }
        if (about) FlagCredits { about = false }
        if (showDataSources) {
            DataSourcesDialog(
                countries = countries,
                countryName = ::countryName,
                onOpenWebSources = { ctx.view(siteUrl("sources.html")) },
                onDismiss = { showDataSources = false },
            )
        }
    }
}

@Composable
private fun WizardNav(canBack: Boolean, showNext: Boolean, canNext: Boolean, onBack: () -> Unit, onNext: () -> Unit) {
    Row(Modifier.fillMaxWidth().padding(top = 8.dp), horizontalArrangement = Arrangement.SpaceBetween) {
        if (canBack) OutlinedButton(onClick = onBack) { Text(stringResource(R.string.back)) } else Spacer(Modifier.width(1.dp))
        if (showNext) Button(onClick = onNext, enabled = canNext) { Text(stringResource(R.string.next)) }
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
            modifier = Modifier.menuAnchor(MenuAnchorType.PrimaryNotEditable, enabled).fillMaxWidth(),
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
private fun DataSourcesDialog(
    countries: List<Country>,
    countryName: (String) -> String,
    onOpenWebSources: () -> Unit,
    onDismiss: () -> Unit,
) {
    val ctx = LocalContext.current
    AlertDialog(
        onDismissRequest = onDismiss,
        confirmButton = { TextButton(onDismiss) { Text("OK") } },
        dismissButton = { TextButton(onOpenWebSources) { Text(stringResource(R.string.website)) } },
        title = { Text(stringResource(R.string.sources_attributions)) },
        text = {
            Column(Modifier.verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                countries.sortedBy { countryName(it.code) }.forEach { c ->
                    Text("${countryName(c.code)} (${c.generatedAt.take(10)})", style = MaterialTheme.typography.titleSmall)
                    c.sources.forEach { s ->
                        Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                            TextButton(onClick = { ctx.view(s.url) }, contentPadding = PaddingValues(0.dp)) { Text(s.name) }
                            Text(s.licence, style = MaterialTheme.typography.bodySmall)
                        }
                    }
                    HorizontalDivider()
                }
            }
        },
    )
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
