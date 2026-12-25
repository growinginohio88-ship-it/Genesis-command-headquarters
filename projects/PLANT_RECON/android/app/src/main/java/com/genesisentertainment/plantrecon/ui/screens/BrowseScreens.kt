package com.genesisentertainment.plantrecon.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material.icons.filled.Search
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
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
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalSoftwareKeyboardController
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.onClick
import androidx.compose.ui.semantics.role
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.unit.dp
import com.genesisentertainment.botanical.encyclopedia.EncyclopediaQuery
import com.genesisentertainment.botanical.encyclopedia.QueryParser
import com.genesisentertainment.botanical.encyclopedia.SearchHit
import com.genesisentertainment.botanical.encyclopedia.SpeciesProfile
import com.genesisentertainment.botanical.recognition.ModelInfo
import com.genesisentertainment.botanical.safety.HazardStatus
import com.genesisentertainment.botanical.safety.ReviewStatus
import com.genesisentertainment.botanical.storage.JournalEntry
import com.genesisentertainment.botanical.taxonomy.TaxonId
import com.genesisentertainment.plantrecon.AppContainer
import com.genesisentertainment.plantrecon.R
import com.genesisentertainment.plantrecon.policy.Feature
import com.genesisentertainment.plantrecon.policy.FeaturePolicy
import com.genesisentertainment.plantrecon.ui.BackTopBar
import com.genesisentertainment.plantrecon.ui.EmptyState
import com.genesisentertainment.plantrecon.ui.ExpandablePanel
import com.genesisentertainment.plantrecon.ui.IconBadge
import com.genesisentertainment.plantrecon.ui.InfoHelpButton
import com.genesisentertainment.plantrecon.ui.Muted
import com.genesisentertainment.plantrecon.ui.PlantRow
import com.genesisentertainment.plantrecon.ui.SafetyNoticeList
import com.genesisentertainment.plantrecon.ui.ScreenHeading
import com.genesisentertainment.plantrecon.ui.ScreenPadding
import com.genesisentertainment.plantrecon.ui.SectionCard
import com.genesisentertainment.plantrecon.ui.StatusTag
import com.genesisentertainment.plantrecon.ui.icon
import java.text.DateFormat
import java.text.NumberFormat
import java.util.Date
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

@Composable
fun DoctorScreen(onBrowse: () -> Unit) {
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(ScreenPadding), verticalArrangement = Arrangement.spacedBy(16.dp)) {
        ScreenHeading("Plant Doctor")
        EmptyState(
            icon(R.drawable.ic_doctor),
            "Coming later",
            "Plant Doctor will help you work out why a plant looks sick: spots, wilting, yellow leaves and pests.",
        ) { StatusTag("Unavailable in this prototype", warning = true) }
        SectionCard("What you can do now") {
            Muted("Some plant pages list known problems, such as tomato blight. They are for reference and are not a diagnosis.")
            OutlinedButton(onClick = onBrowse, modifier = Modifier.heightIn(min = 48.dp)) { Text("Browse plants") }
        }
    }
}

private data class EncyclopediaSearchResult(
    val hits: List<SearchHit>,
    val exactName: Boolean = false,
    val safetyClearance: Boolean = false,
)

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
    LazyColumn(Modifier.fillMaxSize().padding(horizontal = ScreenPadding), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        item {
            Row(Modifier.fillMaxWidth().padding(top = ScreenPadding), verticalAlignment = Alignment.CenterVertically) {
                Column(Modifier.weight(1f)) {
                    ScreenHeading("Encyclopedia")
                    speciesCount?.let { Muted("${NumberFormat.getIntegerInstance().format(it)} species, all offline") }
                }
                InfoHelpButton("About the field guide", "Coverage varies by region and species. Having a page here does not mean photo ID supports a plant or that it is safe. Each page lists its sources and review status.")
            }
        }
        item {
            SearchField(
                text, onChange = { text = it },
                onSearch = { text = text.trim(); submitted = text; keyboard?.hide() },
                onClear = { text = ""; submitted = "" },
            )
        }
        if (data == null) item { Text("The plant database could not be opened.", color = MaterialTheme.colorScheme.error) }
        if (parsed == null) {
            item { ExploreTiles { q -> text = q; submitted = q } }
            item { Muted("Search by common or scientific name, or describe it: \"vines that cause a skin rash\".") }
            if (catalogPreview) item { Muted("Catalog preview: newly added names are not verified identification or safety profiles.") }
        } else {
            val current = result
            val list = current?.hits
            if (current?.safetyClearance == true) {
                item { EmptyState(icon(R.drawable.ic_shield), "We can't call a plant safe", "This app cannot confirm that a plant is safe to eat, touch or give to a pet. Search by name or for documented hazards instead.") }
            } else if (list != null && list.isEmpty()) {
                item { EmptyState(Icons.Filled.Search, "No matches", "Try another name, or fewer words.") }
            } else {
                item { Muted(if (current?.exactName == true) "Exact name: $submitted" else if (current == null) "Searching..." else describe(parsed)) }
            }
            items(list.orEmpty(), key = { it.taxonId.value }) { h -> HitRow(h, modelInfo) { onOpen(h.taxonId.value) } }
        }
        item { Spacer(Modifier.height(12.dp)) }
    }
}

private fun describe(q: EncyclopediaQuery): String = buildList {
    q.nameText?.let { add("name \"$it\"") }
    if (q.categories.isNotEmpty()) add(q.categories.joinToString("/") { it.dbValue })
    q.hazard?.let { h ->
        add(
            buildString {
                append(if (h.minSeverity != null) "potentially fatal" else "known hazard")
                h.route?.let { append(", skin contact") }
                h.affected?.let { append(", affects ${it.dbValue}") }
            },
        )
    }
    q.flowerColor?.let { add("$it flowers") }
    q.floweringSeason?.let { add("flowers in ${it.dbValue}") }
    q.habitat?.let { add(it.dbValue.replace('_', ' ')) }
    q.region?.let { add(it.label) }
}.joinToString(" · ").replaceFirstChar { it.uppercase() }

@Composable
private fun HitRow(h: SearchHit, modelInfo: ModelInfo?, onClick: () -> Unit) {
    val hazard = h.hazardStatus == HazardStatus.DOCUMENTED_HAZARDS
    val safetyLabel = when (h.hazardStatus) {
        HazardStatus.DOCUMENTED_HAZARDS -> "Known hazard"
        HazardStatus.NO_HAZARD_FOUND_IN_REVIEWED_SOURCES -> "No hazard found in sources"
        HazardStatus.NOT_ASSESSED, null -> "Safety not assessed"
    }
    PlantRow(
        title = h.commonName ?: h.scientificName,
        subtitle = h.scientificName.takeIf { h.commonName != null },
        onClick = onClick,
        warning = hazard,
        modifier = Modifier.clearAndSetSemantics {
            contentDescription = "Open profile: ${h.commonName ?: h.scientificName} (${h.scientificName}). $safetyLabel. ${photoStatus(h.recognitionSupported, modelInfo)}"
            role = Role.Button
            onClick(label = "Open profile") { onClick(); true }
        },
        note = {
            Text(
                safetyLabel,
                style = MaterialTheme.typography.labelMedium,
                color = if (hazard) MaterialTheme.colorScheme.error else MaterialTheme.colorScheme.onSurfaceVariant,
            )
        },
    )
}

private fun photoStatus(supported: Boolean, modelInfo: ModelInfo?) = when {
    !supported -> "Browse only"
    modelInfo == null -> "Photo ID unavailable"
    modelInfo.researchOnly -> "Research comparison only"
    else -> "Photo ID supported"
}

private fun plain(s: String) = s.replace('_', ' ').replaceFirstChar { it.uppercase() }

private fun regionName(code: String) = when (code) {
    "NA" -> "North America"; "EU" -> "Europe"; "UK_IE" -> "UK and Ireland"; else -> code.replace('_', ' ')
}

/** One labelled fact: quiet label above, value below. */
@Composable
private fun Fact(label: String, value: String) {
    Column {
        Text(label, style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
        Text(value)
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun ProfileScreen(container: AppContainer, taxonId: String, onBack: () -> Unit, onOpen: (String) -> Unit) {
    val data = container.data
    val profile by produceState<SpeciesProfile?>(null, taxonId) {
        value = withContext(Dispatchers.IO) { runCatching { data?.profile(TaxonId(taxonId)) }.getOrNull() }
    }
    val notices = remember(taxonId, profile) {
        profile?.let { container.safetyAdvisor?.forProfile(it.taxon.id) }.orEmpty()
    }
    Column(Modifier.fillMaxSize()) {
        BackTopBar("", onBack)
        val p = profile ?: return@Column Text("Loading...", Modifier.padding(ScreenPadding))
        Column(
            Modifier.verticalScroll(rememberScrollState()).padding(start = ScreenPadding, end = ScreenPadding, bottom = ScreenPadding),
            verticalArrangement = Arrangement.spacedBy(16.dp),
        ) {
            val named = p.taxon.displayName != p.taxon.scientificName
            Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                ScreenHeading(p.taxon.displayName)
                if (named) Text(p.taxon.scientificName, style = MaterialTheme.typography.titleMedium, fontStyle = FontStyle.Italic, color = MaterialTheme.colorScheme.onSurfaceVariant)
                p.family?.let { Muted("Family $it") }
            }
            FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                p.categories.forEach { StatusTag(plain(it.dbValue)) }
                StatusTag(photoStatus(p.taxon.coverage.name == "RECOGNITION_SUPPORTED", container.recognizer.modelInfo))
            }
            SectionCard("Safety") {
                SafetyNoticeList(notices)
                p.safety?.hazards?.forEach { h ->
                    Fact("Severity", plain(h.severity.dbValue))
                    h.parts?.let { Fact("Dangerous parts", it.replaceFirstChar { c -> c.uppercase() }) }
                    Fact("How it harms", h.routes.joinToString { plain(it.dbValue) })
                    Fact("Who is at risk", h.affected.joinToString { plain(it.dbValue) })
                }
                p.safety?.lookalikes?.filter { it.taxonId != null }?.forEach { l ->
                    OutlinedButton(onClick = { onOpen(l.taxonId!!.value) }, modifier = Modifier.heightIn(min = 48.dp)) { Text("Compare with ${l.name}") }
                }
            }
            p.sections["summary"]?.let { SectionCard("Overview") { Text(it) } }
            p.sections["identification"]?.let { SectionCard("How to recognize it") { Text(it) } }
            p.sections["care"]?.let { SectionCard("Care") { Text(it) } }
            p.sections["education"]?.let { SectionCard("Good to know") { Text(it) } }
            SectionCard("Where and when") {
                if (p.distribution.isNotEmpty()) Fact("Regions", p.distribution.joinToString { "${regionName(it.region)} (${it.status})" })
                if (p.habitats.isNotEmpty()) Fact("Habitats", p.habitats.joinToString { plain(it) })
                p.seasonality.forEach { (event, seasons) -> Fact(plain(event), seasons.joinToString { plain(it) }) }
                p.traits.forEach { (t, vs) -> Fact(plain(t), vs.joinToString { plain(it) }) }
                if (p.distribution.isEmpty() && p.habitats.isEmpty()) Muted("No distribution data yet.")
            }
            if (p.diseases.isNotEmpty()) {
                SectionCard("Known problems") {
                    Muted("For reference. This is not a diagnosis.")
                    p.diseases.forEach { d ->
                        Text("${d.causeName}${d.causeScientificName?.let { " ($it)" } ?: ""}", style = MaterialTheme.typography.titleSmall)
                        Text("Signs: ${d.symptomSummary}")
                        Text("Management: ${d.managementSummary}")
                    }
                }
            }
            ExpandablePanel("Other names", null) {
                p.names.groupBy { it.kind }.forEach { (kind, ns) -> Fact(plain(kind.dbValue), ns.joinToString { it.name }) }
            }
            ExpandablePanel(
                "Sources",
                when (p.review) {
                    ReviewStatus.DRAFT_UNSOURCED -> "Draft entry, not yet source-verified"
                    ReviewStatus.SOURCE_CITED_UNREVIEWED -> "Sources cited, not expert reviewed"
                    ReviewStatus.EXPERT_REVIEWED -> "Expert reviewed"
                },
            ) {
                if (p.sources.isEmpty()) Muted("No sources attached yet (draft entry).")
                p.sources.forEach { s -> Text("${s.title}. ${s.publisher}. ${s.url.orEmpty()} [${s.license}]", style = MaterialTheme.typography.bodySmall) }
            }
        }
    }
}

@Composable
fun JournalScreen(container: AppContainer, onIdentify: () -> Unit, onPremium: () -> Unit, onOpen: (String) -> Unit) {
    val ent by container.entitlements.entitlement.collectAsState()
    var refresh by remember { mutableIntStateOf(0) }
    var deleting by remember { mutableStateOf<JournalEntry?>(null) }
    val allowed = FeaturePolicy.isAllowed(Feature.JOURNAL, ent)
    val entries by produceState<List<JournalEntry>?>(null, allowed, refresh) {
        value = if (allowed) withContext(Dispatchers.IO) { container.journal.list() } else emptyList()
    }
    LazyColumn(Modifier.fillMaxSize().padding(horizontal = ScreenPadding), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        item { ScreenHeading("Journal", Modifier.padding(top = ScreenPadding)) }
        val list = entries
        if (!allowed) {
            item {
                EmptyState(icon(R.drawable.ic_bookmark), "Keep what you find", "Save each plant you identify with its photo and date, only on this phone. Identification and safety warnings are always free.") {
                    StatusTag("Premium feature")
                    Button(onClick = onPremium, modifier = Modifier.heightIn(min = 48.dp)) { Text("About Premium") }
                }
            }
        } else if (list != null && list.isEmpty()) {
            item {
                EmptyState(icon(R.drawable.ic_bookmark), "Nothing saved yet", "Identify a plant, then tap Save to Journal.") {
                    Button(onClick = onIdentify, modifier = Modifier.heightIn(min = 48.dp)) { Text("Identify a plant") }
                }
            }
        } else {
            items(list.orEmpty(), key = { it.id ?: 0L }) { e ->
                Surface(
                    shape = MaterialTheme.shapes.large,
                    color = MaterialTheme.colorScheme.surfaceContainerLowest,
                    border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        modifier = Modifier.fillMaxWidth().clickable(enabled = e.taxonId != null) { e.taxonId?.let { onOpen(it.value) } }.padding(10.dp),
                    ) {
                        val bmp = remember(e.photoFile) { e.photoFile?.let { container.photos.load(it, 240) } }
                        if (bmp != null) {
                            Image(bmp.asImageBitmap(), contentDescription = null, contentScale = ContentScale.Crop, modifier = Modifier.size(72.dp).clip(MaterialTheme.shapes.medium))
                        } else {
                            IconBadge(icon(R.drawable.ic_leaf), size = 72.dp)
                        }
                        Column(Modifier.weight(1f).padding(start = 14.dp)) {
                            Text(e.title, style = MaterialTheme.typography.titleMedium)
                            Muted(DateFormat.getDateTimeInstance(DateFormat.MEDIUM, DateFormat.SHORT).format(Date(e.createdAtEpochMs)))
                        }
                        IconButton(onClick = { deleting = e }) {
                            Icon(Icons.Filled.Delete, contentDescription = "Delete entry", tint = MaterialTheme.colorScheme.onSurfaceVariant)
                        }
                    }
                }
            }
        }
        item { Spacer(Modifier.height(12.dp)) }
    }
    deleting?.let { e ->
        AlertDialog(
            onDismissRequest = { deleting = null },
            title = { Text("Delete this entry?") },
            text = { Text("${e.title} will be removed from your Journal. This can't be undone.") },
            confirmButton = { TextButton(onClick = { e.id?.let { container.journal.delete(it) }; deleting = null; refresh++ }) { Text("Delete") } },
            dismissButton = { TextButton(onClick = { deleting = null }) { Text("Keep") } },
        )
    }
}
