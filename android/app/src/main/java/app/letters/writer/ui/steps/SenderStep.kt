package app.letters.writer.ui.steps

import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import app.letters.writer.R
import app.letters.writer.ui.components.WizardNavigationRow
import app.letters.writer.ui.components.WizardSectionCard

/** Step 4: Enter the sender's signature details (held only in memory, never saved). */
@Composable
fun SenderStep(
    senderName: String,
    senderEmail: String,
    senderPhone: String,
    canProceed: Boolean,
    onNameChange: (String) -> Unit,
    onEmailChange: (String) -> Unit,
    onPhoneChange: (String) -> Unit,
    onBack: () -> Unit,
    onNext: () -> Unit,
) {
    WizardSectionCard(titleRes = R.string.step4) {
        OutlinedTextField(
            value = senderName,
            onValueChange = onNameChange,
            modifier = Modifier.fillMaxWidth(),
            singleLine = true,
            label = { Text("${stringResource(R.string.name)} (${stringResource(R.string.required)})") },
        )
        OutlinedTextField(
            value = senderEmail,
            onValueChange = onEmailChange,
            modifier = Modifier.fillMaxWidth(),
            singleLine = true,
            label = { Text("${stringResource(R.string.email)} (${stringResource(R.string.optional)})") },
        )
        OutlinedTextField(
            value = senderPhone,
            onValueChange = onPhoneChange,
            modifier = Modifier.fillMaxWidth(),
            singleLine = true,
            label = { Text("${stringResource(R.string.phone)} (${stringResource(R.string.optional)})") },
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

