import com.genesisentertainment.botanical.recognition.*
import com.genesisentertainment.botanical.safety.*
import com.genesisentertainment.botanical.taxonomy.TaxonId
fun main() {
    var passed=0
    fun test(name:String, f:()->Unit){f();passed++;println("PASS $name")}
    val species=TaxonId("test_species"); val group=TaxonId("test_genus"); val other=TaxonId("other_species")
    val model=ModelInfo("test","1","1","test",false)
    val direct=SafetyNotice(NoticeLevel.CRITICAL,NoticeKind.DOCUMENTED_HAZARD,"direct danger",species,Severity.SEVERE)
    val related=SafetyNotice(NoticeLevel.CRITICAL,NoticeKind.GROUP_HAZARD,"related danger",group,Severity.SEVERE)
    fun scan(n:List<SafetyNotice>, id:TaxonId=species, close:Boolean=true, research:Boolean=false)=ScanReport(ScanMode.QUICK,RecognitionOutcome.Identified(Candidate(id,.9f),if(close) MatchStrength.CLOSE_MATCH else MatchStrength.POSSIBLE_MATCH,emptyList()),emptyList(),model.copy(researchOnly=research),1,guardNotices=n)
    test("related group never labelled direct or strong even if reviewer callback true") { val(s,r)=HazardPhotoReview().update(scan(listOf(related)),1){true};check(s.action==HazardPhotoAction.RELATED_GROUP_HAZARD);check(related in r.guardNotices!!);check(r.outcome.isAcceptedIdentification) }
    test("direct expert reviewed serious record remains strong") { val(s,r)=HazardPhotoReview().update(scan(listOf(direct)),1){true};check(s.action==HazardPhotoAction.STRONG_HAZARD_MATCH);check(direct in r.guardNotices!!) }
    test("research direct record is named not strong") {check(HazardPhotoReview().update(scan(listOf(direct),research=true),1){true}.first.action==HazardPhotoAction.NAMED_HAZARD)}
    test("direct danger outranks group caution") {check(HazardPhotoReview().update(scan(listOf(related,direct)),1){false}.first.action==HazardPhotoAction.NAMED_HAZARD)}
    test("unconfirmed group match still asks for another photo") {check(HazardPhotoReview().update(scan(listOf(related),close=false),1){true}.first.action==HazardPhotoAction.ASK_SECOND)}
    test("follow-up quiet photo retains group warning and cannot establish safety") { val first=HazardPhotoReview().update(scan(listOf(related)),1){false}.first; val(s,r)=first.update(scan(emptyList(),other),2){false};check(s.action==HazardPhotoAction.ASK_THIRD);check(related in r.guardNotices!!);check(!r.outcome.isAcceptedIdentification) }
    println("$passed round-three checks passed")
}
