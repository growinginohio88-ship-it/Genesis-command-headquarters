package com.genesisentertainment.plantrecon.ui.screens

import android.graphics.Bitmap
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.Image
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Edit
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.produceState
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.onClick
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.genesisentertainment.botanical.storage.JournalEntry
import com.genesisentertainment.plantrecon.AppContainer
import com.genesisentertainment.plantrecon.R
import com.genesisentertainment.plantrecon.data.ContentDbState
import com.genesisentertainment.plantrecon.ui.BackTopBar
import com.genesisentertainment.plantrecon.ui.ButtonPair
import com.genesisentertainment.plantrecon.ui.CardSurface
import com.genesisentertainment.plantrecon.ui.EmptyState
import com.genesisentertainment.plantrecon.ui.IconBadge
import com.genesisentertainment.plantrecon.ui.PrimaryButton
import com.genesisentertainment.plantrecon.ui.QuietButton
import com.genesisentertainment.plantrecon.ui.RoundButton
import com.genesisentertainment.plantrecon.ui.ScreenPadding
import com.genesisentertainment.plantrecon.ui.TabHeader
import com.genesisentertainment.plantrecon.ui.icon
import com.genesisentertainment.plantrecon.ui.theme.Brand
import java.text.DateFormat
import java.util.Date
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

/** Saved scans and the user's own posts, newest first. */
@Composable
fun JournalScreen(container: AppContainer, onIdentify: () -> Unit, onEntry: (Long?) -> Unit, onSettings: () -> Unit) {
    val entries by produceState<List<JournalEntry>?>(null) {
        value = withContext(Dispatchers.IO) { container.journal.list() }
    }
    Box(Modifier.fillMaxSize()) {
        LazyColumn(Modifier.fillMaxSize().padding(horizontal = ScreenPadding), verticalArrangement = Arrangement.spacedBy(12.dp)) {
            item { TabHeader("Journal", "Kept only on this phone", onSettings) }
            val list = entries
            if (list != null && list.isEmpty()) {
                item {
                    EmptyState(icon(R.drawable.ic_bookmark), "Your journal is empty", "Save a scan, or write a post about anything growing around you.") {
                        PrimaryButton("Write a post", { onEntry(null) }, Modifier.fillMaxWidth(), Icons.Filled.Edit)
                        QuietButton("Scan a plant", onIdentify, Modifier.fillMaxWidth(), icon(R.drawable.ic_camera))
                    }
                }
            } else {
                items(list.orEmpty(), key = { it.id ?: 0L }) { e -> EntryCard(container, e) { onEntry(e.id) } }
            }
            item { Spacer(Modifier.height(84.dp)) }
        }
        if (!entries.isNullOrEmpty()) {
            RoundButton(Icons.Filled.Add, "Write a post", { onEntry(null) }, Modifier.align(Alignment.BottomEnd).padding(18.dp), size = 64.dp)
        }
    }
}

private fun day(ms: Long) = DateFormat.getDateInstance(DateFormat.MEDIUM).format(Date(ms))

@Composable
private fun EntryCard(container: AppContainer, e: JournalEntry, onClick: () -> Unit) {
    CardSurface(Modifier.fillMaxWidth()) {
        Row(Modifier.clickable(role = Role.Button, onClick = onClick).padding(10.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(14.dp)) {
            val bmp = remember(e.photoFile) { e.photoFile?.let { container.photos.load(it, 280) } }
            if (bmp != null) {
                Image(bmp.asImageBitmap(), contentDescription = null, contentScale = ContentScale.Crop, modifier = Modifier.size(84.dp).clip(MaterialTheme.shapes.medium))
            } else {
                IconBadge(if (e.outcomeKind == POST) Icons.Filled.Edit else icon(R.drawable.ic_leaf), size = 84.dp)
            }
            Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                Text(e.title, style = MaterialTheme.typography.titleMedium, color = MaterialTheme.colorScheme.primary, maxLines = 2, overflow = TextOverflow.Ellipsis)
                Text(if (e.outcomeKind == POST) day(e.createdAtEpochMs) else "Scan, ${day(e.createdAtEpochMs)}", style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.tertiary)
                if (e.note.isNotBlank()) Text(e.note, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant, maxLines = 2, overflow = TextOverflow.Ellipsis)
            }
        }
    }
}

/** Marks an entry the user wrote, as opposed to a saved scan. */
private const val POST = "Post"

/** Write a post, or read and edit an entry. */
@Composable
fun JournalEntryScreen(container: AppContainer, id: Long?, onDone: () -> Unit, onOpen: (String) -> Unit) {
    val scope = rememberCoroutineScope()
    val existing by produceState<JournalEntry?>(null, id) { if (id != null) value = withContext(Dispatchers.IO) { container.journal.list().firstOrNull { it.id == id } } }
    var loaded by rememberSaveable { mutableStateOf(id == null) }
    var title by rememberSaveable { mutableStateOf("") }
    var note by rememberSaveable { mutableStateOf("") }
    var photo by rememberSaveable { mutableStateOf<String?>(null) }
    var shooting by rememberSaveable { mutableStateOf(false) }
    var busy by remember { mutableStateOf(false) }
    var message by remember { mutableStateOf<String?>(null) }
    var deleting by remember { mutableStateOf(false) }
    LaunchedEffect(existing) {
        val e = existing
        if (e != null && !loaded) { title = e.title; note = e.note; photo = e.photoFile; loaded = true }
    }
    suspend fun keep(bitmap: Bitmap) {
        val file = withContext(Dispatchers.IO) { container.photos.saveCopy(bitmap) }
        photo?.let { container.photos.delete(it) }
        photo = file
    }
    val pick = rememberLauncherForActivityResult(ActivityResultContracts.PickVisualMedia()) { uri ->
        if (uri != null) scope.launch {
            busy = true
            try {
                val bmp = withContext(Dispatchers.IO) { container.photos.decodeUri(uri) }
                if (bmp == null) message = "That image could not be opened." else { keep(bmp); bmp.recycle(); message = null; shooting = false }
            } catch (e: CancellationException) { throw e } catch (_: Exception) { message = "That image could not be opened." } finally { busy = false }
        }
    }
    fun gallery() = pick.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly))
    fun leave() {
        // An unsaved post's photo has no entry to belong to.
        if (id == null) photo?.let { container.photos.delete(it) }
        onDone()
    }
    fun save() = scope.launch {
        busy = true
        try {
            withContext(Dispatchers.IO) {
                val name = title.trim().ifEmpty { note.trim().lineSequence().first().take(60).ifEmpty { "My find" } }
                if (id != null) container.journal.update(id, name, note.trim())
                else container.journal.add(
                    JournalEntry(createdAtEpochMs = System.currentTimeMillis(), title = name, taxonId = null, outcomeKind = POST, photoFile = photo, note = note.trim(), modelVersion = null,
                        dataVersion = (container.content as? ContentDbState.Ready)?.info?.dataVersion ?: "unknown"),
                )
            }
        } catch (e: CancellationException) { throw e } catch (_: Exception) {
            message = "Could not save. Try again."
            busy = false
            return@launch
        }
        // Saved, so closing the page can no longer be mistaken for a failed save. Navigation needs the main thread.
        withContext(Dispatchers.Main) { onDone() }
    }
    BackHandler { if (shooting) shooting = false else leave() }
    if (shooting) {
        LiveCamera({ keep(it); shooting = false }, ::gallery, !busy, "Photo for your post", message) {
            Text("Journal photo", Modifier.weight(1f).padding(vertical = 12.dp), style = MaterialTheme.typography.titleLarge, color = Color.White)
            IconButton(onClick = { shooting = false }) { Icon(Icons.Filled.Close, contentDescription = "Close camera", tint = Color.White) }
        }
        return
    }
    Column(Modifier.fillMaxSize().statusBarsPadding().imePadding()) {
        BackTopBar(if (id == null) "New post" else "Journal entry", ::leave)
        if (!loaded) return@Column
        Column(Modifier.verticalScroll(rememberScrollState()).padding(start = ScreenPadding, end = ScreenPadding, bottom = 24.dp), verticalArrangement = Arrangement.spacedBy(14.dp)) {
            val shape = MaterialTheme.shapes.large
            val bmp = remember(photo) { photo?.let { container.photos.load(it, 1080) } }
            if (bmp != null) Image(bmp.asImageBitmap(), contentDescription = "Your photo", contentScale = ContentScale.Crop, modifier = Modifier.fillMaxWidth().aspectRatio(4f / 3f).clip(shape).border(1.5.dp, Brand.goldRim, shape))
            if (id == null) {
                ButtonPair(
                    { QuietButton(if (photo == null) "Take photo" else "Retake", { message = null; shooting = true }, it, icon(R.drawable.ic_camera), !busy) },
                    { QuietButton("Gallery", ::gallery, it, icon(R.drawable.ic_photo), !busy) },
                )
            }
            existing?.let { Text(if (it.outcomeKind == POST) day(it.createdAtEpochMs) else "Scan, ${day(it.createdAtEpochMs)}", style = MaterialTheme.typography.labelLarge, color = MaterialTheme.colorScheme.tertiary) }
            OutlinedTextField(title, { title = it.take(120) }, Modifier.fillMaxWidth(), label = { Text("Title") }, singleLine = true, shape = MaterialTheme.shapes.medium)
            OutlinedTextField(note, { note = it.take(5000) }, Modifier.fillMaxWidth().heightIn(min = 150.dp), label = { Text("Notes") }, shape = MaterialTheme.shapes.medium)
            message?.let { Text(it, color = MaterialTheme.colorScheme.error) }
            PrimaryButton(if (id == null) "Save post" else "Save changes", { save() }, Modifier.fillMaxWidth(), Icons.Filled.Check, enabled = !busy && (title.isNotBlank() || note.isNotBlank() || photo != null))
            existing?.taxonId?.let { t -> QuietButton("See plant details", { onOpen(t.value) }, Modifier.fillMaxWidth(), icon(R.drawable.ic_book)) }
            if (id != null) TextButton(onClick = { deleting = true }, modifier = Modifier.fillMaxWidth().heightIn(min = 48.dp)) { Text("Delete entry", color = MaterialTheme.colorScheme.error) }
        }
    }
    if (deleting && id != null) {
        AlertDialog(
            onDismissRequest = { deleting = false },
            title = { Text("Delete this entry?") },
            text = { Text("It will be removed from your Journal. This can't be undone.") },
            confirmButton = { TextButton(onClick = { deleting = false; container.journal.delete(id); onDone() }) { Text("Delete") } },
            dismissButton = { TextButton(onClick = { deleting = false }) { Text("Keep") } },
        )
    }
}
