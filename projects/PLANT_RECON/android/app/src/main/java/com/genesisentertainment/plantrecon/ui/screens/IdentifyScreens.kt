package com.genesisentertainment.plantrecon.ui.screens

import android.graphics.Bitmap
import android.provider.Settings
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.Image
import androidx.compose.foundation.border
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material.icons.filled.Warning
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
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
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.onClick
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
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
import com.genesisentertainment.botanical.safety.NoticeKind
import com.genesisentertainment.botanical.safety.NoticeLevel
import com.genesisentertainment.botanical.safety.ReviewStatus
import com.genesisentertainment.botanical.storage.JournalEntry
import com.genesisentertainment.plantrecon.AppContainer
import com.genesisentertainment.plantrecon.R
import com.genesisentertainment.plantrecon.SessionPhoto
import com.genesisentertainment.plantrecon.data.ContentDbState
import com.genesisentertainment.plantrecon.platform.PhotoStore
import com.genesisentertainment.plantrecon.monetization.findActivity
import com.genesisentertainment.plantrecon.ui.ButtonPair
import com.genesisentertainment.plantrecon.ui.Muted
import com.genesisentertainment.plantrecon.ui.Panel
import com.genesisentertainment.plantrecon.ui.PlantRow
import com.genesisentertainment.plantrecon.ui.PrimaryButton
import com.genesisentertainment.plantrecon.ui.QuietButton
import com.genesisentertainment.plantrecon.ui.SafetyNoticeList
import com.genesisentertainment.plantrecon.ui.ScreenPadding
import com.genesisentertainment.plantrecon.ui.StatusTag
import com.genesisentertainment.plantrecon.ui.Tone
import com.genesisentertainment.plantrecon.ui.Verdict
import com.genesisentertainment.plantrecon.ui.finish
import com.genesisentertainment.plantrecon.ui.icon
import com.genesisentertainment.plantrecon.ui.theme.Brand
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
fun IdentifyScreen(container: AppContainer, onOpenProfile: (String) -> Unit, onHealth: (String?) -> Unit, onSettings: () -> Unit, onPremium: () -> Unit) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val photos by container.session.photos.collectAsState()
    val report by container.session.lastReport.collectAsState()
    val completedScanId by container.session.completedScanId.collectAsState()
    val hazardReview by container.session.hazardReview.collectAsState()
    val isPremium by container.premium.isPremium.collectAsState()
    val pendingAutoScan by container.session.pendingAutoScan.collectAsState()
    val organ by container.session.organ.collectAsState()
    var busy by remember { mutableStateOf(false) }
    var message by remember { mutableStateOf<String?>(null) }
    var adding by rememberSaveable { mutableStateOf(false) }
    var ready by remember { mutableStateOf(false) }
    val modelInfo by produceState<ModelInfo?>(null, container) {
        value = withContext(Dispatchers.Default) { container.recognizer.modelInfo }
        ready = true
    }
    val modelAvailable = modelInfo != null
    val useLocation by container.useLocation.collectAsState()
    val pickMedia = rememberLauncherForActivityResult(ActivityResultContracts.PickVisualMedia()) { uri ->
        if (uri != null) scope.launch {
            busy = true
            try {
                val bmp = withContext(Dispatchers.IO) { container.photos.decodeUri(uri) }
                if (bmp == null) message = "That image could not be opened." else try { addPhoto(container, bmp, organ); adding = false } finally { bmp.recycle() }
            } catch (e: kotlinx.coroutines.CancellationException) { throw e }
            catch (_: Exception) { message = "That image could not be opened." }
            finally { busy = false }
        }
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
            container.session.completedScanId.value += 1L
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

    LaunchedEffect(completedScanId, report, isPremium) {
        val current = report
        if (current != null && completedScanId > 0L && !container.session.monetizationCountedForCurrentSession) {
            val successful = current.outcome is RecognitionOutcome.Identified || current.outcome is RecognitionOutcome.GroupLevel
            if (successful) {
                container.session.monetizationCountedForCurrentSession = true
                container.ads.recordSuccessfulIdentification()
            }
        }
    }

    LaunchedEffect(photos, report, hazardReview, busy, adding) {
        val current = report
        val notices = current?.guardNotices
            ?: current?.let { container.safetyAdvisor?.forOutcome(it.outcome).orEmpty() }.orEmpty()
        val hasSafetyWarning = hazardReview.active ||
            notices.any { it.level == NoticeLevel.CRITICAL || it.level == NoticeLevel.WARNING }
        container.session.bannerAllowed.value =
            current != null && photos.isNotEmpty() && !busy && !adding && !hasSafetyWarning
    }

    LaunchedEffect(pendingAutoScan, busy, photos.lastOrNull()?.file) {
        val mode = pendingAutoScan
        if (mode != null && !busy && photos.isNotEmpty()) {
            container.session.pendingAutoScan.value = null
            scan(mode)
        }
    }

    fun openGallery() = pickMedia.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly))
    fun resetSession() {
        container.session.photos.value.forEach { container.photos.delete(it.file) }
        container.session.pendingAutoScan.value = null
        container.session.hazardReview.value = HazardPhotoReview()
        container.session.photos.value = emptyList()
        container.session.lastReport.value = null
        container.session.bannerAllowed.value = false
        container.session.monetizationCountedForCurrentSession = false
        message = null
        adding = false
    }
    fun hasSafetyWarning(): Boolean {
        val current = report ?: return hazardReview.active
        val notices = current.guardNotices ?: container.safetyAdvisor?.forOutcome(current.outcome).orEmpty()
        return hazardReview.active || notices.any { it.level == NoticeLevel.CRITICAL || it.level == NoticeLevel.WARNING }
    }
    fun startOver() {
        val safetyWarning = hasSafetyWarning()
        if (safetyWarning) container.ads.discardPendingInterstitial()
        val activity = context.findActivity()
        if (activity == null) {
            container.ads.discardPendingInterstitial()
            resetSession()
            return
        }
        if (!safetyWarning && container.ads.showInterstitial(activity, ::resetSession)) return
        resetSession()
    }
    BackHandler(enabled = photos.isNotEmpty() && !busy) { if (adding) adding = false else startOver() }

    if (photos.isEmpty() || adding) {
        LiveCamera(
            onPhoto = { addPhoto(container, it, organ); adding = false },
            onGallery = ::openGallery,
            enabled = !busy,
            hint = if (adding) "Same plant, different angle" else "Fill the frame with one plant",
            message = message ?: if (container.modelStatus != null && ready) "Photo ID isn't in this test build yet" else null,
        ) {
            if (adding) {
                Text("Add another view", Modifier.weight(1f).padding(vertical = 12.dp), style = MaterialTheme.typography.titleLarge, color = Color.White)
                IconButton(onClick = { adding = false }) { Icon(Icons.Filled.Close, contentDescription = "Back to result", tint = Color.White) }
            } else {
                Image(painterResource(R.drawable.brand_emblem), contentDescription = null, modifier = Modifier.size(44.dp))
                Text("PLANT RECON", Modifier.weight(1f).semantics { heading() }, style = MaterialTheme.typography.titleLarge, letterSpacing = 0.5.sp, color = Color.White)
                IconButton(onClick = onSettings) { Icon(Icons.Filled.Settings, contentDescription = "Settings", tint = Color.White) }
            }
        }
        return
    }

    Column(Modifier.fillMaxSize().statusBarsPadding().verticalScroll(rememberScrollState()).padding(horizontal = ScreenPadding, vertical = 14.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        PhotoStrip(container, photos)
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
        report?.let { ResultCard(container, it, onOpenProfile, onHealth, hazardReview.active, isPremium, onPremium) }
        if (report == null && !busy && modelAvailable) {
            PrimaryButton("Identify this plant", { scan(ScanMode.QUICK) }, Modifier.fillMaxWidth())
        } else if (report?.mode == ScanMode.QUICK && photos.size >= 2 && modelAvailable) {
            PrimaryButton("Check all ${photos.size} photos together", { scan(ScanMode.DEEP) }, Modifier.fillMaxWidth(), enabled = !busy)
        }
        ButtonPair(
            { QuietButton("Add a view", { message = null; adding = true }, it, icon(R.drawable.ic_photo), !busy && photos.size < MAX_PHOTOS) },
            { PrimaryButton("New scan", ::startOver, it, icon(R.drawable.ic_camera), !busy) },
        )
        if (modelInfo?.researchOnly == true) {
            Muted("Photo ID is still being tested and can be wrong. Never eat or handle a plant or mushroom because of its result.")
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
        Shot(photos.last(), 1080, "Your photo", Modifier.fillMaxWidth().aspectRatio(4f / 3f).clip(MaterialTheme.shapes.extraLarge).border(1.5.dp, Brand.goldRim, MaterialTheme.shapes.extraLarge))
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
                    if (review.action == HazardPhotoAction.NAMED_HAZARD) "Dangerous plant. Don't touch it." else "Possible hazard. Don't touch it.",
                    style = MaterialTheme.typography.titleLarge,
                    modifier = Modifier.semantics { heading(); liveRegion = LiveRegionMode.Assertive },
                )
            }
            Text(when (review.action) {
                HazardPhotoAction.ASK_SECOND -> "Take one more clear photo of the same plant from a different angle. Stay a safe distance away."
                HazardPhotoAction.ASK_THIRD -> "Still uncertain. Take one final clear photo of another visible feature, only if you can do so safely."
                HazardPhotoAction.WARN_STOP -> "We cannot rule out a dangerous plant. No more photos are required. Ask a qualified expert."
                HazardPhotoAction.NAMED_HAZARD -> "This looks like something known to be dangerous. Don't touch or eat it. No extra photo is needed."
                HazardPhotoAction.STRONG_HAZARD_MATCH -> "Strong match to a documented hazardous plant. No extra photo is required. Avoid touching or eating it."
                HazardPhotoAction.NORMAL -> ""
            })
            if (showNotices) SafetyNoticeList(review.notices)
        }
    }
}

@Composable
private fun ResultCard(container: AppContainer, report: ScanReport, onOpenProfile: (String) -> Unit, onHealth: (String?) -> Unit, hazardReviewActive: Boolean, isPremium: Boolean, onPremium: () -> Unit) {
    val data = container.data
    fun name(c: Candidate) = data?.taxon(c.taxonId)?.let { "${it.displayName} (${it.scientificName})" } ?: c.taxonId.value

    @Composable
    fun CandidateRow(c: Candidate) {
        val t = remember(c.taxonId) { data?.taxon(c.taxonId) }
        val hazard = remember(c.taxonId) { data?.safetyFor(c.taxonId)?.status == HazardStatus.DOCUMENTED_HAZARDS }
        val title = t?.displayName ?: c.taxonId.value
        PlantRow(
            title, t?.scientificName?.takeIf { it != title }, onClick = { onOpenProfile(c.taxonId.value) }, warning = hazard, photo = plantPhoto(container, c.taxonId),
            note = if (hazard) { { Text("Known hazard", style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.error) } } else null,
        )
    }

    @Composable
    fun Title(text: String) = Verdict("Result", text, tone = Tone.UNSURE)

    val notices = report.guardNotices ?: container.safetyAdvisor?.forOutcome(report.outcome).orEmpty()
    Panel {
        if (report.model?.researchOnly == true) StatusTag("Test version, not yet reviewed by an expert", warning = true)
        when (val o = report.outcome) {
            is RecognitionOutcome.ModelUnavailable -> {
                Title("Photo ID isn't available")
                Text("This version can't identify photos. You can still look plants up in the Encyclopedia.")
            }
            is RecognitionOutcome.Identified -> {
                val t = remember(o.primary.taxonId) { data?.taxon(o.primary.taxonId) }
                val serious = notices.any { it.level == NoticeLevel.CRITICAL && (it.kind == NoticeKind.DOCUMENTED_HAZARD || it.kind == NoticeKind.GROUP_HAZARD) }
                Verdict(
                    if (o.strength == MatchStrength.CLOSE_MATCH) "Closest match" else "Possible match",
                    t?.displayName ?: o.primary.taxonId.value,
                    t?.scientificName?.takeIf { it != t.displayName },
                    if (serious) Tone.DANGER else Tone.MATCH, scientific = true,
                )
                regionText(o.primary)?.let { Muted(it) }
                if (notices.isNotEmpty()) SafetyNoticeList(notices)
                PrimaryButton("See plant details", { onOpenProfile(o.primary.taxonId.value) }, Modifier.fillMaxWidth())
                if (o.alternatives.isNotEmpty()) {
                    Text("Could also be", style = MaterialTheme.typography.titleLarge, color = MaterialTheme.colorScheme.primary)
                    o.alternatives.forEach { CandidateRow(it) }
                }
            }
            is RecognitionOutcome.GroupLevel -> {
                val serious = notices.any { it.level == NoticeLevel.CRITICAL && it.kind == NoticeKind.GROUP_HAZARD }
                Verdict("Some kind of", o.group.displayName, o.group.scientificName.takeIf { it != o.group.displayName }, if (serious) Tone.DANGER else Tone.MATCH, scientific = true)
                Text("The photo isn't enough to tell which species it is. These are the closest.")
                if (notices.isNotEmpty()) SafetyNoticeList(notices)
                o.contributors.forEach { CandidateRow(it) }
            }
            is RecognitionOutcome.Inconclusive -> {
                Title("Not sure yet")
                if (!hazardReviewActive) Text("Take another clear photo from a different angle, or of a different part. Stay a safe distance away.")
                if (notices.isNotEmpty()) SafetyNoticeList(notices)
                if (o.possibilities.isNotEmpty()) {
                    Text("Possibilities to compare", style = MaterialTheme.typography.titleLarge, color = MaterialTheme.colorScheme.primary)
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

        val identifiable = report.outcome is RecognitionOutcome.Identified || report.outcome is RecognitionOutcome.GroupLevel || report.outcome is RecognitionOutcome.Inconclusive
        if (identifiable) {
            val scope = rememberCoroutineScope()
            var saved by remember(report) { mutableStateOf(false) }
            var saving by remember(report) { mutableStateOf(false) }
            var saveError by remember(report) { mutableStateOf(false) }
            QuietButton(if (!isPremium) "Unlock Journal" else if (saved) "Saved to Journal" else if (saving) "Saving..." else "Save to Journal", modifier = Modifier.fillMaxWidth(), icon = if (isPremium) icon(R.drawable.ic_bookmark) else Icons.Filled.Lock, enabled = !saving && (!isPremium || !saved), onClick = {
                if (!isPremium) { onPremium(); return@QuietButton }
                saving = true
                saveError = false
                val sourcePhoto = container.session.photos.value.lastOrNull()?.file
                scope.launch {
                  try {
                    withContext(Dispatchers.IO) {
                    val (title, taxon) = when (val o = report.outcome) {
                        is RecognitionOutcome.Identified -> name(o.primary) to o.primary.taxonId
                        is RecognitionOutcome.GroupLevel -> o.group.displayName to o.group.id
                        else -> "Unidentified plant" to null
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
            })
            if (saveError) Text("Could not save this result. Try again.", color = MaterialTheme.colorScheme.error)
            QuietButton("What's wrong with my plant?", { onHealth((report.outcome as? RecognitionOutcome.Identified)?.primary?.taxonId?.value) }, Modifier.fillMaxWidth(), icon(R.drawable.ic_leaf))
        }
    }
}

private fun regionText(c: Candidate): String? = when (c.regionNote) {
    RegionNote.NOT_RECORDED_IN_REGION -> "Not recorded in your selected region in this database."
    RegionNote.RECORDED_IN_REGION -> "Recorded in your selected region."
    RegionNote.UNKNOWN -> null
}

