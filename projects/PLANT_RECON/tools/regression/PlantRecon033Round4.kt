import com.genesisentertainment.botanical.recognition.*
import com.genesisentertainment.botanical.safety.*
import com.genesisentertainment.botanical.taxonomy.TaxonId
fun main() {
    var passed=0
    fun test(name:String, f:()->Unit){f();passed++;println("PASS $name")}
    val id=TaxonId("species"); val group=TaxonId("genus"); val other=TaxonId("other")
    val direct=SafetyNotice(NoticeLevel.CRITICAL,NoticeKind.DOCUMENTED_HAZARD,"documented danger",id,Severity.SEVERE)
    val related=SafetyNotice(NoticeLevel.CRITICAL,NoticeKind.GROUP_HAZARD,"related danger",group,Severity.SEVERE)
    val model=ModelInfo("test","1","1","test",false)
    fun scan(n:List<SafetyNotice>, target:TaxonId=id, close:Boolean=true, signal:Boolean=false)=ScanReport(ScanMode.QUICK,RecognitionOutcome.Identified(Candidate(target,.9f),if(close) MatchStrength.CLOSE_MATCH else MatchStrength.POSSIBLE_MATCH,emptyList()),emptyList(),model,1,guardNotices=n,guardHazardSignal=signal)
    fun alarm(n:List<SafetyNotice>)=n.any{it.relatedTaxon==null && it.kind==NoticeKind.DANGEROUS_CANDIDATE_POSSIBLE}
    test("direct catalog warning never invents a model alarm") {val(s,r)=HazardPhotoReview().update(scan(listOf(direct)),1){true};check(s.action==HazardPhotoAction.STRONG_HAZARD_MATCH);check(!alarm(r.guardNotices!!));check(direct in r.guardNotices!!)}
    test("group warning never invents a model alarm") {val(s,r)=HazardPhotoReview().update(scan(listOf(related)),1){false};check(s.action==HazardPhotoAction.RELATED_GROUP_HAZARD);check(!alarm(r.guardNotices!!));check(related in r.guardNotices!!)}
    test("real model alarm is retained") {val(s,r)=HazardPhotoReview().update(scan(emptyList(),close=false,signal=true),1){false};check(s.action==HazardPhotoAction.ASK_SECOND);check(alarm(r.guardNotices!!))}
    test("later quiet view cannot erase real model alarm") {val s=HazardPhotoReview().update(scan(emptyList(),close=false,signal=true),1){false}.first;val(t,r)=s.update(scan(emptyList(),target=other),2){false};check(t.action==HazardPhotoAction.ASK_THIRD);check(alarm(r.guardNotices!!));check(!r.outcome.isAcceptedIdentification)}
    test("catalog concern survives a conflicting follow-up without fake model alarm") {val s=HazardPhotoReview().update(scan(listOf(direct)),1){false}.first;val(t,r)=s.update(scan(emptyList(),target=other),2){false};check(t.action==HazardPhotoAction.ASK_THIRD);check(!alarm(r.guardNotices!!));check(direct in r.guardNotices!!);check(!r.outcome.isAcceptedIdentification)}
    test("catalog and actual model alarm may coexist") {val(_,r)=HazardPhotoReview().update(scan(listOf(related),signal=true),1){false};check(alarm(r.guardNotices!!));check(related in r.guardNotices!!)}
    println("$passed round-four checks passed")
}
