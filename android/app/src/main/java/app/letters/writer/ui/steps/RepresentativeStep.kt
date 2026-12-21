package app.letters.writer.ui.steps

import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.RadioButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import app.letters.writer.R
import app.letters.writer.domain.Representative
import app.letters.writer.ui.components.WizardNavigationRow
import app.letters.writer.ui.components.WizardSectionCard

/** Step 3: Filter and select one representative to address the letter to. */
@Composable
fun RepresentativeStep(
    filteredRepresentatives: List<Representative>,
    selectedRepresentativeId: String?,
    filterQuery: String,
    dataUpdatedDate: String,
    canProceed: Boolean,
    onFilterChange: (String) -> Unit,
    onSelectRepresentative: (String) -> Unit,
    onBack: () -> Unit,
    onNext: () -> Unit,
) {
    WizardSectionCard(titleRes = R.string.step3) {
        Text(
            text = stringResource(R.string.choose_one),
            style = MaterialTheme.typography.bodyMedium,
        )
        OutlinedTextField(
            value = filterQuery,
            onValueChange = onFilterChange,
            modifier = Modifier.fillMaxWidth(),
            singleLine = true,
            label = { Text(stringResource(R.string.filter)) },
        )

        if (filteredRepresentatives.isEmpty()) {
            Text(
                text = stringResource(R.string.no_reps),
                style = MaterialTheme.typography.bodyMedium,
            )
        } else {
            Column(modifier = Modifier.selectableGroup()) {
                val groupedByRole = filteredRepresentatives.groupBy { representative ->
                    if (representative.category == "executive") "executive" else representative.level
                }
                groupedByRole.forEach { (groupKey, representatives) ->
                    val headingRes = when (groupKey) {
                        "executive" -> R.string.executive
                        "national" -> R.string.national
                        else -> R.string.regional
                    }
                    Text(
                        text = stringResource(headingRes),
                        style = MaterialTheme.typography.titleSmall,
                        modifier = Modifier
                            .padding(top = 8.dp)
                            .semantics { heading() },
                    )
                    representatives.forEach { representative ->
                        val isSelected = representative.id == selectedRepresentativeId
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .selectable(
                                    selected = isSelected,
                                    role = Role.RadioButton,
                                    onClick = { onSelectRepresentative(representative.id) },
                                )
                                .padding(vertical = 6.dp),
                            verticalAlignment = Alignment.Top,
                        ) {
                            RadioButton(selected = isSelected, onClick = null)
                            Spacer(modifier = Modifier.width(8.dp))
                            Column {
                                Text(text = representative.name)
                                Text(
                                    text = listOfNotNull(
                                        representative.role,
                                        representative.district,
                                        representative.party,
                                    ).joinToString(" · "),
                                    style = MaterialTheme.typography.bodyMedium,
                                )
                            }
                        }
                    }
                }
            }
        }

        if (dataUpdatedDate.isNotEmpty()) {
            Text(
                text = stringResource(R.string.data_note, dataUpdatedDate),
                style = MaterialTheme.typography.bodyMedium,
            )
        }

        WizardNavigationRow(
            canGoBack = true,
            showNext = true,
            canGoNext = canProceed,
            onBack = onBack,
            onNext = onNext,
        )
    }
}

