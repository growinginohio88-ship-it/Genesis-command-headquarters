package com.genesisentertainment.plantrecon.recognition

import android.graphics.Bitmap
import android.net.Uri
import android.os.SystemClock
import android.util.Log
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import com.genesisentertainment.botanical.evidence.EvidenceImage
import com.genesisentertainment.botanical.evidence.RgbImage
import com.genesisentertainment.botanical.recognition.*
import com.genesisentertainment.botanical.taxonomy.*
import com.genesisentertainment.plantrecon.data.ContentDatabase
import com.genesisentertainment.plantrecon.data.ContentDbState
import com.genesisentertainment.plantrecon.data.SqliteBotanicalData
import com.genesisentertainment.plantrecon.platform.PhotoStore
import org.junit.Assert.*
import org.junit.Test
import org.junit.runner.RunWith
import java.io.File
import kotlin.math.exp

/** Actual photo decode -> RGB -> quality -> independent gate -> species inference -> taxonomy.
 * Research models supplied privately by instrumentation, never included in the app or released.
 * This is a functional path test, not a production accuracy or licensing approval. */
@RunWith(AndroidJUnit4::class)
class RealPhotoPathTest {
    @Test fun independentRealPhotosTraverseOfflineEngine() {
        val ctx = InstrumentationRegistry.getInstrumentation().targetContext
        val root = File(ctx.filesDir,"photo-path-evaluation")
        fun checked(name:String, sha:String):ByteArray {
            val bytes=File(root,name).readBytes()
            assertEquals("artifact $name",sha,ModelLoader.sha256Hex(bytes))
            return bytes
        }
        val irisSha="a919ae6a24f7e7717a36d5213a800a3410f7cee0f694f5014ba8eb07f0a6caa3"
        val routerSha="737cc59e597533af311d650a7b379375449c3df6e2bc0877fd79b19d68adf6c4"
        val speciesBytes=checked("species.tflite",irisSha)
        val gateBytes=checked("router.tflite",routerSha)
        val names=File(root,"labels.txt").readLines()
        assertEquals(1569,names.size);assertEquals(1569,names.toSet().size)
        val dbState=ContentDatabase.open(ctx) as ContentDbState.Ready
        val db=SqliteBotanicalData(dbState.db)
        val sampleIds=listOf("acer_saccharum","amanita_phalloides","cicuta_maculata","conium_maculatum","daucus_carota",
            "digitaria_sanguinalis","flavoparmelia_caperata","polystichum_acrostichoides","polytrichum_commune",
            "solanum_lycopersicum","taraxacum_officinale","toxicodendron_radicans","typha_latifolia")
        val taxa=sampleIds.mapNotNull { db.taxon(TaxonId(it)) }.filter { it.scientificName in names }
            .map { it.copy(coverage=RecognitionCoverage.RECOGNITION_SUPPORTED) }
        assertTrue("multiple exact sample matches required",taxa.size>=2)
        val byName=taxa.associateBy { it.scientificName }
        val entries=names.mapIndexed { i,n -> LabelEntry(i,n,byName[n]?.let { LabelTarget.TaxonLabel(it.id) } ?: LabelTarget.Unsupported) }
        val labelMap=LabelMap("iris9-research-only",entries)
        val manifest=ModelManifest(modelId="iris9-research",modelVersion="0d5bd213",modelFile="species.tflite",modelSha256=irisSha,
            labelMapFile="labels.txt",labelMapVersion=labelMap.version,labelMapSha256=ModelLoader.sha256Hex(File(root,"labels.txt").readBytes()),
            runtime="litert",inputWidth=320,inputHeight=320,inputScaling=InputScaling.ZERO_TO_255,outputActivation=OutputActivation.PROBABILITIES,
            quantization="float16 weights",license="CC BY 4.0 model card; training provenance under review",provenance="brunopaiva15/iris",
            minDbSchemaVersion=1,thresholds=AbstentionThresholds(.70f,.25f,.90f,.90f,.50f,.08f,2),
            thresholdEvidence="exploratory rule; not release-calibrated",synthetic=false,cropFraction=320f/366f)
        val gateInput=manifest.copy(inputWidth=480,inputHeight=480,inputScaling=InputScaling.ZERO_TO_ONE,cropFraction=1f)
        var gateCalls=0;var speciesCalls=0
        LiteRtRuntime(480,480,gateBytes).use { router ->
            LiteRtRuntime(320,320,speciesBytes).use { species ->
                assertEquals(6,router.outputSize);assertEquals(1569,species.outputSize)
                val gate=object:OrganismGate {
                    override fun classify(image:RgbImage):OrganismKind {
                        gateCalls++
                        val logits=router.infer(Preprocessor.toInput(image,gateInput))
                        if(logits.size!=6 || logits.any { !it.isFinite() }) return OrganismKind.UNKNOWN
                        val p=logits.map { 1.0/(1.0+exp(-it.toDouble().coerceIn(-80.0,80.0))) }
                        val scores=listOf(OrganismKind.PLANT to maxOf(p[0],p[4],p[5]),OrganismKind.FUNGUS_OR_LICHEN to p[3],
                            OrganismKind.NON_TARGET to maxOf(p[1],p[2])).sortedByDescending { it.second }
                        return if(scores[0].second>=.8 && scores[0].second-scores[1].second>=.25) scores[0].first else OrganismKind.UNKNOWN
                    }
                    override fun close() {}
                }
                val measured=object:InferenceRuntime {
                    override val runtimeName="litert-research"
                    override val outputSize=species.outputSize
                    override fun infer(input:FloatArray):FloatArray { speciesCalls++;return species.infer(input) }
                }
                // Construct only in instrumentation. The release loader still requires all its production checks.
                val engine=EngineRecognizer.create(ModelLoadResult.Ready(LoadedModel(manifest,labelMap,measured,gate)),InMemoryTaxonomy(taxa))
                val cases=File(root,"cases.tsv").readLines().filter { it.isNotBlank() }
                assertTrue(cases.size>=20)
                val store=PhotoStore(ctx)
                var correct=0;var wrong=0;var abstained=0;var negative=0;var negativeAccepted=0
                var unsupported=0;var unsupportedAccepted=0;var totalMillis=0L
                var firstImage:Bitmap?=null
                for(line in cases){
                    val fields=line.split('\t');assertEquals(5,fields.size)
                    val (id,truth,stratum,filename,sha)=fields
                    checked(filename,sha)
                    val bitmap=requireNotNull(store.decodeUri(Uri.fromFile(File(root,filename))))
                    if(firstImage==null) firstImage=bitmap.copy(Bitmap.Config.ARGB_8888,false)
                    val start=SystemClock.elapsedRealtime()
                    val report=engine.quickScan(EvidenceImage(PhotoStore.toRgbImage(bitmap)))
                    val ms=SystemClock.elapsedRealtime()-start;totalMillis+=ms
                    val candidate=(report.outcome as? RecognitionOutcome.Identified)?.primary?.taxonId
                    val predicted=candidate?.let { cid -> taxa.firstOrNull { it.id==cid }?.scientificName }
                    if(predicted==null) abstained++ else if(predicted==truth) correct++ else wrong++
                    if(stratum.startsWith("nonplant")) { negative++;if(predicted!=null) negativeAccepted++ }
                    else if(truth !in byName) { unsupported++;if(predicted!=null) unsupportedAccepted++ }
                    Log.i("PlantReconRealPhoto","CASE $id truth=$truth prediction=${predicted ?: "none"} outcome=${report.outcome::class.simpleName} ms=$ms")
                    bitmap.recycle()
                }
                val beforeGate=gateCalls;val beforeSpecies=speciesCalls
                val small=Bitmap.createScaledBitmap(requireNotNull(firstImage),64,64,true)
                val poor=engine.quickScan(EvidenceImage(PhotoStore.toRgbImage(small)))
                assertTrue(poor.outcome is RecognitionOutcome.InsufficientEvidence)
                assertEquals(beforeGate,gateCalls);assertEquals(beforeSpecies,speciesCalls)
                Log.i("PlantReconRealPhoto","SUMMARY cases=${cases.size} taxa=${taxa.size} correct=$correct wrong=$wrong abstained=$abstained nonplant=$negative nonplantAccepted=$negativeAccepted unsupported=$unsupported unsupportedAccepted=$unsupportedAccepted gateCalls=$gateCalls speciesCalls=$speciesCalls meanMs=${totalMillis.toDouble()/cases.size} poorQualityRejected=true")
                assertTrue("real model was exercised",speciesCalls>0 && gateCalls>0)
                assertTrue("at least one actual supported match required",correct>0)
                assertTrue("negative and unsupported cases required",negative>0 && unsupported>0)
                assertEquals("do not accept animal photos",0,negativeAccepted)
                // Wrong matches and unsupported false acceptance are explicitly recorded, not erased.
                // A passing research path cannot qualify this model for release.
                small.recycle();firstImage?.recycle()
            }
        }
        dbState.db.close()
    }
}
