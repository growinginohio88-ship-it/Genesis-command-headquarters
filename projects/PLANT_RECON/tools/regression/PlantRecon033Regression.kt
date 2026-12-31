import com.genesisentertainment.botanical.Fixtures
import com.genesisentertainment.botanical.evidence.ReferencePhotoClarity
import com.genesisentertainment.botanical.recognition.*
import com.genesisentertainment.botanical.safety.*

fun main() {
    var passed = 0
    fun test(name: String, block: () -> Unit) { block(); passed++; println("PASS $name") }
    val id = Fixtures.id("acer_saccharum")
    val candidate = Candidate(id, .95f)
    val low = Hazard("May irritate skin", Severity.LOW, setOf(ExposureRoute.SKIN_CONTACT), setOf(AffectedGroup.DOGS), null, listOf("synthetic"))
    val profile = SafetyProfile(id, HazardStatus.DOCUMENTED_HAZARDS, listOf(low), emptyList(), ReviewStatus.SOURCE_CITED_UNREVIEWED)
    val advisor = SafetyAdvisor(Fixtures.taxonomy, object : SafetyRepository { override fun safetyFor(taxonId: com.genesisentertainment.botanical.taxonomy.TaxonId) = if (taxonId == id) profile else Fixtures.safety.safetyFor(taxonId) })
    val normal = SafetyAdvisor(Fixtures.taxonomy, Fixtures.safety)
    test("four severity labels are distinct") { check(Severity.entries.map { it.displayLabel }.distinct().size == 4) }
    test("mild animal-only hazard is explicit, not human or critical") { val n = advisor.forProfile(id).first { it.kind == NoticeKind.DOCUMENTED_HAZARD }; check(n.severity == Severity.LOW && n.level != NoticeLevel.CRITICAL && "dogs" in n.message && "humans" !in n.message && "Mild" in n.message) }
    test("unknown status not safe") { check((null as SafetyProfile?).displayLabel() == "Safety not assessed") }
    test("reviewed no-hazard status is not a safety guarantee") { check(profile.copy(status=HazardStatus.NO_HAZARD_FOUND_IN_REVIEWED_SOURCES).displayLabel().contains("not a safety guarantee")) }
    test("deadly species stays critical") { check(normal.forProfile(Fixtures.id("conium_maculatum")).any { it.level == NoticeLevel.CRITICAL && it.kind == NoticeKind.DOCUMENTED_HAZARD }) }
    test("dangerous lookalike stays critical") { check(normal.forProfile(Fixtures.id("daucus_carota")).any { it.level == NoticeLevel.CRITICAL && it.kind == NoticeKind.DANGEROUS_LOOKALIKE }) }
    test("related group warning explicitly distinguishes species") { check(normal.forProfile(Fixtures.id("amanita_ocreata")).any { it.kind == NoticeKind.GROUP_HAZARD && "not confirmation" in it.message && it.level == NoticeLevel.CRITICAL }) }
    test("mild notice cannot hide independent danger alarm") { val mild=advisor.forProfile(id).first {it.kind==NoticeKind.DOCUMENTED_HAZARD}; val alarm=SafetyNotice(NoticeLevel.WARNING, NoticeKind.POSSIBLE_HAZARD,"alarm"); check(alarm in listOf(mild,alarm).forDisplay()) }
    test("unconfirmed match excluded from successful identification") { check(!RecognitionOutcome.Identified(candidate,MatchStrength.POSSIBLE_MATCH,emptyList()).isAcceptedIdentification) }
    test("group and inconclusive matches excluded") { check(!RecognitionOutcome.GroupLevel(Fixtures.taxonomy.taxon(id)!!,listOf(candidate)).isAcceptedIdentification && !RecognitionOutcome.Inconclusive(listOf(candidate)).isAcceptedIdentification) }
    test("close match accepted") { check(RecognitionOutcome.Identified(candidate,MatchStrength.CLOSE_MATCH,emptyList()).isAcceptedIdentification) }
    test("non-plant and unsupported excluded") { check(!RecognitionOutcome.NotAPlant.isAcceptedIdentification && !RecognitionOutcome.Unsupported.isAcceptedIdentification) }
    test("flat photo unchanged") { val a=IntArray(25){0xff666666.toInt()}; check(ReferencePhotoClarity.sharpen(a,5,5).contentEquals(a)) }
    test("sharpening is bounded, preserves alpha and original array") { val a=IntArray(25){0x80666666.toInt()}; a[12]=0x80bbbbbb.toInt(); val before=a.copyOf(); val b=ReferencePhotoClarity.sharpen(a,5,5); check(a.contentEquals(before)); check(b[12]!=a[12]); check(a.indices.all { (a[it] ushr 24)==(b[it] ushr 24) && kotlin.math.abs((a[it] and 255)-(b[it] and 255))<=12 }); check(b[0]==a[0]) }
    println("$passed targeted regression checks passed")
}
