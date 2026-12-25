package com.genesisentertainment.plantrecon.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Search
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.onClick
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import com.genesisentertainment.plantrecon.R
import com.genesisentertainment.plantrecon.ui.IconBadge
import com.genesisentertainment.plantrecon.ui.icon

private data class Topic(val label: String, val query: String, val icon: Int, val warning: Boolean = false)

// Only topics the bundled catalog can answer well. Each one is an ordinary field-guide search.
private val topics = listOf(
    Topic("Poisonous", "poisonous plants", R.drawable.ic_shield, warning = true),
    Topic("Trees", "trees", R.drawable.ic_tree),
    Topic("Shrubs", "shrubs", R.drawable.ic_leaf),
    Topic("Vines", "vines", R.drawable.ic_vine),
    Topic("Grasses", "grasses", R.drawable.ic_grass),
    Topic("Water plants", "aquatic plants", R.drawable.ic_drop),
)

/** Field-guide search box shared by Home and Browse. */
@Composable
internal fun SearchField(text: String, onChange: (String) -> Unit, onSearch: () -> Unit, onClear: (() -> Unit)? = null) {
    OutlinedTextField(
        value = text,
        onValueChange = onChange,
        modifier = Modifier.fillMaxWidth(),
        singleLine = true,
        shape = CircleShape,
        placeholder = { Text("Search plants", maxLines = 1) },
        leadingIcon = { Icon(Icons.Filled.Search, contentDescription = null, modifier = Modifier.padding(start = 6.dp)) },
        trailingIcon = if (onClear != null && text.isNotEmpty()) {
            { IconButton(onClick = onClear) { Icon(Icons.Filled.Close, contentDescription = "Clear search") } }
        } else {
            null
        },
        colors = OutlinedTextFieldDefaults.colors(
            focusedContainerColor = MaterialTheme.colorScheme.surfaceContainerLowest,
            unfocusedContainerColor = MaterialTheme.colorScheme.surfaceContainerLowest,
            unfocusedBorderColor = MaterialTheme.colorScheme.outlineVariant,
        ),
        keyboardOptions = KeyboardOptions(imeAction = ImeAction.Search),
        keyboardActions = KeyboardActions(onSearch = { onSearch() }),
    )
}

@Composable
internal fun ExploreTiles(onSearch: (String) -> Unit) {
    // Two columns with large text, so labels never break mid-word.
    val columns = if (LocalDensity.current.fontScale > 1.3f) 2 else 3
    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
        topics.chunked(columns).forEach { row ->
            Row(Modifier.height(IntrinsicSize.Max), horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                row.forEach { t ->
                    Surface(
                        onClick = { onSearch(t.query) },
                        modifier = Modifier.weight(1f).fillMaxHeight(),
                        shape = MaterialTheme.shapes.large,
                        color = MaterialTheme.colorScheme.surfaceContainerLowest,
                        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
                    ) {
                        Column(
                            Modifier.padding(vertical = 14.dp, horizontal = 6.dp),
                            horizontalAlignment = Alignment.CenterHorizontally,
                            verticalArrangement = Arrangement.spacedBy(8.dp),
                        ) {
                            IconBadge(icon(t.icon), warning = t.warning)
                            Text(t.label, style = MaterialTheme.typography.labelLarge, textAlign = TextAlign.Center)
                        }
                    }
                }
            }
        }
    }
}
