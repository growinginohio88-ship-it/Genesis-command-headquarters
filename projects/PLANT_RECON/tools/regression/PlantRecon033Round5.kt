import com.genesisentertainment.botanical.Fixtures
import com.genesisentertainment.botanical.recognition.*
import com.genesisentertainment.botanical.safety.*
import com.genesisentertainment.botanical.taxonomy.TaxonId

fun main() {
    var passed=0
    fun test(name:String, f:()->Unit){f();passed++;println("PASS $name")}
    val harmless=Fixtures.id("taraxacum_officinale")
    val hemlock=Fixtures.id("conium_maculatum")
    val guard=ReconGuard(Fixtures.taxonomy,Fixtures.safety)
    val model=ModelInfo("fixture","1","1","test",false)
    fun baseline(others:List<Candidate> = emptyList())=RecognitionOutcome.Identified(Candidate(harmless,.90f),MatchStrength.CLOSE_MATCH,others)
    test("catalog-only withholding does not fabricate a model alarm"){
        val r=guard.inspect(baseline(listOf(Candidate(hemlock,.08f))))
        check(r.withheldSpecies);check(!r.outcome.isAcceptedIdentification)
        check(r.notices.any{it.kind==NoticeKind.POSSIBLE_HAZARD && "available safety records" in it.message})
        check(r.notices.none{"photo model detected" in it.message});check(r.notices.any{it.level==NoticeLevel.CRITICAL&&it.relatedTaxon==hemlock})
    }
    test("missing specialist cannot fabricate model detection"){
        val r=guard.inspect(baseline(listOf(Candidate(hemlock,.08f))),specialistState=SpecialistState.UNAVAILABLE)
        check(r.withheldSpecies);check(r.notices.none{"photo model detected" in it.message})
        check(r.notices.any{it.level==NoticeLevel.CRITICAL})
    }
    test("actual aggregate alarm retains accurate provenance"){
        val r=guard.inspect(baseline(),specialistEvidence=GuardEvidence.fromAggregateHazardAlert(true),specialistState=SpecialistState.EVALUATED)
        check(r.withheldSpecies);check(r.notices.any{"photo model detected" in it.message})
    }
    fun scan(signal:Boolean,notices:List<SafetyNotice> = emptyList())=ScanReport(ScanMode.QUICK,baseline(),emptyList(),model,1,guardNotices=notices,guardHazardSignal=signal)
    test("positive alarm with close name and missing catalog hazard opens review"){
        val(s,r)=HazardPhotoReview().update(scan(true),1){false}
        check(s.action==HazardPhotoAction.ASK_SECOND);check(!r.outcome.isAcceptedIdentification)
        check(r.guardNotices!!.any{it.kind==NoticeKind.DANGEROUS_CANDIDATE_POSSIBLE && it.relatedTaxon==null})
    }
    test("subsequent quiet photo cannot erase that alarm"){
        val(s,_)=HazardPhotoReview().update(scan(true),1){false}
        val(t,r)=s.update(scan(false),2){false};check(t.action==HazardPhotoAction.ASK_THIRD);check(!r.outcome.isAcceptedIdentification)
        check(r.guardNotices!!.any{it.kind==NoticeKind.DANGEROUS_CANDIDATE_POSSIBLE})
    }
    test("quiet close match is not promoted into danger review"){
        val(s,r)=HazardPhotoReview().update(scan(false),1){false};check(!s.active);check(r.outcome.isAcceptedIdentification)
    }
    println("$passed round-five checks passed")
}
