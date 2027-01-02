package com.genesisentertainment.plantrecon.ui.screens

import android.graphics.Bitmap
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Info
import androidx.compose.material.icons.filled.Place
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.Star
import androidx.compose.material.icons.filled.Warning
import androidx.compose.material3.Button
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.produceState
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalSoftwareKeyboardController
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.onClick
import androidx.compose.ui.semantics.role
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.genesisentertainment.botanical.encyclopedia.EncyclopediaQuery
import com.genesisentertainment.botanical.encyclopedia.GrowingNeeds
import com.genesisentertainment.botanical.encyclopedia.Places
import com.genesisentertainment.botanical.encyclopedia.QueryParser
import com.genesisentertainment.botanical.encyclopedia.Region
import com.genesisentertainment.botanical.encyclopedia.SearchHit
import com.genesisentertainment.botanical.encyclopedia.SpeciesProfile
import com.genesisentertainment.botanical.recognition.ModelInfo
import com.genesisentertainment.botanical.safety.HazardStatus
import com.genesisentertainment.botanical.safety.ReviewStatus
import com.genesisentertainment.botanical.taxonomy.TaxonId
import com.genesisentertainment.plantrecon.AppContainer
import com.genesisentertainment.plantrecon.R
import com.genesisentertainment.plantrecon.data.PhotoCredit
import com.genesisentertainment.plantrecon.ui.BackTopBar
import com.genesisentertainment.plantrecon.ui.CardSurface
import com.genesisentertainment.plantrecon.ui.ChipGroup
import com.genesisentertainment.plantrecon.ui.EmptyState
import com.genesisentertainment.plantrecon.ui.ExpandablePanel
import com.genesisentertainment.plantrecon.ui.Hue
import com.genesisentertainment.plantrecon.ui.InfoHelpButton
import com.genesisentertainment.plantrecon.ui.Muted
import com.genesisentertainment.plantrecon.ui.NeedsCard
import com.genesisentertainment.plantrecon.ui.PlantRow
import com.genesisentertainment.plantrecon.ui.QuietButton
import com.genesisentertainment.plantrecon.ui.SafetyNoticeList
import com.genesisentertainment.plantrecon.ui.ScreenHeading
import com.genesisentertainment.plantrecon.ui.ScreenPadding
import com.genesisentertainment.plantrecon.ui.SectionCard
import com.genesisentertainment.plantrecon.ui.SmallPrint
import com.genesisentertainment.plantrecon.ui.StatusTag
import com.genesisentertainment.plantrecon.ui.TabHeader
import com.genesisentertainment.plantrecon.ui.Tile
import com.genesisentertainment.plantrecon.ui.TileGrid
import com.genesisentertainment.plantrecon.ui.icon
import com.genesisentertainment.plantrecon.ui.theme.Brand
import java.text.NumberFormat
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

private data class EncyclopediaSearchResult(
    val hits: List<SearchHit>,
    val exactName: Boolean = false,
    val safetyClearance: Boolean = false,
)

@Composable
fun EncyclopediaScreen(container: AppContainer, initialQuery: String, onOpen: (String) -> Unit, onHealth: () -> Unit, onSettings: () -> Unit) {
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
    LazyColumn(Modifier.fillMaxSize().padding(horizontal = ScreenPadding), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        item {
            TabHeader("Encyclopedia", speciesCount?.let { "${NumberFormat.getIntegerInstance().format(it)} species, all offline" }, onSettings) {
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
            item { QuietButton("What's wrong with my plant?", onHealth, Modifier.fillMaxWidth(), icon(R.drawable.ic_leaf)) }
            item { ExploreTiles { q -> text = q; submitted = q } }
            item { Muted("Search by common or scientific name, or describe it: \"vines that cause a skin rash\" or \"poisonous plants in Ohio\".") }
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
            items(list.orEmpty(), key = { it.taxonId.value }) { h -> HitRow(h, plantPhoto(container, h.taxonId), modelInfo) { onOpen(h.taxonId.value) } }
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
    q.place?.let { add(Places.names.getValue(it)) }
}.joinToString(" · ").replaceFirstChar { it.uppercase() }

/** The plant's own photo, read off the main thread; null while loading or when there is none. */
@Composable
internal fun plantPhoto(container: AppContainer, id: TaxonId): Bitmap? = produceState<Bitmap?>(null, id) {
    value = withContext(Dispatchers.IO) { runCatching { container.plantPhotos.load(id) }.getOrNull() }
}.value

@Composable
private fun HitRow(h: SearchHit, photo: Bitmap?, modelInfo: ModelInfo?, onClick: () -> Unit) {
    val hazard = h.hazardStatus == HazardStatus.DOCUMENTED_HAZARDS
    val safetyLabel = when (h.hazardStatus) {
        HazardStatus.DOCUMENTED_HAZARDS -> "Known hazard"
        HazardStatus.NO_HAZARD_FOUND_IN_REVIEWED_SOURCES -> "No hazard found in sources"
        HazardStatus.NOT_ASSESSED, null -> "Safety not assessed"
    }
    CardSurface { PlantRow(
        title = h.commonName ?: h.scientificName,
        subtitle = h.scientificName.takeIf { h.commonName != null },
        onClick = onClick,
        inset = 12.dp,
        photo = photo,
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
    ) }
}

private fun photoStatus(supported: Boolean, modelInfo: ModelInfo?) = when {
    !supported -> "Browse only"
    modelInfo == null -> "Photo ID unavailable"
    modelInfo.researchOnly -> "Photo ID in testing"
    else -> "Photo ID supported"
}

private fun plain(s: String) = s.replace('_', ' ').replaceFirstChar { it.uppercase() }

private fun regionName(code: String) = Region.entries.firstOrNull { it.dbValue == code }?.label ?: code.replace('_', ' ')

/** Where the plant has been recorded growing wild, in words short enough to read. */
private fun seenIn(codes: List<String>): String? {
    val places = codes.mapNotNull { Places.names[it] }.sorted()
    return when {
        places.isEmpty() -> null
        places.size >= 45 -> "Recorded growing wild in almost every US state and Canadian province."
        else -> "Recorded growing wild in " + (if (places.size == 1) places[0] else places.dropLast(1).joinToString(", ") + " and " + places.last()) + "."
    }
}

private fun months(first: Int, last: Int): String {
    val names = java.text.DateFormatSymbols(java.util.Locale.US).months
    return if (first == last) "People photograph it most in ${names[first - 1]}." else "People photograph it most from ${names[first - 1]} to ${names[last - 1]}."
}

private data class Page(val profile: SpeciesProfile, val photo: Bitmap?, val credit: PhotoCredit?)

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun ProfileScreen(container: AppContainer, taxonId: String, onBack: () -> Unit, onOpen: (String) -> Unit, onHealth: () -> Unit) {
    val data = container.data
    // The photo is read with the page, so nothing jumps when it appears.
    val page by produceState<Page?>(null, taxonId) {
        value = withContext(Dispatchers.IO) {
            val id = TaxonId(taxonId)
            runCatching { data?.profile(id) }.getOrNull()?.let { Page(it, runCatching { container.plantPhotos.load(id) }.getOrNull(), container.plantPhotos.credit(id)) }
        }
    }
    val profile = page?.profile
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
            val credit = page?.credit
            page?.photo?.let { photo ->
                Box(Modifier.fillMaxWidth().aspectRatio(4f / 3f).clip(MaterialTheme.shapes.large).border(1.5.dp, Brand.goldRim, MaterialTheme.shapes.large)) {
                    Image(photo.asImageBitmap(), contentDescription = "Photo of ${p.taxon.displayName}", contentScale = ContentScale.Crop, modifier = Modifier.fillMaxSize())
                    credit?.let {
                        Text(
                            it.caption, style = MaterialTheme.typography.labelSmall, color = Color.White, maxLines = 1, overflow = TextOverflow.Ellipsis, textAlign = TextAlign.End,
                            modifier = Modifier.align(Alignment.BottomCenter).fillMaxWidth().background(Brush.verticalGradient(listOf(Color.Transparent, Color(0xB3000000)))).padding(start = 14.dp, end = 14.dp, top = 18.dp, bottom = 8.dp),
                        )
                    }
                }
            }
            Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                ScreenHeading(p.taxon.displayName)
                if (named) Text(p.taxon.scientificName, style = MaterialTheme.typography.titleMedium, fontStyle = FontStyle.Italic, color = MaterialTheme.colorScheme.onSurfaceVariant)
                p.family?.let { Muted("Family $it") }
            }
            FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                p.categories.forEach { StatusTag(plain(it.dbValue)) }
                StatusTag(photoStatus(p.taxon.coverage.name == "RECOGNITION_SUPPORTED", container.recognizer.modelInfo))
            }
            SectionCard("Safety", icon = Icons.Filled.Warning, warning = p.safety?.hazards.orEmpty().isNotEmpty()) {
                SafetyNoticeList(notices)
                p.safety?.hazards?.forEach { h ->
                    TileGrid(listOfNotNull(
                        Tile(Icons.Filled.Warning, "How serious", plain(h.severity.dbValue), Hue.DANGER),
                        h.parts?.let { Tile(icon(R.drawable.ic_leaf), "Dangerous parts", it.replaceFirstChar { c -> c.uppercase() }, Hue.DANGER) },
                    ))
                    ChipGroup("How it harms", h.routes.map { plain(it.dbValue) }, hue = Hue.DANGER)
                    ChipGroup("Who is at risk", h.affected.map { plain(it.dbValue) }, hue = Hue.DANGER)
                }
                p.safety?.lookalikes?.filter { it.taxonId != null }?.forEach { l ->
                    QuietButton("Compare with ${l.name}", { onOpen(l.taxonId!!.value) }, Modifier.fillMaxWidth())
                }
            }
            p.sections["summary"]?.let { SectionCard("Overview", icon = Icons.Filled.Info) { Text(it) } }
            p.sections["identification"]?.let { SectionCard("How to recognize it", icon = Icons.Filled.Search) { Text(it) } }
            val needs = remember(p) { GrowingNeeds.from(p.traits) }
            if (needs != null || p.categories.none { it.dbValue == "mushroom" }) NeedsCard(needs)
            p.sections["care"]?.let { SectionCard("Care", icon = icon(R.drawable.ic_drop)) { Text(it) } }
            p.sections["education"]?.let { SectionCard("Good to know", icon = Icons.Filled.Star) { Text(it) } }
            SectionCard("Where and when", icon = Icons.Filled.Place) {
                p.sightings?.let { s ->
                    StatusTag(s.howOften)
                    seenIn(s.states)?.let { Text(it) }
                    if (s.firstMonth != null && s.lastMonth != null) Text(months(s.firstMonth!!, s.lastMonth!!))
                }
                ChipGroup("Regions", p.distribution.map { "${regionName(it.region)}, ${it.status}" }, hue = Hue.COLD)
                ChipGroup("Habitats", p.habitats.map(::plain), hue = Hue.SOIL)
                p.seasonality.forEach { (event, seasons) -> ChipGroup(plain(event), seasons.map(::plain), hue = Hue.SUN) }
                p.traits.filterKeys { !it.startsWith(GrowingNeeds.PREFIX) }.forEach { (t, vs) -> ChipGroup(plain(t), vs.map(::plain)) }
                if (p.distribution.isEmpty() && p.habitats.isEmpty() && p.sightings == null) Muted("No distribution data yet.")
            }
            QuietButton("What's wrong with my plant?", onHealth, Modifier.fillMaxWidth(), icon(R.drawable.ic_leaf))
            if (p.diseases.isNotEmpty()) {
                SectionCard("Known problems", icon = icon(R.drawable.ic_bug)) {
                    p.diseases.forEach { d ->
                        Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                            Text(d.causeName, style = MaterialTheme.typography.titleMedium)
                            Text(d.symptomSummary)
                            Muted(d.managementSummary)
                        }
                    }
                    SmallPrint("For reference. This is not a diagnosis.")
                }
            }
            ExpandablePanel("Other names", null) {
                p.names.groupBy { it.kind }.forEach { (kind, ns) -> ChipGroup(plain(kind.dbValue), ns.map { it.name }) }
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
                credit?.let { Text(it.source, style = MaterialTheme.typography.bodySmall) }
                p.sources.forEach { s -> Text("${s.title}. ${s.publisher}. ${s.url.orEmpty()} [${s.license}]", style = MaterialTheme.typography.bodySmall) }
            }
        }
    }
}

