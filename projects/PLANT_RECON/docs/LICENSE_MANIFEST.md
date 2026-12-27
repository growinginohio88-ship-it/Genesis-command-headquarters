# License & Provenance Manifest (GF-001)

Status: prototype. Nothing here has been cleared by counsel; items marked "review" need a decision
before commercial release.

## Recognition models
| Item | Status |
|---|---|
| Release recognition model | **None approved for production.** Normal debug and release builds intentionally exclude research weights. |
| Current private research debug variant | Genesis Botanical Engine: EfficientNetV2B0 species model, MobileNetV3Large support model, and independent MobileNetV3Large organism gate. Keras Applications model/weight licence is Apache-2.0; the 268-class training-photo sources are CC0/CC-BY and U.S. federal public-domain sources, with per-photo credits in `photo_credits.tsv`. The ImageNet pretraining-data provenance/rights are a separate review item and are not assumed cleared by the model-weight licence. The bundled report explicitly sets `research_only=true` and `shipping_allowed=false`. Debug-only, unconfirmed comparisons; not approved for release. |
| Unit-test fixtures | `engine/src/test/.../Fixtures.kt`: synthetic score vectors and a placeholder byte string. Explicitly marked `synthetic=true`. Not a model and not evidence of recognition accuracy. |
| Candidate for evaluation (not integrated) | Google AIY "plants_V1" MobileNet classifier (2,101 species, 224×224 RGB, published on TF Hub/Kaggle Models). It was trained on a subset of the iNaturalist 2017 competition data, whose images carry mixed Creative Commons licences, some non-commercial. **Review:** model licence vs training-data terms for commercial use; label coverage vs North America priority; whether a non-plant class exists (it would be required by the engine). |

## Botanical content (sample DB)
All facts are paraphrased in our own words with attribution. No text, tables or images were copied.

| Source ID | Publisher | Licence basis | Used for |
|---|---|---|---|
| usda_ars_conium | USDA ARS Poisonous Plant Research Lab | US Government work (public domain) | Poison hemlock description, toxicity, habitat |
| umn_ext_poison_hemlock | University of Minnesota Extension | Facts only, attributed (review) | Poison hemlock toxicity, NA status |
| usfs_cicuta | USDA Forest Service | US Government work (public domain) | Water hemlock distribution |
| mdc_water_hemlock | Missouri Dept. of Conservation | State agency; facts only, attributed (review) | Water hemlock toxicity, ID, habitat |
| mdc_poison_hemlock | Missouri Dept. of Conservation | State agency; facts only, attributed (review) | Hemlock vs wild carrot distinction, bloom season |
| cornell_wild_carrot | Cornell University Weed ID | Facts only, attributed (review) | Wild carrot skin irritation, lookalike |
| isu_wild_carrot | Iowa State University Extension | Facts only, attributed (review) | Wild carrot ID traits |
| niosh_2010_118 | CDC/NIOSH | US Government work (public domain) | Poison ivy urushiol, smoke hazard, ID |
| cdc_mmwr_2017_amanita | CDC MMWR | US Government work (public domain) | Death cap toxicity and significance |
| cdph_foraged_mushrooms | California Dept. of Public Health | State agency; facts only, attributed (review) | Death cap habitat, cooking does not remove toxins |
| psu_tomato_diseases | Penn State Extension | Facts only, attributed (review) | Early/late blight summaries |
| umass_tomato_blights | UMass Extension | Facts only, attributed (review) | Blight symptoms; lab confirmation note |

Seven draft taxa (dandelion, sugar maple, cattail, crabgrass, haircap moss, greenshield lichen,
Christmas fern) contain only names, categories and broad regions written from general knowledge.
They are flagged `draft_unsourced` in the database and in the UI, and need sourcing before release.

## Production recognition model (GF-002, Plant Recon NA)
| Item | Source | Licence / basis | Notes |
|---|---|---|---|
| Species backbone | Official Meta DINOv2 ViT-S/14 checkpoint (`facebookresearch/dinov2` at `7764ea0f912e53c92e82eb78a2a1631e92725fc8`, `dinov2_vits14_pretrain.pth`) | Apache-2.0 per the official Meta repository | The candidate pipeline loads the official checkpoint directly and records its SHA-256. The LVD-142M pretraining-data provenance/rights are a separate review item and are not assumed cleared by the code/weight license. The timm mirror is deliberately not used because its Hugging Face pretrained configuration reports CC-BY-NC-4.0 metadata that conflicts with the official repository's Apache-2.0 license. |
| Organism-gate backbone | MobileNetV3-Small (`timm/mobilenetv3_small_100.lamb_in1k`) | Apache-2.0 model weights; ImageNet-1k pretraining data terms still require review | Independent of the species model, as the engine requires. No commercial promotion until the data-rights review is recorded. |
| Classifier heads | Trained by Genesis Entertainment (`training/train_model.py`) | Genesis-owned | Linear heads on frozen features |
| Training photos | iNaturalist Open Dataset (AWS Open Data), research-grade observations in the working North America geofence: Canada/US/Alaska, Mexico, Central America, Greenland, Caribbean, Hawaii and U.S. Caribbean territories | **CC0 and CC-BY only**, no NC/ND/SA | Every photo's licence and observer login is in `training/results/<v>/attribution.csv.gz`. Photos are not shipped in the app. **Review:** CC-BY attribution expectations for model training; iNaturalist Terms of Use vs the AWS open-data route |
| Taxonomy | iNaturalist Open Dataset (AWS) taxa metadata | Names and taxonomy treated as facts; attributed | **Review:** confirm |
| Growing needs | USDA PLANTS characteristics, packaged by the Encyclopedia of Life (zenodo.17903503), in `data/growing_needs_usda.csv` | Public domain; data.gov lists the dataset as CC0 | Water, light, soil, feeding and cold levels for 1,681 catalog species. Livestock toxicity is not imported |
| Garden growing needs | University extension pages listed in `data/growing_needs_sources.csv` | Facts only, paraphrased with attribution | 47 vegetables, herbs and fruit in `data/growing_needs_garden.csv` |
| English common names | USDA PLANTS (public domain) and WCVP (CC BY 3.0); Wikidata (CC0) for species those two leave unnamed, in `data/common_names_open.csv` | CC0 / public domain / CC BY 3.0 | Names collected earlier through the iNaturalist API are no longer read. |
| Photo rights gate | `training/photo_rights.py` | CC0 1.0 and CC BY 4.0 only | Training stops unless every photo comes from the AWS dataset lists, has a matching license in both lists and a photographer named in the app's `PHOTO_CONTRIBUTORS.txt`. The record (counts, list hashes) is stored with each model. Models fitted on photos collected through the iNaturalist API (GF-003, PR-026D to PR-026H supplement heads) are research history and must not ship. |
| Location prior (`geo_prior.bin`) | Counts per species per 2° cell from train-split capped research-grade observations that have at least one CC0/CC-BY photo | Derived from the same CC0/CC-BY-eligible observation/photo pool used for training | NC-only observations are excluded. Validation and test observers are excluded so the prior cannot leak held-out geography. Per-cell counts in `training/results/<v>/geo_counts.csv.gz`; the prior is optional and applied only on-device after user consent. |
| Device test photos | Held-out observers' CC0/CC-BY photos, SHA-256 locked (`device_test.csv`) | Same as training photos | Downloaded only in CI |

The model release gate now also requires an explicit `LICENSE_REVIEWED=true` authorization. It defaults to false, records `production.license_reviewed=false`, `commit_results.sh` refuses to install a model into app assets without it, and the Android shipping `ModelLoader` independently rejects any model whose manifest does not explicitly set `production.license_reviewed=true`. The initial 1.0.0 experiment using the timm DINOv2 mirror is research-only and must not be shipped.

## North American hazard data (`data/safety/na_hazards.json`)
Facts are paraphrased with a citation for every hazard. No text was copied. The sources are: CDC/NIOSH; USDA ARS Poisonous Plant Research Lab (3 pages); CDC MMWR; NY DEC (2 documents); Missouri DOC; Illinois DNR; University of Illinois Extension; Purdue; Cornell CALS; Montana State Extension; Harrison County (IN) Health; Durham Region (ON) Health; the National Capital Poison Center; the Upstate NY Poison Center; NAMA; and PubMed Central/NCBI reviews. **Not expert reviewed.** Genus-level records act as a safety net for species without their own record.

## Images
| Item | Source | Licence |
|---|---|---|
| Plant Recon master icon | CEO-approved artwork supplied with GF-001 (`design/branding/master/`) | Genesis Entertainment owned (per CEO approval). Trademark clearance pending (release gate) |
| Launcher/adaptive/round/splash icons, Play 512 PNG | Mechanically derived from the master by `tools/derive_icons.py` | Same as master |
| Reference photos | None included | — |

## Software dependencies (all Apache License 2.0)
AndroidX Core KTX 1.15.0, Activity Compose 1.9.3, Lifecycle 2.8.7, Navigation Compose 2.8.5,
Core SplashScreen 1.0.1, Compose BOM 2024.12.01 (UI, Material 3, Material Icons Core), CameraX
1.4.1, LiteRT 1.0.1 (`com.google.ai.edge.litert:litert`), Kotlin stdlib 2.0.21.
Test only: JUnit 4.13.2 (EPL 1.0).
Build/CI: Android Gradle Plugin 8.13.0, Gradle 8.14.3, bundletool 1.17.2 (Apache 2.0), used for
size estimates only and not shipped.

### External evaluation-only models (not bundled in the app)
- Iris 9: https://huggingface.co/brunopaiva15/iris/tree/0d5bd2131f62c7ccbb2af2dbf772e391397ab8b7 — publisher brunopaiva15, CC BY 4.0 model card, original TFLite SHA-256 a919ae6a24f7e7717a36d5213a800a3410f7cee0f694f5014ba8eb07f0a6caa3, 9,005,584 bytes. 1,569 label outputs. Publisher acknowledges training attribution/provenance limitations; not cleared for distribution as production weights.
- Kindwise router.tiny: https://huggingface.co/kindwise/router.tiny/tree/c662e59 — Kindwise, Apache 2.0 model card, SHA-256 737cc59e597533af311d650a7b379375449c3df6e2bc0877fd79b19d68adf6c4, 14,269,664 bytes. Six independent sigmoid output classes. Unknown decisions are conservative experimental rules, not calibrated classifier probabilities.
- Iris 9 and Kindwise router.tiny are temporary, checksum-pinned comparison models used only by evaluation tooling; they are not included in the Plant Recon APK. The bundled debug APK instead uses the Genesis Botanical Engine assets described above. Release provider returns null and CI audits the release APK for experimental assets.
- Frozen catalog and pilot evidence: Actions run 49555165554, artifact 16886376750. That artifact was deleted by mistake in the storage cleanup of 2026-12-25. Byte-identical copies remain: the catalog in artifact 16886602047 of the same run, the pilot provenance in artifact 16890732586 of run 49560484862. Catalog CSV SHA-256 35d522e84578db742a34419712444f611ca6c025f29be7611cd6e62d9b27a903; pilot provenance CSV SHA-256 34d4e3b65a41013bf2b21bc23c2dccdb1cd818d72755c586d242fc79266ee18b. Individual photo license, attribution, observation URL and digest retained; photos staged in private test storage only. Catalog names are explicitly unreviewed, encyclopedia-only; no imported safety claims.

## App artwork and typeface

| Item | Source | License | Notes |
|---|---|---|---|
| Seven interface photos (`photo_*.webp`) | iNaturalist Open Data on AWS; photo ids and photographers in `data/app_photos.csv` | CC0-1.0 | Cropped and resized. Credited in the app although CC0 does not require it. |
| Archivo typeface, three weights, Latin subset | https://github.com/Omnibus-Type/Archivo | SIL OFL 1.1 | Full text bundled as `assets/legal/OFL-Archivo.txt`. No reserved font name is declared. |
| App emblem | Approved Plant Recon icon master | Genesis Entertainment | |
