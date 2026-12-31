import com.genesisentertainment.botanical.Fixtures
import com.genesisentertainment.botanical.evidence.*
import com.genesisentertainment.botanical.recognition.*
import com.genesisentertainment.botanical.safety.*
import com.genesisentertainment.botanical.taxonomy.*
import java.io.File
fun main(args:Array<String>) {
 var passed=0
 fun test(name:String, block:()->Unit){block();passed++;println("PASS $name")}
 val head=EverydayHead.parse(File(args[0],"everyday_head.bin").readBytes())
 val cases=File(args[0],"everyday_head.txt").readText().trim().lines().chunked(5).map{it[1].split(' ').map(String::toFloat).toFloatArray()}
 val labels=LabelMap.parse("#plant-recon-labelmap format=1 version=t\n"+(0 until head.speciesCount).joinToString(""){"$it\tSpecies $it\ttaxon:s$it\n"}+"${head.speciesCount}\tunsupported\tunsupported\n${head.speciesCount+1}\tnonplant\tnonplant:other\n")
 val info=ModelInfo("t","1","t","test",true,researchOnly=true)
 fun photo(k:Int):EvidenceImage {val random=java.util.Random(k.toLong());return EvidenceImage(RgbImage(320,320,IntArray(320*320){val v=60+random.nextInt(130);(0xff shl 24) or (v shl 16) or (v shl 8) or v}.also{it[0]=(it[0] and 255.inv()) or k}))}
 val random=java.util.Random(5)
 fun find(want:(EverydayHead.Reading)->Boolean):FloatArray{repeat(20000){val b=cases[it%cases.size];val x=FloatArray(b.size){i->b[i]+(random.nextGaussian()*1.5).toFloat()};if(want(head.read(x,null,6)))return x};error("no suitable synthetic description")}
 val danger=find{it.kind==OrganismKind.PLANT&&head.warns(it)}
 fun recognizer(x:FloatArray,broken:Set<Int> = setOf(1))=EverydayRecognizer(object:PhotoEmbedder{override val runtimeName="synthetic";override fun embed(image:RgbImage):FloatArray{if((image.argb[0] and 255) in broken)error("view failed");return x}},head,labels,info,month={6})
 test("invalid month ignores season rather than throwing"){val x=cases[0];val normal=head.read(x,null,null);for(m in listOf(-1,0,13,Int.MAX_VALUE)){val bad=head.read(x,null,m);check(bad.located.contentEquals(normal.located));check(head.dangerScore(bad)==head.dangerScore(normal))}}
 test("failed second view retains alarm and lowers confidence"){val r=recognizer(danger).deepScan(EvidenceBundle(listOf(photo(0),photo(1))));check(r.guardEvidence!!.sharedState==SpecialistState.UNAVAILABLE);check(r.guardEvidence!!.sharedHazard!!.aggregateHazardAlert);check(!r.outcome.isAcceptedIdentification)}
 test("failed first view does not erase later alarm"){val r=recognizer(danger,setOf(0)).deepScan(EvidenceBundle(listOf(photo(0),photo(1))));check(r.guardEvidence!!.sharedHazard!!.aggregateHazardAlert);check(!r.outcome.isAcceptedIdentification)}
 test("all failed views do not guess"){val r=recognizer(danger,setOf(0,1)).deepScan(EvidenceBundle(listOf(photo(0),photo(1))));check(r.outcome==RecognitionOutcome.Inconclusive(emptyList()));check(r.guardEvidence!!.sharedState==SpecialistState.UNAVAILABLE)}
 test("partial quiet view cannot be accepted"){val quiet=find{it.kind==OrganismKind.PLANT&&!head.warns(it)};val r=recognizer(quiet).deepScan(EvidenceBundle(listOf(photo(0),photo(1))));check(!r.outcome.isAcceptedIdentification);check(r.guardEvidence!!.sharedState==SpecialistState.UNAVAILABLE)}
 val id=Fixtures.id("daucus_carota");val hemlock=Fixtures.id("conium_maculatum");val advisor=SafetyAdvisor(Fixtures.taxonomy,Fixtures.safety)
 val alarm=SafetyNotice(NoticeLevel.WARNING,NoticeKind.POSSIBLE_HAZARD,"possible hazard")
 test("separate documented lookalike cannot hide model alarm"){val l=SafetyNotice(NoticeLevel.CRITICAL,NoticeKind.DANGEROUS_LOOKALIKE,"lookalike",hemlock);check(alarm in listOf(l,alarm).forDisplay())}
 test("dangerous alternative explicitly conditional and retains severity"){val r=advisor.forOutcome(RecognitionOutcome.Identified(Candidate(id,.8f),MatchStrength.CLOSE_MATCH,listOf(Candidate(hemlock,.1f))));val n=r.first{it.kind==NoticeKind.DANGEROUS_CANDIDATE_POSSIBLE};check(n.level==NoticeLevel.CRITICAL);check(n.severity==Severity.POTENTIALLY_FATAL||n.severity==Severity.SEVERE);check("if correctly identified" in n.message);check("humans" in n.message)}
 test("aggregate alarm is not confirmed toxicity"){val o=RecognitionOutcome.Identified(Candidate(id,.8f),MatchStrength.CLOSE_MATCH,emptyList());val r=ReconGuard(Fixtures.taxonomy,Fixtures.safety).inspect(o,specialistEvidence=GuardEvidence.fromAggregateHazardAlert(true),specialistState=SpecialistState.EVALUATED);check(r.notices.any{it.kind==NoticeKind.POSSIBLE_HAZARD&&"not a confirmed toxic plant" in it.message});check(!r.outcome.isAcceptedIdentification)}
 test("critical lookalike remains displayed"){check(advisor.forProfile(id).forDisplay().any{it.kind==NoticeKind.DANGEROUS_LOOKALIKE&&it.level==NoticeLevel.CRITICAL})}
 test("uncertain primary hazard is conditional, profile remains factual"){val r=advisor.forOutcome(RecognitionOutcome.Identified(Candidate(hemlock,.1f),MatchStrength.POSSIBLE_MATCH,emptyList()));check(r.any{it.kind==NoticeKind.DOCUMENTED_HAZARD&&it.level==NoticeLevel.CRITICAL&&it.message.startsWith("If this match is correct")});check(advisor.forProfile(hemlock).none{it.message.startsWith("If this match is correct")})}
 println("$passed round-two checks passed")
}
