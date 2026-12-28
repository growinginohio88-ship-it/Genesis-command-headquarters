package com.genesisentertainment.plantrecon.ui.screens

import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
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
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.onClick
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.unit.dp
import com.genesisentertainment.plantrecon.R
import com.genesisentertainment.plantrecon.ui.theme.Brand

private data class Topic(val label: String, val query: String, val photo: Int)

// Only topics the bundled catalog can answer well. Each one is an ordinary field-guide search.
private val topics = listOf(
    Topic("Poisonous", "poisonous plants", R.drawable.photo_poisonous),
    Topic("Wildflowers", "wildflowers", R.drawable.photo_wildflowers),
    Topic("Trees", "trees", R.drawable.photo_trees),
    Topic("Shrubs", "shrubs", R.drawable.photo_shrubs),
    Topic("Vines", "vines", R.drawable.photo_vines),
    Topic("Grasses", "grasses", R.drawable.photo_grasses),
    Topic("Mushrooms", "mushrooms", R.drawable.photo_mushrooms),
    Topic("Ferns", "ferns", R.drawable.photo_ferns),
    Topic("Mosses", "mosses", R.drawable.photo_mosses),
    Topic("Water plants", "aquatic plants", R.drawable.photo_water),
)

/** Field-guide search box shared by Home and Browse. */
@Composable
internal fun SearchField(text: String, onChange: (String) -> Unit, onSearch: () -> Unit, onClear: (() -> Unit)? = null) {
    OutlinedTextField(
        value = text,
        onValueChange = onChange,
        modifier = Modifier.fillMaxWidth(),
        singleLine = true,
        shape = MaterialTheme.shapes.medium,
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
            unfocusedBorderColor = MaterialTheme.colorScheme.outline,
        ),
        keyboardOptions = KeyboardOptions(imeAction = ImeAction.Search),
        keyboardActions = KeyboardActions(onSearch = { onSearch() }),
    )
}

/** Photo tiles for the field guide's main groups. */
@Composable
internal fun ExploreTiles(onSearch: (String) -> Unit) {
    val shape = MaterialTheme.shapes.large
    // One wide tile per row when large text would break a label mid-word.
    val columns = if (LocalDensity.current.fontScale > 1.3f && LocalConfiguration.current.screenWidthDp < 400) 1 else 2
    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
        topics.chunked(columns).forEach { row ->
            Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                row.forEach { t ->
                    Box(
                        Modifier.weight(1f).aspectRatio(if (columns == 1) 2.6f else 1.32f).clip(shape).background(Brand.camera)
                            .border(1.dp, Brand.gold.copy(alpha = 0.55f), shape).clickable(role = Role.Button) { onSearch(t.query) },
                    ) {
                        Image(painterResource(t.photo), contentDescription = null, contentScale = ContentScale.Crop, modifier = Modifier.fillMaxSize())
                        Text(
                            t.label, style = MaterialTheme.typography.titleMedium, color = Color.White,
                            modifier = Modifier.align(Alignment.BottomStart).fillMaxWidth().background(Brand.caption).padding(start = 12.dp, end = 8.dp, top = 28.dp, bottom = 10.dp),
                        )
                    }
                }
            }
        }
    }
}
