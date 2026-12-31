package com.genesisentertainment.plantrecon.ui.screens

import android.graphics.Bitmap
import android.provider.Settings
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.Image
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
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
import com.genesisentertainment.botanical.recognition.ModelInfo
import com.genesisentertainment.botanical.recognition.RecognitionOutcome
import com.genesisentertainment.botanical.recognition.ScanMode
import com.genesisentertainment.botanical.recognition.ScanReport
import com.genesisentertainment.botanical.recognition.matches
import com.genesisentertainment.botanical.recognition.isAcceptedIdentification
import com.genesisentertainment.botanical.safety.SafetyProfile
import com.genesisentertainment.botanical.safety.Severity
import com.genesisentertainment.botanical.safety.displayLabel
import com.genesisentertainment.botanical.safety.affectedLabel
import com.genesisentertainment.botanical.safety.HazardStatus
import com.genesisentertainment.botanical.safety.NoticeKind
import com.genesisentertainment.botanical.safety.NoticeLevel
import com.genesisentertainment.botanical.safety.ReviewStatus
import com.genesisentertainment.botanical.safety.forDisplay
import com.genesisentertainment.botanical.storage.JournalEntry
import com.genesisentertainment.plantrecon.AppContainer
import com.genesisentertainment.plantrecon.R
import com.genesisentertainment.plantrecon.SessionPhoto
import com.genesisentertainment.plantrecon.data.ContentDbState
import com.genesisentertainment.plantrecon.platform.PhotoStore
import com.genesisentertainment.plantrecon.monetization.AdPlacement
import com.genesisentertainment.plantrecon.monetization.findActivity
import com.genesisentertainment.plantrecon.ui.ButtonPair
import com.genesisentertainment.plantrecon.ui.Muted
import com.genesisentertainment.plantrecon.ui.Panel
import com.genesisentertainment.plantrecon.ui.PlantRow
import com.genesisentertainment.plantrecon.ui.PrimaryButton
import com.genesisentertainment.plantrecon.ui.QuietButton
import com.genesisentertainment.plantrecon.ui.SafetyNoticeList
import com.genesisentertainment.plantrecon.ui.ScreenPadding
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
        container.session.lastReport.value = null
        container.session.photos.value = next
        container.session.pendingAutoScan.value = if (next.size >= 2) ScanMode.DEEP else ScanMode.QUICK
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
                        profile.status == HazardStatus.DOCUMENTED_HAZARDS && profile.hazards.any { it.severity.rank >= Severity.SEVERE.rank } && profile.review == ReviewStatus.EXPERT_REVIEWED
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

    LaunchedEffect(completedScanId, report, isPremium, hazardReview) {
        val current = report
        if (current != null && completedScanId > 0L && !container.session.monetizationCountedForCurrentSession) {
            if (current.outcome.isAcceptedIdentification && !hazardReview.active &&
                !AdPlacement.warnsOfDanger(false, current.guardNotices ?: container.safetyAdvisor?.forOutcome(current.outcome).orEmpty())) {
                container.session.monetizationCountedForCurrentSession = true
                container.ads.recordSuccessfulIdentification()
            }
        }
    }

    LaunchedEffect(photos, report, hazardReview, busy, adding) {
        val current = report
        val notices = current?.guardNotices
            ?: current?.let { container.safetyAdvisor?.forOutcome(it.outcome).orEmpty() }.orEmpty()
        container.session.bannerAllowed.value = current != null && photos.isNotEmpty() && !busy && !adding &&
            !AdPlacement.warnsOfDanger(hazardReview.active, notices)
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
        return AdPlacement.warnsOfDanger(hazardReview.active, notices)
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
            message = message ?: if (ready && container.modelStatus != null) "Photo ID isn't available in this version" else null,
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
        PhotoStrip(container, photos, report?.outcome?.matches?.firstOrNull()?.takeIf { !busy }, onOpenProfile)
        message?.let { Notice(it) }
        if (busy) {
            Panel {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(14.dp)) {
                    CircularProgressIndicator(Modifier.size(24.dp), strokeWidth = 3.dp)
                    Text("Checking your photo...")
                }
            }
        }
        if (hazardReview.active) GuardPanel(hazardReview)
        report?.let { ResultCard(container, it, onOpenProfile, onHealth, hazardReview.active, isPremium, onPremium) }
        if (report == null && !busy && modelAvailable) {
            PrimaryButton("Identify this plant", { scan(ScanMode.QUICK) }, Modifier.fillMaxWidth())
        }
        ButtonPair(
            { QuietButton("Add a view", { message = null; adding = true }, it, icon(R.drawable.ic_photo), !busy && photos.size < MAX_PHOTOS) },
            { PrimaryButton("New scan", ::startOver, it, icon(R.drawable.ic_camera), !busy) },
        )
    }
}

/** The newest photo, beside a photo of the best match once there is one, with earlier views beneath. */
@Composable
private fun PhotoStrip(container: AppContainer, photos: List<SessionPhoto>, best: Candidate?, onOpenProfile: (String) -> Unit) {
    @Composable
    fun Shot(p: SessionPhoto, size: Int, description: String, modifier: Modifier) {
        val bmp by produceState<Bitmap?>(null, p.file, size) {
            value = null
            value = withContext(Dispatchers.IO) { runCatching { container.photos.load(p.file, size) }.getOrNull() }
        }
        bmp?.let { Image(it.asImageBitmap(), contentDescription = description, contentScale = ContentScale.Crop, modifier = modifier) }
    }
    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
        val reference = best?.let { plantPhoto(container, it.taxonId) }
        if (best == null || reference == null) {
            Shot(photos.last(), 1080, "Your photo", Modifier.fillMaxWidth().aspectRatio(4f / 3f).clip(MaterialTheme.shapes.extraLarge).border(1.5.dp, Brand.goldRim, MaterialTheme.shapes.extraLarge))
        } else {
            val name = remember(best.taxonId) { container.data?.taxon(best.taxonId)?.displayName } ?: best.taxonId.value
            val frame = Modifier.fillMaxWidth().aspectRatio(1f).clip(MaterialTheme.shapes.large).border(1.5.dp, Brand.goldRim, MaterialTheme.shapes.large)
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                Compared("Your photo", Modifier.weight(1f)) { Shot(photos.last(), 720, "Your photo", frame) }
                Compared("Best match", Modifier.weight(1f)) {
                    Image(
                        reference.asImageBitmap(), contentDescription = "Photo of $name", contentScale = ContentScale.Fit,
                        modifier = frame.clickable(onClickLabel = "See plant details") { onOpenProfile(best.taxonId.value) },
                    )
                }
            }
        }
        if (photos.size > 1) {
            Row(Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                photos.dropLast(1).forEachIndexed { i, p -> Shot(p, 256, "Earlier photo ${i + 1}", Modifier.size(72.dp).clip(MaterialTheme.shapes.medium)) }
            }
        }
    }
}

@Composable
private fun Compared(label: String, modifier: Modifier, photo: @Composable () -> Unit) {
    Column(modifier, horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(6.dp)) {
        photo()
        Text(label, style = MaterialTheme.typography.labelLarge, color = MaterialTheme.colorScheme.primary)
    }
}

@Composable
private fun Notice(text: String) {
    Surface(color = MaterialTheme.colorScheme.tertiaryContainer, contentColor = MaterialTheme.colorScheme.onTertiaryContainer, shape = MaterialTheme.shapes.medium, modifier = Modifier.fillMaxWidth()) {
        Text(text, Modifier.padding(14.dp).semantics { liveRegion = LiveRegionMode.Polite })
    }
}

@Composable
private fun GuardPanel(review: HazardPhotoReview) {
    val confirmedRecord = review.action == HazardPhotoAction.NAMED_HAZARD || review.action == HazardPhotoAction.STRONG_HAZARD_MATCH
    Surface(color = if (confirmedRecord) MaterialTheme.colorScheme.errorContainer else MaterialTheme.colorScheme.tertiaryContainer,
        contentColor = if (confirmedRecord) MaterialTheme.colorScheme.onErrorContainer else MaterialTheme.colorScheme.onTertiaryContainer,
        shape = MaterialTheme.shapes.large, modifier = Modifier.fillMaxWidth()) {
        Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp), verticalAlignment = Alignment.CenterVertically) {
                Icon(Icons.Filled.Warning, contentDescription = null)
                Text(
                    when {
                        confirmedRecord -> "Serious hazard information"
                        review.action == HazardPhotoAction.RELATED_GROUP_HAZARD -> "Related plant group caution"
                        else -> "Possible serious hazard — not confirmed"
                    },
                    style = MaterialTheme.typography.titleLarge,
                    modifier = Modifier.semantics { heading(); liveRegion = LiveRegionMode.Assertive },
                )
            }
            Text(when (review.action) {
                HazardPhotoAction.ASK_SECOND, HazardPhotoAction.ASK_THIRD -> "Do not touch or eat it. Another photo from a safe distance and a different angle may help identify it."
                HazardPhotoAction.WARN_STOP -> "The risk remains uncertain. Leave it alone; do not touch or eat it."
                HazardPhotoAction.NAMED_HAZARD, HazardPhotoAction.STRONG_HAZARD_MATCH -> "See the hazard details below. The photo match is not proof of toxicity. Keep children and pets away; do not eat it."
                HazardPhotoAction.RELATED_GROUP_HAZARD -> "Some related species can be dangerous. This does not confirm toxicity for this species. Do not touch or eat it based on this match."
                HazardPhotoAction.NORMAL -> ""
            })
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
        val safety by produceState<SafetyProfile?>(null, c.taxonId, data) {
            value = null
            value = withContext(Dispatchers.IO) { runCatching { data?.safetyFor(c.taxonId) }.getOrNull() }
        }
        val severity = safety?.maxSeverity
        val hazard = severity != null && severity.rank >= Severity.SEVERE.rank
        val title = t?.displayName ?: c.taxonId.value
        PlantRow(
            title, t?.scientificName?.takeIf { it != title }, onClick = { onOpenProfile(c.taxonId.value) }, warning = hazard, photo = plantPhoto(container, c.taxonId),
            note = {
                Text("${c.chance} likely", style = MaterialTheme.typography.labelLarge, color = MaterialTheme.colorScheme.primary)
                severity?.let { Text(it.displayLabel, style = MaterialTheme.typography.labelMedium, color = severityHue(it).color()) }
            },
        )
    }

    @Composable
    fun Title(text: String) = Verdict("Result", text, tone = Tone.UNSURE)

    val notices = report.guardNotices ?: container.safetyAdvisor?.forOutcome(report.outcome).orEmpty()
    val shown = notices.forDisplay(dangerPanel = hazardReviewActive)
    val matches = report.outcome.matches
    val best = matches.firstOrNull()
    Panel {
        if (best != null) {
            val t = remember(best.taxonId) { data?.taxon(best.taxonId) }
            val serious = report.outcome.isAcceptedIdentification && notices.any { it.level == NoticeLevel.CRITICAL && it.kind == NoticeKind.DOCUMENTED_HAZARD && it.relatedTaxon == best.taxonId }
            Verdict(
                if (report.outcome.isAcceptedIdentification) "Most likely" else "Possible match — not confirmed", t?.displayName ?: best.taxonId.value, t?.scientificName?.takeIf { it != t.displayName },
                if (serious) Tone.DANGER else if (report.outcome.isAcceptedIdentification) Tone.MATCH else Tone.UNSURE, scientific = true, chance = "${best.chance} likely",
            )
            if (shown.isNotEmpty()) SafetyNoticeList(shown)
            if (report.outcome.isAcceptedIdentification && shown.none { it.kind == NoticeKind.DOCUMENTED_HAZARD }) {
                val safety by produceState<SafetyProfile?>(null, best.taxonId, data) {
                    value = null
                    value = withContext(Dispatchers.IO) { runCatching { data?.safetyFor(best.taxonId) }.getOrNull() }
                }
                Muted(safety.displayLabel())
            }
            if (!report.outcome.isAcceptedIdentification) Muted("Take another photo to improve confidence. This is a suggestion, not a confirmed identification.")
            PrimaryButton("See plant details", { onOpenProfile(best.taxonId.value) }, Modifier.fillMaxWidth())
            val others = matches.drop(1).take(2)
            if (others.isNotEmpty()) {
                Text("Next most likely", style = MaterialTheme.typography.titleLarge, color = MaterialTheme.colorScheme.primary)
                others.forEach { CandidateRow(it) }
            }
        } else {
            when (report.outcome) {
                is RecognitionOutcome.ModelUnavailable -> { Title("Photo ID isn't available"); Text("Look plants up by name in the Encyclopedia.") }
                RecognitionOutcome.NotAPlant, RecognitionOutcome.Unsupported -> { Title("No plant found"); Text("Fill the frame with one plant and try again.") }
                else -> { Title("Let's try that again"); Text("Take another photo with the plant in clear view.") }
            }
            if (shown.isNotEmpty()) SafetyNoticeList(shown)
        }
        val advice = report.quality.flatMap { it.issues }.distinct()
        if (advice.isNotEmpty()) {
            Text("For a better photo", style = MaterialTheme.typography.titleMedium)
            advice.forEach { Muted(it.advice) }
        }

        if (best != null) {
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
                    val journalPhoto = sourcePhoto?.let { container.photos.load(it, 2048) }?.let { container.photos.saveCopy(it) }
                    try {
                    container.journal.add(
                        JournalEntry(
                            createdAtEpochMs = System.currentTimeMillis(), title = name(best), taxonId = best.taxonId,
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
            QuietButton("What's wrong with my plant?", { onHealth(best.taxonId.value) }, Modifier.fillMaxWidth(), icon(R.drawable.ic_leaf))
        }
    }
}
