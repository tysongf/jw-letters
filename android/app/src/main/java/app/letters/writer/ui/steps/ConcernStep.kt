package app.letters.writer.ui.steps

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.res.stringResource
import app.letters.writer.R
import app.letters.writer.data.FlagIndex
import app.letters.writer.domain.ConcernsFile
import app.letters.writer.ui.components.FlagDropdown
import app.letters.writer.ui.components.WizardNavigationRow
import app.letters.writer.ui.components.WizardSectionCard

/** Step 2: Select the country or territory of concern to raise in the letter. */
@Composable
fun ConcernStep(
    concernsFile: ConcernsFile,
    selectedConcernCode: String,
    languageCode: String,
    flags: FlagIndex,
    canProceed: Boolean,
    onSelectConcern: (String) -> Unit,
    onBack: () -> Unit,
    onNext: () -> Unit,
) {
    // Disputed territories such as Crimea intentionally have no flag asset and show a pin instead.
    val concernFlagPath = flags.country(selectedConcernCode)

    WizardSectionCard(titleRes = R.string.step2) {
        FlagDropdown(
            label = stringResource(R.string.concern),
            items = concernsFile.concerns.map { it.code },
            selectedItem = selectedConcernCode,
            itemLabel = { code ->
                concernsFile.concerns.first { it.code == code }.name.getValue(languageCode)
            },
            flagAssetPath = concernFlagPath,
            showPinFallback = concernFlagPath == null,
            onSelect = onSelectConcern,
        )
        Text(
            text = stringResource(R.string.as_of, concernsFile.asOf),
            style = MaterialTheme.typography.bodyMedium,
        )
        WizardNavigationRow(
            canGoBack = true,
            showNext = true,
            canGoNext = canProceed,
            onBack = onBack,
            onNext = onNext,
        )
    }
}

