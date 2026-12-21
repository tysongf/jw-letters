package app.letters.writer.ui.components

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import app.letters.writer.R
import app.letters.writer.domain.Country
import app.letters.writer.ui.openExternalUrl

/** Offline dialog listing open-data sources and licences for every supported country. */
@Composable
fun DataSourcesDialog(
    countries: List<Country>,
    countryName: (String) -> String,
    onOpenWebSources: () -> Unit,
    onDismiss: () -> Unit,
) {
    val context = LocalContext.current

    AlertDialog(
        onDismissRequest = onDismiss,
        confirmButton = {
            TextButton(onClick = onDismiss) { Text("OK") }
        },
        dismissButton = {
            TextButton(onClick = onOpenWebSources) {
                Text(stringResource(R.string.website))
            }
        },
        title = { Text(stringResource(R.string.sources_attributions)) },
        text = {
            Column(
                modifier = Modifier.verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                countries.sortedBy { countryName(it.code) }.forEach { country ->
                    Text(
                        text = "${countryName(country.code)} (${country.generatedAt.take(10)})",
                        style = MaterialTheme.typography.titleSmall,
                    )
                    country.sources.forEach { source ->
                        Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                            TextButton(
                                onClick = { context.openExternalUrl(source.url) },
                                contentPadding = PaddingValues(0.dp),
                            ) {
                                Text(source.name)
                            }
                            Text(
                                text = source.licence,
                                style = MaterialTheme.typography.bodySmall,
                            )
                        }
                    }
                    HorizontalDivider()
                }
            }
        },
    )
}

/** Dialog displaying the bundled flag artwork attribution file. */
@Composable
fun FlagCreditsDialog(onDismiss: () -> Unit) {
    val context = LocalContext.current
    val attributionText = remember {
        runCatching {
            context.assets.open("flags/ATTRIBUTION.md").bufferedReader().use { it.readText() }
        }.getOrDefault("")
    }

    AlertDialog(
        onDismissRequest = onDismiss,
        confirmButton = {
            TextButton(onClick = onDismiss) { Text("OK") }
        },
        title = { Text(stringResource(R.string.flag_credits)) },
        text = {
            Column(modifier = Modifier.verticalScroll(rememberScrollState())) {
                Text(attributionText)
            }
        },
    )
}

