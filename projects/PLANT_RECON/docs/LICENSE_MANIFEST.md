# License & Provenance Manifest (GF-001)

Status: prototype. Nothing here has been cleared by counsel; items marked "review" need a decision
before commercial release.

## Recognition models
| Item | Status |
|---|---|
| Bundled recognition model | **None.** No commercially permissible, documented model or legally usable training set was available to this work order's build environment (no network access). Real recognition is **BLOCKED**. |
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
