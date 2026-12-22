package com.genesisentertainment.botanical

import com.genesisentertainment.botanical.Fixtures.checkerboard
import com.genesisentertainment.botanical.Fixtures.flat
import com.genesisentertainment.botanical.Fixtures.v
import com.genesisentertainment.botanical.evidence.EvidenceBundle
import com.genesisentertainment.botanical.evidence.EvidenceImage
import com.genesisentertainment.botanical.evidence.ManualTrait
import com.genesisentertainment.botanical.evidence.QualityIssue
import com.genesisentertainment.botanical.recognition.EngineRecognizer
import com.genesisentertainment.botanical.recognition.GeoPoint
import com.genesisentertainment.botanical.recognition.GeoPrior
import com.genesisentertainment.botanical.recognition.GeoPriorManifest
import com.genesisentertainment.botanical.recognition.MatchStrength
import com.genesisentertainment.botanical.recognition.ModelLoadResult
import com.genesisentertainment.botanical.recognition.ModelLoader
import com.genesisentertainment.botanical.recognition.RecognitionOutcome
import com.genesisentertainment.botanical.recognition.RegionNote
import com.genesisentertainment.botanical.recognition.RuntimeFactory
import com.genesisentertainment.botanical.recognition.UnavailableReason
import com.genesisentertainment.botanical.storage.DatabaseInfo
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Assert.fail
import org.junit.Test

class RecognitionTest {

    private fun recognizer(vararg scores: FloatArray, region: Boolean = false): Pair<EngineRecognizer, () -> Fixtures.ScriptedRuntime?> {
        val (factory, made) = Fixtures.factory(*scores)
        val load = ModelLoader.load(Fixtures.assets(), Fixtures.taxonomy, Fixtures.db, factory)
        assertTrue("fixture model should load: $load", load is ModelLoadResult.Ready)
        val dist = if (region) com.genesisentertainment.botanical.recognition.DistributionLookup { id, r -> if (r == "NA") id.value != "daucus_pusillus" else null } else null
        return EngineRecognizer.create(load, Fixtures.taxonomy, dist, clock = { 0L }) to made
    }

    private fun unavailable(load: ModelLoadResult) = (load as ModelLoadResult.Unavailable).reason

    @Test fun noModelBundledIsTypedUnavailableAndNeverProducesCandidates() {
        val none = ModelLoader.load({ null }, Fixtures.taxonomy, Fixtures.db, RuntimeFactory { _, _ -> error("must not be called") })
        assertEquals(UnavailableReason.NO_MODEL_INSTALLED, unavailable(none))
        val r = EngineRecognizer.create(none, Fixtures.taxonomy)
        val report = r.quickScan(EvidenceImage(checkerboard()))
        assertTrue(report.outcome is RecognitionOutcome.ModelUnavailable)
        assertEquals(null, report.model)
        assertTrue("quality still reported", report.quality.single().usable)
    }

    @Test fun shippingModelWithoutExplicitRightsClearanceIsRejectedBeforeRuntimeCreation() {
        val manifest = Fixtures.manifest().replace("production.license_reviewed=true", "production.license_reviewed=false")
        val result = ModelLoader.load(
            Fixtures.assets(manifest),
            Fixtures.taxonomy,
            Fixtures.db,
            RuntimeFactory { _, _ -> error("runtime must not be created before rights clearance") },
        )
        assertEquals(UnavailableReason.LICENSE_NOT_CLEARED, unavailable(result))
    }

    @Test fun integrityFailuresAreTypedAndNeverSubstituted() {
        val f = RuntimeFactory { _, _ -> error("runtime must not be created after an integrity failure") }
        assertEquals(UnavailableReason.MODEL_CHECKSUM_MISMATCH, unavailable(ModelLoader.load(Fixtures.assets(model = "tampered".toByteArray()), Fixtures.taxonomy, Fixtures.db, f)))
        assertEquals(UnavailableReason.LABEL_MAP_CHECKSUM_MISMATCH, unavailable(ModelLoader.load(Fixtures.assets(labels = Fixtures.LABELS + "#x\n"), Fixtures.taxonomy, Fixtures.db, f)))
        assertEquals(UnavailableReason.LABEL_MAP_VERSION_MISMATCH, unavailable(ModelLoader.load(Fixtures.assets(Fixtures.manifest(labelVersion = "stale-labels-0")), Fixtures.taxonomy, Fixtures.db, f)))
        assertEquals(UnavailableReason.MANIFEST_INVALID, unavailable(ModelLoader.load(Fixtures.assets("model.id=x"), Fixtures.taxonomy, Fixtures.db, f)))
        assertEquals(UnavailableReason.DATABASE_INCOMPATIBLE, unavailable(ModelLoader.load(Fixtures.assets(Fixtures.manifest(minSchema = 2)), Fixtures.taxonomy, Fixtures.db, f)))
        assertEquals(UnavailableReason.DATABASE_INCOMPATIBLE, unavailable(ModelLoader.load(Fixtures.assets(), Fixtures.taxonomy, DatabaseInfo(9, "x", "x"), f)))
        assertEquals(UnavailableReason.MODEL_FILE_MISSING, unavailable(ModelLoader.load(Fixtures.assets(model = null), Fixtures.taxonomy, Fixtures.db, f)))
    }

    @Test fun outputSizeMismatchIsRejected() {
        val (factory, _) = Fixtures.factory(size = 5)
        assertEquals(UnavailableReason.RUNTIME_INCOMPATIBLE, unavailable(ModelLoader.load(Fixtures.assets(), Fixtures.taxonomy, Fixtures.db, factory)))
    }

    @Test fun labelMapWithUnknownTaxonIsRejected() {
        val labels = Fixtures.LABELS.replace("taxon:daucus_pusillus", "taxon:not_in_taxonomy")
        val m = Fixtures.manifest(labelSha = ModelLoader.sha256Hex(labels.toByteArray()))
        val r = ModelLoader.load(Fixtures.assets(m, labels), Fixtures.taxonomy, Fixtures.db, RuntimeFactory { _, _ -> error("no") })
        assertEquals(UnavailableReason.LABEL_MAP_INVALID, unavailable(r))
    }

    @Test fun clearTopScoreIsIdentifiedWithoutPercentages() {
        val (r, _) = recognizer(v(0.03f, 0.88f, 0.04f, 0f, 0.02f, 0.02f, 0.01f))
        val o = r.quickScan(EvidenceImage(checkerboard())).outcome as RecognitionOutcome.Identified
        assertEquals("daucus_carota", o.primary.taxonId.value)
        assertEquals(MatchStrength.CLOSE_MATCH, o.strength)
        assertTrue(o.alternatives.isEmpty())
    }

    @Test fun moderateScoreIsPossibleMatchWithAlternatives() {
        val (r, _) = recognizer(v(0.25f, 0.62f, 0.05f, 0f, 0.03f, 0.03f, 0.02f))
        val o = r.quickScan(EvidenceImage(checkerboard())).outcome as RecognitionOutcome.Identified
        assertEquals(MatchStrength.POSSIBLE_MATCH, o.strength)
        assertEquals("conium_maculatum", o.alternatives.single().taxonId.value)
    }

    @Test fun nonPlantIsRejected() {
        val (r, _) = recognizer(v(0.05f, 0.05f, 0.02f, 0.01f, 0.02f, 0.80f, 0.05f))
        assertEquals(RecognitionOutcome.NotAPlant, r.quickScan(EvidenceImage(checkerboard())).outcome)
    }

    @Test fun unsupportedClassIsReportedAsUnsupported() {
        val (r, _) = recognizer(v(0.05f, 0.05f, 0.02f, 0.01f, 0.02f, 0.10f, 0.75f))
        assertEquals(RecognitionOutcome.Unsupported, r.quickScan(EvidenceImage(checkerboard())).outcome)
    }

    @Test fun splitSpeciesEvidenceFallsBackToGenusOnlyWhenGenusIsSupported() {
        val (r, _) = recognizer(v(0.05f, 0.40f, 0.38f, 0.02f, 0.05f, 0.05f, 0.05f))
        val o = r.quickScan(EvidenceImage(checkerboard())).outcome as RecognitionOutcome.GroupLevel
        assertEquals("daucus", o.group.id.value)
        assertEquals(2, o.contributors.size)
    }

    @Test fun unknownMassBlocksGenusFallbackWhenTheManifestCapsIt() {
        val manifest = Fixtures.manifest() + "\nthreshold.groupMaxUnknownMass=0.20\nthreshold.groupMinMargin=0.10\nthreshold.groupMinTopScore=0.20"
        val (factory, _) = Fixtures.factory(v(0.05f, 0.32f, 0.30f, 0.02f, 0.03f, 0.15f, 0.13f))
        val load = ModelLoader.load(Fixtures.assets(manifest), Fixtures.taxonomy, Fixtures.db, factory)
        assertTrue(load is ModelLoadResult.Ready)
        val r = EngineRecognizer.create(load, Fixtures.taxonomy, clock = { 0L })
        val o = r.quickScan(EvidenceImage(checkerboard())).outcome
        assertTrue("$o", o is RecognitionOutcome.Inconclusive)
    }

    @Test fun diffuseEvidenceIsInconclusiveNotAGuess() {
        val (r, _) = recognizer(v(0.22f, 0.20f, 0.08f, 0.18f, 0.20f, 0.07f, 0.05f))
        val o = r.quickScan(EvidenceImage(checkerboard())).outcome
        assertTrue("$o", o is RecognitionOutcome.Inconclusive)
        assertEquals(3, (o as RecognitionOutcome.Inconclusive).possibilities.size)
    }

    @Test fun poorQualityPhotoIsNotSentToTheModel() {
        val (r, made) = recognizer(v(0f, 1f, 0f, 0f, 0f, 0f, 0f))
        val dark = r.quickScan(EvidenceImage(flat(rgb = 0x050505))).outcome as RecognitionOutcome.InsufficientEvidence
        assertTrue(QualityIssue.TOO_DARK in dark.issues)
        val tiny = r.quickScan(EvidenceImage(checkerboard(100, 100, 4))).outcome as RecognitionOutcome.InsufficientEvidence
        assertTrue(QualityIssue.TOO_SMALL in tiny.issues)
        assertEquals(0, made()!!.calls)
    }

    @Test fun deepScanAveragesUsablePhotosAndCanResolveWhatOnePhotoCannot() {
        // Single photo: ambiguous between carrot and hemlock -> not identified.
        val (quick, _) = recognizer(v(0.42f, 0.48f, 0.02f, 0f, 0.03f, 0.03f, 0.02f))
        assertTrue(quick.quickScan(EvidenceImage(checkerboard())).outcome !is RecognitionOutcome.Identified)
        // Three photos (one blurry, excluded): averaged evidence clears the bar.
        val (deep, made) = recognizer(
            v(0.42f, 0.48f, 0.02f, 0f, 0.03f, 0.03f, 0.02f),
            v(0.10f, 0.82f, 0.02f, 0f, 0.02f, 0.02f, 0.02f),
        )
        val report = deep.deepScan(EvidenceBundle(listOf(EvidenceImage(checkerboard()), EvidenceImage(flat()), EvidenceImage(checkerboard(cell = 5))), traits = listOf(ManualTrait("stem", "hairy"))))
        val o = report.outcome as RecognitionOutcome.Identified
        assertEquals("daucus_carota", o.primary.taxonId.value)
        assertEquals(2, made()!!.calls)
        assertEquals(3, report.quality.size)
        assertTrue("traits are reported as unused, not silently scored", report.unusedEvidence.isNotEmpty())
    }

    @Test fun deepScanWithTooFewUsablePhotosIsExplicitlyUnavailable() {
        val (r, made) = recognizer(v(0f, 1f, 0f, 0f, 0f, 0f, 0f))
        val o = r.deepScan(EvidenceBundle(listOf(EvidenceImage(checkerboard()), EvidenceImage(flat())))).outcome
        assertTrue(o is RecognitionOutcome.DeepScanUnavailable)
        assertEquals(0, made()!!.calls)
    }

    @Test fun regionIsAnnotatedNotUsedToHideCandidates() {
        val (r, _) = recognizer(v(0.05f, 0.05f, 0.80f, 0.02f, 0.02f, 0.03f, 0.03f), region = true)
        val o = r.quickScan(EvidenceImage(checkerboard()), regionCode = "NA").outcome as RecognitionOutcome.Identified
        assertEquals("daucus_pusillus", o.primary.taxonId.value)
        assertEquals(RegionNote.NOT_RECORDED_IN_REGION, o.primary.regionNote)
    }

    @Test fun strongDownscaleAveragesInsteadOfAliasing() {
        // 1-pixel stripes downscaled 10x: point sampling would return pure black or white; area
        // averaging must return mid grey everywhere, matching the anti-aliased training pipeline.
        val w = 640
        val img = com.genesisentertainment.botanical.evidence.RgbImage(w, w, IntArray(w * w) { if ((it % w) % 2 == 0) 0xFF000000.toInt() else 0xFFFFFFFF.toInt() })
        val m = com.genesisentertainment.botanical.recognition.ModelManifest.parse(Fixtures.manifest())
        val x = com.genesisentertainment.botanical.recognition.Preprocessor.toInput(img, m)
        assertTrue(x.all { it in 0.45f..0.55f })
    }

    private fun geoRecognizer(geo: ByteArray, vararg scores: FloatArray): Pair<ModelLoadResult, EngineRecognizer?> {
        val (factory, _) = Fixtures.factory(*scores)
        val load = ModelLoader.load(Fixtures.assets(Fixtures.withGeo(Fixtures.manifest(), geo), geo = geo), Fixtures.taxonomy, Fixtures.db, factory)
        return load to (load as? ModelLoadResult.Ready)?.let { EngineRecognizer.create(it, Fixtures.taxonomy, clock = { 0L }) }
    }

    @Test fun locationPriorResolvesLookalikesOnlyWhenLocationGiven() {
        // Ohio (40N, 82W) -> cell; hemlock (class 0) not recorded there, wild carrot (class 1) is.
        val ohio = com.genesisentertainment.botanical.recognition.GeoPoint(40.0, -82.0)
        val cell = ((40.0 + 90) / 2).toInt() * 180 + ((-82.0 + 180) / 2).toInt()
        val geo = Fixtures.geoBytes(listOf(listOf(cell + 7), listOf(cell), listOf(cell), listOf(cell), listOf(cell)))
        val s = v(0.45f, 0.40f, 0.02f, 0.01f, 0.02f, 0.05f, 0.05f)
        val (_, noLoc) = geoRecognizer(geo, s.copyOf())
        assertTrue(noLoc!!.modelInfo!!.locationPrior)
        assertTrue("ambiguous without location", noLoc.quickScan(EvidenceImage(checkerboard())).outcome !is RecognitionOutcome.Identified)
        val (_, withLoc) = geoRecognizer(geo, s.copyOf())
        val o = withLoc!!.quickScan(EvidenceImage(checkerboard()), location = ohio).outcome as RecognitionOutcome.Identified
        assertEquals("daucus_carota", o.primary.taxonId.value)
    }

    @Test fun geoPriorClampsWorldEdgesAndRejectsOutOfRangeCells() {
        val labels = com.genesisentertainment.botanical.taxonomy.LabelMap.parse(Fixtures.LABELS)
        val valid = Fixtures.geoBytes(List(5) { listOf(0) })
        val spec = GeoPriorManifest("geo_prior.bin", ModelLoader.sha256Hex(valid), 2.0, 0.05f)
        val prior = GeoPrior.parse(valid, spec, labels)
        assertEquals(0, prior.cellOf(GeoPoint(-90.0, -180.0)))
        assertEquals(16_199, prior.cellOf(GeoPoint(90.0, 180.0)))

        val invalid = Fixtures.geoBytes(listOf(listOf(16_200), listOf(0), listOf(0), listOf(0), listOf(0)))
        val invalidSpec = GeoPriorManifest("geo_prior.bin", ModelLoader.sha256Hex(invalid), 2.0, 0.05f)
        try {
            GeoPrior.parse(invalid, invalidSpec, labels)
            fail("out-of-grid cell must be rejected")
        } catch (_: IllegalArgumentException) {
            // Expected: a malformed presence map must not influence model output.
        }
    }

    @Test fun tamperedOrMismatchedGeoPriorRefusesModel() {
        val geo = Fixtures.geoBytes(listOf(listOf(1), listOf(1), listOf(1), listOf(1), listOf(1)))
        val (factory, _) = Fixtures.factory()
        val tampered = geo.copyOf().also { it[it.size - 1] = 9 }
        val r1 = ModelLoader.load(Fixtures.assets(Fixtures.withGeo(Fixtures.manifest(), geo), geo = tampered), Fixtures.taxonomy, Fixtures.db, factory)
        assertEquals(UnavailableReason.MANIFEST_INVALID, unavailable(r1))
        val wrongCount = Fixtures.geoBytes(listOf(listOf(1), listOf(1)))
        val (f2, _) = Fixtures.factory()
        val r2 = ModelLoader.load(Fixtures.assets(Fixtures.withGeo(Fixtures.manifest(), wrongCount), geo = wrongCount), Fixtures.taxonomy, Fixtures.db, f2)
        assertEquals(UnavailableReason.MANIFEST_INVALID, unavailable(r2))
    }

    @Test fun sameScoresAlwaysGiveSameOutcome() {
        val s = v(0.25f, 0.62f, 0.05f, 0f, 0.03f, 0.03f, 0.02f)
        val (a, _) = recognizer(s.copyOf())
        val (b, _) = recognizer(s.copyOf())
        assertEquals(a.quickScan(EvidenceImage(checkerboard())).outcome, b.quickScan(EvidenceImage(checkerboard())).outcome)
    }
    @Test fun malformedModelScoresNeverBecomeAnIdentification() {
        for (scores in listOf(v(Float.NaN, 0.9f, 0f, 0f, 0f, 0f, 0.1f),
            v(0f, 1.2f, 0f, 0f, 0f, 0f, -0.2f), v(0f, 0.9f, 0f, 0f, 0f, 0f, 0f))) {
            val (r, _) = recognizer(scores)
            val o = r.quickScan(EvidenceImage(checkerboard())).outcome
            assertEquals(RecognitionOutcome.Inconclusive(emptyList()), o)
        }
    }

    @Test fun deepScanCannotAverageAwayAnExplicitNegative() {
        val (r, _) = recognizer(v(0f, 1f, 0f, 0f, 0f, 0f, 0f),
            v(0f, 1f, 0f, 0f, 0f, 0f, 0f), v(0f, 0f, 0f, 0f, 0f, 1f, 0f))
        val report = r.deepScan(EvidenceBundle(List(3) { EvidenceImage(checkerboard(cell = 4 + it)) }))
        assertEquals(RecognitionOutcome.Inconclusive(emptyList()), report.outcome)
        assertTrue(report.unusedEvidence.any { it.contains("same supported organism") })
    }

    @Test fun deepScanRejectsConflictingRecognizedSpecies() {
        val (r, _) = recognizer(v(0f, 1f, 0f, 0f, 0f, 0f, 0f),
            v(0f, 1f, 0f, 0f, 0f, 0f, 0f), v(0f, 0f, 0f, 1f, 0f, 0f, 0f))
        val report = r.deepScan(EvidenceBundle(List(3) { EvidenceImage(checkerboard(cell = 4 + it)) }))
        assertEquals(RecognitionOutcome.Inconclusive(emptyList()), report.outcome)
    }

    @Test fun combinedUnsupportedAndNonPlantMassPreventsSpeciesGuess() {
        val (r, _) = recognizer(v(0f, 0.45f, 0f, 0f, 0.04f, 0.25f, 0.26f))
        val o = r.quickScan(EvidenceImage(checkerboard())).outcome
        assertEquals(RecognitionOutcome.Inconclusive(emptyList()), o)
    }

}
