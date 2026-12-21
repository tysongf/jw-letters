package app.letters.writer.ui.steps

import androidx.compose.runtime.Composable
import androidx.compose.ui.res.stringResource
import app.letters.writer.R
import app.letters.writer.data.FlagIndex
import app.letters.writer.domain.Country
import app.letters.writer.domain.Region
import app.letters.writer.ui.components.FlagDropdown
import app.letters.writer.ui.components.WizardNavigationRow
import app.letters.writer.ui.components.WizardSectionCard

/** Step 1: Select the writer's country and region. */
@Composable
fun LocationStep(
    countries: List<Country>,
    regions: List<Region>,
    selectedCountryCode: String,
    selectedRegionCode: String,
    countryName: (String) -> String,
    flags: FlagIndex,
    canProceed: Boolean,
    onSelectCountry: (String) -> Unit,
    onSelectRegion: (String) -> Unit,
    onNext: () -> Unit,
) {
    val sortedCountryCodes = countries.map { it.code }.sortedBy(countryName)

    WizardSectionCard(titleRes = R.string.step1) {
        FlagDropdown(
            label = stringResource(R.string.country),
            items = sortedCountryCodes,
            selectedItem = selectedCountryCode.ifEmpty { null },
            itemLabel = countryName,
            flagAssetPath = if (selectedCountryCode.isEmpty()) null else flags.country(selectedCountryCode),
            onSelect = onSelectCountry,
        )
        FlagDropdown(
            label = stringResource(R.string.region),
            items = regions.map { it.code },
            selectedItem = selectedRegionCode.ifEmpty { null },
            itemLabel = { code -> regions.first { it.code == code }.name },
            flagAssetPath = if (selectedRegionCode.isEmpty()) null else flags.region(selectedCountryCode, selectedRegionCode),
            enabled = regions.isNotEmpty(),
            onSelect = onSelectRegion,
        )
        WizardNavigationRow(
            canGoBack = false,
            showNext = true,
            canGoNext = canProceed,
            onBack = {},
            onNext = onNext,
        )
    }
}

