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
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Warning
import androidx.compose.material3.Button
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.produceState
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.onClick
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.core.content.ContextCompat
import androidx.lifecycle.compose.LocalLifecycleOwner
import com.genesisentertainment.botanical.evidence.EvidenceBundle
import com.genesisentertainment.botanical.evidence.EvidenceImage
import com.genesisentertainment.botanical.evidence.Organ
import com.genesisentertainment.botanical.recognition.Candidate
import com.genesisentertainment.botanical.recognition.DeepFusion
import com.genesisentertainment.botanical.recognition.HazardPhotoAction
import com.genesisentertainment.botanical.recognition.HazardPhotoReview
import com.genesisentertainment.botanical.recognition.MatchStrength
import com.genesisentertainment.botanical.recognition.ModelInfo
import com.genesisentertainment.botanical.recognition.RecognitionOutcome
import com.genesisentertainment.botanical.recognition.RegionNote
import com.genesisentertainment.botanical.recognition.ScanMode
import com.genesisentertainment.botanical.recognition.ScanReport
import com.genesisentertainment.botanical.safety.HazardStatus
import com.genesisentertainment.botanical.safety.ReviewStatus
import com.genesisentertainment.botanical.storage.JournalEntry
import com.genesisentertainment.plantrecon.AppContainer
import com.genesisentertainment.plantrecon.R
import com.genesisentertainment.plantrecon.SessionPhoto
import com.genesisentertainment.plantrecon.data.ContentDbState
import com.genesisentertainment.plantrecon.platform.PhotoStore
import com.genesisentertainment.plantrecon.policy.Feature
import com.genesisentertainment.plantrecon.policy.FeaturePolicy
import com.genesisentertainment.plantrecon.ui.IconBadge
import com.genesisentertainment.plantrecon.ui.InfoHelpButton
import com.genesisentertainment.plantrecon.ui.Muted
import com.genesisentertainment.plantrecon.ui.Panel
import com.genesisentertainment.plantrecon.ui.PlantRow
import com.genesisentertainment.plantrecon.ui.SafetyNoticeList
import com.genesisentertainment.plantrecon.ui.ScreenHeading
import com.genesisentertainment.plantrecon.ui.ScreenPadding
import com.genesisentertainment.plantrecon.ui.StatusTag
import com.genesisentertainment.plantrecon.ui.icon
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

    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(ScreenPadding), verticalArrangement = Arrangement.spacedBy(16.dp)) {
        Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
            ScreenHeading("Identify", Modifier.weight(1f))
            InfoHelpButton("Using photo tools", "Take a clear photo of one plant. If unsure, add a different view from a safe distance. A possible match is never proof of safety.")
        }
        val canAdd = !busy && photos.size < MAX_PHOTOS
        fun openCamera() {
            if (ContextCompat.checkSelfPermission(context, Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) onOpenCamera()
            else cameraPermission.launch(Manifest.permission.CAMERA)
        }
        fun openGallery() = pickMedia.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly))
        if (photos.isEmpty()) {
            PhotoStart(canAdd, ::openCamera, ::openGallery)
        } else {
            PhotoStrip(container, photos)
        }
        message?.let { Notice(it) }
        if (busy) {
            Panel {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(14.dp)) {
                    CircularProgressIndicator(Modifier.size(24.dp), strokeWidth = 3.dp)
                    Text("Checking your photo...")
                }
            }
        }
        if (hazardReview.active) GuardPanel(hazardReview, showNotices = report == null)
        report?.let { ResultCard(container, it, onOpenProfile, onPremium, hazardReview.active) }
        if (photos.isNotEmpty()) {
            if (report == null && !busy && modelAvailable) {
                Button(onClick = { scan(ScanMode.QUICK) }, modifier = Modifier.fillMaxWidth().heightIn(min = 56.dp)) { Text("Identify this plant") }
            } else if (report?.mode == ScanMode.QUICK && photos.size >= 2 && modelAvailable) {
                Button(onClick = { scan(ScanMode.DEEP) }, enabled = !busy, modifier = Modifier.fillMaxWidth().heightIn(min = 56.dp)) { Text("Check all ${photos.size} photos together") }
            }
            if (photos.size < MAX_PHOTOS) {
                Text("Add another view", style = MaterialTheme.typography.titleMedium)
                PhotoButtons(canAdd, ::openCamera, ::openGallery)
                Muted("A leaf, flower or whole-plant shot helps when the answer isn't certain.")
            }
            TextButton(
                onClick = {
                    photos.forEach { container.photos.delete(it.file) }
                    container.session.pendingAutoScan.value = null
                    container.session.hazardReview.value = HazardPhotoReview()
                    container.session.photos.value = emptyList()
                    container.session.lastReport.value = null
                },
                enabled = !busy,
                modifier = Modifier.fillMaxWidth().heightIn(min = 48.dp),
            ) { Text("Start over") }
        }
        if (modelInfo?.locationPrior == true) {
            Panel {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                    Column(Modifier.weight(1f)) {
                        Text("Use my approximate location", style = MaterialTheme.typography.titleMedium)
                        Muted(
                            when {
                                !useLocation -> "Helps rank plants that grow near you. Stays on this phone."
                                currentLocation != null -> "On. Used offline, never stored or sent."
                                else -> "On. Without a recent position, results use photos only."
                            },
                        )
                    }
                    Switch(
                        checked = useLocation,
                        onCheckedChange = { on ->
                            if (!on) container.setUseLocation(false)
                            else if (container.approximateLocation.permitted()) container.setUseLocation(true)
                            else locationPermission.launch(Manifest.permission.ACCESS_COARSE_LOCATION)
                        },
                        modifier = Modifier.semantics { contentDescription = "Use my approximate location" },
                    )
                }
            }
        }
        if (modelInfo?.researchOnly == true) {
            Muted("Research preview: covers a limited set of species and can be wrong. Do not eat or handle a plant or mushroom based on its result.")
        }
    }
}

@Composable
private fun PhotoStart(enabled: Boolean, onCamera: () -> Unit, onGallery: () -> Unit) {
    Panel {
        Column(Modifier.fillMaxWidth().padding(top = 12.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(8.dp)) {
            IconBadge(icon(R.drawable.ic_leaf), size = 88.dp)
            Text("Photograph one plant", style = MaterialTheme.typography.titleLarge, textAlign = TextAlign.Center, modifier = Modifier.padding(top = 8.dp).semantics { heading() })
            Text(
                "Get close, keep it in focus and fill the frame.",
                style = MaterialTheme.typography.bodyLarge, color = MaterialTheme.colorScheme.onSurfaceVariant, textAlign = TextAlign.Center,
            )
        }
        PhotoButtons(enabled, onCamera, onGallery)
    }
    Panel {
        Row(horizontalArrangement = Arrangement.spacedBy(14.dp), verticalAlignment = Alignment.CenterVertically) {
            IconBadge(icon(R.drawable.ic_shield))
            Column(Modifier.weight(1f)) {
                Text("Recon Guard", style = MaterialTheme.typography.titleMedium)
                Muted("Looks for poisonous plants in each photo it can identify, and warns you. No warning never means a plant is safe.")
            }
        }
    }
}

@Composable
private fun PhotoButtons(enabled: Boolean, onCamera: () -> Unit, onGallery: () -> Unit) {
    val camera = @Composable { m: Modifier ->
        Button(onClick = onCamera, enabled = enabled, modifier = m.heightIn(min = 56.dp)) {
            Icon(icon(R.drawable.ic_camera), contentDescription = null, modifier = Modifier.size(20.dp))
            Spacer(Modifier.width(8.dp))
            Text("Take photo")
        }
    }
    val gallery = @Composable { m: Modifier ->
        OutlinedButton(onClick = onGallery, enabled = enabled, modifier = m.heightIn(min = 56.dp)) {
            Icon(icon(R.drawable.ic_photo), contentDescription = null, modifier = Modifier.size(20.dp))
            Spacer(Modifier.width(8.dp))
            Text("Gallery")
        }
    }
    // Stack the buttons for large text or narrow screens so labels stay on one line.
    if (LocalDensity.current.fontScale > 1.15f || LocalConfiguration.current.screenWidthDp < 360) {
        camera(Modifier.fillMaxWidth())
        gallery(Modifier.fillMaxWidth())
    } else {
        Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            camera(Modifier.weight(1f))
            gallery(Modifier.weight(1f))
        }
    }
}

/** The newest photo large, earlier views beneath it. */
@Composable
private fun PhotoStrip(container: AppContainer, photos: List<SessionPhoto>) {
    @Composable
    fun Shot(p: SessionPhoto, size: Int, description: String, modifier: Modifier) {
        val bmp = remember(p.file) { container.photos.load(p.file, size) }
        if (bmp != null) Image(bmp.asImageBitmap(), contentDescription = description, contentScale = ContentScale.Crop, modifier = modifier)
    }
    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
        Shot(photos.last(), 1080, "Your photo", Modifier.fillMaxWidth().aspectRatio(4f / 3f).clip(MaterialTheme.shapes.extraLarge))
        if (photos.size > 1) {
            Row(Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                photos.dropLast(1).forEachIndexed { i, p -> Shot(p, 256, "Earlier photo ${i + 1}", Modifier.size(72.dp).clip(MaterialTheme.shapes.medium)) }
            }
        }
    }
}

@Composable
private fun Notice(text: String) {
    Surface(color = MaterialTheme.colorScheme.tertiaryContainer, contentColor = MaterialTheme.colorScheme.onTertiaryContainer, shape = MaterialTheme.shapes.medium, modifier = Modifier.fillMaxWidth()) {
        Text(text, Modifier.padding(14.dp).semantics { liveRegion = LiveRegionMode.Polite })
    }
}

@Composable
private fun GuardPanel(review: HazardPhotoReview, showNotices: Boolean) {
    Surface(color = MaterialTheme.colorScheme.errorContainer, contentColor = MaterialTheme.colorScheme.onErrorContainer, shape = MaterialTheme.shapes.large, modifier = Modifier.fillMaxWidth()) {
        Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp), verticalAlignment = Alignment.CenterVertically) {
                Icon(Icons.Filled.Warning, contentDescription = null)
                Text(
                    "Possible hazard. Don't touch it.",
                    style = MaterialTheme.typography.titleLarge,
                    modifier = Modifier.semantics { heading(); liveRegion = LiveRegionMode.Assertive },
                )
            }
            Text(when (review.action) {
                HazardPhotoAction.ASK_SECOND -> "Take one more clear photo of the same plant from a different angle. Stay a safe distance away."
                HazardPhotoAction.ASK_THIRD -> "Still uncertain. Take one final clear photo of another visible feature, only if you can do so safely."
                HazardPhotoAction.WARN_STOP -> "We cannot rule out a dangerous plant. No more photos are required. Ask a qualified expert."
                HazardPhotoAction.STRONG_HAZARD_MATCH -> "Strong match to a documented hazardous plant. No extra photo is required. Avoid touching or eating it."
                HazardPhotoAction.NORMAL -> ""
            })
            if (showNotices) SafetyNoticeList(review.notices)
        }
    }
}

@Composable
private fun ResultCard(container: AppContainer, report: ScanReport, onOpenProfile: (String) -> Unit, onPremium: () -> Unit, hazardReviewActive: Boolean) {
    val ent by container.entitlements.entitlement.collectAsState()
    val data = container.data
    fun name(c: Candidate) = data?.taxon(c.taxonId)?.let { "${it.displayName} (${it.scientificName})" } ?: c.taxonId.value

    @Composable
    fun CandidateRow(c: Candidate) {
        val t = remember(c.taxonId) { data?.taxon(c.taxonId) }
        val hazard = remember(c.taxonId) { data?.safetyFor(c.taxonId)?.status == HazardStatus.DOCUMENTED_HAZARDS }
        val title = t?.displayName ?: c.taxonId.value
        PlantRow(
            title, t?.scientificName?.takeIf { it != title }, onClick = { onOpenProfile(c.taxonId.value) }, warning = hazard,
            note = if (hazard) { { Text("Known hazard", style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.error) } } else null,
        )
    }

    @Composable
    fun Title(text: String) = Text(text, style = MaterialTheme.typography.headlineSmall, color = MaterialTheme.colorScheme.primary, modifier = Modifier.semantics { heading(); liveRegion = LiveRegionMode.Polite })

    val notices = report.guardNotices ?: container.safetyAdvisor?.forOutcome(report.outcome).orEmpty()
    Panel {
        if (report.model?.researchOnly == true) StatusTag("Unvalidated research comparison", warning = true)
        when (val o = report.outcome) {
            is RecognitionOutcome.ModelUnavailable -> {
                Title("Photo ID isn't available")
                Text("This prototype build has no validated recognition model, so it will not guess. You can still browse the field guide.")
            }
            is RecognitionOutcome.Identified -> {
                val t = remember(o.primary.taxonId) { data?.taxon(o.primary.taxonId) }
                Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                    Text(if (o.strength == MatchStrength.CLOSE_MATCH) "Closest match" else "Possible match", style = MaterialTheme.typography.labelLarge, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    Title(t?.displayName ?: o.primary.taxonId.value)
                    t?.scientificName?.takeIf { it != t.displayName }?.let { Text(it, fontStyle = FontStyle.Italic, color = MaterialTheme.colorScheme.onSurfaceVariant) }
                }
                regionText(o.primary)?.let { Muted(it) }
                if (notices.isNotEmpty()) SafetyNoticeList(notices)
                Button(onClick = { onOpenProfile(o.primary.taxonId.value) }, modifier = Modifier.fillMaxWidth().heightIn(min = 52.dp)) { Text("See plant details") }
                if (o.alternatives.isNotEmpty()) {
                    Text("Could also be", style = MaterialTheme.typography.titleMedium)
                    o.alternatives.forEach { CandidateRow(it) }
                }
            }
            is RecognitionOutcome.GroupLevel -> {
                Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                    Text("Likely group", style = MaterialTheme.typography.labelLarge, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    Title(o.group.displayName)
                    if (o.group.scientificName != o.group.displayName) Text(o.group.scientificName, fontStyle = FontStyle.Italic, color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
                Text("The photo isn't enough to tell which species it is.")
                if (notices.isNotEmpty()) SafetyNoticeList(notices)
                o.contributors.forEach { CandidateRow(it) }
            }
            is RecognitionOutcome.Inconclusive -> {
                Title("Not sure yet")
                if (!hazardReviewActive) Text("Take another clear photo from a different angle, or of a different part. Stay a safe distance away.")
                if (notices.isNotEmpty()) SafetyNoticeList(notices)
                if (o.possibilities.isNotEmpty()) {
                    Text("Possibilities to compare", style = MaterialTheme.typography.titleMedium)
                    Muted("These are not an identification.")
                    o.possibilities.forEach { CandidateRow(it) }
                }
            }
            RecognitionOutcome.NotAPlant -> { Title("No plant found"); Text("This doesn't look like a plant, mushroom or lichen.") }
            RecognitionOutcome.Unsupported -> { Title("Not covered yet"); Text("This looks like something Plant Recon does not support yet.") }
            is RecognitionOutcome.InsufficientEvidence -> { Title("Let's try that again"); Text("The photo isn't clear enough to identify.") }
            is RecognitionOutcome.DeepScanUnavailable -> { Title("One more photo needed"); Text("Add a different, clear photo of the same plant so the views can be compared.") }
        }
        val shown = report.outcome is RecognitionOutcome.Identified || report.outcome is RecognitionOutcome.GroupLevel || report.outcome is RecognitionOutcome.Inconclusive
        if (!shown && notices.isNotEmpty()) SafetyNoticeList(notices)
        val advice = report.quality.flatMap { it.issues }.distinct()
        if (advice.isNotEmpty()) {
            Text("For a better photo", style = MaterialTheme.typography.titleMedium)
            advice.forEach { Muted(it.advice) }
        }
        report.unusedEvidence.forEach { Muted(it) }

        val identifiable = report.outcome is RecognitionOutcome.Identified || report.outcome is RecognitionOutcome.GroupLevel
        if (identifiable) {
            if (FeaturePolicy.isAllowed(Feature.JOURNAL, ent)) {
                val scope = rememberCoroutineScope()
                var saved by remember(report) { mutableStateOf(false) }
                var saving by remember(report) { mutableStateOf(false) }
                var saveError by remember(report) { mutableStateOf(false) }
                OutlinedButton(modifier = Modifier.fillMaxWidth().heightIn(min = 52.dp), enabled = !saved && !saving, onClick = {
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
                TextButton(onClick = onPremium, modifier = Modifier.heightIn(min = 48.dp)) { Text("Save to Journal (Premium)") }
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
