package app.letters.writer.ui.steps

import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import android.net.Uri
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalClipboardManager
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.unit.dp
import app.letters.writer.R
import app.letters.writer.domain.Concern
import app.letters.writer.domain.Letter
import app.letters.writer.domain.Representative
import app.letters.writer.ui.components.WizardNavigationRow
import app.letters.writer.ui.components.WizardSectionCard
import app.letters.writer.ui.openExternalUrl

/** Step 5: Preview the assembled letter, send or copy it, and loop back to write another. */
@Composable
fun LetterStep(
    representative: Representative?,
    concern: Concern,
    letter: Letter,
    isReadyToSend: Boolean,
    copiedNoticeKey: String,
    onCopied: (String) -> Unit,
    onWriteAnother: () -> Unit,
    onBack: () -> Unit,
) {
    val context = LocalContext.current
    val clipboard = LocalClipboardManager.current
    val previewBody = letter.text.substringBefore("\n${letter.sourcesLabel}\n")

    WizardSectionCard(titleRes = R.string.step5) {
        Text(
            text = stringResource(
                if (isReadyToSend) R.string.preview_for else R.string.need_name,
                representative?.name ?: "",
            ),
        )
        Card(modifier = Modifier.fillMaxWidth()) {
            // Sources are rendered separately as clickable links below the letter card.
            Text(text = previewBody, modifier = Modifier.padding(12.dp))
        }

        if (isReadyToSend && representative != null) {
            OutlinedButton(
                onClick = {
                    clipboard.setText(AnnotatedString(letter.text))
                    onCopied("letter")
                },
            ) {
                Text(stringResource(R.string.copy))
            }
            if (copiedNoticeKey.isNotEmpty()) {
                Text(
                    text = stringResource(R.string.copied),
                    modifier = Modifier.semantics { liveRegion = LiveRegionMode.Polite },
                )
            }

            Text(
                text = stringResource(R.string.send_single),
                style = MaterialTheme.typography.titleMedium,
                modifier = Modifier.semantics { heading() },
            )
            Text(text = "${representative.name} · ${representative.role}")

            when {
                representative.email != null -> {
                    Button(
                        onClick = {
                            openEmailApp(
                                context = context,
                                recipientEmail = representative.email,
                                letter = letter,
                                onFallbackCopy = {
                                    clipboard.setText(AnnotatedString(letter.text))
                                    onCopied(representative.id)
                                },
                            )
                        },
                    ) {
                        Text(stringResource(R.string.email_them))
                    }
                }
                representative.contactUrl != null || representative.website != null -> {
                    OutlinedButton(
                        onClick = {
                            clipboard.setText(AnnotatedString(letter.text))
                            onCopied(representative.id)
                        },
                    ) {
                        Text(stringResource(R.string.copy))
                    }
                    Button(
                        onClick = {
                            context.openExternalUrl((representative.contactUrl ?: representative.website)!!)
                        },
                    ) {
                        val buttonLabelRes = if (representative.contactUrl != null) {
                            R.string.contact_form
                        } else {
                            R.string.website
                        }
                        Text(stringResource(buttonLabelRes))
                    }
                    Text(
                        text = stringResource(R.string.contact_form_hint),
                        style = MaterialTheme.typography.bodyMedium,
                    )
                }
                else -> Text(stringResource(R.string.no_contact))
            }

            OutlinedButton(
                onClick = onWriteAnother,
                modifier = Modifier.fillMaxWidth(),
            ) {
                Text(stringResource(R.string.write_another))
            }

            Text(
                text = stringResource(R.string.sources),
                style = MaterialTheme.typography.titleSmall,
            )
            concern.sources.forEach { source ->
                TextButton(onClick = { context.openExternalUrl(source.url) }) {
                    Text(source.label)
                }
            }
        }

        WizardNavigationRow(
            canGoBack = true,
            showNext = false,
            canGoNext = false,
            onBack = onBack,
            onNext = {},
        )
    }
}

/** Opens the user's mail app with the letter prefilled, copying to the clipboard if no mail app exists. */
private fun openEmailApp(
    context: Context,
    recipientEmail: String,
    letter: Letter,
    onFallbackCopy: () -> Unit,
) {
    val emailIntent = Intent(Intent.ACTION_SENDTO, Uri.parse("mailto:"))
        .putExtra(Intent.EXTRA_EMAIL, arrayOf(recipientEmail))
        .putExtra(Intent.EXTRA_SUBJECT, letter.subject)
        .putExtra(Intent.EXTRA_TEXT, letter.text)
    try {
        context.startActivity(emailIntent)
    } catch (_: ActivityNotFoundException) {
        onFallbackCopy()
    }
}

