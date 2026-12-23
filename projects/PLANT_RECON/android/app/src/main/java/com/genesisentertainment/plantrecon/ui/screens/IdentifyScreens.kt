package com.genesisentertainment.plantrecon.ui.screens

import android.Manifest
import android.content.pm.PackageManager
import android.graphics.Bitmap
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.camera.core.CameraSelector
import androidx.camera.core.ImageCapture
import androidx.camera.core.ImageCaptureException
import androidx.camera.core.ImageProxy
import androidx.camera.core.Preview
import androidx.camera.lifecycle.ProcessCameraProvider
import androidx.camera.view.PreviewView
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Close
import androidx.compose.material3.Button
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.produceState
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.core.content.ContextCompat
import androidx.lifecycle.compose.LocalLifecycleOwner
import com.genesisentertainment.botanical.evidence.EvidenceBundle
import com.genesisentertainment.botanical.evidence.EvidenceImage
import com.genesisentertainment.botanical.evidence.Organ
import com.genesisentertainment.botanical.recognition.HazardPhotoAction
import com.genesisentertainment.botanical.recognition.HazardPhotoReview
import com.genesisentertainment.botanical.recognition.DeepFusion
import com.genesisentertainment.botanical.safety.HazardStatus
import com.genesisentertainment.botanical.safety.ReviewStatus
import com.genesisentertainment.botanical.recognition.Candidate
import com.genesisentertainment.botanical.recognition.ModelInfo
import com.genesisentertainment.botanical.recognition.MatchStrength
import com.genesisentertainment.botanical.recognition.RecognitionOutcome
import com.genesisentertainment.botanical.recognition.RegionNote
import com.genesisentertainment.botanical.recognition.ScanMode
import com.genesisentertainment.botanical.recognition.ScanReport
import com.genesisentertainment.botanical.storage.JournalEntry
import com.genesisentertainment.plantrecon.AppContainer
import com.genesisentertainment.plantrecon.SessionPhoto
import com.genesisentertainment.plantrecon.data.ContentDbState
import com.genesisentertainment.plantrecon.platform.PhotoStore
import com.genesisentertainment.plantrecon.policy.Feature
import com.genesisentertainment.plantrecon.policy.FeaturePolicy
import com.genesisentertainment.plantrecon.ui.SafetyNoticeList
import com.genesisentertainment.plantrecon.ui.ScreenHeading
import com.genesisentertainment.plantrecon.ui.InfoHelpButton
import com.genesisentertainment.plantrecon.ui.SectionCard
import com.genesisentertainment.plantrecon.ui.StatusTag
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

private const val MAX_PHOTOS = 5

/** Adds a bitmap to the session as a metadata-free app-owned copy. Runs off the main thread. */
private suspend fun addPhoto(container: AppContainer, bitmap: Bitmap, organ: Organ) = withContext(Dispatchers.IO) {
    var savedFile: String? = null
    try {
        // Convert first so a failed in-memory conversion never leaves an orphaned JPEG behind.
        val image = PhotoStore.toRgbImage(bitmap)
        val file = container.photos.saveCopy(bitmap).also { savedFile = it }
        val previous = container.session.photos.value
        val next = (previous + SessionPhoto(file, image, organ)).takeLast(MAX_PHOTOS)
        val retained = next.mapTo(HashSet()) { it.file }
        val prior = container.session.lastReport.value
        val retry = container.session.hazardReview.value.active || prior?.outcome is RecognitionOutcome.Inconclusive || prior?.outcome is RecognitionOutcome.GroupLevel
        container.session.lastReport.value = null
        container.session.photos.value = next
        container.session.pendingAutoScan.value = if (retry && next.size >= 2) ScanMode.DEEP else ScanMode.QUICK
        previous.filter { it.file !in retained }.forEach { container.photos.delete(it.file) }
    } catch (e: Exception) {
        savedFile?.let { container.photos.delete(it) }
        throw e
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun IdentifyScreen(container: AppContainer, onOpenCamera: () -> Unit, onOpenProfile: (String) -> Unit, onPremium: () -> Unit, onBrowseEvidence: (String) -> Unit) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val photos by container.session.photos.collectAsState()
    val report by container.session.lastReport.collectAsState()
    val hazardReview by container.session.hazardReview.collectAsState()
    val pendingAutoScan by container.session.pendingAutoScan.collectAsState()
    val organ by container.session.organ.collectAsState()
    var busy by remember { mutableStateOf(false) }
    var message by remember { mutableStateOf<String?>(null) }
    val modelInfo by produceState<ModelInfo?>(null, container) {
        value = withContext(Dispatchers.Default) { container.recognizer.modelInfo }
    }
    val modelAvailable = modelInfo != null
    val useLocation by container.useLocation.collectAsState()
    val currentLocation by container.session.location.collectAsState()
    val locationPermission = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        container.setUseLocation(granted)
        if (!granted) message = "Location stays off. Identification still works; results may be less precise."
    }

    val pickMedia = rememberLauncherForActivityResult(ActivityResultContracts.PickVisualMedia()) { uri ->
        if (uri != null) scope.launch {
            busy = true
            try {
                val bmp = withContext(Dispatchers.IO) { container.photos.decodeUri(uri) }
                if (bmp == null) message = "That image could not be opened." else try { addPhoto(container, bmp, organ) } finally { bmp.recycle() }
            } catch (e: kotlinx.coroutines.CancellationException) { throw e }
            catch (_: Exception) { message = "That image could not be opened." }
            finally { busy = false }
        }
    }
    val cameraPermission = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        if (granted) onOpenCamera() else message = "Camera permission was not granted. You can still choose a photo from your gallery."
    }

    fun scan(mode: ScanMode) = scope.launch {
        val scanPhotos = container.session.photos.value.toList()
        if (busy || scanPhotos.isEmpty()) return@launch
        busy = true
        message = null
        try {
            val loc = if (useLocation) {
                container.approximateLocation.current().also { container.session.location.value = it }
            } else {
                null
            }
            val effectiveMode = if (container.session.hazardReview.value.active && scanPhotos.size >= 2) ScanMode.DEEP else mode
            val result = withContext(Dispatchers.Default) {
                if (effectiveMode == ScanMode.QUICK) {
                    val photo = scanPhotos.last()
                    container.recognizer.quickScan(EvidenceImage(photo.image, photo.organ), location = loc)
                } else {
                    container.recognizer.deepScan(
                        EvidenceBundle(scanPhotos.map { EvidenceImage(it.image, it.organ) },
                            com.genesisentertainment.botanical.evidence.ObservationContext(
                                latitude = loc?.latitude,
                                longitude = loc?.longitude,
                            )),
                    )
                }
            }
            val (review, checked) = withContext(Dispatchers.Default) {
                val reviewedPhotos = if (effectiveMode == ScanMode.QUICK) scanPhotos.takeLast(1) else scanPhotos
                val usable = reviewedPhotos.zip(result.quality).filter { it.second.usable }.map { it.first.image }
                val count = DeepFusion.distinctIndices(usable).size
                container.session.hazardReview.value.update(result, count) { id ->
                    container.data?.safetyFor(id)?.let { profile ->
                        profile.status == HazardStatus.DOCUMENTED_HAZARDS && profile.hazards.isNotEmpty() && profile.review == ReviewStatus.EXPERT_REVIEWED
                    } == true
                }
            }
            container.session.hazardReview.value = review
            container.session.lastReport.value = checked
        } catch (e: kotlinx.coroutines.CancellationException) {
            throw e
        } catch (_: Exception) {
            container.session.lastReport.value = null
            message = "The scan could not finish. Please try again."
        } finally {
            busy = false
        }
    }


    LaunchedEffect(pendingAutoScan, busy, photos.lastOrNull()?.file) {
        val mode = pendingAutoScan
        if (mode != null && !busy && photos.isNotEmpty()) {
            container.session.pendingAutoScan.value = null
            scan(mode)
        }
    }

    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(20.dp), verticalArrangement = Arrangement.spacedBy(16.dp)) {
        Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
            ScreenHeading("Identify", Modifier.weight(1f))
            InfoHelpButton("Using photo tools", "Take a clear photo of one plant. If unsure, add a different view from a safe distance. A possible match is never proof of safety.")
        }
        if (modelInfo?.researchOnly == true) {
            StatusTag("Research preview - comparisons only", warning = true)
            Text("Runs offline. This experimental model covers a limited set of species and can be wrong. Do not eat or handle a plant or mushroom based on its result.", style = MaterialTheme.typography.bodySmall)
        }
        Text("What does the photo show?", style = MaterialTheme.typography.titleSmall)
        Row(Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            listOf(Organ.WHOLE, Organ.LEAF, Organ.FLOWER, Organ.FRUIT, Organ.SEED, Organ.BARK, Organ.ROOT, Organ.FUNGUS_CAP_TOP, Organ.FUNGUS_UNDERSIDE, Organ.THALLUS).forEach { o ->
                FilterChip(selected = organ == o, onClick = { container.session.organ.value = o }, label = { Text(organLabel(o)) })
            }
        }
        if (modelInfo?.locationPrior == true) {
            Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.fillMaxWidth()) {
                Column(Modifier.weight(1f)) {
                    Text("Use my approximate location", style = MaterialTheme.typography.bodyMedium)
                    Text(
                        when {
                            !useLocation -> "Off. Helps rank locally common species. Stays on this device."
                            currentLocation != null -> "On: approximate position used offline, never stored or sent."
                            else -> "On. If no recent position is available, results use photos only."
                        },
                        style = MaterialTheme.typography.bodySmall,
                    )
                }
                androidx.compose.material3.Switch(checked = useLocation, onCheckedChange = { on ->
                    if (!on) container.setUseLocation(false)
                    else if (container.approximateLocation.permitted()) container.setUseLocation(true)
                    else locationPermission.launch(Manifest.permission.ACCESS_COARSE_LOCATION)
                })
            }
        }
        Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            Button(
                onClick = {
                    if (ContextCompat.checkSelfPermission(context, Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) onOpenCamera()
                    else cameraPermission.launch(Manifest.permission.CAMERA)
                },
                enabled = !busy && photos.size < MAX_PHOTOS,
                modifier = Modifier.weight(1f).heightIn(min = 56.dp),
            ) { Text("Take photo") }
            OutlinedButton(
                onClick = { pickMedia.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)) },
                enabled = !busy && photos.size < MAX_PHOTOS,
                modifier = Modifier.weight(1f).heightIn(min = 56.dp),
            ) { Text("From gallery") }
        }
        message?.let { Text(it, color = MaterialTheme.colorScheme.error) }

        if (photos.isNotEmpty()) {
            SectionCard("Photos (${photos.size}/$MAX_PHOTOS)") {
                Row(Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    photos.forEach { p ->
                        val bmp = remember(p.file) { container.photos.load(p.file, 256) }
                        Column(horizontalAlignment = Alignment.CenterHorizontally) {
                            if (bmp != null) Image(bmp.asImageBitmap(), contentDescription = "Photo: ${organLabel(p.organ)}", modifier = Modifier.size(88.dp))
                            Text(organLabel(p.organ), style = MaterialTheme.typography.labelSmall)
                        }
                    }
                }
                TextButton(onClick = {
                    photos.forEach { container.photos.delete(it.file) }
                    container.session.pendingAutoScan.value = null
                    container.session.hazardReview.value = HazardPhotoReview()
                    container.session.photos.value = emptyList()
                    container.session.lastReport.value = null
                }) { Text("Start over") }
            }
            Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                Button(onClick = { scan(ScanMode.QUICK) }, enabled = !busy && modelAvailable, modifier = Modifier.weight(1f).heightIn(min = 56.dp)) { Text("Quick Scan") }
                OutlinedButton(
                    onClick = { scan(ScanMode.DEEP) },
                    enabled = !busy && modelAvailable && photos.size >= 2,
                    modifier = Modifier.weight(1f).heightIn(min = 56.dp),
                ) { Text("Deep Scan") }
            }
            if (!modelAvailable) StatusTag("Deep Scan unavailable: no recognition model in this build", warning = true)
            else if (photos.size < 2) Text("If we're not sure, take another photo of a different part. We'll compare both.", style = MaterialTheme.typography.bodySmall)
        } else {
            Text("Fill the frame with one plant part in good light. Add more photos of other parts for Deep Scan.", style = MaterialTheme.typography.bodyMedium)
        }
        if (busy) Text("Checking your photo...", style = MaterialTheme.typography.bodyMedium)
        if (hazardReview.active) {
            SectionCard("Guard safety check") {
                StatusTag("Possible hazard — avoid contact", warning = true)
                Text(when (hazardReview.action) {
                    HazardPhotoAction.ASK_SECOND -> "Take one more clear photo of the same plant from a different angle. Stay a safe distance away."
                    HazardPhotoAction.ASK_THIRD -> "Still uncertain. Take one final clear photo of another visible feature, only if you can do so safely."
                    HazardPhotoAction.WARN_STOP -> "We cannot rule out a dangerous plant. No more photos are required. Ask a qualified expert."
                    HazardPhotoAction.STRONG_HAZARD_MATCH -> "Strong match to a documented hazardous plant. No extra photo is required. Avoid touching or eating it."
                    HazardPhotoAction.NORMAL -> ""
                })
                if (report == null) SafetyNoticeList(hazardReview.notices)
            }
        }
        report?.let { ResultCard(container, it, onOpenProfile, onPremium, hazardReview.active) }
        ManualEvidenceCard(onBrowseEvidence)
    }
}

/** A photo-independent, local field key. Results are candidates to inspect, never an identification. */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun ManualEvidenceCard(onBrowse: (String) -> Unit) {
    var type by remember { mutableStateOf("") }
    var habitat by remember { mutableStateOf("") }
    var flower by remember { mutableStateOf("") }
    SectionCard("Identify by features") {
        Text("Choose what you can see. Browse matching descriptions, even when a photo cannot be identified.")
        Text("Plant type", style = MaterialTheme.typography.labelLarge)
        Row(Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            listOf("Any" to "", "Tree" to "tree", "Shrub" to "shrub", "Wildflower" to "wildflower", "Grass" to "grass", "Fern" to "fern", "Moss" to "moss", "Mushroom" to "mushroom", "Lichen" to "lichen", "Vine" to "vine", "Aquatic" to "aquatic").forEach { (label,value) ->
                FilterChip(selected=type==value,onClick={type=value},label={Text(label)})
            }
        }
        Text("Habitat", style = MaterialTheme.typography.labelLarge)
        Row(Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            listOf("Any" to "", "Woods" to "woodland", "Wetland" to "wetlands", "Field" to "field", "Garden" to "garden", "Grassland" to "grassland").forEach { (label,value) ->
                FilterChip(selected=habitat==value,onClick={habitat=value},label={Text(label)})
            }
        }
        Text("Flower color (if visible)", style = MaterialTheme.typography.labelLarge)
        Row(Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            listOf("", "white","yellow","purple","pink","red","blue","green","orange","brown").forEach { value ->
                FilterChip(selected=flower==value,onClick={flower=value},label={Text(if(value.isEmpty()) "Unknown" else value.replaceFirstChar { it.uppercase() })})
            }
        }
        val query = listOf(type, habitat, if(flower.isEmpty()) "" else "$flower flowers").filter { it.isNotEmpty() }.joinToString(" ")
        OutlinedButton(onClick={onBrowse(query)}, enabled=query.isNotBlank(),modifier=Modifier.fillMaxWidth()) { Text("Compare matching species") }
        Text("These are database matches, not a confirmed identification. Missing records do not rule out a species or establish safety.",style=MaterialTheme.typography.bodySmall)
    }
}

private fun organLabel(o: Organ) = when (o) {
    Organ.WHOLE -> "Whole plant"; Organ.LEAF -> "Leaf"; Organ.FLOWER -> "Flower"; Organ.FRUIT -> "Fruit"
    Organ.SEED -> "Seed"; Organ.BARK -> "Bark"; Organ.STEM -> "Stem"; Organ.ROOT -> "Root"
    Organ.FUNGUS_CAP_TOP -> "Mushroom cap"; Organ.FUNGUS_UNDERSIDE -> "Gills/underside"; Organ.THALLUS -> "Moss/lichen"
    Organ.UNKNOWN -> "Unknown"
}

@Composable
private fun ResultCard(container: AppContainer, report: ScanReport, onOpenProfile: (String) -> Unit, onPremium: () -> Unit, hazardReviewActive: Boolean) {
    val ent by container.entitlements.entitlement.collectAsState()
    val data = container.data
    fun name(c: Candidate) = data?.taxon(c.taxonId)?.let { "${it.displayName} (${it.scientificName})" } ?: c.taxonId.value
    SectionCard(if (report.mode == ScanMode.QUICK) "Quick Scan result" else "Deep Scan result") {
        if (report.model?.researchOnly == true) StatusTag("Unvalidated research comparison", warning = true)
        val q = report.quality
        if (q.isNotEmpty()) {
            val usable = q.count { it.usable }
            Text("Photo check: $usable of ${q.size} usable", style = MaterialTheme.typography.bodyMedium)
            q.flatMap { it.issues }.distinct().forEach { Text("- ${it.advice}", style = MaterialTheme.typography.bodySmall) }
        }
        when (val o = report.outcome) {
            is RecognitionOutcome.ModelUnavailable -> {
                StatusTag("Identification unavailable", warning = true)
                Text("This prototype build does not include a validated recognition model, so it will not guess. Browse the Encyclopedia instead.")
            }
            is RecognitionOutcome.Identified -> {
                Text(if (o.strength == MatchStrength.CLOSE_MATCH) "Closest match" else "Possible match", style = MaterialTheme.typography.labelLarge)
                TextButton(onClick = { onOpenProfile(o.primary.taxonId.value) }) { Text(name(o.primary), style = MaterialTheme.typography.titleLarge) }
                regionText(o.primary)?.let { Text(it, style = MaterialTheme.typography.bodySmall) }
                if (o.alternatives.isNotEmpty()) {
                    Text("Also compare:", style = MaterialTheme.typography.labelLarge)
                    o.alternatives.forEach { c -> TextButton(onClick = { onOpenProfile(c.taxonId.value) }) { Text(name(c)) } }
                }
            }
            is RecognitionOutcome.GroupLevel -> {
                Text("Likely group: ${o.group.displayName} (${o.group.scientificName})", style = MaterialTheme.typography.titleMedium)
                Text("The photos do not support a species-level answer.")
                o.contributors.forEach { c -> TextButton(onClick = { onOpenProfile(c.taxonId.value) }) { Text(name(c)) } }
            }
            is RecognitionOutcome.Inconclusive -> {
                Text("Not sure yet.", style = MaterialTheme.typography.titleMedium)
                if (!hazardReviewActive) Text("Take another clear photo of the same plant from a different angle or show a different part. Stay a safe distance away.")
                if (o.possibilities.isNotEmpty()) Text("Possibilities to compare (not an identification):")
                o.possibilities.forEach { c -> TextButton(onClick = { onOpenProfile(c.taxonId.value) }) { Text(name(c)) } }
            }
            RecognitionOutcome.NotAPlant -> Text("This doesn't look like a plant, mushroom or lichen.")
            RecognitionOutcome.Unsupported -> Text("This looks like something Plant Recon does not support yet.")
            is RecognitionOutcome.InsufficientEvidence -> Text("The photo isn't clear enough to analyse. Try again using the tips above.")
            is RecognitionOutcome.DeepScanUnavailable -> Text(o.detail)
        }
        val notices = report.guardNotices ?: container.safetyAdvisor?.forOutcome(report.outcome).orEmpty()
        if (notices.isNotEmpty()) SafetyNoticeList(notices)
        report.unusedEvidence.forEach { Text(it, style = MaterialTheme.typography.bodySmall) }

        val identifiable = report.outcome is RecognitionOutcome.Identified || report.outcome is RecognitionOutcome.GroupLevel
        if (identifiable) {
            if (FeaturePolicy.isAllowed(Feature.JOURNAL, ent)) {
                val scope = rememberCoroutineScope()
                var saved by remember(report) { mutableStateOf(false) }
                var saving by remember(report) { mutableStateOf(false) }
                var saveError by remember(report) { mutableStateOf(false) }
                OutlinedButton(enabled = !saved && !saving, onClick = {
                    saving = true
                    saveError = false
                    val sourcePhoto = container.session.photos.value.lastOrNull()?.file
                    scope.launch {
                      try {
                        withContext(Dispatchers.IO) {
                        val (title, taxon) = when (val o = report.outcome) {
                            is RecognitionOutcome.Identified -> name(o.primary) to o.primary.taxonId
                            is RecognitionOutcome.GroupLevel -> o.group.displayName to o.group.id
                            else -> "Unidentified" to null
                        }
                        val journalPhoto = sourcePhoto?.let { container.photos.load(it, 2048) }?.let { container.photos.saveCopy(it) }
                        try {
                        container.journal.add(
                            JournalEntry(
                                createdAtEpochMs = System.currentTimeMillis(), title = title, taxonId = taxon,
                                outcomeKind = report.outcome::class.simpleName.orEmpty(),
                                photoFile = journalPhoto,
                                modelVersion = report.model?.modelVersion,
                                dataVersion = (container.content as? ContentDbState.Ready)?.info?.dataVersion ?: "unknown",
                            ),
                        )
                        } catch (e: Exception) {
                            journalPhoto?.let { container.photos.delete(it) }
                            throw e
                        }
                        }
                        saved = true
                      } catch (e: kotlinx.coroutines.CancellationException) {
                        throw e
                      } catch (_: Exception) {
                        saveError = true
                      } finally {
                        saving = false
                      }
                    }
                }) { Text(if (saved) "Saved to Journal" else if (saving) "Saving..." else "Save to Journal") }
                if (saveError) Text("Could not save this result. Try again.", color = MaterialTheme.colorScheme.error)
            } else {
                TextButton(onClick = onPremium) { Text("Journal (Premium): save this result") }
            }
        }
    }
}

private fun regionText(c: Candidate): String? = when (c.regionNote) {
    RegionNote.NOT_RECORDED_IN_REGION -> "Not recorded in your selected region in this database."
    RegionNote.RECORDED_IN_REGION -> "Recorded in your selected region."
    RegionNote.UNKNOWN -> null
}

/** Full-screen CameraX capture. No bottom bar; back returns to Identify. */
@Composable
fun CameraScreen(container: AppContainer, onDone: () -> Unit) {
    val context = LocalContext.current
    val lifecycleOwner = LocalLifecycleOwner.current
    val scope = rememberCoroutineScope()
    var error by remember { mutableStateOf<String?>(null) }
    var capturing by remember { mutableStateOf(false) }
    val capture = remember { ImageCapture.Builder().setCaptureMode(ImageCapture.CAPTURE_MODE_MINIMIZE_LATENCY).build() }
    val previewView = remember { PreviewView(context) }

    DisposableEffect(lifecycleOwner) {
        val future = ProcessCameraProvider.getInstance(context)
        var active = true
        future.addListener({
            if (!active) return@addListener
            try {
                val provider = future.get()
                val preview = Preview.Builder().build().also { it.setSurfaceProvider(previewView.surfaceProvider) }
                provider.unbindAll()
                provider.bindToLifecycle(lifecycleOwner, CameraSelector.DEFAULT_BACK_CAMERA, preview, capture)
            } catch (_: Exception) {
                if (active) error = "Camera unavailable on this device."
            }
        }, ContextCompat.getMainExecutor(context))
        onDispose {
            active = false
            if (future.isDone) runCatching { future.get().unbindAll() }
        }
    }

    Box(Modifier.fillMaxSize().background(Color.Black)) {
        AndroidView(factory = { previewView }, modifier = Modifier.fillMaxSize())
        IconButton(onClick = onDone, modifier = Modifier.align(Alignment.TopStart).padding(16.dp)) {
            Icon(Icons.Filled.Close, contentDescription = "Close camera", tint = Color.White)
        }
        error?.let { Text(it, color = Color.White, modifier = Modifier.align(Alignment.Center).padding(24.dp)) }
        Box(
            Modifier
                .align(Alignment.BottomCenter)
                .padding(bottom = 40.dp)
                .size(84.dp)
                .background(if (capturing) Color.Gray else Color.White, CircleShape)
                .semantics { contentDescription = "Capture photo" },
        ) {
            IconButton(
                onClick = {
                    if (capturing) return@IconButton
                    capturing = true
                    try {
                        capture.takePicture(
                            ContextCompat.getMainExecutor(context),
                            object : ImageCapture.OnImageCapturedCallback() {
                                override fun onCaptureSuccess(image: ImageProxy) {
                                    val rotation = image.imageInfo.rotationDegrees
                                    val bitmap = try {
                                        image.toBitmap()
                                    } catch (_: Exception) {
                                        null
                                    } finally {
                                        image.close()
                                    }
                                    if (bitmap == null) {
                                        capturing = false
                                        error = "The camera photo could not be decoded. Please try again."
                                        return
                                    }
                                    scope.launch {
                                        var orientedForCleanup: Bitmap? = null
                                        try {
                                            val oriented = PhotoStore.rotate(bitmap, rotation)
                                            orientedForCleanup = oriented
                                            addPhoto(container, oriented, container.session.organ.value)
                                            onDone()
                                        } catch (e: kotlinx.coroutines.CancellationException) {
                                            throw e
                                        } catch (_: Exception) {
                                            error = "The photo could not be saved. Please try again."
                                        } finally {
                                            if (orientedForCleanup != null && orientedForCleanup !== bitmap) orientedForCleanup.recycle()
                                            bitmap.recycle()
                                            capturing = false
                                        }
                                    }
                                }

                                override fun onError(exception: ImageCaptureException) {
                                    capturing = false
                                    error = "Capture failed. Please try again."
                                }
                            },
                        )
                    } catch (_: Exception) {
                        capturing = false
                        error = "Camera unavailable. Please try again."
                    }
                },
                modifier = Modifier.fillMaxSize(),
            ) {}
        }
    }
}
