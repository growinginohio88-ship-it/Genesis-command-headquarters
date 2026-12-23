# Genesis Botanical Engine — Interfaces

Package root: `com.genesisentertainment.botanical`. Pure Kotlin/JVM with no third-party runtime
dependencies. Every outcome is typed, and "unknown", "unsupported" and "unavailable" are explicit
values, never nulls or empty lists that could pass for an answer.

## recognition
| Type | Contract |
|---|---|
| `BotanicalRecognizer` | `quickScan(EvidenceImage, regionCode?, location: GeoPoint?)`, `deepScan(EvidenceBundle)` → `ScanReport`; `modelInfo`; `unavailable` |
| `EngineRecognizer.create(ModelLoadResult, TaxonomyRepository, DistributionLookup?)` | Production implementation |
| `ModelLoader.load(ModelAssetSource, TaxonomyRepository, DatabaseInfo, RuntimeFactory)` | Verifies, then loads exactly the manifest's model. Returns `Ready` or `Unavailable(reason)` |
| `ModelManifest` | `model.properties` keys: `model.*`, `labels.*`, `runtime`, `input.*`, `output.activation`, `quantization`, `license`, `provenance`, `db.minSchemaVersion`, `threshold.*`, `threshold.evidence`, `synthetic`, optional `geo.*` |
| `GeoPrior` | Optional offline presence prior (`geo_prior.bin`, SHA-256 in the manifest). Multiplies scores by presence (1 where recorded, `geo.epsilon` elsewhere) and renormalizes. Never rejects a species outright |
| `InferenceRuntime` / `RuntimeFactory` | One forward pass. Android: `LiteRtRuntime` (float32 NHWC) |
| `AbstentionPolicy` | Deterministic decision from one score vector (below) |
| `RecognitionOutcome` | `Identified(primary, strength, alternatives)`, `GroupLevel`, `Inconclusive`, `NotAPlant`, `Unsupported`, `InsufficientEvidence`, `ModelUnavailable`, `DeepScanUnavailable` |
| `MatchStrength` | `CLOSE_MATCH`, `POSSIBLE_MATCH`. `Candidate.rawScore` is internal and must never be shown as a percentage |

**Decision order** (thresholds come from the manifest and must cite `threshold.evidence`):
1. Non-plant mass ≥ `nonPlantRejectScore` and ≥ the best plant score → `NotAPlant`.
2. Unsupported-class mass beats every plant label → `Unsupported`.
3. Species-rank top score ≥ `identifyMinScore` and margin ≥ `identifyMinMargin` → `Identified`
   (`CLOSE_MATCH` if ≥ `closeMatchMinScore`). Alternatives are those ≥ `possibilityMinScore`, at most 3.
4. Summed score per genus, then per family, ≥ `groupMinScore`, with a runner-up group margin ≥ `groupMinMargin`, a leading species in that group ≥ `groupMinTopScore`, and unknown (unsupported + non-plant) mass ≤ `groupMaxUnknownMass` and below the group mass → `GroupLevel` (only when the evidence supports it). Missing keys keep the historical defaults (`groupMinMargin=0`, `groupMinTopScore=0`, `groupMaxUnknownMass=1`).
5. Otherwise → `Inconclusive` with at most 3 possibilities. These are explicitly not an identification.

**Quick Scan** uses one photo. **Deep Scan** is a genuine second pass over 2–5 photos:
- Each usable photo is inferred separately and the score vectors are averaged.
- Photos that fail the quality check are excluded and reported.
- Too few usable photos gives `DeepScanUnavailable`.
- Manual traits and habitat/season are recorded but reported as unused (`ScanReport.unusedEvidence`).
  They are not silently scored.

A photo that fails the quality check is never sent to the model (`InsufficientEvidence`).

**Location prior (optional).** Used only when the user switches on "Use my approximate location".
- The app asks for `ACCESS_COARSE_LOCATION` at that moment, takes one recent fix (no background use) and rounds it to 0.1°. The position stays on the device and is never stored.
- The engine reweights scores by whether each species has been recorded in the surrounding 2° grid cells. The data comes from train-split research-grade North American iNaturalist observations only; validation and test observers are excluded. A species needs at least 2 records in the 3×3-cell neighbourhood.
- An unrecorded species is down-weighted by `geo.epsilon`, chosen on validation, and never removed.
- The thresholds in the manifest are the stricter of those calibrated with and without location, so turning location on cannot loosen any safety threshold.
- The binary format (`PRGEO1`) is validated against the label map. Tampering or a mismatch makes the model unavailable rather than silently ignoring the prior.

## evidence
`RgbImage` (ARGB pixels), `Organ`, `EvidenceImage`, `EvidenceBundle`, `ObservationContext`
(optional region/month/habitat, never collected automatically), `ManualTrait`.
`ImageQualityAnalyzer` checks resolution, darkness, overexposure, blur (Laplacian variance) and
contrast. Thresholds are provisional and have been verified only on synthetic images.

## taxonomy
`TaxonId` (stable slug), `Taxon`, `Rank`, `Kingdom`, `RecognitionCoverage`, `TaxonName`,
`TaxonomyRepository` (`taxon`, `ancestors`, `ancestorAt`).
`LabelMap` (format 1, versioned TSV) and `LabelMapValidator`: every taxon label must exist and be
flagged `recognition_supported`, and at least one `nonplant` class is required.

## safety
`HazardStatus` = `DOCUMENTED_HAZARDS` | `NO_HAZARD_FOUND_IN_REVIEWED_SOURCES` | `NOT_ASSESSED`.
There is no "safe" or "edible" value anywhere. The other types are `Hazard` (severity, exposure
routes, affected groups, sources), `Lookalike` (`DANGEROUS`/`CONFUSABLE`), `SafetyProfile`,
`SafetyRepository` (null = not assessed) and `SafetyAdvisor`.

`SafetyAdvisor` rules:
- A missing record → "Missing information does not mean it is safe."
- "No hazard found" still says that this does not mean it is safe.
- A dangerous lookalike, or a severe/fatal alternative candidate, gives a CRITICAL notice even when it is not the top result.
- Any fungus anywhere in the result gives the wild-mushroom warning.
- An uncertain result advises against eating it or handling it bare-handed.
- A "cannot tell you whether anything is safe to eat" notice is always present.
- Safety is free and offline, and the entitlement layer never checks it.

**Group-hazard safety net (GF-002).** A species with no documented hazards of its own inherits a `GROUP_HAZARD` notice from the nearest genus or family that has one. The notice is CRITICAL if that hazard is severe or worse. This also applies to alternative candidates (`DANGEROUS_CANDIDATE_POSSIBLE`) and to genus-level answers.

**Preprocessing.** For downscales of 1.5× or more, `Preprocessor.toInput` averages each output pixel's source footprint, so leaves don't alias. This matches the training pipeline's anti-aliased resize.

## diagnosis (contract only in GF-001)
`ObservedSymptom` (what is seen) is kept separate from `SuspectedCause` (what might cause it).
`DiseaseAssociation` is reference data. `PlantDoctor.diagnose(...)` returns `DiagnosisOutcome`.
GF-001 ships `UnavailablePlantDoctor`, which always returns `Unavailable`.

## encyclopedia
`QueryParser.parse(text)` → `EncyclopediaQuery`. It is a deterministic phrase-vocabulary parser
covering categories, hazard (any, fatal, skin contact, affected group), region, habitat, flower
colour and flowering season. The remaining words become an FTS name search.
`QueryCompiler.compile(query)` → parameterised SQL for schema v1.
`EncyclopediaRepository` (`search`, `profile`). FTS input is sanitised to `[a-z0-9]` prefix terms
with FTS operators removed.

The golden file `engine/src/test/resources/golden/encyclopedia_queries.txt` is the contract between
the Kotlin compiler (`QueryTest`) and the real database (`data/tests/test_sample_db.py`).

## storage
`DatabaseInfo`, `Compatibility` (supported schema range), `JournalEntry`, `JournalStore`.

## Import interfaces for later work orders
| Future work | Integrate via |
|---|---|
| Recognition dataset/model (GF-002/003) | Drop `model.properties`, model file and label map into `app/src/main/assets/models/`; flag taxa `recognition_supported`; supply `threshold.evidence` from a held-out evaluation |
| Encyclopedia content | Add records to the source JSON (or a new importer emitting the same tables) → `data/build_sample_db.py`; schema changes bump `schema_version` and `Compatibility` |
| Plant Doctor | Implement `PlantDoctor`; feed `disease_association.symptom_codes` |
| Safety data | `safety`, `hazard*`, `lookalike` tables; every hazard and lookalike needs `source_ids` (enforced by CHECK and the builder) |
| Billing | Implement `EntitlementProvider` (verify the purchase, cache the verified result offline, restore). Only `Feature.JOURNAL`/`AD_FREE` may depend on it |
| Ads | Implement `AdsGateway` within the contract in `Monetization.kt`. `FeaturePolicy.shouldRequestAd` fails closed offline |
