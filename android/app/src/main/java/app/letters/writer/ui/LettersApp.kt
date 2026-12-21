package app.letters.writer.ui

import android.content.Intent
import androidx.compose.foundation.Image
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Card
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import app.letters.writer.BuildConfig
import app.letters.writer.R
import app.letters.writer.data.FlagIndex
import app.letters.writer.data.RefData
import app.letters.writer.domain.Detect
import app.letters.writer.domain.LetterBuilder
import app.letters.writer.domain.RepForLetter
import app.letters.writer.domain.Sender
import app.letters.writer.ui.components.DataSourcesDialog
import app.letters.writer.ui.components.FlagCreditsDialog
import app.letters.writer.ui.components.FlagDropdown
import app.letters.writer.ui.components.WizardSectionCard
import app.letters.writer.ui.steps.ConcernStep
import app.letters.writer.ui.steps.LetterStep
import app.letters.writer.ui.steps.LocationStep
import app.letters.writer.ui.steps.RepresentativeStep
import app.letters.writer.ui.steps.SenderStep
import kotlinx.coroutines.launch
import java.util.Locale
import java.util.TimeZone

private const val TOTAL_WIZARD_STEPS = 5

private val LANGUAGE_NAMES = mapOf(
    "en" to "English",
    "fr" to "Français",
    "de" to "Deutsch",
    "es" to "Español",
)

// Convention only: each language option always displays the written language name alongside the flag.
private val LANGUAGE_FLAG_CODES = mapOf(
    "en" to "GB",
    "fr" to "FR",
    "de" to "DE",
    "es" to "ES",
)

/**
 * Root Compose screen implementing the five-step, zero-storage letter-writing wizard.
 * All user inputs live solely in composable memory and are discarded when the activity closes.
 */
@OptIn(ExperimentalLayoutApi::class)
@Composable
fun LettersApp(referenceData: RefData, flags: FlagIndex) {
    val baseContext = LocalContext.current
    val coroutineScope = rememberCoroutineScope()
    val scrollState = rememberScrollState()
    val deviceLanguages = remember { deviceLanguageTags() }

    val countries = remember { referenceData.countries() }
    val concernsFile = remember { referenceData.concerns() }
    val templates = remember { referenceData.templates() }

    var languageCode by remember { mutableStateOf(Detect.language(deviceLanguages)) }
    var currentStep by remember { mutableIntStateOf(1) }
    var selectedCountryCode by remember {
        mutableStateOf(
            Detect.country(
                tags = deviceLanguages,
                timeZone = TimeZone.getDefault().id,
                supported = countries.map { it.code },
            ) ?: "",
        )
    }
    var selectedRegionCode by remember { mutableStateOf("") }
    var selectedConcernCode by remember { mutableStateOf(concernsFile.concerns.first().code) }
    var filterQuery by remember { mutableStateOf("") }
    var selectedRepresentativeId by remember { mutableStateOf<String?>(null) }
    var senderName by remember { mutableStateOf("") }
    var senderEmail by remember { mutableStateOf("") }
    var senderPhone by remember { mutableStateOf("") }
    var showFlagCredits by remember { mutableStateOf(false) }
    var showDataSources by remember { mutableStateOf(false) }

    val regions = remember(selectedCountryCode) {
        if (selectedCountryCode.isEmpty()) emptyList() else referenceData.regions(selectedCountryCode)
    }
    val representatives = remember(selectedCountryCode, selectedRegionCode) {
        if (selectedRegionCode.isEmpty()) emptyList()
        else referenceData.reps(selectedCountryCode, selectedRegionCode)
    }
    val filteredRepresentatives = remember(representatives, filterQuery) {
        val normalizedQuery = filterQuery.trim().lowercase()
        if (normalizedQuery.isEmpty()) {
            representatives
        } else {
            representatives.filter { rep ->
                listOfNotNull(rep.name, rep.party, rep.district, rep.role, rep.body)
                    .any { field -> field.lowercase().contains(normalizedQuery) }
            }
        }
    }
    val selectedConcern = concernsFile.concerns.first { it.code == selectedConcernCode }
    val dataUpdatedDate = countries.firstOrNull { it.code == selectedCountryCode }?.generatedAt?.take(10) ?: ""

    fun localizedCountryName(countryCode: String): String =
        Locale("", countryCode).getDisplayCountry(Locale(languageCode)).ifEmpty { countryCode }

    val localizedContext = remember(languageCode) { baseContext.forLanguage(languageCode) }

    CompositionLocalProvider(LocalContext provides localizedContext) {
        val context = LocalContext.current
        var copiedNoticeKey by remember { mutableStateOf("") }

        val selectedRepresentative = representatives.firstOrNull { it.id == selectedRepresentativeId }
        val isReadyToSend = senderName.isNotBlank() && selectedRepresentative != null
        val recipientPlaceholder = stringResource(R.string.ph_recipient)
        val sender = Sender(
            name = senderName.ifBlank { stringResource(R.string.ph_name) },
            email = senderEmail,
            phone = senderPhone,
        )
        val regionLabel = regions.firstOrNull { it.code == selectedRegionCode }?.name
            ?: stringResource(R.string.ph_region)
        val countryLabel = if (selectedCountryCode.isEmpty()) {
            stringResource(R.string.ph_country)
        } else {
            localizedCountryName(selectedCountryCode)
        }
        val letterPreview = LetterBuilder.build(
            templates = templates,
            concern = selectedConcern,
            lang = languageCode,
            rep = selectedRepresentative?.let { rep ->
                RepForLetter(
                    name = rep.name,
                    familyName = rep.familyName,
                    gender = rep.gender,
                    category = rep.category,
                    level = rep.level,
                )
            } ?: RepForLetter(recipientPlaceholder, recipientPlaceholder, null),
            sender = sender,
            regionName = regionLabel,
            countryName = countryLabel,
        )

        val canAdvanceFromCurrentStep = when (currentStep) {
            1 -> selectedCountryCode.isNotEmpty() && selectedRegionCode.isNotEmpty()
            2 -> selectedConcernCode.isNotEmpty()
            3 -> selectedRepresentative != null
            4 -> senderName.isNotBlank()
            else -> false
        }

        fun buildSiteUrl(page: String): String {
            val querySuffix = if (languageCode == "en") "" else "?lang=$languageCode"
            return "${BuildConfig.SITE_URL}/$page$querySuffix"
        }

        Scaffold { innerPadding ->
            Column(
                modifier = Modifier
                    .padding(innerPadding)
                    .verticalScroll(scrollState)
                    .padding(16.dp)
                    .fillMaxWidth(),
                verticalArrangement = Arrangement.spacedBy(16.dp),
            ) {
                FlagDropdown(
                    label = stringResource(R.string.language),
                    items = LANGUAGE_NAMES.keys.toList(),
                    selectedItem = languageCode,
                    itemLabel = { LANGUAGE_NAMES.getValue(it) },
                    flagAssetPath = flags.country(LANGUAGE_FLAG_CODES.getValue(languageCode)),
                    onSelect = { languageCode = it },
                )

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(12.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Image(
                        painter = painterResource(R.drawable.brand_mark),
                        contentDescription = null,
                        modifier = Modifier.size(56.dp),
                    )
                    Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                        Text(
                            text = stringResource(R.string.title),
                            style = MaterialTheme.typography.headlineSmall,
                            modifier = Modifier.semantics { heading() },
                        )
                        Text(
                            text = stringResource(R.string.tagline),
                            style = MaterialTheme.typography.bodyMedium,
                        )
                    }
                }

                Card {
                    Text(
                        text = stringResource(R.string.privacy),
                        modifier = Modifier.padding(12.dp),
                    )
                }

                Text(
                    text = stringResource(R.string.step_of, currentStep, TOTAL_WIZARD_STEPS),
                    style = MaterialTheme.typography.titleSmall,
                )
                LinearProgressIndicator(
                    progress = { currentStep.toFloat() / TOTAL_WIZARD_STEPS },
                    modifier = Modifier.fillMaxWidth(),
                )

                when (currentStep) {
                    1 -> LocationStep(
                        countries = countries,
                        regions = regions,
                        selectedCountryCode = selectedCountryCode,
                        selectedRegionCode = selectedRegionCode,
                        countryName = ::localizedCountryName,
                        flags = flags,
                        canProceed = canAdvanceFromCurrentStep,
                        onSelectCountry = { code ->
                            selectedCountryCode = code
                            selectedRegionCode = ""
                            selectedRepresentativeId = null
                        },
                        onSelectRegion = { code ->
                            selectedRegionCode = code
                            selectedRepresentativeId = null
                            filterQuery = ""
                        },
                        onNext = { currentStep = 2 },
                    )

                    2 -> ConcernStep(
                        concernsFile = concernsFile,
                        selectedConcernCode = selectedConcernCode,
                        languageCode = languageCode,
                        flags = flags,
                        canProceed = canAdvanceFromCurrentStep,
                        onSelectConcern = { selectedConcernCode = it },
                        onBack = { currentStep = 1 },
                        onNext = { currentStep = 3 },
                    )

                    3 -> RepresentativeStep(
                        filteredRepresentatives = filteredRepresentatives,
                        selectedRepresentativeId = selectedRepresentativeId,
                        filterQuery = filterQuery,
                        dataUpdatedDate = dataUpdatedDate,
                        canProceed = canAdvanceFromCurrentStep,
                        onFilterChange = { filterQuery = it },
                        onSelectRepresentative = { selectedRepresentativeId = it },
                        onBack = { currentStep = 2 },
                        onNext = { currentStep = 4 },
                    )

                    4 -> SenderStep(
                        senderName = senderName,
                        senderEmail = senderEmail,
                        senderPhone = senderPhone,
                        canProceed = canAdvanceFromCurrentStep,
                        onNameChange = { senderName = it },
                        onEmailChange = { senderEmail = it },
                        onPhoneChange = { senderPhone = it },
                        onBack = { currentStep = 3 },
                        onNext = { currentStep = 5 },
                    )

                    5 -> LetterStep(
                        representative = selectedRepresentative,
                        concern = selectedConcern,
                        letter = letterPreview,
                        isReadyToSend = isReadyToSend,
                        copiedNoticeKey = copiedNoticeKey,
                        onCopied = { copiedNoticeKey = it },
                        onWriteAnother = {
                            coroutineScope.launch {
                                selectedRepresentativeId = null
                                filterQuery = ""
                                copiedNoticeKey = ""
                                currentStep = 3
                                scrollState.animateScrollTo(0)
                            }
                        },
                        onBack = { currentStep = 4 },
                    )
                }

                if (BuildConfig.SHARE_URL.isNotBlank()) {
                    OutlinedButton(
                        onClick = {
                            // Shares only the public web address of the tool, never the user's letter.
                            val shareText = "${context.getString(R.string.share_text)} ${BuildConfig.SHARE_URL}"
                            val shareIntent = Intent(Intent.ACTION_SEND)
                                .setType("text/plain")
                                .putExtra(Intent.EXTRA_TEXT, shareText)
                            context.startActivity(Intent.createChooser(shareIntent, null))
                        },
                    ) {
                        Text(stringResource(R.string.share_native))
                    }
                }

                WizardSectionCard(titleRes = R.string.about_title) {
                    Text(stringResource(R.string.about_independent))
                    Text(stringResource(R.string.about_privacy))
                    Text(stringResource(R.string.about_facts, concernsFile.asOf))
                    if (dataUpdatedDate.isNotEmpty()) {
                        Text(
                            text = stringResource(R.string.data_note, dataUpdatedDate),
                            style = MaterialTheme.typography.bodyMedium,
                        )
                    }
                    FlowRow(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        TextButton(onClick = { context.openExternalUrl(buildSiteUrl("privacy.html")) }) {
                            Text(stringResource(R.string.privacy_policy))
                        }
                        TextButton(onClick = { context.openExternalUrl(buildSiteUrl("terms.html")) }) {
                            Text(stringResource(R.string.terms_of_use))
                        }
                        TextButton(onClick = { context.openExternalUrl(buildSiteUrl("support.html")) }) {
                            Text(stringResource(R.string.support_faq))
                        }
                        TextButton(onClick = { showDataSources = true }) {
                            Text(stringResource(R.string.sources_attributions))
                        }
                        TextButton(onClick = { showFlagCredits = true }) {
                            Text(stringResource(R.string.flag_credits))
                        }
                    }
                }
            }
        }

        if (showFlagCredits) {
            FlagCreditsDialog(onDismiss = { showFlagCredits = false })
        }
        if (showDataSources) {
            DataSourcesDialog(
                countries = countries,
                countryName = ::localizedCountryName,
                onOpenWebSources = { context.openExternalUrl(buildSiteUrl("sources.html")) },
                onDismiss = { showDataSources = false },
            )
        }
    }
}
