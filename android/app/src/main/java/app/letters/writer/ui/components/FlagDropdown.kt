package app.letters.writer.ui.components

import androidx.compose.foundation.Image
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.size
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ExposedDropdownMenuBox
import androidx.compose.material3.ExposedDropdownMenuDefaults
import androidx.compose.material3.MenuAnchorType
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.unit.dp
import app.letters.writer.R
import coil.compose.AsyncImage
import coil.decode.SvgDecoder
import coil.request.ImageRequest

/**
 * Native Material 3 dropdown showing an optional decorative flag beside the selected value.
 * The text label always accompanies the flag so nothing relies on flag recognition alone.
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun <T> FlagDropdown(
    label: String,
    items: List<T>,
    selectedItem: T?,
    itemLabel: (T) -> String,
    flagAssetPath: String?,
    enabled: Boolean = true,
    showPinFallback: Boolean = false,
    onSelect: (T) -> Unit,
) {
    var isExpanded by remember { mutableStateOf(false) }

    ExposedDropdownMenuBox(
        expanded = isExpanded && enabled,
        onExpandedChange = { isExpanded = it },
    ) {
        OutlinedTextField(
            value = selectedItem?.let(itemLabel) ?: "",
            onValueChange = {},
            readOnly = true,
            enabled = enabled,
            label = { Text(label) },
            leadingIcon = { FlagImage(flagAssetPath, showPinFallback) },
            trailingIcon = { ExposedDropdownMenuDefaults.TrailingIcon(expanded = isExpanded) },
            modifier = Modifier
                .menuAnchor(MenuAnchorType.PrimaryNotEditable, enabled)
                .fillMaxWidth(),
        )
        ExposedDropdownMenu(
            expanded = isExpanded,
            onDismissRequest = { isExpanded = false },
        ) {
            items.forEach { item ->
                DropdownMenuItem(
                    text = { Text(itemLabel(item)) },
                    onClick = {
                        onSelect(item)
                        isExpanded = false
                    },
                )
            }
        }
    }
}

/** Renders a bundled SVG flag asset, or a neutral location pin when requested (for example, Crimea). */
@Composable
fun FlagImage(assetPath: String?, showPinFallback: Boolean) {
    when {
        assetPath != null -> AsyncImage(
            model = ImageRequest.Builder(LocalContext.current)
                .data("file:///android_asset/$assetPath")
                .decoderFactory(SvgDecoder.Factory())
                .build(),
            contentDescription = null, // Decorative; the full name is always shown in text.
            modifier = Modifier.size(width = 28.dp, height = 21.dp),
        )
        showPinFallback -> Image(
            painter = painterResource(R.drawable.ic_pin),
            contentDescription = null,
            modifier = Modifier.size(24.dp),
        )
    }
}

