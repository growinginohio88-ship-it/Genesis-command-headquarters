package com.genesisentertainment.plantrecon.ui.screens

import androidx.compose.foundation.Image
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.Search
import androidx.compose.material3.AssistChip
import androidx.compose.material3.Button
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.produceState
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.platform.LocalSoftwareKeyboardController
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.unit.dp
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import com.genesisentertainment.botanical.encyclopedia.EncyclopediaQuery
import com.genesisentertainment.botanical.encyclopedia.QueryParser
import com.genesisentertainment.botanical.encyclopedia.SearchHit
import com.genesisentertainment.botanical.encyclopedia.SpeciesProfile
import com.genesisentertainment.botanical.safety.HazardStatus
import com.genesisentertainment.botanical.safety.ReviewStatus
import com.genesisentertainment.botanical.recognition.ModelInfo
import com.genesisentertainment.botanical.storage.JournalEntry
import com.genesisentertainment.botanical.taxonomy.TaxonId
import com.genesisentertainment.plantrecon.AppContainer
import com.genesisentertainment.plantrecon.policy.Feature
import com.genesisentertainment.plantrecon.policy.FeaturePolicy
import com.genesisentertainment.plantrecon.ui.BackTopBar
import com.genesisentertainment.plantrecon.ui.SafetyNoticeList
import com.genesisentertainment.plantrecon.ui.ScreenIntro
import com.genesisentertainment.plantrecon.ui.SectionCard
import com.genesisentertainment.plantrecon.ui.StatusTag
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.text.DateFormat
import java.util.Date

@Composable
fun DoctorScreen(onBrowse: () -> Unit) {
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(20.dp), verticalArrangement = Arrangement.spacedBy(16.dp)) {
        ScreenIntro("Plant Doctor", "Reference help for plant problems.", helpText = "Plant Doctor does not diagnose plants in this build. Use the Encyclopedia for documented reference information. A profile is not a substitute for a plant specialist or a laboratory diagnosis.")
        SectionCard("Photo diagnosis") {
            StatusTag("Unavailable in this prototype", warning = true)
            Text("Plant Doctor will suggest possible causes of symptoms you observe, keeping what you see separate from what might cause it. No diagnosis model or validated rules are included in this build, so it gives no results.")
        }
        SectionCard("Reference information") {
            Text("Species profiles in the Encyclopedia list documented problems (for example tomato blights) as reference material, not diagnoses.")
            OutlinedButton(onClick = onBrowse) { Text("Open Encyclopedia") }
        }
    }
}

private val examples = listOf(
    "hemlock",
    "poisonous plants with white flowers in wetlands in North America",
    "vines that cause a skin rash",
    "deadly mushrooms",
    "mosses in north america",
)

private data class EncyclopediaSearchResult(
    val hits: List<SearchHit>,
    val exactName: Boolean = false,
    val safetyClearance: Boolean = false,
)

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun EncyclopediaScreen(container: AppContainer, initialQuery: String, onOpen: (String) -> Unit) {
    var text by rememberSaveable { mutableStateOf(initialQuery) }
    var submitted by rememberSaveable { mutableStateOf(initialQuery) }
    val keyboard = LocalSoftwareKeyboardController.current
    val data = container.data
    val modelInfo = container.recognizer.modelInfo
    val speciesCount by produceState<Int?>(null, data) {
        value = withContext(Dispatchers.IO) { data?.speciesCount() }
    }
    val catalogPreview = (container.content as? com.genesisentertainment.plantrecon.data.ContentDbState.Ready)
        ?.info?.dataVersion?.let { it.contains("catalog-preview") || it.contains("research-preview") } == true
    val parsed: EncyclopediaQuery? = remember(submitted) { submitted.takeIf { it.isNotBlank() }?.let(QueryParser::parse) }
    val result by produceState<EncyclopediaSearchResult?>(initialValue = null, submitted, data) {
        value = null
        if (parsed != null && data != null) {
            value = withContext(Dispatchers.IO) {
                val exact = data.searchExactName(submitted)
                when {
                    exact.isNotEmpty() -> EncyclopediaSearchResult(exact, exactName = true)
                    QueryParser.requestsSafetyClearance(submitted) -> EncyclopediaSearchResult(emptyList(), safetyClearance = true)
                    else -> EncyclopediaSearchResult(data.search(parsed))
                }
            }
        }
    }
    LazyColumn(Modifier.fillMaxSize().padding(horizontal = 20.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        item {
            ScreenIntro(
                title = "Browse the field guide",
                subtitle = "Search available records by name or visible features.",
                helpTitle = "About the field guide",
                helpText = "This offline catalog has different levels of coverage by group and region. Some groups have only a few records, and many profiles are not fully reviewed. A catalog entry is not photo recognition or a safety assessment. Check each profile’s review status and sources.",
                modifier = Modifier.padding(top = 20.dp),
            )
            speciesCount?.let { StatusTag("$it records · Offline") }
            if (catalogPreview) Text("Catalog preview: newly added names are not verified identification or safety profiles.", style = MaterialTheme.typography.bodySmall)
        }
        item {
            SectionCard("Search the field guide") {
                Text("Search by common name, scientific name or visible features.")
                OutlinedTextField(
                    value = text, onValueChange = { text = it }, singleLine = true, modifier = Modifier.fillMaxWidth(),
                    label = { Text("What are you looking for?") },
                    leadingIcon = { Icon(Icons.Filled.Search, contentDescription = null) },
                    trailingIcon = {
                        if (text.isNotEmpty()) IconButton(onClick = { text = ""; submitted = "" }) {
                            Icon(Icons.Filled.Close, contentDescription = "Clear search")
                        }
                    },
                    keyboardOptions = KeyboardOptions(imeAction = ImeAction.Search),
                    keyboardActions = KeyboardActions(onSearch = { submitted = text.trim(); keyboard?.hide() }),
                )
                Button(onClick = { submitted = text.trim(); keyboard?.hide() }, modifier = Modifier.fillMaxWidth().heightIn(min = 48.dp)) {
                    Text("Search")
                }
            }
        }
        if (data == null) item { Text("The botanical database could not be opened.", color = MaterialTheme.colorScheme.error) }
        if (parsed == null) {
            item { Text("Try:", style = MaterialTheme.typography.labelLarge) }
            item {
                Row(Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    examples.forEach { e -> AssistChip(onClick = { text = e; submitted = e }, label = { Text(e) }) }
                }
            }
            item { Text("Search scientific names, common names or visible features. All searches run on this device.", style = MaterialTheme.typography.bodySmall) }
        } else {
            val current = result
            if (current?.safetyClearance == true) {
                item { Text("This app cannot confirm that a plant is safe to eat, touch or give to a pet. Search by name or for documented hazards instead.") }
            } else {
                item {
                    val label = if (current?.exactName == true) "Exact name: $submitted" else if (current == null) "Searching..." else "Searching: ${describe(parsed)}"
                    Text(label, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
            }
            val list = current?.hits
            if (current?.safetyClearance != true && list != null && list.isEmpty()) item { Text("No matching records in this database. Try fewer features or another name.") }
            items(list.orEmpty(), key = { it.taxonId.value }) { h -> HitRow(h, modelInfo) { onOpen(h.taxonId.value) } }
        }
        item { Row(Modifier.heightIn(min = 24.dp)) {} }
    }
}

private fun describe(q: EncyclopediaQuery): String = buildList {
    q.nameText?.let { add("name \"$it\"") }
    if (q.categories.isNotEmpty()) add(q.categories.joinToString("/") { it.dbValue })
    q.hazard?.let { h ->
        add(
            buildString {
                append(if (h.minSeverity != null) "potentially fatal" else "documented hazard")
                h.route?.let { append(", skin contact") }
                h.affected?.let { append(", affects ${it.dbValue}") }
            },
        )
    }
    q.flowerColor?.let { add("$it flowers") }
    q.floweringSeason?.let { add("flowers in ${it.dbValue}") }
    q.habitat?.let { add(it.dbValue.replace('_', ' ')) }
    q.region?.let { add(it.label) }
}.joinToString(" · ")

@Composable
private fun HitRow(h: SearchHit, modelInfo: ModelInfo?, onClick: () -> Unit) {
    val photoStatus = when {
        !h.recognitionSupported -> "Browse only" to false
        modelInfo?.researchOnly == true -> "Research comparison only" to true
        modelInfo == null -> "Photo ID unavailable" to true
        else -> "Photo ID supported" to false
    }
    val safetyLabel = when (h.hazardStatus) {
        HazardStatus.DOCUMENTED_HAZARDS -> "Hazard"
        HazardStatus.NO_HAZARD_FOUND_IN_REVIEWED_SOURCES -> "No hazard found in sources"
        HazardStatus.NOT_ASSESSED, null -> "Safety not assessed"
    }
    Column(
        Modifier
            .fillMaxWidth()
            .semantics(mergeDescendants = true) {
                contentDescription = "Open profile: ${h.commonName ?: h.scientificName} (${h.scientificName}). $safetyLabel. ${photoStatus.first}"
                role = Role.Button
            }
            .clickable(onClick = onClick)
            .padding(vertical = 10.dp),
    ) {
        Text(h.commonName ?: h.scientificName, style = MaterialTheme.typography.titleMedium)
        Text(h.scientificName, style = MaterialTheme.typography.bodyMedium, fontStyle = FontStyle.Italic)
        Row(horizontalArrangement = Arrangement.spacedBy(6.dp), modifier = Modifier.padding(top = 4.dp)) {
            when (h.hazardStatus) {
                HazardStatus.DOCUMENTED_HAZARDS -> StatusTag("Hazard", warning = true)
                HazardStatus.NO_HAZARD_FOUND_IN_REVIEWED_SOURCES -> StatusTag("No hazard found in sources")
                HazardStatus.NOT_ASSESSED, null -> StatusTag("Safety not assessed")
            }
            StatusTag(photoStatus.first, warning = photoStatus.second)
        }
        HorizontalDivider(Modifier.padding(top = 10.dp))
    }
}

@Composable
fun ProfileScreen(container: AppContainer, taxonId: String, onBack: () -> Unit, onOpen: (String) -> Unit) {
    val data = container.data
    val modelInfo = container.recognizer.modelInfo
    val profile by produceState<SpeciesProfile?>(null, taxonId) {
        value = withContext(Dispatchers.IO) { runCatching { data?.profile(TaxonId(taxonId)) }.getOrNull() }
    }
    val notices = remember(taxonId, profile) {
        profile?.let { container.safetyAdvisor?.forProfile(it.taxon.id) }.orEmpty()
    }
    Column(Modifier.fillMaxSize()) {
        BackTopBar(profile?.taxon?.displayName ?: "Species", onBack)
        val p = profile ?: return@Column Text("Loading...", Modifier.padding(20.dp))
        Column(Modifier.verticalScroll(rememberScrollState()).padding(20.dp), verticalArrangement = Arrangement.spacedBy(14.dp)) {
            ScreenIntro(
                title = p.taxon.displayName,
                subtitle = "Species profile",
                helpTitle = "Reading this profile",
                helpText = "Check the source and review labels on this page. Missing information means it has not been assessed; it does not mean a plant is safe.",
            )
            Text(p.taxon.scientificName, style = MaterialTheme.typography.titleLarge, fontStyle = FontStyle.Italic)
            p.family?.let { Text("Family $it", style = MaterialTheme.typography.bodyMedium) }
            val photoStatus = when {
                p.taxon.coverage.name != "RECOGNITION_SUPPORTED" -> "Browse only" to false
                modelInfo?.researchOnly == true -> "Research comparison only" to true
                modelInfo == null -> "Photo ID unavailable" to true
                else -> "Photo ID supported" to false
            }
            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                StatusTag(photoStatus.first, warning = photoStatus.second)
                when (p.review) {
                    ReviewStatus.DRAFT_UNSOURCED -> StatusTag("Draft entry - not yet source-verified", warning = true)
                    ReviewStatus.SOURCE_CITED_UNREVIEWED -> StatusTag("Sources cited - not expert reviewed")
                    ReviewStatus.EXPERT_REVIEWED -> StatusTag("Expert reviewed")
                }
            }
            SectionCard("Safety") {
                SafetyNoticeList(notices)
                p.safety?.hazards?.forEach { h ->
                    Text(
                        "${h.severity.dbValue.replace('_', ' ').replaceFirstChar { it.uppercase() }}: ${h.summary}" +
                            (h.parts?.let { " Parts: $it." } ?: "") +
                            " Exposure: ${h.routes.joinToString { it.dbValue.replace('_', ' ') }}. Affects: ${h.affected.joinToString { it.dbValue }}.",
                        style = MaterialTheme.typography.bodyMedium,
                    )
                }
                p.safety?.lookalikes?.filter { it.taxonId != null }?.forEach { l ->
                    OutlinedButton(onClick = { onOpen(l.taxonId!!.value) }) { Text("Compare with ${l.name}") }
                }
            }
            p.sections["summary"]?.let { SectionCard("Overview") { Text(it) } }
            p.sections["identification"]?.let { SectionCard("Identification") { Text(it) } }
            p.sections["care"]?.let { SectionCard("Care") { Text(it) } }
            p.sections["education"]?.let { SectionCard("Reference notes") { Text(it) } }
            SectionCard("Names") {
                p.names.groupBy { it.kind }.forEach { (kind, ns) ->
                    Text("${kind.dbValue.replaceFirstChar { it.uppercase() }}: ${ns.joinToString { it.name }}")
                }
            }
            SectionCard("Where and when") {
                if (p.distribution.isNotEmpty()) Text("Regions: " + p.distribution.joinToString { "${it.region} (${it.status})" })
                if (p.habitats.isNotEmpty()) Text("Habitats: " + p.habitats.joinToString { it.replace('_', ' ') })
                p.seasonality.forEach { (event, seasons) -> Text("${event.replace('_', ' ').replaceFirstChar { it.uppercase() }}: ${seasons.joinToString()}") }
                p.traits.forEach { (t, vs) -> Text("${t.replace('_', ' ').replaceFirstChar { it.uppercase() }}: ${vs.joinToString()}") }
                if (p.distribution.isEmpty() && p.habitats.isEmpty()) Text("No distribution data in this sample.")
            }
            if (p.diseases.isNotEmpty()) {
                SectionCard("Documented problems (reference, not a diagnosis)") {
                    p.diseases.forEach { d ->
                        Text("${d.causeName}${d.causeScientificName?.let { " ($it)" } ?: ""}", style = MaterialTheme.typography.titleSmall)
                        Text("Signs: ${d.symptomSummary}")
                        Text("Management: ${d.managementSummary}")
                    }
                }
            }
            SectionCard("Sources") {
                if (p.sources.isEmpty()) Text("No sources attached yet (draft entry).")
                p.sources.forEach { s -> Text("${s.title}. ${s.publisher}. ${s.url.orEmpty()} [${s.license}]", style = MaterialTheme.typography.bodySmall) }
            }
        }
    }
}

@Composable
fun JournalScreen(container: AppContainer, onPremium: () -> Unit, onOpen: (String) -> Unit) {
    val ent by container.entitlements.entitlement.collectAsState()
    var refresh by remember { mutableIntStateOf(0) }
    val allowed = FeaturePolicy.isAllowed(Feature.JOURNAL, ent)
    val entries by produceState<List<JournalEntry>>(emptyList(), allowed, refresh) {
        value = if (allowed) withContext(Dispatchers.IO) { container.journal.list() } else emptyList()
    }
    LazyColumn(Modifier.fillMaxSize().padding(horizontal = 20.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        item {
            ScreenIntro(
                title = "My Journal",
                subtitle = "Keep a private record of what you explore.",
                helpTitle = "About your Journal",
                helpText = "Journal entries are saved on this device. A saved photo or candidate is a personal note, not a confirmed identification.",
                modifier = Modifier.padding(top = 20.dp),
            )
        }
        if (!allowed) {
            item {
                SectionCard {
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Icon(Icons.Filled.Lock, contentDescription = null)
                        Text("Premium feature", style = MaterialTheme.typography.titleMedium)
                    }
                    Text("The Journal keeps a simple history of your saved identifications on this device. It is included with the one-time Premium upgrade. Identification, the encyclopedia and safety information are always free.")
                    Button(onClick = onPremium) { Text("About Premium") }
                }
            }
        } else if (entries.isEmpty()) {
            item { Text("No saved identifications yet. Save a result from Identify.") }
        } else {
            items(entries, key = { it.id ?: 0L }) { e ->
                Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.fillMaxWidth().clickable(enabled = e.taxonId != null) { e.taxonId?.let { onOpen(it.value) } }) {
                    val bmp = remember(e.photoFile) { e.photoFile?.let { container.photos.load(it, 160) } }
                    if (bmp != null) Image(bmp.asImageBitmap(), contentDescription = null, modifier = Modifier.size(64.dp))
                    Column(Modifier.weight(1f).padding(start = 12.dp)) {
                        Text(e.title, style = MaterialTheme.typography.titleMedium)
                        Text(DateFormat.getDateTimeInstance(DateFormat.MEDIUM, DateFormat.SHORT).format(Date(e.createdAtEpochMs)), style = MaterialTheme.typography.bodySmall)
                    }
                    IconButton(onClick = { e.id?.let { container.journal.delete(it) }; refresh++ }) {
                        Icon(Icons.Filled.Delete, contentDescription = "Delete entry")
                    }
                }
            }
        }
    }
}
